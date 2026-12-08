// How long a round runs before walls start filling the arena. More players means a shorter
// wait: from the 2-player time down to the 8-player time, in equal steps.
export const ARENA_CLOSES_AFTER_SECONDS_2_PLAYERS = 90;
export const ARENA_CLOSES_AFTER_SECONDS_8_PLAYERS = 60;
// How long the results stay on screen between rounds.
export const ROUND_RESULTS_SECONDS = 7;
// The countdown before every round (3 shows 3-2-1, then GO).
export const COUNTDOWN_SECONDS = 3;
// Extra points for winning a round, on top of one point per player you outlast.
export const WINNER_BONUS_POINTS = 1;

export const TICK_RATE = 30;

const seconds = (s: number) => Math.round(s * TICK_RATE);

export const BOMB_FUSE_TICKS = seconds(2.5);
export const FLAME_TICKS = seconds(0.5);
export const ROUND_END_DELAY_TICKS = seconds(2);
export const closingStartTicks = (playerCount: number) => {
  const share = Math.min(Math.max((playerCount - 2) / 6, 0), 1);
  const wait = ARENA_CLOSES_AFTER_SECONDS_2_PLAYERS + (ARENA_CLOSES_AFTER_SECONDS_8_PLAYERS - ARENA_CLOSES_AFTER_SECONDS_2_PLAYERS) * share;
  return seconds(wait);
};
// Once closing starts, one tile turns into a wall per interval, from the outside in.
export const CLOSING_INTERVAL_TICKS = seconds(0.2);
export const CLOSING_BANNER_TICKS = seconds(1.5);

export const COUNTDOWN_TICKS = seconds(COUNTDOWN_SECONDS);
export const ROUND_RESULTS_TICKS = seconds(ROUND_RESULTS_SECONDS);
export const GO_BANNER_TICKS = seconds(0.8);

export const ROUNDS_PER_MATCH = 3;
export const MAX_PLAYERS = 8;

export const START_BOMBS = 1;
export const START_RANGE = 2;
export const MAX_BOMBS = 8;
export const MAX_RANGE = 8;

// Tiles per second.
export const BASE_SPEED = 3.5;
export const SPEED_STEP = 0.6;
export const MAX_SPEED_LEVEL = 4;

export const BLOCK_DENSITY = 0.7;
export const ITEM_CHANCE = 0.3;
