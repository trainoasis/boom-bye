// Messages between the browser and the game server, sent as JSON over a WebSocket.
// The server runs the match; browsers only send what their player wants to do.

import type { MatchPhase, MatchPlayer, MatchState, Standing } from "../game/match.ts";
import {
  DIRS,
  type Bomb,
  type Dir,
  type ItemKind,
  type RoundPlayer,
  type RoundState,
  type SpecialKind,
  type Tile,
} from "../game/types.ts";
import { MAX_CHAT_LENGTH, MAX_NAME_LENGTH } from "./constants.ts";

export const THEME_IDS = ["slavic", "space", "library"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const ROOM_CODE_LENGTH = 6;
const ROOM_CODE = /^[a-z0-9]{6}$/;
const TOKEN = /^[a-f0-9]{32}$/;
const MAX_SEQ = 2 ** 31 - 1;

export type ClientMessage =
  | { type: "create"; name: string; vote: ThemeId | null }
  // `controller` is a phone used as a gamepad: it plays, but the game is shown on a big screen.
  | { type: "join"; room: string; name: string; token: string | null; vote: ThemeId | null; controller: boolean }
  // A big screen that shows the room to everyone in it and plays no part. `room` is null to
  // create a new room.
  | { type: "screen"; room: string | null }
  | { type: "ready"; ready: boolean }
  | { type: "vote"; theme: ThemeId }
  | { type: "bots"; on: boolean }
  // Sent once per game tick while playing. `seq` counts up, so the server can say which
  // inputs it has used (see Snapshot.acks).
  | { type: "input"; seq: number; dir: Dir | null; bomb: boolean; action: boolean }
  | { type: "chat"; text: string }
  | { type: "leave" }
  | { type: "ping" };

// `from` is the sender's player id in the running match.
export interface ChatLine {
  from: number;
  text: string;
}

export interface LobbySeat {
  id: number;
  name: string;
  ready: boolean;
  vote: ThemeId | null;
  connected: boolean;
  // False for someone who joined while a game was on and waits for the next one.
  inGame: boolean;
  controller: boolean;
}

// Every error is final: the browser stops trying to reconnect.
// "replaced" means the same seat was opened again somewhere else (another tab).
export type ErrorCode = "room-not-found" | "room-full" | "server-full" | "replaced" | "room-closed";

export type ServerMessage =
  | { type: "welcome"; room: string; seatId: number; token: string }
  | { type: "watching"; room: string }
  | { type: "lobby"; seats: LobbySeat[]; playing: boolean; bots: boolean }
  // `you` is null for a big screen.
  | { type: "start"; theme: ThemeId; players: MatchPlayer[]; you: number | null }
  | { type: "state"; snapshot: Snapshot }
  // Sent to a phone controller when its player dies, comes back for a new round, or picks up
  // or loses a special.
  | { type: "player"; alive: boolean; special: SpecialKind | null }
  | { type: "chat"; lines: ChatLine[] }
  | { type: "error"; code: ErrorCode }
  | { type: "pong" };

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export const isThemeId = (v: unknown): v is ThemeId => (THEME_IDS as readonly unknown[]).includes(v);

// Names and chat are shown to other players, so control characters are dropped.
const cleanText = (v: unknown, maxLength: number): string | null => {
  if (typeof v !== "string") return null;
  const chars = [...v].filter((c) => c >= " " && c !== "\u007f");
  const text = [...chars.join("").trim()].slice(0, maxLength).join("").trimEnd();
  return text.length > 0 ? text : null;
};

export const cleanName = (v: unknown) => cleanText(v, MAX_NAME_LENGTH);
export const cleanChat = (v: unknown) => cleanText(v, MAX_CHAT_LENGTH);

// Anything that doesn't match exactly is dropped.
export const parseClientMessage = (raw: string): ClientMessage | null => {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;
  const vote = isThemeId(data.vote) ? data.vote : null;
  switch (data.type) {
    case "create": {
      const name = cleanName(data.name);
      return name ? { type: "create", name, vote } : null;
    }
    case "join": {
      const name = cleanName(data.name);
      if (!name || typeof data.room !== "string" || !ROOM_CODE.test(data.room)) return null;
      const token = typeof data.token === "string" && TOKEN.test(data.token) ? data.token : null;
      return { type: "join", room: data.room, name, token, vote, controller: data.controller === true };
    }
    case "screen":
      if (data.room === null) return { type: "screen", room: null };
      return typeof data.room === "string" && ROOM_CODE.test(data.room) ? { type: "screen", room: data.room } : null;
    case "ready":
      return typeof data.ready === "boolean" ? { type: "ready", ready: data.ready } : null;
    case "vote":
      return isThemeId(data.theme) ? { type: "vote", theme: data.theme } : null;
    case "bots":
      return typeof data.on === "boolean" ? { type: "bots", on: data.on } : null;
    case "input": {
      const { seq, dir, bomb, action } = data;
      if (typeof seq !== "number" || !Number.isInteger(seq) || seq < 0 || seq > MAX_SEQ) return null;
      if (typeof bomb !== "boolean") return null;
      // Browsers still running the page from before the action key send no `action`.
      if (action !== undefined && typeof action !== "boolean") return null;
      if (dir !== null && !(DIRS as readonly unknown[]).includes(dir)) return null;
      return { type: "input", seq, dir: dir as Dir | null, bomb, action: action ?? false };
    }
    case "chat": {
      const text = cleanChat(data.text);
      return text ? { type: "chat", text } : null;
    }
    case "leave":
      return { type: "leave" };
    case "ping":
      return { type: "ping" };
    default:
      return null;
  }
};

export const isRoomCode = (v: string) => ROOM_CODE.test(v);

// --- Snapshots: everything a browser needs to draw one tick, and nothing it shouldn't see
// (items still hidden under blocks, the random seed, bot memory).

type BombSnapshot = [
  x: number,
  y: number,
  ownerId: number,
  range: number,
  fuse: number,
  passThrough: number[],
  slide: Dir | null,
  slideTicks: number,
  kickTick: number | null,
];

export interface Snapshot {
  phase: MatchPhase;
  phaseTicksLeft: number;
  roundNumber: number;
  roundsTotal: number;
  scores: number[];
  lastRound: Standing[] | null;
  standings: Standing[] | null;
  // Per player: the seq of the last input the server has used (-1 for none yet).
  acks: number[];
  round: {
    width: number;
    height: number;
    tick: number;
    closingStartTick: number;
    endTick: number | null;
    over: boolean;
    // One character per cell.
    tiles: string;
    items: string;
    // Pairs of [cell, ticks left] for cells on fire.
    flames: number[];
    bombs: BombSnapshot[];
    players: RoundPlayer[];
  };
}

const ITEM_CODES: Record<ItemKind, string> = { bomb: "b", fire: "f", speed: "s", kick: "k" };
const ITEM_FROM_CODE = Object.fromEntries(
  Object.entries(ITEM_CODES).map(([kind, code]) => [code, kind as ItemKind]),
) as Record<string, ItemKind>;

export const encodeSnapshot = (m: MatchState, acks: number[] = []): Snapshot => {
  const r = m.round;
  const flames: number[] = [];
  r.flames.forEach((ticks, cell) => {
    if (ticks > 0) flames.push(cell, ticks);
  });
  return {
    phase: m.phase,
    phaseTicksLeft: m.phaseTicksLeft,
    roundNumber: m.roundNumber,
    roundsTotal: m.roundsTotal,
    scores: m.scores,
    lastRound: m.lastRound,
    standings: m.standings,
    acks,
    round: {
      width: r.width,
      height: r.height,
      tick: r.tick,
      closingStartTick: r.closingStartTick,
      endTick: r.endTick,
      over: r.over,
      tiles: r.tiles.join(""),
      items: r.items.map((item) => (item ? ITEM_CODES[item] : ".")).join(""),
      flames,
      bombs: r.bombs.map((b) => [b.x, b.y, b.ownerId, b.range, b.fuse, b.passThrough, b.slide, b.slideTicks, b.kickTick]),
      // Exact positions: browsers replay their own movement from them, and rounding would make
      // that replay drift from the server.
      players: r.players.map((p) => ({ ...p })),
    },
  };
};

// Builds or updates a MatchState from a snapshot. The same round object is kept for the
// whole round, because the screen and sounds spot a new round by a new round object.
export const applySnapshot = (target: MatchState | null, snap: Snapshot, players: MatchPlayer[]): MatchState => {
  const s = snap.round;
  const cells = s.width * s.height;
  const sameRound = target !== null && target.roundNumber === snap.roundNumber;
  const round: RoundState = sameRound
    ? target.round
    : {
        width: s.width,
        height: s.height,
        tiles: [],
        hiddenItems: new Array<ItemKind | null>(cells).fill(null),
        items: [],
        flames: [],
        bombs: [],
        players: [],
        tick: 0,
        closingStartTick: s.closingStartTick,
        endTick: null,
        over: false,
        rng: { seed: 0 },
        bots: {},
      };

  const flames = new Array<number>(cells).fill(0);
  for (let i = 0; i < s.flames.length; i += 2) flames[s.flames[i]] = s.flames[i + 1];
  Object.assign(round, {
    tick: s.tick,
    closingStartTick: s.closingStartTick,
    endTick: s.endTick,
    over: s.over,
    tiles: [...s.tiles].map((c) => Number(c) as Tile),
    items: [...s.items].map((c) => ITEM_FROM_CODE[c] ?? null),
    flames,
    bombs: s.bombs.map(
      ([x, y, ownerId, range, fuse, passThrough, slide, slideTicks, kickTick]): Bomb => ({
        x,
        y,
        ownerId,
        range,
        fuse,
        passThrough,
        slide,
        slideTicks,
        kickTick,
      }),
    ),
    players: s.players,
  });

  const m: MatchState = target ?? {
    players,
    seed: 0,
    roundNumber: snap.roundNumber,
    roundsTotal: snap.roundsTotal,
    phase: snap.phase,
    phaseTicksLeft: snap.phaseTicksLeft,
    round,
    scores: snap.scores,
    lastRound: snap.lastRound,
    standings: snap.standings,
  };
  Object.assign(m, {
    roundNumber: snap.roundNumber,
    roundsTotal: snap.roundsTotal,
    phase: snap.phase,
    phaseTicksLeft: snap.phaseTicksLeft,
    round,
    scores: snap.scores,
    lastRound: snap.lastRound,
    standings: snap.standings,
  });
  return m;
};
