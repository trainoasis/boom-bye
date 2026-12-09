import { tileIndex } from "../game/grid.ts";
import type { MatchState } from "../game/match.ts";
import type { Point, RoundState } from "../game/types.ts";
import type { Sound, WalkSound } from "./sound.ts";

const PAN_WIDTH = 0.7;
const MAX_WAILS = 3;
// Tiles walked between step sounds.
export const STEP_TILES = 0.6;

const bombCells = (s: RoundState) => new Set(s.bombs.map((b) => tileIndex(s, b.x, b.y)));

// Plays sounds by comparing the round with how it looked last time, so it works the same
// whether the browser runs the match or (later) a server sends it.
export const createMatchSounds = (
  sound: Pick<Sound, "bombPlaced" | "explosion" | "death" | "step" | "hover">,
  walk: WalkSound | null,
) => {
  let round: RoundState | null = null;
  let lastTick = -1;
  let bombs = new Set<number>();
  let alive: boolean[] = [];
  let positions: Point[] = [];
  let walked = 0;
  let foot = 0;
  let hovering = false;

  const panAt = (s: RoundState, x: number) => (x / (s.width - 1) * 2 - 1) * PAN_WIDTH;
  const remember = (s: RoundState) => {
    lastTick = s.tick;
    bombs = bombCells(s);
    alive = s.players.map((p) => p.alive);
    positions = s.players.map((p) => ({ x: p.x, y: p.y }));
  };

  const setHover = (on: boolean, pan: number) => {
    if (on || hovering) sound.hover(on, pan);
    hovering = on;
  };

  // localId is the player whose walking you hear; nobody else's walking makes a sound.
  return (m: MatchState, localId: number | null) => {
    const s = m.round;
    if (s !== round) {
      round = s;
      walked = 0;
      setHover(false, 0);
      remember(s);
      return;
    }
    if (m.phase !== "playing") setHover(false, 0);
    if (s.tick === lastTick) return;

    const now = bombCells(s);
    for (const cell of now) {
      if (!bombs.has(cell)) sound.bombPlaced(panAt(s, cell % s.width));
    }
    // A bomb that vanished under fire exploded; one that vanished under a new wall did not.
    const exploded = [...bombs].filter((cell) => !now.has(cell) && s.flames[cell] > 0);
    if (exploded.length > 0) {
      const middle = exploded.reduce((sum, cell) => sum + panAt(s, cell % s.width), 0) / exploded.length;
      sound.explosion(middle, exploded.length);
    }

    const died = s.players.filter((p) => alive[p.id] && !p.alive);
    for (const p of died.slice(0, MAX_WAILS)) sound.death(panAt(s, p.x), p.id);

    const me = localId === null ? undefined : s.players[localId];
    const before = localId === null ? undefined : positions[localId];
    const moving = Boolean(me?.alive && me.moving && m.phase === "playing");
    if (walk === "hover") {
      setHover(moving, me ? panAt(s, me.x) : 0);
    } else if (walk && me && before) {
      walked += Math.abs(me.x - before.x) + Math.abs(me.y - before.y);
      // Standing still primes the first step, so it comes soon after you start walking.
      if (!moving) walked = STEP_TILES * 0.7;
      if (walked >= STEP_TILES) {
        walked -= STEP_TILES;
        sound.step(panAt(s, me.x), foot, walk);
        foot = 1 - foot;
      }
    }

    remember(s);
  };
};
