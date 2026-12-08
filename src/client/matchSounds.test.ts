import { describe, expect, it, vi } from "vitest";
import { BOMB_FUSE_TICKS, CLOSING_START_TICKS } from "../game/constants";
import { createMatch } from "../game/match";
import { stepRound } from "../game/round";
import { roundFromAscii } from "../game/testMap";
import { createMatchSounds } from "./matchSounds";

const setup = () => {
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
  const sound = { bombPlaced: vi.fn(), explosion: vi.fn() };
  const watch = createMatchSounds(sound);
  watch(m);
  return { m, sound, watch };
};

describe("createMatchSounds", () => {
  it("plays a placed sound once, panned to the bomb's side", () => {
    const { m, sound, watch } = setup();
    stepRound(m.round, [{ dir: null, bomb: true }]);
    watch(m);
    stepRound(m.round, []);
    watch(m);
    expect(sound.bombPlaced).toHaveBeenCalledTimes(1);
    expect(sound.bombPlaced.mock.calls[0][0]).toBeLessThan(0);
  });

  it("plays one explosion for bombs that go off together", () => {
    const { m, sound, watch } = setup();
    m.round.bombs.push(
      { x: 3, y: 1, ownerId: 0, range: 2, fuse: 2, passThrough: [] },
      { x: 5, y: 1, ownerId: 1, range: 2, fuse: BOMB_FUSE_TICKS, passThrough: [] },
    );
    stepRound(m.round, []);
    watch(m);
    expect(sound.explosion).not.toHaveBeenCalled();
    stepRound(m.round, []);
    watch(m);
    expect(sound.explosion).toHaveBeenCalledTimes(1);
    expect(sound.explosion.mock.calls[0][1]).toBe(2);
  });

  it("stays quiet when the closing arena removes a bomb", () => {
    const { m, sound, watch } = setup();
    m.round.tick = CLOSING_START_TICKS - 1;
    m.round.bombs.push({ x: 1, y: 1, ownerId: 1, range: 2, fuse: 50, passThrough: [] });
    watch(m);
    expect(sound.bombPlaced).toHaveBeenCalledTimes(1);
    stepRound(m.round, []);
    watch(m);
    expect(m.round.bombs).toHaveLength(0);
    expect(sound.explosion).not.toHaveBeenCalled();
  });

  it("plays nothing for what is already there when a new round starts", () => {
    const { m, sound, watch } = setup();
    const next = roundFromAscii(["#####", "#...#", "#####"], [{ x: 1, y: 1 }, { x: 3, y: 1 }]);
    next.bombs.push({ x: 2, y: 1, ownerId: 0, range: 1, fuse: 30, passThrough: [] });
    m.round = next;
    watch(m);
    expect(sound.bombPlaced).not.toHaveBeenCalled();
  });
});
