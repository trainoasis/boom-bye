import { randomBytes } from "node:crypto";
import { TICK_RATE } from "../src/game/constants.ts";
import { createMatch, stepMatch, type MatchState } from "../src/game/match.ts";
import type { Dir, PlayerInput } from "../src/game/types.ts";
import {
  encodeSnapshot,
  MAX_SEATS,
  MIN_PLAYERS,
  THEME_IDS,
  type ClientMessage,
  type LobbySeat,
  type ServerMessage,
  type ThemeId,
} from "../src/net/protocol.ts";

const STEP_MS = 1000 / TICK_RATE;
const MAX_CATCH_UP_STEPS = 5;
// How long someone who lost their connection keeps their lobby seat.
export const LOBBY_GRACE_MS = 20_000;
// How long the final results show before the room goes back to the lobby.
export const PODIUM_MS = 15_000;
export const EMPTY_ROOM_MS = 60_000;

// One player's connection. `droppable` messages may be skipped for a slow connection,
// because the next game state replaces them anyway.
export interface Conn {
  send: (text: string, droppable?: boolean) => void;
  close: () => void;
}

interface Seat {
  id: number;
  token: string;
  name: string;
  ready: boolean;
  vote: ThemeId | null;
  conn: Conn | null;
  leftAt: number | null;
  // This seat's player id in the running match, or null if it is waiting for the next one.
  matchId: number | null;
  dir: Dir | null;
  bomb: boolean;
}

export interface Room {
  code: string;
  join: (conn: Conn, name: string, token: string | null, vote: ThemeId | null, now: number) => void;
  handle: (conn: Conn, msg: ClientMessage, now: number) => void;
  disconnect: (conn: Conn, now: number) => void;
  update: (now: number) => void;
  isClosed: () => boolean;
  // Ends the room after an unexpected error, telling everyone in it.
  fail: () => void;
}

