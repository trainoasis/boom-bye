import { upcomingClosings } from "./closing.ts";
import {
  BOMB_FUSE_TICKS,
  BOT_BLOCK_VALUE,
  BOT_BOMB_SPOT_CANDIDATES,
  BOT_CLOSING_LOOKAHEAD_TICKS,
  BOT_ENEMY_VALUE,
  BOT_ITEM_SEARCH_STEPS,
  BOT_LEVELS,
  FLAME_TICKS,
  type BotLevel,
} from "./constants.ts";
import { blastCells, bombAt, cellPoint, playerCell, tileIndex } from "./grid.ts";
import { canEnter, isAligned, speedPerTick } from "./movement.ts";
import { shuffled } from "./rng.ts";
import { activeBombs } from "./round.ts";
import { isSpecial } from "./specials.ts";
import {
  DIR_VECTORS,
  DIRS,
  Tile,
  type BotMemory,
  type Dir,
  type PlayerInput,
  type RoundPlayer,
  type RoundState,
} from "./types.ts";

const IDLE: PlayerInput = { dir: null, bomb: false, action: false };

interface Blast {
  x: number;
  y: number;
  range: number;
  at: number;
}

// For each cell: how many ticks until a blast or the closing arena reaches it (Infinity if
// nothing is coming soon).
// A bomb caught in another bomb's blast goes off with it, so chains are followed through.
const dangerMap = (s: RoundState, extra?: Blast): number[] => {
  const blasts: Blast[] = s.bombs.map((b) => ({ x: b.x, y: b.y, range: b.range, at: b.fuse }));
  if (extra) blasts.push(extra);
  const cellsOf = blasts.map((b) => blastCells(s, b.x, b.y, b.range));
  const blastAtCell = new Map(blasts.map((b, i) => [tileIndex(s, b.x, b.y), i]));

  let changed = true;
  while (changed) {
    changed = false;
    blasts.forEach((a, i) => {
      for (const cell of cellsOf[i]) {
        const j = blastAtCell.get(cell);
        if (j !== undefined && blasts[j].at > a.at) {
          blasts[j].at = a.at;
          changed = true;
        }
      }
    });
  }

  const danger = new Array<number>(s.width * s.height).fill(Infinity);
  blasts.forEach((b, i) => {
    for (const cell of cellsOf[i]) danger[cell] = Math.min(danger[cell], b.at);
  });
  for (const [cell, inTicks] of upcomingClosings(s, BOT_CLOSING_LOOKAHEAD_TICKS)) {
    danger[cell] = Math.min(danger[cell], inTicks);
  }
  return danger;
};

interface Reach {
  order: number[];
  dist: number[];
  firstStep: number[];
}

// Breadth-first search from `start`. A cell is skipped if fire is still on it when the bot
// would step in, or if a blast would reach it while the bot is passing through.
const explore = (
  s: RoundState,
  me: RoundPlayer,
  dirs: Dir[],
  start: number,
  danger: number[],
  safeOnly: boolean,
  safety: number,
): Reach => {
  const ticksPerTile = 1 / speedPerTick(me);
  const dist = new Array<number>(s.width * s.height).fill(-1);
  const firstStep = new Array<number>(s.width * s.height).fill(-1);
  const order = [start];
  dist[start] = 0;

  for (let i = 0; i < order.length; i++) {
    const cell = order[i];
    const { x, y } = cellPoint(s, cell);
    const enter = dist[cell] * ticksPerTile;
    const leave = enter + 2 * ticksPerTile;
    for (const dir of dirs) {
      const nx = x + DIR_VECTORS[dir].dx;
      const ny = y + DIR_VECTORS[dir].dy;
      const next = tileIndex(s, nx, ny);
      if (dist[next] !== -1 || !canEnter(s, me, nx, ny)) continue;
      if (s.flames[next] > enter) continue;
      const boom = danger[next];
      if (safeOnly && boom !== Infinity) continue;
      if (boom <= leave + safety && boom + FLAME_TICKS >= enter - safety) continue;
      dist[next] = dist[cell] + 1;
      firstStep[next] = cell === start ? next : firstStep[cell];
      order.push(next);
    }
  }
  return { order, dist, firstStep };
};

const enemiesOf = (s: RoundState, me: RoundPlayer) =>
  s.players.filter((o) => o.alive && o.id !== me.id);

const bombValue = (s: RoundState, me: RoundPlayer, cell: number, danger: number[]) => {
  const { x, y } = cellPoint(s, cell);
  const enemyCells = new Set(enemiesOf(s, me).map((o) => playerCell(s, o)));
  let value = 0;
  for (const c of blastCells(s, x, y, me.range)) {
    if (s.tiles[c] === Tile.Block && danger[c] === Infinity) value += BOT_BLOCK_VALUE;
    if (enemyCells.has(c)) value += BOT_ENEMY_VALUE;
  }
  return value;
};

