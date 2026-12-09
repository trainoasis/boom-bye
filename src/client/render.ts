import { upcomingClosings } from "../game/closing.ts";
import { BOMB_FUSE_TICKS, CLOSING_INTERVAL_TICKS, KICK_TICKS_PER_TILE } from "../game/constants.ts";
import { inBounds, tileIndex } from "../game/grid.ts";
import { isPillar } from "../game/map.ts";
import { DIR_VECTORS, Tile, type Bomb, type RoundState } from "../game/types.ts";
import { CLOSING_WARNING_STEPS } from "./constants.ts";
import { createEffects } from "./effects.ts";
import type { MatchView } from "./localMatch.ts";
import { createPlayerLayer } from "./players.ts";
import { drawSprite, type Theme } from "./theme.ts";

const FALLBACK = {
  floor: "#3f7d4e",
  wall: "#5b6275",
  block: "#a8743a",
  bomb: "#1d1f27",
  flame: "#ff9a1f",
  item: "#2b2f3d",
  closingWarning: "rgba(229, 72, 77, 0.45)",
};

const CLOSING_WARNING_TICKS = CLOSING_INTERVAL_TICKS * CLOSING_WARNING_STEPS;

// The outer ring and the walls the closing arena adds can look different from the fixed
// pillars inside the board.
const wallKeys = (s: RoundState, x: number, y: number) => {
  const border = x === 0 || y === 0 || x === s.width - 1 || y === s.height - 1;
  if (border) return ["wall.border", "wall"];
  return isPillar(x, y) ? ["wall"] : ["wall.closed", "wall.border", "wall"];
};

// A stable, well-mixed number per tile, for picking sprite variants.
const tileHash = (x: number, y: number) => {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 12)) >>> 0;
};

// A sliding bomb is drawn on its way in from the tile behind it. Like players, it is drawn
// between the last tick and this one (`alpha` 0 is the last tick, 1 is this one).
const bombPosition = (b: Bomb, tick: number, alpha: number) => {
  if (!b.slide) return { x: b.x, y: b.y };
  const { dx, dy } = DIR_VECTORS[b.slide];
  let behind = (b.slideTicks + 1 - alpha) / KICK_TICKS_PER_TILE;
  // In the tick it was kicked, the last tick had it standing on the tile behind.
  if (b.kickTick === tick) behind = Math.min(behind, 1);
  return { x: b.x - dx * behind, y: b.y - dy * behind };
};

const flameKeys = (s: RoundState, x: number, y: number) => {
  const on = (dx: number, dy: number) =>
    inBounds(s, x + dx, y + dy) && s.flames[tileIndex(s, x + dx, y + dy)] > 0;
  const across = on(-1, 0) || on(1, 0);
  const upDown = on(0, -1) || on(0, 1);
  const shape = across && !upDown ? "flame.h" : upDown && !across ? "flame.v" : "flame.center";
  return [shape, "flame"];
};

