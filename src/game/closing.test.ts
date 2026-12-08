import { describe, expect, it } from "vitest";
import { closingOrder } from "./closing";
import { CLOSING_INTERVAL_TICKS, CLOSING_START_TICKS, ROUND_END_DELAY_TICKS } from "./constants";
import { tileIndex } from "./grid";
import { mapSize } from "./map";
import { createRound, stepRound } from "./round";
import { roundFromAscii } from "./testMap";
import { Tile } from "./types";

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

describe("closing arena", () => {
  it("turns the first cell into a wall, removing a bomb and killing a player on it", () => {
    const s = roundFromAscii(["#######", "#.....#", "#.#.#.#", "#.....#", "#######"], [{ x: 1, y: 1 }, { x: 5, y: 3 }]);
    s.tick = CLOSING_START_TICKS - 1;
    s.bombs.push({ x: 1, y: 1, ownerId: 1, range: 2, fuse: 50, passThrough: [] });
    stepRound(s, []);
    expect(s.tiles[tileIndex(s, 1, 1)]).toBe(Tile.Wall);
    expect(s.bombs).toHaveLength(0);
    expect(s.players[0].alive).toBe(false);
    expect(s.players[1].alive).toBe(true);
  });

  it("ends a round of players who never move", () => {
    const s = createRound(4, 3);
    const fullyClosed = CLOSING_START_TICKS + closingOrder(s.width, s.height).length * CLOSING_INTERVAL_TICKS;
    while (!s.over && s.tick < fullyClosed + ROUND_END_DELAY_TICKS) stepRound(s, []);
    expect(s.over).toBe(true);
  });
});
