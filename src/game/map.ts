import {
  BLOCK_DENSITY,
  ITEM_CHANCE,
  ITEM_SHARES,
  LARGE_MAP,
  SMALL_MAP,
  SMALL_MAP_MAX_PLAYERS,
  SPECIAL_SHARES,
  SPECIALS_PER_MAP,
} from "./constants.ts";
import { nextRandom } from "./rng.ts";
import { Tile, type ItemKind, type Point, type RngState } from "./types.ts";

export const mapSize = (playerCount: number) =>
  playerCount <= SMALL_MAP_MAX_PLAYERS ? { ...SMALL_MAP } : { ...LARGE_MAP };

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

// Picks a key at random, each as likely as its share (the shares add up to 1).
const pickByShare = <K extends string>(rng: RngState, shares: Record<K, number>): K => {
  const kinds = Object.keys(shares) as K[];
  let r = nextRandom(rng);
  for (const kind of kinds) {
    r -= shares[kind];
    if (r < 0) return kind;
  }
  return kinds[kinds.length - 1];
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
        hiddenItems.push(nextRandom(rng) < ITEM_CHANCE ? pickByShare(rng, ITEM_SHARES) : null);
      }
    }
  }

  // Specials go under blocks that hide nothing else.
  for (let i = 0; i < SPECIALS_PER_MAP; i++) {
    const free = tiles.flatMap((t, cell) => (t === Tile.Block && hiddenItems[cell] === null ? [cell] : []));
    if (free.length === 0) break;
    hiddenItems[free[Math.floor(nextRandom(rng) * free.length)]] = pickByShare(rng, SPECIAL_SHARES);
  }
  return { width, height, tiles, hiddenItems, spawns };
};