export const createRenderer = (canvas: HTMLCanvasElement, theme: Theme) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot draw on a canvas");
  const T = theme.tileSize;
  let fittedFor = "";
  let font = "system-ui, sans-serif";
  let lastTime: number | null = null;
  let lastRound: RoundState | null = null;
  const effects = createEffects(theme);
  const players = createPlayerLayer(ctx, theme, effects);

  const fit = (s: RoundState) => {
    const stage = canvas.parentElement;
    if (!stage) return;
    const { width: availW, height: availH } = stage.getBoundingClientRect();
    const key = `${s.width}x${s.height}@${availW}x${availH}`;
    if (key === fittedFor) return;
    fittedFor = key;
    const w = s.width * T;
    const h = s.height * T;
    const scale = Math.min(availW / w, availH / h);
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = `${Math.floor(w * scale)}px`;
    canvas.style.height = `${Math.floor(h * scale)}px`;
    canvas.width = Math.floor(w * scale * dpr);
    canvas.height = Math.floor(h * scale * dpr);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    font = getComputedStyle(document.documentElement).getPropertyValue("--bb-font") || font;
  };

  const sprite = (keys: string[], x: number, y: number, size: number, time: number, animate = true, variant = 0) =>
    drawSprite(ctx, theme, keys, x, y, size, time, animate, variant);

  const fill = (color: string, x: number, y: number, inset = 0) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + inset, y + inset, T - inset * 2, T - inset * 2);
  };

  const circle = (color: string, cx: number, cy: number, r: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };

  const drawBoard = (s: RoundState, time: number) => {
    for (let y = 0; y < s.height; y++) {
      for (let x = 0; x < s.width; x++) {
        const cell = tileIndex(s, x, y);
        const px = x * T;
        const py = y * T;
        const tile = s.tiles[cell];
        if (tile === Tile.Wall) {
          if (!sprite(wallKeys(s, x, y), px, py, T, time, true, tileHash(x, y))) fill(FALLBACK.wall, px, py);
          continue;
        }
        if (!sprite(["floor"], px, py, T, time)) fill(FALLBACK.floor, px, py);
        if (tile === Tile.Block) {
          if (!sprite(["block"], px, py, T, time)) fill(FALLBACK.block, px, py, 2);
          continue;
        }
        const item = s.items[cell];
        if (item && !sprite([`item.${item}`], px, py, T, time)) {
          circle(FALLBACK.item, px + T / 2, py + T / 2, T * 0.35);
          ctx.fillStyle = "#fff";
          ctx.font = `700 ${T * 0.4}px ${font}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(item[0].toUpperCase(), px + T / 2, py + T / 2);
        }
      }
    }
  };

  const drawBombs = (s: RoundState, time: number, alpha: number) => {
    for (const b of s.bombs) {
      // Pulses faster as the fuse burns down.
      const urgency = 1 - b.fuse / BOMB_FUSE_TICKS;
      const size = T * (0.9 + 0.08 * Math.sin(time * (6 + urgency * 14)));
      const at = bombPosition(b, s.tick, alpha);
      const x = at.x * T + (T - size) / 2;
      const y = at.y * T + (T - size) / 2;
      if (!sprite(["bomb"], x, y, size, time)) circle(FALLBACK.bomb, at.x * T + T / 2, at.y * T + T / 2, size * 0.4);
    }
  };

  const drawFlames = (s: RoundState, time: number) => {
    for (let y = 0; y < s.height; y++) {
      for (let x = 0; x < s.width; x++) {
        if (s.flames[tileIndex(s, x, y)] <= 0) continue;
        if (!sprite(flameKeys(s, x, y), x * T, y * T, T, time)) fill(FALLBACK.flame, x * T, y * T, 4);
      }
    }
  };

  const drawClosingWarning = (s: RoundState, time: number) => {
    for (const [cell, inTicks] of upcomingClosings(s, CLOSING_WARNING_TICKS)) {
      const x = (cell % s.width) * T;
      const y = Math.floor(cell / s.width) * T;
      if (!sprite(["closing"], x, y, T, time)) {
        ctx.globalAlpha = 1 - inTicks / (CLOSING_WARNING_TICKS + 1);
        fill(FALLBACK.closingWarning, x, y);
        ctx.globalAlpha = 1;
      }
    }
  };

  return {
    draw: (view: MatchView, time: number) => {
      const s = view.match.round;
      fit(s);
      const dt = lastTime === null ? 0 : Math.min(Math.max(time - lastTime, 0), 0.1);
      lastTime = time;
      if (s !== lastRound) {
        lastRound = s;
        effects.clear();
        players.reset();
      }
      effects.update(dt);

      ctx.clearRect(0, 0, s.width * T, s.height * T);
      drawBoard(s, time);
      effects.drawStains(ctx, T, time);
      drawBombs(s, time, view.alpha);
      drawFlames(s, time);
      drawClosingWarning(s, time);
      players.draw(view, dt, time, font);
      effects.drawParticles(ctx, T);
    },
  };
};
