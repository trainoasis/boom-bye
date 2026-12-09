// Online room settings, shared by the browser and the server.
import { MAX_PLAYERS } from "../game/constants.ts";

export const MIN_PLAYERS = 2;
// With bots switched on, bots join until the match has this many players.
export const FILL_WITH_BOTS_TO = 4;
export const MAX_SEATS = MAX_PLAYERS;
export const MAX_NAME_LENGTH = 16;
export const MAX_CHAT_LENGTH = 120;
// Each player may send one chat message per this long.
export const CHAT_COOLDOWN_MS = 1000;
