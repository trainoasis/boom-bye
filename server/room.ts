import { randomBytes } from "node:crypto";
import { TICK_RATE } from "../src/game/constants.ts";
import { pickBotNames } from "../src/game/botNames.ts";
import { createMatch, stepMatch, type MatchPlayer, type MatchState } from "../src/game/match.ts";
import type { Dir, PlayerInput } from "../src/game/types.ts";
import {
  CHAT_COOLDOWN_MS,
  encodeSnapshot,
  FILL_WITH_BOTS_TO,
  MAX_SEATS,
  MIN_PLAYERS,
  THEME_IDS,
  type ChatLine,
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
// A player's inputs wait in a short queue and one is used per tick. If more than this many are
// waiting (a burst after a network hiccup), two are used in one tick until it catches up.
const MAX_INPUTS_BEHIND = 2;
const MAX_QUEUED_INPUTS = 30;
// Browsers send an input every tick. If none arrive for this long (a hidden tab, a stalled
// connection), the player stops rather than walking on into whatever is ahead.
const INPUT_TIMEOUT_TICKS = Math.round(TICK_RATE / 2);
// Chat sent during a match, replayed to anyone who reconnects. Older lines are dropped.
const MAX_CHAT_LINES = 50;
export const MAX_SCREENS = 4;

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
  // A phone used as a gamepad. It sends inputs but gets no game states: the big screen shows them.
  controller: boolean;
  leftAt: number | null;
  // This seat's player id in the running match, or null if it is waiting for the next one.
  matchId: number | null;
  queue: QueuedInput[];
  // Direction of the last input used; it carries on while no newer input has arrived.
  dir: Dir | null;
  lastSeq: number;
  // Seq of the last input used, sent back so the browser knows which inputs still count.
  ack: number;
  ticksWithoutInput: number;
  // What this seat's phone was last told about its player, so it hears only of changes.
  toldAlive: boolean | null;
  lastChatAt: number;
}

interface QueuedInput {
  seq: number;
  dir: Dir | null;
  bomb: boolean;
}

const freshInput = () => ({ queue: [] as QueuedInput[], dir: null, lastSeq: -1, ack: -1, ticksWithoutInput: 0, toldAlive: null });

export interface Room {
  code: string;
  join: (conn: Conn, name: string, token: string | null, vote: ThemeId | null, now: number, controller?: boolean) => void;
  // Adds a big screen, which sees the lobby and the game but has no seat.
  watch: (conn: Conn) => void;
  handle: (conn: Conn, msg: ClientMessage, now: number) => void;
  disconnect: (conn: Conn, now: number) => void;
  update: (now: number) => void;
  isClosed: () => boolean;
  // Ends the room after an unexpected error, telling everyone in it.
  fail: () => void;
}

