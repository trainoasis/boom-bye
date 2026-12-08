import { DIR_VECTORS, DIRS, Tile, type Point, type RoundState } from "./types.ts";

type Grid = Pick<RoundState, "width" | "height">;

export const tileIndex = (s: Grid, x: number, y: number) => y * s.width + x;

export const cellPoint = (s: Grid, cell: number): Point => ({
  x: cell % s.width,
  y: Math.floor(cell / s.width),
});

export const inBounds = (s: Grid, x: number, y: number) =>
  x >= 0 && y >= 0 && x < s.width && y < s.height;

export const playerTile = (p: Point): Point => ({ x: Math.round(p.x), y: Math.round(p.y) });

export const playerCell = (s: Grid, p: Point) => {
  const t = playerTile(p);
  return tileIndex(s, t.x, t.y);
};

export const bombAt = (s: RoundState, x: number, y: number) =>
  s.bombs.find((b) => b.x === x && b.y === y);

// A blast covers its own tile and runs out in four lines. A line stops before a wall and
// stops on (and includes) the first block or bomb it reaches.
export const blastCells = (s: RoundState, x: number, y: number, range: number): number[] => {
  const cells = [tileIndex(s, x, y)];
  for (const dir of DIRS) {
    const { dx, dy } = DIR_VECTORS[dir];
    for (let i = 1; i <= range; i++) {
      const cx = x + dx * i;
      const cy = y + dy * i;
      if (!inBounds(s, cx, cy)) break;
      const cell = tileIndex(s, cx, cy);
      const tile = s.tiles[cell];
      if (tile === Tile.Wall) break;
      cells.push(cell);
      if (tile === Tile.Block || bombAt(s, cx, cy)) break;
    }
  }
  return cells;
};
