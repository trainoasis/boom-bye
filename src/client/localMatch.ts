import { TICK_RATE } from "../game/constants.ts";
import { createMatch, stepMatch, type MatchPlayer, type MatchState } from "../game/match.ts";
import { shuffled } from "../game/rng.ts";
import type { PlayerInput, Point } from "../game/types.ts";

const STEP_MS = 1000 / TICK_RATE;
const MAX_CATCH_UP_MS = 250;
const BOT_NAMES = ["Brko", "Smrko", "Dušan", "Kmet", "YOLO", "Fani", "Koza", "Gripa"];

// What the screen needs each frame. `prev` holds player positions one tick back, so
// movement can be drawn smoothly between ticks (`alpha` is how far between them we are).
export interface MatchView {
  match: MatchState;
  prev: Point[] | null;
  alpha: number;
  localId: number;
}

export interface MatchSession {
  advance: (elapsedMs: number, readInput: () => PlayerInput) => MatchView;
}

// There are more names than bot seats, so each match draws a fresh mix.
const pickBotNames = (count: number, playerName: string) =>
  shuffled(BOT_NAMES, { seed: Math.floor(Math.random() * 2 ** 31) })
    .filter((botName) => botName.toLowerCase() !== playerName.toLowerCase())
    .slice(0, count);

export const createLocalMatch = (name: string, botCount: number): MatchSession => {
  const players: MatchPlayer[] = [
    { id: 0, name, isBot: false },
    ...pickBotNames(botCount, name).map((botName, i) => ({ id: i + 1, name: botName, isBot: true })),
  ];
  const match = createMatch(players, Math.floor(Math.random() * 2 ** 31));
  let pending = 0;
  let prev: Point[] | null = null;

  return {
    advance: (elapsedMs, readInput) => {
      pending += Math.min(elapsedMs, MAX_CATCH_UP_MS);
      while (pending >= STEP_MS) {
        pending -= STEP_MS;
        const round = match.round;
        prev = round.players.map((p) => ({ x: p.x, y: p.y }));
        stepMatch(match, [readInput()]);
        if (match.round !== round) prev = null;
      }
      return { match, prev, alpha: pending / STEP_MS, localId: 0 };
    },
  };
};
