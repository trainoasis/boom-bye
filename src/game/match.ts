import { botInput } from "./bot.ts";
import {
  BOT_LEVELS,
  COUNTDOWN_TICKS,
  ROUND_RESULTS_TICKS,
  ROUNDS_PER_MATCH,
  WINNER_BONUS_POINTS,
} from "./constants.ts";
import { createRound, roundPlacings, stepRound } from "./round.ts";
import type { Placing, PlayerInput, RoundState } from "./types.ts";

export interface MatchPlayer {
  id: number;
  name: string;
  isBot: boolean;
}

export type MatchPhase = "countdown" | "playing" | "roundOver" | "matchOver";

export interface Standing {
  id: number;
  place: number;
  points: number;
}

export interface MatchState {
  players: MatchPlayer[];
  seed: number;
  roundNumber: number;
  roundsTotal: number;
  phase: MatchPhase;
  phaseTicksLeft: number;
  round: RoundState;
  scores: number[];
  // Points each player earned in the round that just ended.
  lastRound: Standing[] | null;
  // Final ranking by total points, set when the match is over.
  standings: Standing[] | null;
}

const roundSeed = (seed: number, roundNumber: number) => (seed + roundNumber * 0x9e3779b9) | 0;

// One point for every player you outlast. A lone winner gets a bonus; when the last players
// die together nobody won, so they share the place without it.
export const roundPoints = (placings: Placing[]): Standing[] => {
  const winners = placings.filter((p) => p.place === 1).length;
  return placings.map(({ id, place }) => ({
    id,
    place,
    points: placings.length - place + (place === 1 && winners === 1 ? WINNER_BONUS_POINTS : 0),
  }));
};

export const createMatch = (players: MatchPlayer[], seed: number): MatchState => ({
  players,
  seed,
  roundNumber: 1,
  roundsTotal: ROUNDS_PER_MATCH,
  phase: "countdown",
  phaseTicksLeft: COUNTDOWN_TICKS,
  round: createRound(players.length, roundSeed(seed, 1)),
  scores: players.map(() => 0),
  lastRound: null,
  standings: null,
});

export const rankByPoints = (scores: number[]): Standing[] =>
  scores.map((points, id) => ({
    id,
    points,
    place: 1 + scores.filter((other) => other > points).length,
  }));

const finishRound = (m: MatchState) => {
  m.lastRound = roundPoints(roundPlacings(m.round));
  for (const r of m.lastRound) m.scores[r.id] += r.points;

  if (m.roundNumber >= m.roundsTotal) {
    m.phase = "matchOver";
    m.standings = rankByPoints(m.scores);
  } else {
    m.phase = "roundOver";
    m.phaseTicksLeft = ROUND_RESULTS_TICKS;
  }
};

const startNextRound = (m: MatchState) => {
  m.roundNumber++;
  m.round = createRound(m.players.length, roundSeed(m.seed, m.roundNumber));
  m.phase = "countdown";
  m.phaseTicksLeft = COUNTDOWN_TICKS;
};

// Bots are driven here, so whoever runs the match (browser or server) also runs the bots.
export const stepMatch = (m: MatchState, humanInputs: ReadonlyArray<PlayerInput | undefined>) => {
  switch (m.phase) {
    case "countdown":
      if (--m.phaseTicksLeft <= 0) m.phase = "playing";
      return;
    case "playing": {
      let botsSoFar = 0;
      const inputs = m.players.map((p) =>
        p.isBot
          ? botInput(m.round, m.round.players[p.id], BOT_LEVELS[botsSoFar++ % BOT_LEVELS.length])
          : humanInputs[p.id],
      );
      stepRound(m.round, inputs);
      if (m.round.over) finishRound(m);
      return;
    }
    case "roundOver":
      if (--m.phaseTicksLeft <= 0) startNextRound(m);
      return;
    case "matchOver":
      return;
  }
};
