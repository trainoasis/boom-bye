import { describe, expect, it } from "vitest";
import { COUNTDOWN_TICKS, TICK_RATE } from "../src/game/constants.ts";
import { MAX_SEATS } from "../src/net/constants.ts";
import type { ServerMessage, Snapshot } from "../src/net/protocol.ts";
import { EMPTY_ROOM_MS, LOBBY_GRACE_MS } from "./constants.ts";
import { createRoom, type Conn, type Room } from "./room.ts";

const STEP = 1000 / TICK_RATE;

const fakeConn = () => {
  const messages: ServerMessage[] = [];
  const conn: Conn = { send: (text) => messages.push(JSON.parse(text)), close: () => {} };
  const all = <T extends ServerMessage["type"]>(type: T) =>
    messages.filter((m): m is Extract<ServerMessage, { type: T }> => m.type === type);
  const last = <T extends ServerMessage["type"]>(type: T) => all(type).at(-1);
  return { conn, messages, all, last };
};

// Runs the room's clock forward in game-tick steps.
const run = (room: Room, from: number, ms: number) => {
  let t = from;
  while (t < from + ms) {
    t += STEP;
    room.update(t);
  }
  return t;
};

// Two players, no bots (so bots don't walk or drop bombs into what a test checks).
const twoReady = () => {
  const room = createRoom("abcdef", 0, () => 0);
  const a = fakeConn();
  const b = fakeConn();
  room.join(a.conn, "Ana", null, null, 0);
  room.join(b.conn, "Bor", null, null, 0);
  room.handle(a.conn, { type: "bots", on: false }, 0);
  room.handle(a.conn, { type: "ready", ready: true }, 0);
  room.handle(b.conn, { type: "ready", ready: true }, 0);
  return { room, a, b };
};

const lastSnapshot = (c: ReturnType<typeof fakeConn>): Snapshot => {
  const state = c.last("state");
  if (!state) throw new Error("no state yet");
  return state.snapshot;
};

