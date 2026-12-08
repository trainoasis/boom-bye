import { describe, expect, it } from "vitest";
import { COUNTDOWN_TICKS, TICK_RATE } from "./constants.ts";
import { createMatch, rankByPoints, roundPoints, stepMatch, type MatchPlayer } from "./match.ts";

const bots = (count: number): MatchPlayer[] =>
  Array.from({ length: count }, (_, id) => ({ id, name: `Bot ${id}`, isBot: true }));

describe("match", () => {
  it("counts down before the first round", () => {
    const m = createMatch(bots(4), 1);
    for (let i = 0; i < COUNTDOWN_TICKS - 1; i++) stepMatch(m, []);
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

describe("roundPoints", () => {
  const placings = (places: number[]) => places.map((place, id) => ({ id, place }));

  it("gives a point per player outlasted, plus the winner bonus", () => {
    expect(roundPoints(placings([1, 2, 3, 4, 5, 6, 7, 8])).map((r) => r.points)).toEqual([8, 6, 5, 4, 3, 2, 1, 0]);
    expect(roundPoints(placings([2, 1, 4, 3])).map((r) => r.points)).toEqual([2, 4, 0, 1]);
  });

  it("shares a place's points on a tie, and gives no bonus when nobody won alone", () => {
    expect(roundPoints(placings([1, 1, 3, 4])).map((r) => r.points)).toEqual([3, 3, 1, 0]);
    expect(roundPoints(placings([1, 2, 2, 4])).map((r) => r.points)).toEqual([4, 2, 2, 0]);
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