export const createRoom = (code: string, now: number, random: () => number = Math.random): Room => {
  let seats: Seat[] = [];
  let screens: Conn[] = [];
  let nextSeatId = 1;
  let match: MatchState | null = null;
  let chat: ChatLine[] = [];
  let theme: ThemeId = THEME_IDS[0];
  let fillWithBots = true;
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
      controller: s.controller,
    }));
    const msg: ServerMessage = { type: "lobby", seats: seatList, playing: match !== null, bots: fillWithBots };
    for (const s of seats) send(s.conn, msg);
    for (const screen of screens) send(screen, msg);
  };

  const broadcastState = () => {
    if (!match) return;
    const acks = match.players.map((p) => seats.find((s) => s.matchId === p.id)?.ack ?? -1);
    const text = JSON.stringify({ type: "state", snapshot: encodeSnapshot(match, acks) } satisfies ServerMessage);
    for (const s of seats) if (s.matchId !== null && !s.controller) s.conn?.send(text, true);
    for (const screen of screens) screen.send(text, true);
    for (const s of seats) {
      if (s.matchId === null || !s.controller || !s.conn) continue;
      const alive = match.round.players[s.matchId].alive;
      if (alive === s.toldAlive) continue;
      s.toldAlive = alive;
      send(s.conn, { type: "alive", alive });
    }
  };

  const sendStart = (s: Seat) => {
    if (!match || s.matchId === null) return;
    send(s.conn, { type: "start", theme, players: match.players, you: s.matchId });
    if (chat.length > 0 && !s.controller) send(s.conn, { type: "chat", lines: chat });
  };
  const sendScreenStart = (screen: Conn) => {
    if (match) send(screen, { type: "start", theme, players: match.players, you: null });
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
    seats.forEach((s, i) => Object.assign(s, { matchId: i, ...freshInput() }));
    const players: MatchPlayer[] = seats.map((s, i) => ({ id: i, name: s.name, isBot: false }));
    const botCount = fillWithBots ? Math.max(0, FILL_WITH_BOTS_TO - players.length) : 0;
    const botNames = pickBotNames(botCount, players.map((p) => p.name), { seed: Math.floor(random() * 2 ** 31) });
    botNames.forEach((name) => players.push({ id: players.length, name, isBot: true }));
    match = createMatch(players, Math.floor(random() * 2 ** 31));
    chat = [];
    lastStepAt = at;
    podiumUntil = null;
    seats.forEach(sendStart);
    screens.forEach(sendScreenStart);
    broadcastLobby();
    broadcastState();
  };

  const backToLobby = (at: number) => {
    match = null;
    chat = [];
    for (const s of seats) {
      Object.assign(s, { ready: false, matchId: null, ...freshInput() });
      if (!s.conn) s.leftAt ??= at;
    }
    broadcastLobby();
  };

  const step = () => {
    if (!match) return;
    const inputs: PlayerInput[] = [];
    for (const s of seats) {
      if (s.matchId === null) continue;
      let next = s.queue.shift();
      if (next && s.queue.length > MAX_INPUTS_BEHIND) {
        const later = s.queue.shift();
        if (later) next = { ...later, bomb: next.bomb || later.bomb };
      }
      if (next) {
        s.dir = next.dir;
        s.ack = next.seq;
        s.ticksWithoutInput = 0;
      } else if (++s.ticksWithoutInput > INPUT_TIMEOUT_TICKS) {
        s.dir = null;
      }
      inputs[s.matchId] = { dir: s.dir, bomb: next?.bomb ?? false };
    }
    stepMatch(match, inputs);
  };

  return {
    code,

    join: (conn, name, token, vote, at, controller = false) => {
      const existing = token ? seats.find((s) => s.token === token) : undefined;
      if (existing) {
        if (existing.conn && existing.conn !== conn) {
          send(existing.conn, { type: "error", code: "replaced" });
          existing.conn.close();
        }
        // A new connection numbers its inputs from 0 again.
        Object.assign(existing, { conn, controller, leftAt: null, ...freshInput() });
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
        controller,
        leftAt: null,
        matchId: null,
        ...freshInput(),
        lastChatAt: -Infinity,
      };
      seats.push(seat);
      send(conn, { type: "welcome", room: code, seatId: seat.id, token: seat.token });
      broadcastLobby();
      tryStart(at);
    },

    watch: (conn) => {
      if (screens.length >= MAX_SCREENS) {
        send(conn, { type: "error", code: "room-full" });
        return;
      }
      screens.push(conn);
      send(conn, { type: "watching", room: code });
      broadcastLobby();
      sendScreenStart(conn);
    },

    handle: (conn, msg, at) => {
      if (screens.includes(conn)) {
        if (msg.type === "ping") send(conn, { type: "pong" });
        else if (msg.type === "bots" && !match) {
          fillWithBots = msg.on;
          broadcastLobby();
        } else if (msg.type === "leave") screens = screens.filter((c) => c !== conn);
        return;
      }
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
        case "bots":
          if (match) return;
          fillWithBots = msg.on;
          broadcastLobby();
          return;
        case "input": {
          if (!match || seat.matchId === null || msg.seq <= seat.lastSeq) return;
          seat.lastSeq = msg.seq;
          seat.queue.push({ seq: msg.seq, dir: msg.dir, bomb: msg.bomb });
          if (seat.queue.length > MAX_QUEUED_INPUTS) {
            const dropped = seat.queue.shift();
            if (dropped?.bomb) seat.queue[0].bomb = true;
          }
          return;
        }
        case "chat": {
          if (!match || seat.matchId === null || at - seat.lastChatAt < CHAT_COOLDOWN_MS) return;
          seat.lastChatAt = at;
          const line: ChatLine = { from: seat.matchId, text: msg.text };
          chat.push(line);
          if (chat.length > MAX_CHAT_LINES) chat.shift();
          for (const s of seats) if (s.matchId !== null && !s.controller) send(s.conn, { type: "chat", lines: [line] });
          return;
        }
        case "ping":
          send(conn, { type: "pong" });
          return;
        case "leave":
          // A lobby seat is freed straight away; a player in a running game stays (standing
          // still) so the match can carry on.
          if (match && seat.matchId !== null) Object.assign(seat, { conn: null, leftAt: at, queue: [], dir: null });
          else seats = seats.filter((s) => s !== seat);
          broadcastLobby();
          tryStart(at);
          return;
        case "create":
        case "join":
        case "screen":
          return;
      }
    },

    disconnect: (conn, at) => {
      screens = screens.filter((c) => c !== conn);
      const seat = seats.find((s) => s.conn === conn);
      if (!seat) return;
      Object.assign(seat, { conn: null, leftAt: at, queue: [], dir: null });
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

      if (screens.length > 0 || seats.some((s) => s.conn !== null)) emptySince = null;
      else {
        emptySince ??= at;
        if (at - emptySince >= EMPTY_ROOM_MS) closed = true;
      }
    },

    isClosed: () => closed,

    fail: () => {
      for (const conn of [...seats.map((s) => s.conn), ...screens]) {
        send(conn, { type: "error", code: "room-closed" });
        conn?.close();
      }
      seats = [];
      screens = [];
      match = null;
      chat = [];
      closed = true;
    },
  };
};
