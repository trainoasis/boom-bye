import { describe, expect, it } from "vitest";
import { TICK_RATE } from "../game/constants.ts";
import { createMatch, stepMatch } from "../game/match.ts";
import type { Dir } from "../game/types.ts";
import { encodeSnapshot, type ClientMessage, type Snapshot } from "../net/protocol.ts";
import { createNetMatch } from "./netMatch.ts";

const STEP = 1000 / TICK_RATE;
const players = [
  { id: 0, name: "Ana", isBot: false },
  { id: 1, name: "Bor", isBot: false },
];

// A stand-in for the server and the network: the real game rules, with inputs reaching the
// server and snapshots reaching the browser `delay` ticks late each way.
const setup = (delay: number) => {
  const server = createMatch(players, 7);
  while (server.phase !== "playing") stepMatch(server, []);
  let tick = 0;
  let ack = -1;
  let dir: Dir | null = null;
  let toServer: { at: number; msg: Extract<ClientMessage, { type: "input" }> }[] = [];
  let toClient: { at: number; snapshot: Snapshot }[] = [];
  const client = createNetMatch(players, 0, (msg) => {
    if (msg.type === "input") toServer.push({ at: tick + delay, msg });
  });
  client.apply(encodeSnapshot(server, [ack, -1]));

  const shown = () => client.advance(0, () => ({ dir: null, bomb: false, action: false })).match.round.players[0];
  const tickOnce = (held: Dir | null) => {
    client.advance(STEP, () => ({ dir: held, bomb: false, action: false }));
    for (const { msg } of toServer.filter((m) => m.at <= tick)) {
      dir = msg.dir;
      ack = msg.seq;
    }
    toServer = toServer.filter((m) => m.at > tick);
    stepMatch(server, [{ dir, bomb: false, action: false }]);
    toClient.push({ at: tick + delay, snapshot: encodeSnapshot(server, [ack, -1]) });
    for (const { snapshot } of toClient.filter((m) => m.at <= tick)) client.apply(snapshot);
    toClient = toClient.filter((m) => m.at > tick);
    tick++;
  };
  return { server, client, shown, tickOnce };
};

describe("createNetMatch", () => {
  it("moves your own player at once, before the server has heard about the key", () => {
    const { server, shown, tickOnce } = setup(5);
    const start = server.round.players[0].x;
    tickOnce("right");
    expect(server.round.players[0].x).toBe(start);
    expect(shown().x).toBeGreaterThan(start);
  });

  it("ends up exactly where the server does, without stepping back on the way", () => {
    const { server, shown, tickOnce } = setup(4);
    const xs: number[] = [];
    for (let i = 0; i < 10; i++) {
      tickOnce("right");
      xs.push(shown().x);
    }
    for (let i = 0; i < 15; i++) {
      tickOnce(null);
      xs.push(shown().x);
    }
    expect(xs.every((x, i) => i === 0 || x >= xs[i - 1] - 1e-9)).toBe(true);
    expect(shown().x).toBeCloseTo(server.round.players[0].x, 5);
    expect(shown().y).toBeCloseTo(server.round.players[0].y, 5);
  });

  it("turns corners the same way the server does", () => {
    const { server, shown, tickOnce } = setup(3);
    for (let i = 0; i < 10; i++) tickOnce("right");
    for (let i = 0; i < 10; i++) tickOnce("down");
    for (let i = 0; i < 10; i++) tickOnce(null);
    expect(shown().x).toBeCloseTo(server.round.players[0].x, 5);
    expect(shown().y).toBeCloseTo(server.round.players[0].y, 5);
  });

  it("jumps to the server's position when it disagrees a lot", () => {
    const { server, shown, tickOnce } = setup(2);
    server.round.players[0].x = 5;
    for (let i = 0; i < 4; i++) tickOnce(null);
    expect(shown().x).toBe(5);
  });

  it("shows the server's word once your player is dead", () => {
    const { server, shown, tickOnce } = setup(2);
    Object.assign(server.round.players[0], { alive: false, deathTick: server.round.tick });
    for (let i = 0; i < 4; i++) tickOnce("right");
    expect(shown().alive).toBe(false);
    expect(shown().x).toBe(server.round.players[0].x);
  });
});
