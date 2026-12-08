import { botInput } from "./bot";
import {
  MATCH_START_COUNTDOWN_TICKS,
  NEXT_ROUND_COUNTDOWN_TICKS,
  POINTS_BY_PLACE,
  ROUND_RESULTS_TICKS,
  ROUNDS_PER_MATCH,
} from "./constants";
import { createRound, roundPlacings, stepRound } from "./round";
import type { PlayerInput, RoundState } from "./types";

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

export const pointsForPlace = (place: number) => POINTS_BY_PLACE[place - 1] ?? 0;

export const createMatch = (players: MatchPlayer[], seed: number): MatchState => ({
  players,
  seed,
  roundNumber: 1,
  roundsTotal: ROUNDS_PER_MATCH,
  phase: "countdown",
  phaseTicksLeft: MATCH_START_COUNTDOWN_TICKS,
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
  m.lastRound = roundPlacings(m.round).map(({ id, place }) => ({
    id,
    place,
    points: pointsForPlace(place),
  }));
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
  m.phaseTicksLeft = NEXT_ROUND_COUNTDOWN_TICKS;
};

// Bots are driven here, so whoever runs the match (browser or server) also runs the bots.
export const stepMatch = (m: MatchState, humanInputs: ReadonlyArray<PlayerInput | undefined>) => {
  switch (m.phase) {
    case "countdown":
      if (--m.phaseTicksLeft <= 0) m.phase = "playing";
      return;
    case "playing": {
      const inputs = m.players.map((p) =>
        p.isBot ? botInput(m.round, m.round.players[p.id]) : humanInputs[p.id],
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
