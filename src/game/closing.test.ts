import { describe, expect, it } from "vitest";
import { closingOrder } from "./closing.ts";
import {
  ARENA_CLOSES_AFTER_SECONDS_2_PLAYERS,
  ARENA_CLOSES_AFTER_SECONDS_8_PLAYERS,
  CLOSING_INTERVAL_TICKS,
  closingStartTicks,
  ROUND_END_DELAY_TICKS,
  TICK_RATE,
} from "./constants.ts";
import { tileIndex } from "./grid.ts";
import { mapSize } from "./map.ts";
import { createRound, stepRound } from "./round.ts";
import { roundFromAscii } from "./testMap.ts";
import { Tile } from "./types.ts";

describe("closingOrder", () => {
  it.each([2, 8])("covers every inner non-pillar cell exactly once (%i players)", (players) => {
    const { width, height } = mapSize(players);
    const expected: number[] = [];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (!(x % 2 === 0 && y % 2 === 0)) expected.push(y * width + x);
      }
    }
    const order = closingOrder(width, height);
    expect(order).toHaveLength(expected.length);
    expect([...order].sort((a, b) => a - b)).toEqual(expected);
  });
});

describe("closingStartTicks", () => {
  it("closes sooner the more players there are", () => {
    expect(closingStartTicks(2)).toBe(ARENA_CLOSES_AFTER_SECONDS_2_PLAYERS * TICK_RATE);
    expect(closingStartTicks(8)).toBe(ARENA_CLOSES_AFTER_SECONDS_8_PLAYERS * TICK_RATE);
    const waits = [2, 3, 4, 5, 6, 7, 8].map(closingStartTicks);
    expect(waits.every((w, i) => i === 0 || w < waits[i - 1])).toBe(true);
  });

  it("sets the round's closing time from its player count", () => {
    expect(createRound(8, 1).closingStartTick).toBe(closingStartTicks(8));
  });
});

describe("closing arena", () => {
  it("turns the first cell into a wall, removing a bomb and killing a player on it", () => {
    const s = roundFromAscii(["#######", "#.....#", "#.#.#.#", "#.....#", "#######"], [{ x: 1, y: 1 }, { x: 5, y: 3 }]);
    s.tick = s.closingStartTick - 1;
    s.bombs.push({ x: 1, y: 1, ownerId: 1, range: 2, fuse: 50, passThrough: [], slide: null, slideTicks: 0, kickTick: null });
    stepRound(s, []);
    expect(s.tiles[tileIndex(s, 1, 1)]).toBe(Tile.Wall);
    expect(s.bombs).toHaveLength(0);
    expect(s.players[0].alive).toBe(false);
    expect(s.players[1].alive).toBe(true);
  });

  it("ends a round of players who never move", () => {
    const s = createRound(4, 3);
    const fullyClosed = s.closingStartTick + closingOrder(s.width, s.height).length * CLOSING_INTERVAL_TICKS;
    while (!s.over && s.tick < fullyClosed + ROUND_END_DELAY_TICKS) stepRound(s, []);
    expect(s.over).toBe(true);
  });
});
