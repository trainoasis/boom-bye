import { describe, expect, it } from "vitest";
import { MATCH_START_COUNTDOWN_TICKS, TICK_RATE } from "./constants";
import { createMatch, rankByPoints, stepMatch, type MatchPlayer } from "./match";

const bots = (count: number): MatchPlayer[] =>
  Array.from({ length: count }, (_, id) => ({ id, name: `Bot ${id}`, isBot: true }));

describe("match", () => {
  it("counts down for five seconds before the first round", () => {
    const m = createMatch(bots(4), 1);
    for (let i = 0; i < MATCH_START_COUNTDOWN_TICKS - 1; i++) stepMatch(m, []);
    expect(m.phase).toBe("countdown");
    stepMatch(m, []);
    expect(m.phase).toBe("playing");
  });

  it.each([2, 4, 8])("plays three rounds with %i bots and ends with standings", (count) => {
    const m = createMatch(bots(count), 99);
    const limit = 3 * 200 * TICK_RATE;
    let pointsHanded = 0;
    for (let i = 0; i < limit && m.phase !== "matchOver"; i++) {
      const before = m.phase;
      stepMatch(m, []);
      if (before === "playing" && m.phase !== "playing") {
        pointsHanded += m.lastRound?.reduce((sum, r) => sum + r.points, 0) ?? 0;
      }
    }
    expect(m.phase).toBe("matchOver");
    expect(m.roundNumber).toBe(3);
    expect(m.scores.reduce((a, b) => a + b, 0)).toBe(pointsHanded);
    expect(m.standings?.some((s) => s.place === 1)).toBe(true);
  });
});

describe("rankByPoints", () => {
  it("shares a place on equal points", () => {
    expect(rankByPoints([3, 7, 3, 1])).toEqual([
      { id: 0, points: 3, place: 2 },
      { id: 1, points: 7, place: 1 },
      { id: 2, points: 3, place: 2 },
      { id: 3, points: 1, place: 4 },
    ]);
  });
});
