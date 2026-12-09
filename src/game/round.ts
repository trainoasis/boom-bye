import {
  BOMB_FUSE_TICKS,
  closingStartTicks,
  FLAME_TICKS,
  MAX_BOMBS,
  MAX_RANGE,
  MAX_SPEED_LEVEL,
  ROUND_END_DELAY_TICKS,
  START_BOMBS,
  START_RANGE,
} from "./constants.ts";
import { closingCellAt } from "./closing.ts";
import { blastCells, bombAt, cellPoint, playerCell, playerTile, tileIndex } from "./grid.ts";
import { generateMap } from "./map.ts";
import { movePlayer, speedPerTick } from "./movement.ts";
import { isSpecial, slideBombs, useSpecial } from "./specials.ts";
import {
  Tile,
  type Bomb,
  type ItemKind,
  type Placing,
  type PlayerInput,
  type Point,
  type RoundPlayer,
  type RoundState,
} from "./types.ts";

export const createRound = (playerCount: number, seed: number): RoundState => {
  const rng = { seed };
  const map = generateMap(playerCount, rng);
  const cells = map.width * map.height;
  return {
    width: map.width,
    height: map.height,
    tiles: map.tiles,
    hiddenItems: map.hiddenItems,
    items: new Array<ItemKind | null>(cells).fill(null),
    flames: new Array<number>(cells).fill(0),
    bombs: [],
    players: map.spawns.map((sp, id) => ({
      id,
      x: sp.x,
      y: sp.y,
      facing: "down",
      moving: false,
      alive: true,
      deathTick: null,
      maxBombs: START_BOMBS,
      range: START_RANGE,
      speedLevel: 0,
      special: null,
    })),
    tick: 0,
    closingStartTick: closingStartTicks(playerCount),
    endTick: null,
    over: false,
    rng,
    bots: {},
  };
};

export const activeBombs = (s: RoundState, playerId: number) =>
  s.bombs.filter((b) => b.ownerId === playerId).length;

const overlaps = (p: Point, x: number, y: number) =>
  Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1;

const applyItem = (p: RoundPlayer, kind: ItemKind) => {
  if (isSpecial(kind)) p.special = kind;
  if (kind === "bomb") p.maxBombs = Math.min(p.maxBombs + 1, MAX_BOMBS);
  if (kind === "fire") p.range = Math.min(p.range + 1, MAX_RANGE);
  if (kind === "speed") p.speedLevel = Math.min(p.speedLevel + 1, MAX_SPEED_LEVEL);
};

const placeBomb = (s: RoundState, p: RoundPlayer) => {
  const { x, y } = playerTile(p);
  if (bombAt(s, x, y) || activeBombs(s, p.id) >= p.maxBombs) return;
  s.bombs.push({
    x,
    y,
    ownerId: p.id,
    range: p.range,
    fuse: BOMB_FUSE_TICKS,
    passThrough: s.players.filter((o) => o.alive && overlaps(o, x, y)).map((o) => o.id),
    slide: null,
    slideTicks: 0,
    kickTick: null,
  });
};

// Bombs caught in a blast go off in the same tick. Blocks are removed only after every
// blast in the chain is done, so one block stops every line that reaches it this tick,
// and the item under it survives the blast that uncovered it.
const explode = (s: RoundState, triggered: Bomb[]) => {
  const queue = [...triggered];
  const blocksHit = new Set<number>();
  for (let i = 0; i < queue.length; i++) {
    const bomb = queue[i];
    const index = s.bombs.indexOf(bomb);
    if (index === -1) continue;
    s.bombs.splice(index, 1);
    for (const cell of blastCells(s, bomb.x, bomb.y, bomb.range)) {
      s.flames[cell] = FLAME_TICKS;
      s.items[cell] = null;
      if (s.tiles[cell] === Tile.Block) blocksHit.add(cell);
      const { x, y } = cellPoint(s, cell);
      const other = bombAt(s, x, y);
      if (other) queue.push(other);
    }
  }
  for (const cell of blocksHit) {
    s.tiles[cell] = Tile.Floor;
    s.items[cell] = s.hiddenItems[cell];
    s.hiddenItems[cell] = null;
  }
};

const closeCell = (s: RoundState, cell: number) => {
  s.tiles[cell] = Tile.Wall;
  s.items[cell] = null;
  s.hiddenItems[cell] = null;
  s.flames[cell] = 0;
  s.bombs = s.bombs.filter((b) => tileIndex(s, b.x, b.y) !== cell);
  for (const p of s.players) {
    if (p.alive && playerCell(s, p) === cell) {
      p.alive = false;
      p.deathTick = s.tick;
    }
  }
};

export const stepRound = (s: RoundState, inputs: ReadonlyArray<PlayerInput | undefined>) => {
  if (s.over) return;
  s.tick++;

  const closing = closingCellAt(s, s.tick);
  if (closing !== null) closeCell(s, closing);

  for (let i = 0; i < s.flames.length; i++) {
    if (s.flames[i] > 0) s.flames[i]--;
  }

  for (const p of s.players) {
    if (!p.alive) continue;
    const dir = inputs[p.id]?.dir ?? null;
    p.moving = false;
    if (dir) {
      p.facing = dir;
      p.moving = movePlayer(s, p, dir, speedPerTick(p)) > 0;
    }
    const cell = playerCell(s, p);
    const item = s.items[cell];
    // Bots can't use specials, so they leave them on the floor for the players.
    // (`s.bots` has an entry for every bot once it has had its first input.)
    if (item && !(isSpecial(item) && p.id in s.bots)) {
      applyItem(p, item);
      s.items[cell] = null;
    }
  }

  for (const p of s.players) {
    if (p.alive && inputs[p.id]?.bomb) placeBomb(s, p);
  }
  for (const p of s.players) {
    if (p.alive && inputs[p.id]?.action) useSpecial(s, p);
  }
  slideBombs(s);

  for (const b of s.bombs) {
    b.passThrough = b.passThrough.filter((id) => {
      const o = s.players[id];
      return o.alive && overlaps(o, b.x, b.y);
    });
    b.fuse--;
  }
  explode(
    s,
    s.bombs.filter((b) => b.fuse <= 0 || s.flames[tileIndex(s, b.x, b.y)] > 0),
  );

  for (const p of s.players) {
    if (p.alive && s.flames[playerCell(s, p)] > 0) {
      p.alive = false;
      p.deathTick = s.tick;
    }
  }

  const alive = s.players.filter((p) => p.alive).length;
  if (s.endTick === null && alive <= 1) s.endTick = s.tick;
  if (s.endTick !== null && s.tick - s.endTick >= ROUND_END_DELAY_TICKS) s.over = true;
};

// Last one standing is 1st. Players who die in the same tick share a place.
export const roundPlacings = (s: RoundState): Placing[] => {
  const outlived = (p: RoundPlayer) => (p.alive ? Infinity : (p.deathTick ?? 0));
  return s.players.map((p) => ({
    id: p.id,
    place: 1 + s.players.filter((o) => outlived(o) > outlived(p)).length,
  }));
};
