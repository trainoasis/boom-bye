import { describe, expect, it } from "vitest";
import { movePlayer } from "./movement.ts";
import { stepRound } from "./round.ts";
import { roundFromAscii } from "./testMap.ts";

const OPEN = [
  "#######",
  "#.....#",
  "#.#.#.#",
  "#.....#",
  "#######",
];

describe("movePlayer", () => {
  it("walks along a row and stops at the wall", () => {
    const s = roundFromAscii(OPEN, [{ x: 1, y: 1 }]);
    const p = s.players[0];
    expect(movePlayer(s, p, "right", 2.5)).toBeCloseTo(2.5);
    expect(p).toMatchObject({ x: 3.5, y: 1 });
    movePlayer(s, p, "right", 10);
    expect(p).toMatchObject({ x: 5, y: 1 });
  });

  it("does not walk into a block", () => {
    const s = roundFromAscii(["#####", "#.x.#", "#####"], [{ x: 1, y: 1 }]);
    expect(movePlayer(s, s.players[0], "right", 1)).toBe(0);
  });

  it("slides onto the nearer lane when turning a little early", () => {
    const s = roundFromAscii(OPEN, [{ x: 1, y: 1.3 }]);
    const p = s.players[0];
    movePlayer(s, p, "right", 0.5);
    expect(p.y).toBe(1);
    expect(p.x).toBeCloseTo(1.2);
  });

  it("does not slide when the nearer lane is blocked ahead", () => {
    const s = roundFromAscii(OPEN, [{ x: 1, y: 1.6 }]);
    const p = s.players[0];
    expect(movePlayer(s, p, "right", 0.5)).toBe(0);
    expect(p).toMatchObject({ x: 1, y: 1.6 });
  });

  it("lets a player walk off their own bomb but not back onto it", () => {
    const s = roundFromAscii(OPEN, [{ x: 1, y: 1 }]);
    const p = s.players[0];
    stepRound(s, [{ dir: null, bomb: true, action: false }]);
    expect(s.bombs).toHaveLength(1);
    for (let i = 0; i < 20; i++) stepRound(s, [{ dir: "right", bomb: false, action: false }]);
    expect(p.x).toBeGreaterThan(2);
    for (let i = 0; i < 20; i++) stepRound(s, [{ dir: "left", bomb: false, action: false }]);
    expect(p.x).toBe(2);
  });
});
