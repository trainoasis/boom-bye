import type { RoundPlayer } from "../game/types.ts";
import { STEPS_PER_TILE } from "./constants.ts";
import type { Motion } from "./theme.ts";

// Each player walks a little differently: step rate and wobble are scaled per slot.
const QUIRKS = [1, 1.15, 0.9, 1.25, 0.95, 1.1, 0.85, 1.2];

export interface Pose {
  // All angles in radians; bob and squash are fractions of a tile.
  tilt: number;
  bob: number;
  squashX: number;
  squashY: number;
}

interface PoseState {
  walking: number;
  step: number;
}

// The walk cycle follows distance walked, not time, so feet never slide. `walking` eases
// between 0 (still) and 1 (walking), so a player who stops settles upright instead of
// freezing mid-step. Hovering players (flying saucers) instead float up and down all the
// time and lean into the direction they fly.
export const createPoses = (motion: Motion) => {
  const states = new Map<number, PoseState>();

  const update = (p: RoundPlayer, x: number, y: number, dt: number, time: number) => {
    const state = states.get(p.id) ?? { walking: 0, step: 0 };
    states.set(p.id, state);
    const quirk = QUIRKS[p.id % QUIRKS.length];

    state.walking += ((p.moving ? 1 : 0) - state.walking) * (1 - Math.exp(-dt * 14));
    const w = state.walking;
    const lean = p.facing === "right" ? 0.13 : p.facing === "left" ? -0.13 : 0;

    if (motion === "hover") {
      const pose: Pose = {
        tilt: lean * w,
        bob: 0.07 + 0.04 * Math.sin(time * 2.4 + p.id * 1.7),
        squashX: 1,
        squashY: 1,
      };
      return { pose, landed: false };
    }

    const phase = (x + y) * Math.PI * 2 * STEPS_PER_TILE * quirk;
    // One leg is shorter: every other step hops higher, which gives the limp.
    const limp = Math.sin(phase / 2) > 0 ? 1.5 : 0.55;
    const breathe = 0.02 * Math.sin(time * 2.6 + p.id) * (1 - w);
    const squash = 0.07 * Math.cos(phase * 2) * w + breathe;

    const step = Math.floor(phase / Math.PI);
    const landed = p.moving && step !== state.step;
    state.step = step;

    const pose: Pose = {
      tilt: (0.2 * quirk * Math.sin(phase) + 0.07 * Math.sin(phase * 2.3) + lean) * w,
      bob: Math.abs(Math.sin(phase)) * 0.09 * limp * w,
      squashX: 1 - squash * 0.6,
      squashY: 1 + squash,
    };
    return { pose, landed };
  };

  return { update, reset: () => states.clear() };
};
