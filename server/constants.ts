// Server settings: room timings and connection limits.
import { TICK_RATE } from "../src/game/constants.ts";

// A room steps at most this many ticks at once to catch up after a busy moment.
export const MAX_CATCH_UP_STEPS = 5;
// How long someone who lost their connection keeps their lobby seat.
export const LOBBY_GRACE_MS = 20_000;
// How long the final results show before the room goes back to the lobby.
export const PODIUM_MS = 15_000;
// A room with nobody connected closes after this long.
export const EMPTY_ROOM_MS = 60_000;
// A player's inputs wait in a short queue and one is used per tick. If more than this many are
// waiting (a burst after a network hiccup), two are used in one tick until it catches up.
export const MAX_INPUTS_BEHIND = 2;
export const MAX_QUEUED_INPUTS = 30;
// Browsers send an input every tick. If none arrive for this long (a hidden tab, a stalled
// connection), the player stops rather than walking on into whatever is ahead.
export const INPUT_TIMEOUT_TICKS = Math.round(TICK_RATE / 2);
// Chat sent during a match, replayed to anyone who reconnects. Older lines are dropped.
export const MAX_CHAT_LINES = 50;

export const MAX_ROOMS = 500;
// Big screens that may watch one room.
export const MAX_SCREENS = 4;
export const MAX_MESSAGE_BYTES = 2048;
export const HEARTBEAT_MS = 15_000;
// A slow connection skips game states while this much is still waiting to be sent.
export const MAX_BUFFERED_BYTES = 256 * 1024;
// Per connection: a burst of up to 120 messages, refilled at 60 a second.
export const RATE_BURST = 120;
export const RATE_PER_SECOND = 60;
