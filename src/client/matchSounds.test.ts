import { describe, expect, it, vi } from "vitest";
import { BASE_SPEED, BOMB_FUSE_TICKS, TICK_RATE } from "../game/constants.ts";
import { createMatch } from "../game/match.ts";
import { stepRound } from "../game/round.ts";
import { roundFromAscii } from "../game/testMap.ts";
import { STEP_TILES } from "./constants.ts";
import { createMatchSounds } from "./matchSounds.ts";
import type { WalkSound } from "./sound.ts";

const setup = (walk: WalkSound | null = "grass") => {
  const m = createMatch(
    [
      { id: 0, name: "A", isBot: false },
      { id: 1, name: "B", isBot: false },
    ],
    1,
  );
  m.round = roundFromAscii(["#########", "#.......#", "#.#.#.#.#", "#.......#", "#########"], [
    { x: 1, y: 1 },
    { x: 7, y: 3 },
  ]);
  m.phase = "playing";
  const sound = { bombPlaced: vi.fn(), kick: vi.fn(), explosion: vi.fn(), death: vi.fn(), step: vi.fn(), hover: vi.fn() };
  const watch = createMatchSounds(sound, walk);
  watch(m, 0);
  return { m, sound, watch };
};

describe("createMatchSounds", () => {
  it("plays a placed sound once, panned to the bomb's side", () => {
    const { m, sound, watch } = setup();
    stepRound(m.round, [{ dir: null, bomb: true, action: false }]);
    watch(m, 0);
    stepRound(m.round, []);
    watch(m, 0);
    expect(sound.bombPlaced).toHaveBeenCalledTimes(1);
    expect(sound.bombPlaced.mock.calls[0][0]).toBeLessThan(0);
  });

  it("plays one explosion for bombs that go off together", () => {
    const { m, sound, watch } = setup();
    m.round.bombs.push(
      { x: 3, y: 1, ownerId: 0, range: 2, fuse: 2, passThrough: [], slide: null, slideTicks: 0, kickTick: null },
      { x: 5, y: 1, ownerId: 1, range: 2, fuse: BOMB_FUSE_TICKS, passThrough: [], slide: null, slideTicks: 0, kickTick: null },
    );
    stepRound(m.round, []);
    watch(m, 0);
    expect(sound.explosion).not.toHaveBeenCalled();
    stepRound(m.round, []);
    watch(m, 0);
    expect(sound.explosion).toHaveBeenCalledTimes(1);
    expect(sound.explosion.mock.calls[0][1]).toBe(2);
  });

  it("stays quiet when the closing arena removes a bomb", () => {
    const { m, sound, watch } = setup();
    m.round.tick = m.round.closingStartTick - 1;
    m.round.bombs.push({ x: 1, y: 1, ownerId: 1, range: 2, fuse: 50, passThrough: [], slide: null, slideTicks: 0, kickTick: null });
    watch(m, 0);
    expect(sound.bombPlaced).toHaveBeenCalledTimes(1);
    stepRound(m.round, []);
    watch(m, 0);
    expect(m.round.bombs).toHaveLength(0);
    expect(sound.explosion).not.toHaveBeenCalled();
  });

  it("plays one death sound when a player dies", () => {
    const { m, sound, watch } = setup();
    m.round.bombs.push({ x: 2, y: 1, ownerId: 1, range: 1, fuse: 1, passThrough: [], slide: null, slideTicks: 0, kickTick: null });
    stepRound(m.round, []);
    watch(m, 0);
    stepRound(m.round, []);
    watch(m, 0);
    expect(m.round.players[0].alive).toBe(false);
    expect(sound.death).toHaveBeenCalledTimes(1);
    expect(sound.death.mock.calls[0][1]).toBe(0);
  });

  it("plays the theme's steps for your own player while walking, one per stretch walked", () => {
    const { m, sound, watch } = setup();
    const ticks = 20;
    for (let i = 0; i < ticks; i++) {
      stepRound(m.round, [{ dir: "right", bomb: false, action: false }]);
      watch(m, 0);
    }
    const walked = (BASE_SPEED / TICK_RATE) * ticks;
    expect(sound.step).toHaveBeenCalledTimes(Math.floor(walked / STEP_TILES));
    expect(sound.step.mock.calls.map((call) => call[1])).toEqual([0, 1, 0]);
    expect(sound.step.mock.calls.every((call) => call[2] === "grass")).toBe(true);
  });

  it("plays no steps for other players or when standing still", () => {
    const { m, sound, watch } = setup();
    for (let i = 0; i < 20; i++) {
      stepRound(m.round, [{ dir: null, bomb: false, action: false }, { dir: "left", bomb: false, action: false }]);
      watch(m, 0);
    }
    expect(m.round.players[1].x).toBeLessThan(7);
    expect(sound.step).not.toHaveBeenCalled();
  });

  it("hums while your saucer moves and stops when it stops or the round ends", () => {
    const { m, sound, watch } = setup("hover");
    const walk = (dir: "right" | null, ticks: number) => {
      for (let i = 0; i < ticks; i++) {
        stepRound(m.round, [{ dir, bomb: false, action: false }]);
        watch(m, 0);
      }
    };
    walk("right", 5);
    expect(sound.hover).toHaveBeenLastCalledWith(true, expect.any(Number));
    walk(null, 2);
    expect(sound.hover).toHaveBeenLastCalledWith(false, expect.any(Number));
    walk("right", 2);
    m.phase = "roundOver";
    watch(m, 0);
    expect(sound.hover).toHaveBeenLastCalledWith(false, expect.any(Number));
    expect(sound.step).not.toHaveBeenCalled();
  });

  it("makes no walking sound for a theme without one", () => {
    const { m, sound, watch } = setup(null);
    for (let i = 0; i < 20; i++) {
      stepRound(m.round, [{ dir: "right", bomb: false, action: false }]);
      watch(m, 0);
    }
    expect(sound.step).not.toHaveBeenCalled();
    expect(sound.hover).not.toHaveBeenCalled();
  });

  it("plays nothing for what is already there when a new round starts", () => {
    const { m, sound, watch } = setup();
    const next = roundFromAscii(["#####", "#...#", "#####"], [{ x: 1, y: 1 }, { x: 3, y: 1 }]);
    next.bombs.push({ x: 2, y: 1, ownerId: 0, range: 1, fuse: 30, passThrough: [], slide: null, slideTicks: 0, kickTick: null });
    m.round = next;
    watch(m, 0);
    expect(sound.bombPlaced).not.toHaveBeenCalled();
  });
});
