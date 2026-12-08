import { createRound } from "./round.ts";
import { Tile, type ItemKind, type Point, type RoundState } from "./types.ts";

// Test helper: build a round from a picture. "#" wall, "x" block, "." floor.
export const roundFromAscii = (rows: string[], players: Point[]): RoundState => {
  const height = rows.length;
  const width = rows[0].length;
  const cells = width * height;
  const base = createRound(Math.max(players.length, 2), 1);
  return {
    ...base,
    width,
    height,
    tiles: rows.join("").split("").map((c) => (c === "#" ? Tile.Wall : c === "x" ? Tile.Block : Tile.Floor)),
    hiddenItems: new Array<ItemKind | null>(cells).fill(null),
    items: new Array<ItemKind | null>(cells).fill(null),
    flames: new Array<number>(cells).fill(0),
    players: players.map((pos, id) => ({ ...base.players[0], id, x: pos.x, y: pos.y })),
  };
};
