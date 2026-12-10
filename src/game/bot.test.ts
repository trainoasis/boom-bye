import { describe, expect, it } from "vitest";
import { botInput } from "./bot.ts";
import { BOT_LEVELS, closingStartTicks, TICK_RATE } from "./constants.ts";
import { createRound, stepRound } from "./round.ts";
import { roundFromAscii } from "./testMap.ts";
import { Tile } from "./types.ts";

const runBots = (seed: number, players: number, seconds: number) => {
  const s = createRound(players, seed);
  for (let i = 0; i < seconds * TICK_RATE && !s.over; i++) {
    stepRound(s, s.players.map((p) => botInput(s, p)));
  }
  return s;
};

describe("botInput", () => {
  it("walks out of a bomb's reach", () => {
    const s = roundFromAscii(["#######", "#.....#", "#.#.#.#", "#######"], [{ x: 1, y: 1 }, { x: 5, y: 2 }]);
    s.bombs.push({ x: 1, y: 1, ownerId: 0, range: 2, fuse: 60, passThrough: [0], slide: null, slideTicks: 0, kickTick: null });
    for (let i = 0; i < 60; i++) stepRound(s, [botInput(s, s.players[0])]);
    expect(s.players[0].alive).toBe(true);
  });

  it.each([1, 2, 3, 4, 5])("survives its own first bombs and clears blocks (seed %i)", (seed) => {
    const start = createRound(4, seed);
    const blocksAtStart = start.tiles.filter((t) => t === Tile.Block).length;
    const s = runBots(seed, 4, 6);
    expect(s.players.filter((p) => p.alive).length).toBeGreaterThanOrEqual(3);
    expect(s.tiles.filter((t) => t === Tile.Block).length).toBeLessThan(blocksAtStart);
  });

  it("lives longer at a better level", () => {
    const lifeSeconds = BOT_LEVELS.map(() => 0);
    for (let seed = 1; seed <= 30; seed++) {
      const s = createRound(3, seed * 7919);
      const level = (id: number) => (id + seed) % BOT_LEVELS.length;
      let tick = 0;
      for (; tick < 240 * TICK_RATE && !s.over; tick++) {
        stepRound(s, s.players.map((p) => botInput(s, p, BOT_LEVELS[level(p.id)])));
      }
      for (const p of s.players) lifeSeconds[level(p.id)] += (p.deathTick ?? tick) / TICK_RATE;
    }
    expect(lifeSeconds[0]).toBeGreaterThan(lifeSeconds[1]);
    expect(lifeSeconds[1]).toBeGreaterThan(lifeSeconds[2]);
  });

  it("stays out of the closing arena's way until it runs out of room", () => {
    const closesAt = closingStartTicks(2);
    const s = runBots(11, 2, closesAt / TICK_RATE + 5);
    const crushed = s.players.filter(
      (p) => p.deathTick !== null && p.deathTick > closesAt && p.deathTick < closesAt + 5 * TICK_RATE,
    );
    expect(crushed).toHaveLength(0);
  });
});
