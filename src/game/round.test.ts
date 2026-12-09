import { describe, expect, it } from "vitest";
import { BOMB_FUSE_TICKS, FLAME_TICKS, ROUND_END_DELAY_TICKS } from "./constants.ts";
import { tileIndex } from "./grid.ts";
import { roundPlacings, stepRound } from "./round.ts";
import { roundFromAscii } from "./testMap.ts";
import { Tile, type PlayerInput, type RoundState } from "./types.ts";

const idle: PlayerInput = { dir: null, bomb: false, action: false };
const bomb: PlayerInput = { dir: null, bomb: true, action: false };

const run = (s: RoundState, ticks: number, inputs: PlayerInput[] = []) => {
  for (let i = 0; i < ticks; i++) stepRound(s, inputs);
};

const dropBomb = (s: RoundState, x: number, y: number, range = 2) => {
  s.bombs.push({ x, y, ownerId: 0, range, fuse: 1, passThrough: [], slide: null, slideTicks: 0, kickTick: null });
};

describe("stepRound", () => {
  it("sets a bomb off after its fuse", () => {
    const s = roundFromAscii(["#######", "#.....#", "#######"], [{ x: 1, y: 1 }, { x: 5, y: 1 }]);
    stepRound(s, [bomb]);
    run(s, BOMB_FUSE_TICKS - 2);
    expect(s.bombs).toHaveLength(1);
    stepRound(s, []);
    expect(s.bombs).toHaveLength(0);
  });

  it("stops a blast at walls and at the first block, keeping the item under it", () => {
    const s = roundFromAscii(["#########", "#..xx..##", "#########"], [{ x: 6, y: 1 }, { x: 5, y: 1 }]);
    s.hiddenItems[tileIndex(s, 3, 1)] = "fire";
    dropBomb(s, 1, 1, 5);
    stepRound(s, []);
    expect(s.flames[tileIndex(s, 2, 1)]).toBe(FLAME_TICKS);
    expect(s.flames[tileIndex(s, 3, 1)]).toBe(FLAME_TICKS);
    expect(s.flames[tileIndex(s, 4, 1)]).toBe(0);
    expect(s.tiles[tileIndex(s, 3, 1)]).toBe(Tile.Floor);
    expect(s.tiles[tileIndex(s, 4, 1)]).toBe(Tile.Block);
    expect(s.items[tileIndex(s, 3, 1)]).toBe("fire");
  });

  it("sets off a bomb caught in another blast in the same tick", () => {
    const s = roundFromAscii(["#########", "#.......#", "#########"], [{ x: 7, y: 1 }, { x: 7, y: 1 }]);
    dropBomb(s, 1, 1, 2);
    s.bombs.push({ x: 3, y: 1, ownerId: 1, range: 3, fuse: 60, passThrough: [], slide: null, slideTicks: 0, kickTick: null });
    stepRound(s, []);
    expect(s.bombs).toHaveLength(0);
    expect(s.flames[tileIndex(s, 6, 1)]).toBe(FLAME_TICKS);
  });

  it("kills a player in a blast and one who walks into fire", () => {
    const s = roundFromAscii(["#######", "#.....#", "#######"], [{ x: 2, y: 1 }, { x: 5, y: 1 }, { x: 1, y: 1 }]);
    dropBomb(s, 3, 1, 1);
    stepRound(s, []);
    expect(s.players[0].alive).toBe(false);
    expect(s.players[1].alive).toBe(true);
    run(s, 8, [idle, { dir: "left", bomb: false, action: false }]);
    expect(s.players[1].alive).toBe(false);
    expect(s.players[1].deathTick).toBeGreaterThan(s.players[0].deathTick ?? 0);
  });

  it("picks up an item and grows the blast", () => {
    const s = roundFromAscii(["#####", "#...#", "#####"], [{ x: 1, y: 1 }, { x: 3, y: 1 }]);
    s.items[tileIndex(s, 2, 1)] = "fire";
    run(s, 10, [{ dir: "right", bomb: false, action: false }]);
    expect(s.players[0].range).toBe(3);
    expect(s.items[tileIndex(s, 2, 1)]).toBeNull();
  });

  it("allows only as many bombs as the player carries", () => {
    const s = roundFromAscii(["#######", "#.....#", "#######"], [{ x: 1, y: 1 }, { x: 5, y: 1 }]);
    stepRound(s, [bomb]);
    run(s, 10, [{ dir: "right", bomb: false, action: false }]);
    stepRound(s, [bomb]);
    expect(s.bombs).toHaveLength(1);
  });

  it("ends a short while after only one player is left", () => {
    const s = roundFromAscii(["#######", "#.....#", "#######"], [{ x: 1, y: 1 }, { x: 5, y: 1 }]);
    dropBomb(s, 1, 1, 1);
    stepRound(s, []);
    expect(s.over).toBe(false);
    run(s, ROUND_END_DELAY_TICKS);
    expect(s.over).toBe(true);
  });
});

describe("roundPlacings", () => {
  it("ranks by who died last and shares a place for the same tick", () => {
    const s = roundFromAscii(["#####", "#...#", "#####"], [
      { x: 1, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 1 },
    ]);
    Object.assign(s.players[0], { alive: false, deathTick: 10 });
    Object.assign(s.players[1], { alive: false, deathTick: 50 });
    Object.assign(s.players[2], { alive: false, deathTick: 50 });
    expect(roundPlacings(s)).toEqual([
      { id: 0, place: 4 },
      { id: 1, place: 2 },
      { id: 2, place: 2 },
      { id: 3, place: 1 },
    ]);
  });
});
