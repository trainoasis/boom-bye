import { TICK_RATE } from "../game/constants.ts";
import { createMatch, stepMatch, type MatchPlayer, type MatchState } from "../game/match.ts";
import { pickBotNames } from "../game/botNames.ts";
import type { PlayerInput, Point } from "../game/types.ts";
import { MAX_CATCH_UP_MS } from "./constants.ts";

const STEP_MS = 1000 / TICK_RATE;

// What the screen needs each frame. `prev` holds player positions one tick back, so
// movement can be drawn smoothly between ticks (`alpha` is how far between them we are).
export interface MatchView {
  match: MatchState;
  prev: Point[] | null;
  alpha: number;
  // Null on a big screen, which has no player of its own.
  localId: number | null;
}

export interface MatchSession {
  advance: (elapsedMs: number, readInput: () => PlayerInput) => MatchView;
}

export const createLocalMatch = (name: string, botCount: number): MatchSession => {
  const players: MatchPlayer[] = [
    { id: 0, name, isBot: false },
    ...pickBotNames(botCount, [name], { seed: Math.floor(Math.random() * 2 ** 31) }).map((botName, i) => ({ id: i + 1, name: botName, isBot: true })),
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
