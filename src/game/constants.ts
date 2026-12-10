import type { SpecialKind } from "./types.ts";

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

// Specials: this many are hidden under blocks on every map, and how they are split between
// the kinds. Kicked bombs slide this fast.
export const SPECIALS_PER_MAP = 1;
export const SPECIAL_SHARES: Record<SpecialKind, number> = { kick: 1 };
export const KICK_TILES_PER_SECOND = 10;
export const KICK_TICKS_PER_TILE = Math.max(1, Math.round(TICK_RATE / KICK_TILES_PER_SECOND));

// Up to this many players play on the small map; more get the large one.
export const SMALL_MAP_MAX_PLAYERS = 4;
export const SMALL_MAP = { width: 15, height: 13 };
export const LARGE_MAP = { width: 19, height: 15 };

export const BLOCK_DENSITY = 0.7;
// Share of blocks that hide an item.
export const ITEM_CHANCE = 0.3;
// How the hidden items are split between the kinds. The shares add up to 1.
export const ITEM_SHARES = { bomb: 0.4, fire: 0.4, speed: 0.2 } as const;

// Bots take these levels in turn: the first bot is good, the second medium, the third weak,
// the fourth good again, and so on. A bot makes a new decision once every `reactionTicks`
// ticks and keeps doing the same thing in between. It keeps `safetyTicks` between itself
// and a blast.
export interface BotLevel {
  reactionTicks: number;
  safetyTicks: number;
}
export const BOT_LEVELS: readonly BotLevel[] = [
  { reactionTicks: 1, safetyTicks: 4 },
  { reactionTicks: 4, safetyTicks: 1 },
  { reactionTicks: 6, safetyTicks: 0 },
];
// Bots watch for the closing arena this far ahead.
export const BOT_CLOSING_LOOKAHEAD_TICKS = BOMB_FUSE_TICKS;
// Bots walk to an item only if it is at most this many tiles away.
export const BOT_ITEM_SEARCH_STEPS = 8;
// How many of the nearest cells a bot checks as a place to drop a bomb.
export const BOT_BOMB_SPOT_CANDIDATES = 30;
// How much a bot wants a bomb spot: per block it would break and per enemy it would hit.
export const BOT_BLOCK_VALUE = 1;
export const BOT_ENEMY_VALUE = 3;
