import { BLOCK_DENSITY, ITEM_CHANCE } from "./constants.ts";
import { nextRandom } from "./rng.ts";
import { Tile, type ItemKind, type Point, type RngState } from "./types.ts";

export const mapSize = (playerCount: number) =>
  playerCount <= 4 ? { width: 15, height: 13 } : { width: 19, height: 15 };

// Corners first, so 2-4 players always start as far apart as possible.
export const spawnPoints = (width: number, height: number): Point[] => {
  const right = width - 2;
  const bottom = height - 2;
  const midX = (width - 1) / 2;
  const midY = (height - 1) / 2;
  return [
    { x: 1, y: 1 },
    { x: right, y: bottom },
    { x: right, y: 1 },
    { x: 1, y: bottom },
    { x: midX, y: 1 },
    { x: midX, y: bottom },
    { x: 1, y: midY },
    { x: right, y: midY },
  ];
};

export const isPillar = (x: number, y: number) => x % 2 === 0 && y % 2 === 0;

const pickItem = (rng: RngState): ItemKind => {
  const r = nextRandom(rng);
  if (r < 0.4) return "bomb";
  if (r < 0.8) return "fire";
  return "speed";
};

export const generateMap = (playerCount: number, rng: RngState) => {
  const { width, height } = mapSize(playerCount);
  const spawns = spawnPoints(width, height).slice(0, playerCount);

  const clear = new Set<number>();
  for (const sp of spawns) {
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      clear.add((sp.y + dy) * width + sp.x + dx);
    }
  }

  const tiles: Tile[] = [];
  const hiddenItems: (ItemKind | null)[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const border = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      if (border || isPillar(x, y)) {
        tiles.push(Tile.Wall);
        hiddenItems.push(null);
      } else if (clear.has(y * width + x) || nextRandom(rng) >= BLOCK_DENSITY) {
        tiles.push(Tile.Floor);
        hiddenItems.push(null);
      } else {
        tiles.push(Tile.Block);
        hiddenItems.push(nextRandom(rng) < ITEM_CHANCE ? pickItem(rng) : null);
      }
    }
  }
  return { width, height, tiles, hiddenItems, spawns };
};
