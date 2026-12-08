import { TICK_RATE } from "../game/constants.ts";
import type { MatchPlayer, MatchState } from "../game/match.ts";
import type { Dir, Point } from "../game/types.ts";
import { applySnapshot, type ClientMessage, type Snapshot } from "../net/protocol.ts";
import type { MatchSession, MatchView } from "./localMatch.ts";

const STEP_MS = 1000 / TICK_RATE;

// A match the server runs. Each snapshot replaces the state; between snapshots players are
// drawn sliding from where they were to where they are now.
export const createNetMatch = (
  players: MatchPlayer[],
  localId: number,
  send: (msg: ClientMessage) => void,
): MatchSession & { apply: (snapshot: Snapshot) => void } => {
  let match: MatchState | null = null;
  let prev: Point[] | null = null;
  let arrivedAt = 0;
  let sentDir: Dir | null = null;

  return {
    apply: (snapshot) => {
      const before = match?.round;
      const positions = before?.players.map((p) => ({ x: p.x, y: p.y })) ?? null;
      match = applySnapshot(match, snapshot, players);
      prev = match.round === before ? positions : null;
      arrivedAt = performance.now();
    },

    advance: (_elapsedMs, readInput): MatchView => {
      const input = readInput();
      if (input.dir !== sentDir) {
        sentDir = input.dir;
        send({ type: "dir", dir: input.dir });
      }
      if (input.bomb) send({ type: "bomb" });
      if (!match) throw new Error("No game state from the server yet");
      return { match, prev, alpha: Math.min(1, (performance.now() - arrivedAt) / STEP_MS), localId };
    },
  };
};
