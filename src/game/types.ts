export type Dir = "up" | "down" | "left" | "right";

export const DIRS: readonly Dir[] = ["up", "down", "left", "right"];

export const DIR_VECTORS: Record<Dir, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

export const Tile = { Floor: 0, Wall: 1, Block: 2 } as const;
export type Tile = (typeof Tile)[keyof typeof Tile];

// Powers raise a stat for the rest of the round. A special gives the player an action
// (the action key); a player holds one special at a time.
export type PowerKind = "bomb" | "fire" | "speed";
export type SpecialKind = "kick";
export type ItemKind = PowerKind | SpecialKind;

export interface PlayerInput {
  dir: Dir | null;
  bomb: boolean;
  // The action key: uses the special the player holds.
  action: boolean;
}

export interface RngState {
  seed: number;
}

export interface Point {
  x: number;
  y: number;
}

// x and y are in tiles; a whole number means the player stands on that tile's centre.
export interface RoundPlayer extends Point {
  id: number;
  facing: Dir;
  moving: boolean;
  alive: boolean;
  deathTick: number | null;
  maxBombs: number;
  range: number;
  speedLevel: number;
  special: SpecialKind | null;
}

export interface Bomb extends Point {
  ownerId: number;
  range: number;
  fuse: number;
  // Players standing on the bomb when it was placed may walk off it, but not back on.
  passThrough: number[];
  // A kicked bomb slides this way, one tile every KICK_TICKS_PER_TILE ticks.
  slide: Dir | null;
  // Ticks until it moves on to the next tile. While sliding, it is drawn on its way in from
  // the tile behind it.
  slideTicks: number;
  // The tick it was last kicked, or null.
  kickTick: number | null;
}

export interface BotMemory {
  goal: number | null;
  // Fixed per bot so searches break ties the same way every tick and the bot doesn't flip
  // between two equally good targets.
  dirOrder: Dir[];
  // Slower bots repeat their last direction until they think again.
  lastDir: Dir | null;
  thinkIn: number;
}

// Grids are flat arrays indexed by y * width + x.
export interface RoundState {
  width: number;
  height: number;
  tiles: Tile[];
  hiddenItems: (ItemKind | null)[];
  items: (ItemKind | null)[];
  flames: number[];
  bombs: Bomb[];
  players: RoundPlayer[];
  tick: number;
  // The tick the arena starts closing; depends on how many players the round started with.
  closingStartTick: number;
  endTick: number | null;
  over: boolean;
  rng: RngState;
  bots: Record<number, BotMemory>;
}

export interface Placing {
  id: number;
  place: number;
}