const canEscapeFrom = (s: RoundState, me: RoundPlayer, dirs: Dir[], cell: number, safety: number) => {
  const { x, y } = cellPoint(s, cell);
  const danger = dangerMap(s, { x, y, range: me.range, at: BOMB_FUSE_TICKS });
  return explore(s, me, dirs, cell, danger, false, safety).order.some((c) => danger[c] === Infinity);
};

const dirBetween = (s: RoundState, from: number, to: number): Dir | null => {
  const a = cellPoint(s, from);
  const b = cellPoint(s, to);
  if (b.x > a.x) return "right";
  if (b.x < a.x) return "left";
  if (b.y > a.y) return "down";
  if (b.y < a.y) return "up";
  return null;
};

const towardCentre = (me: RoundPlayer): Dir | null => {
  if (!isAligned(me.x)) return me.x < Math.round(me.x) ? "right" : "left";
  if (!isAligned(me.y)) return me.y < Math.round(me.y) ? "down" : "up";
  return null;
};

const stepToward = (s: RoundState, me: RoundPlayer, start: number, reach: Reach, goal: number) =>
  goal === start ? towardCentre(me) : dirBetween(s, start, reach.firstStep[goal]);

export const botInput = (s: RoundState, me: RoundPlayer, level: BotLevel = BOT_LEVELS[0]): PlayerInput => {
  if (!me.alive) return IDLE;
  const memory: BotMemory = (s.bots[me.id] ??= {
    goal: null,
    dirOrder: shuffled(DIRS, s.rng),
    lastDir: null,
    thinkIn: 0,
  });
  if (memory.thinkIn > 0) {
    memory.thinkIn--;
    return { dir: memory.lastDir, bomb: false, action: false };
  }
  const input = decide(s, me, memory, level.safetyTicks);
  memory.lastDir = input.dir;
  memory.thinkIn = level.reactionTicks - 1;
  return input;
};

const decide = (s: RoundState, me: RoundPlayer, memory: BotMemory, safety: number): PlayerInput => {
  const dirs = memory.dirOrder;
  const start = playerCell(s, me);
  const danger = dangerMap(s);

  if (danger[start] !== Infinity || s.flames[start] > 0) {
    const reach = explore(s, me, dirs, start, danger, false, safety);
    const isRefuge = (c: number) => reach.dist[c] !== -1 && danger[c] === Infinity;
    if (memory.goal === null || !isRefuge(memory.goal)) {
      memory.goal = reach.order.find(isRefuge) ?? null;
    }
    return {
      dir: memory.goal === null ? null : stepToward(s, me, start, reach, memory.goal),
      bomb: false,
      action: false,
    };
  }

  const { x, y } = cellPoint(s, start);
  const hasBomb = activeBombs(s, me.id) < me.maxBombs;
  const isBombSpot = (cell: number) =>
    hasBomb && bombValue(s, me, cell, danger) > 0 && canEscapeFrom(s, me, dirs, cell, safety);

  if (hasBomb && !bombAt(s, x, y) && isBombSpot(start)) {
    memory.goal = null;
    return { dir: null, bomb: true, action: false };
  }

  const reach = explore(s, me, dirs, start, danger, true, safety);
  const reachable = (cell: number) => reach.dist[cell] !== -1;
  // Bots can't use specials, so they leave them for the players.
  const isItem = (cell: number) => {
    const item = s.items[cell];
    return item !== null && !isSpecial(item) && reach.dist[cell] <= BOT_ITEM_SEARCH_STEPS;
  };

  const goal = memory.goal;
  if (goal === null || !reachable(goal) || !(isItem(goal) || isBombSpot(goal))) {
    memory.goal =
      reach.order.find(isItem) ??
      reach.order.slice(0, BOT_BOMB_SPOT_CANDIDATES).find(isBombSpot) ??
      null;
  }

  if (memory.goal !== null) {
    return { dir: stepToward(s, me, start, reach, memory.goal), bomb: false, action: false };
  }

  // Nothing to do nearby: close in on the nearest enemy.
  const enemies = enemiesOf(s, me).map((o) => cellPoint(s, playerCell(s, o)));
  if (enemies.length === 0) return { dir: towardCentre(me), bomb: false, action: false };
  const distanceToEnemy = (cell: number) => {
    const p = cellPoint(s, cell);
    return Math.min(...enemies.map((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y)));
  };
  const target = reach.order.reduce((best, c) =>
    distanceToEnemy(c) < distanceToEnemy(best) ? c : best,
  );
  return { dir: stepToward(s, me, start, reach, target), bomb: false, action: false };
};
