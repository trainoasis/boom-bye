import { describe, expect, it } from "vitest";
import { BOMB_FUSE_TICKS, KICK_TICKS_PER_TILE, SPECIALS_PER_MAP } from "./constants.ts";
import { tileIndex } from "./grid.ts";
import { generateMap } from "./map.ts";
import { stepRound } from "./round.ts";
import { isSpecial } from "./specials.ts";
import { roundFromAscii } from "./testMap.ts";
import type { Dir, PlayerInput, RoundState } from "./types.ts";

const idle: PlayerInput = { dir: null, bomb: false, action: false };
const kick: PlayerInput = { dir: null, bomb: false, action: true };

const run = (s: RoundState, ticks: number) => {
  for (let i = 0; i < ticks; i++) stepRound(s, [idle]);
};

const addBomb = (s: RoundState, x: number, y: number, fuse = BOMB_FUSE_TICKS) => {
  s.bombs.push({ x, y, ownerId: 1, range: 1, fuse, passThrough: [], slide: null, slideTicks: 0, kickTick: null });
  return s.bombs[s.bombs.length - 1];
};

// Player 0 at (1,1) holding a kick, facing right; player 1 parked out of the way.
const kicker = (row: string, facing: Dir = "right") => {
  const s = roundFromAscii(["#".repeat(row.length), row, "#".repeat(row.length)], [{ x: 1, y: 1 }, { x: 1, y: 1 }]);
  s.players[1].alive = false;
  Object.assign(s.players[0], { special: "kick", facing });
  return s;
};

describe("kick", () => {
  it("slides the bomb ahead until a wall, where it waits out its fuse", () => {
    const s = kicker("#.......#");
    const bomb = addBomb(s, 2, 1);
    stepRound(s, [kick]);
    run(s, 6 * KICK_TICKS_PER_TILE);
    expect(bomb).toMatchObject({ x: 7, y: 1, slide: null });
    expect(bomb.fuse).toBe(BOMB_FUSE_TICKS - 1 - 6 * KICK_TICKS_PER_TILE);
  });

  it("stops in front of a block", () => {
    const s = kicker("#....x..#");
    const bomb = addBomb(s, 2, 1);
    stepRound(s, [kick]);
    run(s, 6 * KICK_TICKS_PER_TILE);
    expect(bomb).toMatchObject({ x: 4, slide: null });
  });

  it("kicks the bomb the player stands on", () => {
    const s = kicker("#.....#");
    stepRound(s, [{ dir: null, bomb: true, action: false }]);
    stepRound(s, [kick]);
    run(s, 6 * KICK_TICKS_PER_TILE);
    expect(s.bombs[0]).toMatchObject({ x: 5, slide: null });
  });

  it("sets the bomb off at once when it hits another bomb", () => {
    const s = kicker("#.......#");
    addBomb(s, 2, 1);
    addBomb(s, 5, 1);
    stepRound(s, [kick]);
    run(s, 3 * KICK_TICKS_PER_TILE);
    expect(s.bombs).toHaveLength(0);
    expect(s.flames[tileIndex(s, 6, 1)]).toBeGreaterThan(0);
  });

  it("stops in front of a player", () => {
    const s = kicker("#.......#");
    s.players[1].alive = true;
    Object.assign(s.players[1], { x: 6, y: 1 });
    const bomb = addBomb(s, 2, 1);
    stepRound(s, [kick]);
    run(s, 6 * KICK_TICKS_PER_TILE);
    expect(bomb).toMatchObject({ x: 5, slide: null });
  });

  it("isn't stopped by the kicker standing partly past the bomb's tile", () => {
    const s = kicker("#.......#");
    stepRound(s, [{ dir: null, bomb: true, action: false }]);
    s.players[0].x = 1.3;
    stepRound(s, [kick]);
    run(s, 6 * KICK_TICKS_PER_TILE);
    expect(s.bombs[0]).toMatchObject({ x: 7, slide: null });
  });

  it("goes off when it slides into fire", () => {
    const s = kicker("#.......#");
    addBomb(s, 2, 1);
    s.flames[tileIndex(s, 4, 1)] = 1000;
    stepRound(s, [kick]);
    run(s, 2 * KICK_TICKS_PER_TILE);
    expect(s.bombs).toHaveLength(0);
  });

  it("does nothing without the kick", () => {
    const s = kicker("#.......#");
    s.players[0].special = null;
    const bomb = addBomb(s, 2, 1);
    stepRound(s, [kick]);
    run(s, 3 * KICK_TICKS_PER_TILE);
    expect(bomb).toMatchObject({ x: 2, slide: null });
  });

  it("is left on the floor by bots", () => {
    const s = kicker("#.....#");
    s.players[0].special = null;
    s.bots[0] = { goal: null, dirOrder: ["up", "down", "left", "right"], lastDir: null, thinkIn: 0 };
    s.items[tileIndex(s, 2, 1)] = "kick";
    for (let i = 0; i < 15; i++) stepRound(s, [{ dir: "right", bomb: false, action: false }]);
    expect(s.players[0].special).toBeNull();
    expect(s.items[tileIndex(s, 2, 1)]).toBe("kick");
  });

  it("is picked up from the floor", () => {
    const s = kicker("#.....#");
    s.players[0].special = null;
    s.items[tileIndex(s, 2, 1)] = "kick";
    for (let i = 0; i < 15; i++) stepRound(s, [{ dir: "right", bomb: false, action: false }]);
    expect(s.players[0].special).toBe("kick");
  });
});

describe("specials on the map", () => {
  it("hides a fixed number of specials under blocks", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const map = generateMap(4, { seed });
      const specials = map.hiddenItems.filter((item) => item !== null && isSpecial(item));
      expect(specials).toHaveLength(SPECIALS_PER_MAP);
    }
  });
});