export const createRoom = (code: string, now: number, random: () => number = Math.random): Room => {
  let seats: Seat[] = [];
  let nextSeatId = 1;
  let match: MatchState | null = null;
  let theme: ThemeId = THEME_IDS[0];
  let lastStepAt = now;
  let podiumUntil: number | null = null;
  let emptySince: number | null = null;
  let closed = false;

  const send = (conn: Conn | null, msg: ServerMessage) => conn?.send(JSON.stringify(msg));

  const broadcastLobby = () => {
    const seatList: LobbySeat[] = seats.map((s) => ({
      id: s.id,
      name: s.name,
      ready: s.ready,
      vote: s.vote,
      connected: s.conn !== null,
      inGame: match !== null && s.matchId !== null,
    }));
    for (const s of seats) send(s.conn, { type: "lobby", seats: seatList, playing: match !== null });
  };

  const broadcastState = () => {
    if (!match) return;
    const text = JSON.stringify({ type: "state", snapshot: encodeSnapshot(match) } satisfies ServerMessage);
    for (const s of seats) if (s.matchId !== null) s.conn?.send(text, true);
  };

  const sendStart = (s: Seat) => {
    if (match && s.matchId !== null) send(s.conn, { type: "start", theme, players: match.players, you: s.matchId });
  };

  // Most votes wins; a tie (or no votes at all) is settled at random.
  const pickTheme = (): ThemeId => {
    const counts = new Map<ThemeId, number>();
    for (const s of seats) if (s.vote) counts.set(s.vote, (counts.get(s.vote) ?? 0) + 1);
    const best = Math.max(0, ...counts.values());
    const options = best === 0 ? [...THEME_IDS] : THEME_IDS.filter((id) => counts.get(id) === best);
    return options[Math.floor(random() * options.length)];
  };

  const tryStart = (at: number) => {
    if (match || seats.length < MIN_PLAYERS) return;
    if (!seats.every((s) => s.conn !== null && s.ready)) return;
    theme = pickTheme();
    seats.forEach((s, i) => Object.assign(s, { matchId: i, dir: null, bomb: false }));
    match = createMatch(
      seats.map((s, i) => ({ id: i, name: s.name, isBot: false })),
      Math.floor(random() * 2 ** 31),
    );
    lastStepAt = at;
    podiumUntil = null;
    seats.forEach(sendStart);
    broadcastLobby();
    broadcastState();
  };

  const backToLobby = (at: number) => {
    match = null;
    for (const s of seats) {
      Object.assign(s, { ready: false, matchId: null, dir: null, bomb: false });
      if (!s.conn) s.leftAt ??= at;
    }
    broadcastLobby();
  };

  const step = () => {
    if (!match) return;
    const inputs: PlayerInput[] = [];
    for (const s of seats) {
      if (s.matchId === null) continue;
      inputs[s.matchId] = { dir: s.dir, bomb: s.bomb };
      s.bomb = false;
    }
    stepMatch(match, inputs);
  };

  return {
    code,

    join: (conn, name, token, vote, at) => {
      const existing = token ? seats.find((s) => s.token === token) : undefined;
      if (existing) {
        if (existing.conn && existing.conn !== conn) {
          send(existing.conn, { type: "error", code: "replaced" });
          existing.conn.close();
        }
        Object.assign(existing, { conn, leftAt: null });
        send(conn, { type: "welcome", room: code, seatId: existing.id, token: existing.token });
        sendStart(existing);
        broadcastLobby();
        return;
      }
      if (seats.length >= MAX_SEATS) {
        send(conn, { type: "error", code: "room-full" });
        return;
      }
      const seat: Seat = {
        id: nextSeatId++,
        token: randomBytes(16).toString("hex"),
        name,
        ready: false,
        vote,
        conn,
        leftAt: null,
        matchId: null,
        dir: null,
        bomb: false,
      };
      seats.push(seat);
      send(conn, { type: "welcome", room: code, seatId: seat.id, token: seat.token });
      broadcastLobby();
      tryStart(at);
    },

    handle: (conn, msg, at) => {
      const seat = seats.find((s) => s.conn === conn);
      if (!seat) return;
      switch (msg.type) {
        case "ready":
          if (match) return;
          seat.ready = msg.ready;
          broadcastLobby();
          tryStart(at);
          return;
        case "vote":
          seat.vote = msg.theme;
          broadcastLobby();
          return;
        case "dir":
          if (match && seat.matchId !== null) seat.dir = msg.dir;
          return;
        case "bomb":
          if (match && seat.matchId !== null) seat.bomb = true;
          return;
        case "ping":
          send(conn, { type: "pong" });
          return;
        case "leave":
          // A lobby seat is freed straight away; a player in a running game stays (standing
          // still) so the match can carry on.
          if (match && seat.matchId !== null) Object.assign(seat, { conn: null, leftAt: at, dir: null, bomb: false });
          else seats = seats.filter((s) => s !== seat);
          broadcastLobby();
          tryStart(at);
          return;
        case "create":
        case "join":
          return;
      }
    },

    disconnect: (conn, at) => {
      const seat = seats.find((s) => s.conn === conn);
      if (!seat) return;
      Object.assign(seat, { conn: null, leftAt: at, dir: null, bomb: false });
      if (!match) seat.ready = false;
      broadcastLobby();
    },

    update: (at) => {
      if (match) {
        let steps = 0;
        while (at - lastStepAt >= STEP_MS && steps < MAX_CATCH_UP_STEPS) {
          step();
          lastStepAt += STEP_MS;
          steps++;
        }
        // Far behind (the server was busy): drop the backlog instead of racing through it.
        if (at - lastStepAt >= STEP_MS) lastStepAt = at;
        if (steps > 0) broadcastState();
        if (match.phase === "matchOver") {
          podiumUntil ??= at + PODIUM_MS;
          if (at >= podiumUntil) backToLobby(at);
        }
      } else {
        lastStepAt = at;
        const before = seats.length;
        seats = seats.filter((s) => s.conn !== null || s.leftAt === null || at - s.leftAt < LOBBY_GRACE_MS);
        if (seats.length !== before) {
          broadcastLobby();
          tryStart(at);
        }
      }

      if (seats.some((s) => s.conn !== null)) emptySince = null;
      else {
        emptySince ??= at;
        if (at - emptySince >= EMPTY_ROOM_MS) closed = true;
      }
    },

    isClosed: () => closed,

    fail: () => {
      for (const s of seats) {
        send(s.conn, { type: "error", code: "room-closed" });
        s.conn?.close();
      }
      seats = [];
      match = null;
      closed = true;
    },
  };
};
