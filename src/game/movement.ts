import { BASE_SPEED, SPEED_STEP, TICK_RATE } from "./constants.ts";
import { bombAt, inBounds, tileIndex } from "./grid.ts";
import { DIR_VECTORS, Tile, type Dir, type RoundPlayer, type RoundState } from "./types.ts";

const EPS = 1e-6;

export const isAligned = (v: number) => Math.abs(v - Math.round(v)) < EPS;

export const speedPerTick = (p: RoundPlayer) =>
  (BASE_SPEED + SPEED_STEP * p.speedLevel) / TICK_RATE;

export const canEnter = (s: RoundState, p: RoundPlayer, x: number, y: number): boolean => {
  if (!inBounds(s, x, y) || s.tiles[tileIndex(s, x, y)] !== Tile.Floor) return false;
  const bomb = bombAt(s, x, y);
  return !bomb || bomb.passThrough.includes(p.id);
};

// Players move along the lines through tile centres, so at least one of x and y is always
// a whole number. Returns how far the player moved in this step.
const moveStep = (s: RoundState, p: RoundPlayer, dir: Dir, budget: number): number => {
  const { dx, dy } = DIR_VECTORS[dir];
  const along = dx !== 0 ? "x" : "y";
  const across = dx !== 0 ? "y" : "x";
  const sign = dx + dy;
  const open = (alongPos: number, acrossPos: number) =>
    along === "x" ? canEnter(s, p, alongPos, acrossPos) : canEnter(s, p, acrossPos, alongPos);

  if (!isAligned(p[across])) {
    // Turning between two lanes: slide onto the nearer one if the way ahead is open from there.
    const lane = Math.round(p[across]);
    if (!open(Math.round(p[along]) + sign, lane)) return 0;
    const gap = Math.abs(lane - p[across]);
    const step = Math.min(budget, gap);
    p[across] = step === gap ? lane : p[across] + Math.sign(lane - p[across]) * step;
    return step;
  }

  p[across] = Math.round(p[across]);
  let target: number;
  if (isAligned(p[along])) {
    p[along] = Math.round(p[along]);
    if (!open(p[along] + sign, p[across])) return 0;
    target = p[along] + sign;
  } else {
    // Normally already checked when the player left the last centre, but the arena can
    // close on the tile while they are on their way.
    target = sign > 0 ? Math.ceil(p[along]) : Math.floor(p[along]);
    if (!open(target, p[across])) return 0;
  }
  const gap = Math.abs(target - p[along]);
  const step = Math.min(budget, gap);
  p[along] = step === gap ? target : p[along] + sign * step;
  return step;
};

export const movePlayer = (s: RoundState, p: RoundPlayer, dir: Dir, distance: number): number => {
  let moved = 0;
  for (let i = 0; i < 4 && distance - moved > EPS; i++) {
    const step = moveStep(s, p, dir, distance - moved);
    if (step <= 0) break;
    moved += step;
  }
  return moved;
};
