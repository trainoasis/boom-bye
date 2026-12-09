import { describe, expect, it } from "vitest";
import { createMatch, stepMatch, type MatchState } from "../game/match.ts";
import { applySnapshot, encodeSnapshot, parseClientMessage } from "./protocol.ts";

const players = [
  { id: 0, name: "Ana", isBot: true },
  { id: 1, name: "Bor", isBot: true },
];

describe("parseClientMessage", () => {
  it.each([
    ["not json", "{"],
    ["unknown type", JSON.stringify({ type: "teleport" })],
    ["bad room code", JSON.stringify({ type: "join", room: "../../x", name: "Ana", token: null })],
    ["empty name", JSON.stringify({ type: "create", name: "   " })],
    ["bad direction", JSON.stringify({ type: "input", seq: 1, dir: "diagonal", bomb: false })],
    ["input without a whole-number seq", JSON.stringify({ type: "input", seq: 1.5, dir: null, bomb: false })],
    ["input with a negative seq", JSON.stringify({ type: "input", seq: -1, dir: null, bomb: false })],
    ["input without a bomb flag", JSON.stringify({ type: "input", seq: 1, dir: "up" })],
    ["ready that isn't true or false", JSON.stringify({ type: "ready", ready: "yes" })],
    ["bots switch that isn't true or false", JSON.stringify({ type: "bots", on: 1 })],
    ["screen with a bad room code", JSON.stringify({ type: "screen", room: "ABC123" })],
    ["action that isn't true or false", JSON.stringify({ type: "input", seq: 1, dir: null, bomb: false, action: "yes" })],
    ["empty chat", JSON.stringify({ type: "chat", text: " \n\t " })],
    ["chat that isn't text", JSON.stringify({ type: "chat", text: 42 })],
  ])("drops %s", (_, raw) => {
    expect(parseClientMessage(raw)).toBeNull();
  });

  it("cleans names: no control characters, trimmed, at most 16 characters", () => {
    const msg = parseClientMessage(JSON.stringify({ type: "create", name: "  Du\u0007šan the very long name  " }));
    expect(msg).toEqual({ type: "create", name: "Dušan the very l", vote: null });
  });

  it("reads an input without an action (an older page) as no action", () => {
    const msg = parseClientMessage(JSON.stringify({ type: "input", seq: 3, dir: "up", bomb: true }));
    expect(msg).toEqual({ type: "input", seq: 3, dir: "up", bomb: true, action: false });
  });

  it("cleans chat: no control characters, trimmed, at most 120 characters", () => {
    const long = "ha".repeat(100);
    expect(parseClientMessage(JSON.stringify({ type: "chat", text: "  a\u0000\nb  " }))).toEqual({ type: "chat", text: "ab" });
    expect(parseClientMessage(JSON.stringify({ type: "chat", text: long }))).toEqual({ type: "chat", text: long.slice(0, 120) });
  });

  it("ignores a vote for a theme that doesn't exist and a malformed token", () => {
    const msg = parseClientMessage(
      JSON.stringify({ type: "join", room: "abc123", name: "Ana", token: "nope", vote: "disco" }),
    );
    expect(msg).toEqual({ type: "join", room: "abc123", name: "Ana", token: null, vote: null, controller: false });
  });
});

describe("snapshots", () => {
  const playUntil = (m: MatchState, done: () => boolean) => {
    for (let i = 0; i < 20_000 && !done(); i++) stepMatch(m, []);
  };

  it("rebuild what the screen needs, without the items still hidden under blocks", () => {
    const m = createMatch(players, 3);
    playUntil(m, () => m.round.tick > 200);
    const copy = applySnapshot(null, JSON.parse(JSON.stringify(encodeSnapshot(m))), players);
    expect(copy.round.tiles).toEqual(m.round.tiles);
    expect(copy.round.items).toEqual(m.round.items);
    expect(copy.round.flames).toEqual(m.round.flames);
    expect(copy.round.bombs.map((b) => [b.x, b.y])).toEqual(m.round.bombs.map((b) => [b.x, b.y]));
    m.round.items[0] = "kick";
    m.round.bombs.push({ x: 1, y: 1, ownerId: 0, range: 2, fuse: 9, passThrough: [], slide: "left", slideTicks: 2, kickTick: 7 });
    const kicked = applySnapshot(null, JSON.parse(JSON.stringify(encodeSnapshot(m))), players);
    expect(kicked.round.items[0]).toBe("kick");
    expect(kicked.round.bombs.at(-1)).toEqual(m.round.bombs.at(-1));
    expect(copy.round.players.map((p) => p.alive)).toEqual(m.round.players.map((p) => p.alive));
    expect(copy.round.hiddenItems.every((item) => item === null)).toBe(true);
    expect(copy.scores).toEqual(m.scores);
  });

  it("keep one round object for the whole round and make a new one for the next round", () => {
    const m = createMatch(players, 4);
    const view = applySnapshot(null, encodeSnapshot(m), players);
    const firstRound = view.round;
    stepMatch(m, []);
    applySnapshot(view, encodeSnapshot(m), players);
    expect(view.round).toBe(firstRound);
    playUntil(m, () => m.roundNumber === 2);
    applySnapshot(view, encodeSnapshot(m), players);
    expect(view.round).not.toBe(firstRound);
  });
});