describe("room", () => {
  it("starts once every player is ready, and not before", () => {
    const room = createRoom("abcdef", 0, () => 0);
    const a = fakeConn();
    const b = fakeConn();
    room.join(a.conn, "Ana", null, null, 0);
    room.join(b.conn, "Bor", null, null, 0);
    room.handle(a.conn, { type: "ready", ready: true }, 0);
    expect(a.all("start")).toHaveLength(0);
    room.handle(b.conn, { type: "ready", ready: true }, 0);
    expect(a.last("start")?.you).toBe(0);
    expect(b.last("start")?.you).toBe(1);
    expect(b.last("start")?.players.filter((p) => !p.isBot).map((p) => p.name)).toEqual(["Ana", "Bor"]);
  });

  it("fills the match up to 4 players with bots, unless switched off", () => {
    const room = createRoom("abcdef", 0, () => 0);
    const a = fakeConn();
    const b = fakeConn();
    room.join(a.conn, "Brko", null, null, 0);
    room.join(b.conn, "Bor", null, null, 0);
    expect(a.last("lobby")?.bots).toBe(true);
    room.handle(a.conn, { type: "ready", ready: true }, 0);
    room.handle(b.conn, { type: "ready", ready: true }, 0);
    const players = a.last("start")?.players ?? [];
    expect(players.map((p) => p.isBot)).toEqual([false, false, true, true]);
    expect(players.filter((p) => p.isBot).map((p) => p.name)).not.toContain("Brko");

    const quiet = twoReady();
    expect(quiet.a.last("lobby")?.bots).toBe(false);
    expect(quiet.a.last("start")?.players).toHaveLength(2);
  });

  it("adds no bots when 4 or more people play", () => {
    const room = createRoom("abcdef", 0, () => 0);
    const conns = [fakeConn(), fakeConn(), fakeConn(), fakeConn()];
    conns.forEach((c, i) => room.join(c.conn, `P${i}`, null, null, 0));
    conns.forEach((c) => room.handle(c.conn, { type: "ready", ready: true }, 0));
    expect(conns[0].last("start")?.players.every((p) => !p.isBot)).toBe(true);
  });

  it("keeps the bots setting fixed while a game runs", () => {
    const { room, a } = twoReady();
    room.handle(a.conn, { type: "bots", on: true }, 0);
    run(room, 0, 200);
    expect(a.last("lobby")?.bots).toBe(false);
  });

  it("does not start with a single player", () => {
    const room = createRoom("abcdef", 0);
    const a = fakeConn();
    room.join(a.conn, "Ana", null, null, 0);
    room.handle(a.conn, { type: "ready", ready: true }, 0);
    run(room, 0, 1000);
    expect(a.all("start")).toHaveLength(0);
  });

  it("plays the theme with the most votes", () => {
    const room = createRoom("abcdef", 0, () => 0.99);
    const conns = [fakeConn(), fakeConn(), fakeConn()];
    const votes = ["library", "space", "space"] as const;
    conns.forEach((c, i) => room.join(c.conn, `P${i}`, null, votes[i], 0));
    conns.forEach((c) => room.handle(c.conn, { type: "ready", ready: true }, 0));
    expect(conns[0].last("start")?.theme).toBe("space");
  });

  it("keeps a lost player's lobby seat for a while, then frees it so the rest can start", () => {
    const room = createRoom("abcdef", 0);
    const [a, b, c] = [fakeConn(), fakeConn(), fakeConn()];
    room.join(a.conn, "Ana", null, null, 0);
    room.join(b.conn, "Bor", null, null, 0);
    room.join(c.conn, "Cene", null, null, 0);
    room.disconnect(b.conn, 0);
    room.handle(a.conn, { type: "ready", ready: true }, 0);
    room.handle(c.conn, { type: "ready", ready: true }, 0);
    let t = run(room, 0, LOBBY_GRACE_MS - 1000);
    expect(a.all("start")).toHaveLength(0);
    expect(a.last("lobby")?.seats.find((s) => s.name === "Bor")?.connected).toBe(false);
    t = run(room, t, 2000);
    expect(a.last("start")?.players.filter((p) => !p.isBot).map((p) => p.name)).toEqual(["Ana", "Cene"]);
  });

  it("gives a returning player their seat back when they bring their token", () => {
    const room = createRoom("abcdef", 0);
    const a = fakeConn();
    room.join(a.conn, "Ana", null, null, 0);
    const welcome = a.last("welcome");
    room.disconnect(a.conn, 0);
    const again = fakeConn();
    room.join(again.conn, "Ana", welcome?.token ?? null, null, 1000);
    expect(again.last("welcome")?.seatId).toBe(welcome?.seatId);
    expect(again.last("lobby")?.seats).toHaveLength(1);
  });

  it("lets a player rejoin a running game", () => {
    const { room, b } = twoReady();
    const token = b.last("welcome")?.token ?? null;
    room.disconnect(b.conn, 100);
    const again = fakeConn();
    room.join(again.conn, "Bor", token, null, 200);
    expect(again.last("start")?.you).toBe(1);
    run(room, 200, 200);
    expect(again.all("state").length).toBeGreaterThan(0);
  });

  it("uses one input per tick, in order, and reports which one it used", () => {
    const { room, a } = twoReady();
    let t = run(room, 0, (COUNTDOWN_TICKS + 1) * STEP);
    const start = lastSnapshot(a).round.players[0];
    for (let seq = 0; seq < 6; seq++) {
      room.handle(a.conn, { type: "input", seq, dir: "right", bomb: false, action: false }, t);
      t = run(room, t, STEP);
      expect(lastSnapshot(a).acks[0]).toBe(seq);
    }
    expect(lastSnapshot(a).round.players[0].x).toBeGreaterThan(start.x);
    room.handle(a.conn, { type: "input", seq: 6, dir: null, bomb: true, action: false }, t);
    run(room, t, STEP * 2);
    expect(lastSnapshot(a).round.bombs).toHaveLength(1);
  });

  it("ignores an input it has already seen", () => {
    const { room, a } = twoReady();
    const t = run(room, 0, (COUNTDOWN_TICKS + 1) * STEP);
    room.handle(a.conn, { type: "input", seq: 3, dir: "right", bomb: false, action: false }, t);
    room.handle(a.conn, { type: "input", seq: 2, dir: "left", bomb: true, action: false }, t);
    run(room, t, STEP * 3);
    expect(lastSnapshot(a).acks[0]).toBe(3);
    expect(lastSnapshot(a).round.bombs).toHaveLength(0);
  });

  it("catches up on a pile of inputs without losing a bomb press", () => {
    const { room, a } = twoReady();
    let t = run(room, 0, (COUNTDOWN_TICKS + 1) * STEP);
    room.handle(a.conn, { type: "input", seq: 0, dir: null, bomb: true, action: false }, t);
    for (let seq = 1; seq < 10; seq++) room.handle(a.conn, { type: "input", seq, dir: null, bomb: false, action: false }, t);
    t = run(room, t, STEP * 6);
    expect(lastSnapshot(a).acks[0]).toBe(9);
    expect(lastSnapshot(a).round.bombs).toHaveLength(1);
  });

  it("stops a player whose inputs stop arriving", () => {
    const { room, a } = twoReady();
    let t = run(room, 0, (COUNTDOWN_TICKS + 1) * STEP);
    room.handle(a.conn, { type: "input", seq: 0, dir: "right", bomb: false, action: false }, t);
    t = run(room, t, 1000);
    const x = lastSnapshot(a).round.players[0].x;
    run(room, t, 1000);
    expect(lastSnapshot(a).round.players[0].x).toBe(x);
  });

  it("starts counting inputs again when a player reconnects", () => {
    const { room, b } = twoReady();
    let t = run(room, 0, (COUNTDOWN_TICKS + 1) * STEP);
    room.handle(b.conn, { type: "input", seq: 50, dir: null, bomb: false, action: false }, t);
    t = run(room, t, STEP);
    room.disconnect(b.conn, t);
    const again = fakeConn();
    room.join(again.conn, "Bor", b.last("welcome")?.token ?? null, null, t);
    room.handle(again.conn, { type: "input", seq: 0, dir: null, bomb: true, action: false }, t);
    run(room, t, STEP * 2);
    expect(lastSnapshot(again).acks[1]).toBe(0);
    expect(lastSnapshot(again).round.bombs).toHaveLength(1);
  });

  it("keeps someone who joins mid-game waiting for the next one", () => {
    const { room } = twoReady();
    const c = fakeConn();
    room.join(c.conn, "Cene", null, null, 0);
    run(room, 0, 500);
    expect(c.all("start")).toHaveLength(0);
    expect(c.all("state")).toHaveLength(0);
    expect(c.last("lobby")?.seats.find((s) => s.name === "Cene")?.inGame).toBe(false);
  });

  it("goes back to the lobby after the final results, ready for another game", () => {
    const { room, a, b } = twoReady();
    let t = 0;
    while (a.last("lobby")?.playing !== false && t < 15 * 60_000) t = run(room, t, 5000);
    expect(a.last("lobby")?.playing).toBe(false);
    expect(a.last("lobby")?.seats.every((s) => !s.ready)).toBe(true);
    room.handle(a.conn, { type: "ready", ready: true }, t);
    room.handle(b.conn, { type: "ready", ready: true }, t);
    expect(a.all("start")).toHaveLength(2);
  });

  it("sends chat to everyone in the match, from the sender's player id", () => {
    const { room, a, b } = twoReady();
    const waiting = fakeConn();
    room.join(waiting.conn, "Cene", null, null, 0);
    room.handle(b.conn, { type: "chat", text: "your fault" }, 100);
    const lines = [{ from: 1, text: "your fault" }];
    expect(a.last("chat")?.lines).toEqual(lines);
    expect(b.last("chat")?.lines).toEqual(lines);
    expect(waiting.all("chat")).toHaveLength(0);
    room.handle(waiting.conn, { type: "chat", text: "let me in" }, 100);
    expect(a.all("chat")).toHaveLength(1);
  });

  it("ignores chat in the lobby", () => {
    const room = createRoom("abcdef", 0, () => 0);
    const a = fakeConn();
    room.join(a.conn, "Ana", null, null, 0);
    room.handle(a.conn, { type: "chat", text: "hello?" }, 0);
    expect(a.all("chat")).toHaveLength(0);
  });

  it("allows one chat message per second from each player", () => {
    const { room, a, b } = twoReady();
    room.handle(a.conn, { type: "chat", text: "one" }, 1000);
    room.handle(a.conn, { type: "chat", text: "too fast" }, 1999);
    room.handle(b.conn, { type: "chat", text: "mine" }, 1999);
    room.handle(a.conn, { type: "chat", text: "two" }, 2000);
    expect(a.all("chat").flatMap((m) => m.lines.map((l) => l.text))).toEqual(["one", "mine", "two"]);
  });

  it("replays the match's chat to a player who reconnects", () => {
    const { room, a, b } = twoReady();
    room.handle(a.conn, { type: "chat", text: "one" }, 0);
    room.handle(b.conn, { type: "chat", text: "two" }, 0);
    room.disconnect(b.conn, 100);
    const again = fakeConn();
    room.join(again.conn, "Bor", b.last("welcome")?.token ?? null, null, 200);
    expect(again.messages.map((m) => m.type).slice(0, 3)).toEqual(["welcome", "start", "chat"]);
    expect(again.last("chat")?.lines).toEqual([
      { from: 0, text: "one" },
      { from: 1, text: "two" },
    ]);
  });

  it("forgets the chat when the match ends", () => {
    const { room, a, b } = twoReady();
    room.handle(a.conn, { type: "chat", text: "gg" }, 0);
    let t = 0;
    while (a.last("lobby")?.playing !== false && t < 15 * 60_000) t = run(room, t, 5000);
    room.handle(a.conn, { type: "chat", text: "anyone?" }, t);
    expect(a.all("chat")).toHaveLength(1);
    room.handle(a.conn, { type: "ready", ready: true }, t);
    room.handle(b.conn, { type: "ready", ready: true }, t);
    room.disconnect(b.conn, t);
    const again = fakeConn();
    room.join(again.conn, "Bor", b.last("welcome")?.token ?? null, null, t);
    expect(again.all("start")).toHaveLength(1);
    expect(again.all("chat")).toHaveLength(0);
  });

  it("frees a lobby seat at once when a player leaves", () => {
    const room = createRoom("abcdef", 0);
    const a = fakeConn();
    const b = fakeConn();
    room.join(a.conn, "Ana", null, null, 0);
    room.join(b.conn, "Bor", null, null, 0);
    room.handle(b.conn, { type: "leave" }, 0);
    expect(a.last("lobby")?.seats.map((s) => s.name)).toEqual(["Ana"]);
  });

  it("keeps a player who leaves a running game in it, standing still", () => {
    const { room, a, b } = twoReady();
    room.handle(b.conn, { type: "leave" }, 0);
    expect(a.last("lobby")?.seats.find((s) => s.name === "Bor")?.connected).toBe(false);
    const before = a.all("state").length;
    run(room, 0, 200);
    expect(a.all("state").length).toBeGreaterThan(before);
  });

  it("tells the old connection when the same seat is opened somewhere else", () => {
    const room = createRoom("abcdef", 0);
    const first = fakeConn();
    room.join(first.conn, "Ana", null, null, 0);
    const second = fakeConn();
    room.join(second.conn, "Ana", first.last("welcome")?.token ?? null, null, 0);
    expect(first.last("error")?.code).toBe("replaced");
    expect(second.last("welcome")?.seatId).toBe(first.last("welcome")?.seatId);
  });

  it("tells everyone and closes when something goes wrong", () => {
    const { room, a, b } = twoReady();
    room.fail();
    expect(a.last("error")?.code).toBe("room-closed");
    expect(b.last("error")?.code).toBe("room-closed");
    expect(room.isClosed()).toBe(true);
  });

  it("turns players away once all seats are taken", () => {
    const room = createRoom("abcdef", 0);
    const conns = Array.from({ length: MAX_SEATS + 1 }, fakeConn);
    conns.forEach((c, i) => room.join(c.conn, `P${i}`, null, null, 0));
    expect(conns[MAX_SEATS - 1].last("welcome")).toBeDefined();
    expect(conns[MAX_SEATS].last("error")?.code).toBe("room-full");
  });

  it("closes after everybody has been gone for a while", () => {
    const room = createRoom("abcdef", 0);
    const a = fakeConn();
    room.join(a.conn, "Ana", null, null, 0);
    room.disconnect(a.conn, 0);
    run(room, 0, EMPTY_ROOM_MS - 1000);
    expect(room.isClosed()).toBe(false);
    run(room, EMPTY_ROOM_MS - 1000, 2000);
    expect(room.isClosed()).toBe(true);
  });

  it("shows the lobby and the game on a big screen, which takes no seat", () => {
    const room = createRoom("abcdef", 0, () => 0);
    const screen = fakeConn();
    room.watch(screen.conn);
    expect(screen.last("watching")?.room).toBe("abcdef");
    room.handle(screen.conn, { type: "bots", on: false }, 0);

    const a = fakeConn();
    const b = fakeConn();
    room.join(a.conn, "Ana", null, null, 0, true);
    room.join(b.conn, "Bor", null, null, 0, true);
    expect(screen.last("lobby")?.seats.map((s) => [s.name, s.controller])).toEqual([["Ana", true], ["Bor", true]]);
    room.handle(a.conn, { type: "ready", ready: true }, 0);
    room.handle(b.conn, { type: "ready", ready: true }, 0);

    expect(screen.last("start")?.you).toBeNull();
    expect(screen.last("start")?.players).toHaveLength(2);
    expect(b.last("start")?.you).toBe(1);
    run(room, 0, STEP * 2);
    // The phones only send inputs, so they get no game states.
    expect(screen.all("state").length).toBeGreaterThan(0);
    expect(a.all("state")).toHaveLength(0);
  });

  it("tells a phone when its player dies, once", () => {
    const room = createRoom("abcdef", 0, () => 0);
    const a = fakeConn();
    const b = fakeConn();
    room.join(a.conn, "Ana", null, null, 0, true);
    room.join(b.conn, "Bor", null, null, 0);
    room.handle(a.conn, { type: "bots", on: false }, 0);
    room.handle(a.conn, { type: "ready", ready: true }, 0);
    room.handle(b.conn, { type: "ready", ready: true }, 0);
    expect(a.all("player").map((m) => m.alive)).toEqual([true]);

    // Ana stands still on her own bomb until it goes off.
    let t = run(room, 0, (COUNTDOWN_TICKS + 1) * STEP);
    room.handle(a.conn, { type: "input", seq: 0, dir: null, bomb: true, action: false }, t);
    t = run(room, t, 4000);
    expect(lastSnapshot(b).round.players[0].alive).toBe(false);
    expect(a.all("player").map((m) => m.alive)).toEqual([true, false]);
  });

  it("stays open while only a big screen is in it", () => {
    const room = createRoom("abcdef", 0);
    const screen = fakeConn();
    room.watch(screen.conn);
    run(room, 0, EMPTY_ROOM_MS + 1000);
    expect(room.isClosed()).toBe(false);
    room.disconnect(screen.conn, EMPTY_ROOM_MS + 1000);
    run(room, EMPTY_ROOM_MS + 1000, EMPTY_ROOM_MS + 1000);
    expect(room.isClosed()).toBe(true);
  });
});
