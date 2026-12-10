// Browser settings: controls, timings and how the game feels on screen.
import type { Dir } from "../game/types.ts";

// --- Controls

export const DIR_KEYS: Record<string, Dir> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};
export const BOMB_KEYS = ["Space"];
// Uses the special you hold (such as kick). The first key is the one the game shows.
export const ACTION_KEYS = ["KeyE"];

// A finger this close to the middle of the phone's d-pad (as a share of its width) means
// "stand still".
export const DEAD_ZONE = 0.12;
// How far the stick's knob can move from the middle, as a share of the pad's width. With the
// knob at 42% of the width (style.css), 0.29 stops it at the pad's edge.
export const STICK_TRAVEL = 0.29;

// --- Game loop

// After a pause (a hidden tab), the game catches up at most this much time.
export const MAX_CATCH_UP_MS = 250;

// --- Online games

export const PING_EVERY_MS = 2000;
// No answer to a ping for this long means the connection is dead, even if the browser
// hasn't noticed yet.
export const SILENCE_LIMIT_MS = 5_000;
export const RETRY_DELAYS_MS = [500, 1000, 2000, 4000, 8000];
// Inputs the server hasn't used yet are kept for replaying our own movement, up to this many.
export const MAX_KEPT_INPUTS = 120;
// When the server disagrees with where we drew our player, small differences slide away over
// about a tenth of a second; anything bigger than this jumps straight to the right place.
export const SNAP_TILES = 1;
export const CORRECTION_PER_SECOND = 12;
export const CHAT_SHOWN_LINES = 50;
// Added to the server's chat limit, so a message that arrives late after the previous one
// isn't dropped by the server.
export const CHAT_COOLDOWN_MARGIN_MS = 150;

// --- Side panel

export const HUD_REORDER_MS = 350;

// --- Players and effects

export const DEATH_SECONDS = 1.8;
export const TEAR_SECONDS = 1.1;
export const TEAR_EVERY_SECONDS = 0.05;
// Walk cycle steps per tile walked.
export const STEPS_PER_TILE = 1.5;
// Flying drops have a fake height (z) above the floor and fall back down under gravity.
export const GRAVITY = 9;
export const MAX_STAINS = 400;
// Blood stays fresh for a while, then dries up. Small drops vanish completely; the big splat
// where someone died fades to a faint mark that lasts until the round ends.
export const STAIN_FRESH_SECONDS = 3;
export const STAIN_FADE_SECONDS = 4;
export const SPLAT_MARK_ALPHA = 0.25;
// Tiles start flashing this many closing steps before the arena reaches them.
export const CLOSING_WARNING_STEPS = 4;

// --- Sound

export const VOLUME = 0.6;
export const HOVER_HUM_LEVEL = 0.04;
// How far left and right sounds can pan (1 is all the way).
export const PAN_WIDTH = 0.7;
// At most this many death wails play at once.
export const MAX_WAILS = 3;
// Tiles walked between step sounds.
export const STEP_TILES = 0.6;
// Standing still primes the first step to this share of STEP_TILES, so it comes soon after
// you start walking.
export const FIRST_STEP_PRIMED = 0.7;
