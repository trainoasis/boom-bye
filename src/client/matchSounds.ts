import { tileIndex } from "../game/grid";
import type { MatchState } from "../game/match";
import type { RoundState } from "../game/types";
import type { Sound } from "./sound";

const PAN_WIDTH = 0.7;

const bombCells = (s: RoundState) => new Set(s.bombs.map((b) => tileIndex(s, b.x, b.y)));

// Plays sounds by comparing the round with how it looked last time, so it works the same
// whether the browser runs the match or (later) a server sends it.
export const createMatchSounds = (sound: Pick<Sound, "bombPlaced" | "explosion">) => {
  let round: RoundState | null = null;
  let lastTick = -1;
  let bombs = new Set<number>();

  const pan = (s: RoundState, cell: number) => ((cell % s.width) / (s.width - 1) * 2 - 1) * PAN_WIDTH;

  return (m: MatchState) => {
    const s = m.round;
    if (s !== round) {
      round = s;
      lastTick = s.tick;
      bombs = bombCells(s);
      return;
    }
    if (s.tick === lastTick) return;
    lastTick = s.tick;

    const now = bombCells(s);
    for (const cell of now) {
      if (!bombs.has(cell)) sound.bombPlaced(pan(s, cell));
    }
    // A bomb that vanished under fire exploded; one that vanished under a new wall did not.
    const exploded = [...bombs].filter((cell) => !now.has(cell) && s.flames[cell] > 0);
    if (exploded.length > 0) {
      const middle = exploded.reduce((sum, cell) => sum + pan(s, cell), 0) / exploded.length;
      sound.explosion(middle, exploded.length);
    }
    bombs = now;
  };
};
