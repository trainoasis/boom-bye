import { describe, expect, it } from "vitest";
import { generateMap, mapSize } from "./map.ts";
import { Tile } from "./types.ts";

describe("generateMap", () => {
  it.each([
    { players: 2, width: 15, height: 13 },
    { players: 4, width: 15, height: 13 },
    { players: 5, width: 19, height: 15 },
    { players: 8, width: 19, height: 15 },
  ])("uses a $width x $height map for $players players", ({ players, width, height }) => {
    expect(mapSize(players)).toEqual({ width, height });
  });

  it.each([2, 4, 5, 8])("keeps the border and every second-tile pillar solid (%i players)", (players) => {
    const map = generateMap(players, { seed: 42 });
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const border = x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1;
        if (border || (x % 2 === 0 && y % 2 === 0)) {
          expect(map.tiles[y * map.width + x]).toBe(Tile.Wall);
        }
      }
    }
  });

  it.each([2, 3, 4, 5, 6, 7, 8])("gives %i players distinct spawns with an open L around them", (players) => {
    const map = generateMap(players, { seed: 7 });
    const at = (x: number, y: number) => map.tiles[y * map.width + x];
    expect(new Set(map.spawns.map((s) => `${s.x},${s.y}`)).size).toBe(players);
    for (const s of map.spawns) {
      expect(at(s.x, s.y)).toBe(Tile.Floor);
      const openNeighbours = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].filter(([dx, dy]) => at(s.x + dx, s.y + dy) === Tile.Floor);
      expect(openNeighbours.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("is the same for the same seed and different for another seed", () => {
    expect(generateMap(4, { seed: 1 }).tiles).toEqual(generateMap(4, { seed: 1 }).tiles);
    expect(generateMap(4, { seed: 1 }).tiles).not.toEqual(generateMap(4, { seed: 2 }).tiles);
  });
});
