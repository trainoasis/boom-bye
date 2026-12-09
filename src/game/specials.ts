import { KICK_TICKS_PER_TILE, SPECIAL_SHARES } from "./constants.ts";
import { bombAt, inBounds, playerTile, tileIndex } from "./grid.ts";
import { DIR_VECTORS, Tile, type ItemKind, type RoundPlayer, type RoundState, type SpecialKind } from "./types.ts";

export const SPECIAL_KINDS = Object.keys(SPECIAL_SHARES) as SpecialKind[];

export const isSpecial = (kind: ItemKind): kind is SpecialKind =>
  (SPECIAL_KINDS as readonly string[]).includes(kind);

// Kicks the bomb the player stands on, or else the one just ahead, the way the player faces.
const kick = (s: RoundState, p: RoundPlayer) => {
  const { x, y } = playerTile(p);
  const { dx, dy } = DIR_VECTORS[p.facing];
  const bomb = bombAt(s, x, y) ?? bombAt(s, x + dx, y + dy);
  if (!bomb) return;
  Object.assign(bomb, { slide: p.facing, slideTicks: 0, kickTick: s.tick });
};

// What the action key does for each special. A new special needs an entry here, a share in
// SPECIAL_SHARES, an item code in the protocol and an "item.<kind>" sprite in each theme.
const ACTIONS: Record<SpecialKind, (s: RoundState, p: RoundPlayer) => void> = {
  kick,
};

export const useSpecial = (s: RoundState, p: RoundPlayer) => {
  if (p.special) ACTIONS[p.special](s, p);
};

const overlapsTile = (p: RoundPlayer, x: number, y: number) =>
  Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1;

// A sliding bomb stops in front of a wall, block or player, keeping its fuse. Sliding into
// another bomb sets it off at once. Players still partly on the bomb's own tile (such as the
// kicker) don't stop it.
export const slideBombs = (s: RoundState) => {
  for (const b of s.bombs) {
    if (!b.slide) continue;
    if (b.slideTicks > 0 && --b.slideTicks > 0) continue;
    const { dx, dy } = DIR_VECTORS[b.slide];
    const x = b.x + dx;
    const y = b.y + dy;
    const open = inBounds(s, x, y) && s.tiles[tileIndex(s, x, y)] === Tile.Floor;
    if (open && bombAt(s, x, y)) {
      Object.assign(b, { slide: null, slideTicks: 0, fuse: 0 });
    } else if (!open || s.players.some((p) => p.alive && overlapsTile(p, x, y) && !overlapsTile(p, b.x, b.y))) {
      Object.assign(b, { slide: null, slideTicks: 0 });
    } else {
      Object.assign(b, { x, y, slideTicks: KICK_TICKS_PER_TILE, passThrough: [] });
    }
  }
};
