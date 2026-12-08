import { upcomingClosings } from "../game/closing";
import { BOMB_FUSE_TICKS, CLOSING_INTERVAL_TICKS, TICK_RATE } from "../game/constants";
import { inBounds, tileIndex } from "../game/grid";
import { Tile, type RoundPlayer, type RoundState } from "../game/types";
import type { MatchView } from "./localMatch";
import { drawSprite, type Theme } from "./theme";

const FALLBACK = {
  floor: "#3f7d4e",
  wall: "#5b6275",
  block: "#a8743a",
  bomb: "#1d1f27",
  flame: "#ff9a1f",
  item: "#2b2f3d",
  closingWarning: "rgba(229, 72, 77, 0.45)",
};

const CLOSING_WARNING_TICKS = CLOSING_INTERVAL_TICKS * 4;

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

  const sprite = (keys: string[], x: number, y: number, size: number, time: number, animate = true) =>
    drawSprite(ctx, theme, keys, x, y, size, time, animate);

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
          if (!sprite(["wall"], px, py, T, time)) fill(FALLBACK.wall, px, py);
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

  const drawBombs = (s: RoundState, time: number) => {
    for (const b of s.bombs) {
      // Pulses faster as the fuse burns down.
      const urgency = 1 - b.fuse / BOMB_FUSE_TICKS;
      const size = T * (0.9 + 0.08 * Math.sin(time * (6 + urgency * 14)));
      const x = b.x * T + (T - size) / 2;
      const y = b.y * T + (T - size) / 2;
      if (!sprite(["bomb"], x, y, size, time)) circle(FALLBACK.bomb, b.x * T + T / 2, b.y * T + T / 2, size * 0.4);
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

  const drawPlayer = (p: RoundPlayer, x: number, y: number, name: string, isLocal: boolean, time: number) => {
    const slot = p.id + 1;
    const keys = [`player.${slot}.${p.facing}`, `player.${slot}`, "player"];
    if (!sprite(keys, x * T, y * T, T, time, p.moving)) {
      circle(theme.playerColors[p.id] ?? "#fff", x * T + T / 2, y * T + T / 2, T * 0.38);
    }
    ctx.font = `700 ${T * 0.26}px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
    ctx.fillStyle = isLocal ? "#ffe066" : "#ffffff";
    ctx.strokeText(name, x * T + T / 2, y * T + 2);
    ctx.fillText(name, x * T + T / 2, y * T + 2);
  };

  const drawPlayers = (view: MatchView, time: number) => {
    const s = view.match.round;
    const lerp = (p: RoundPlayer) => {
      const before = view.prev?.[p.id];
      if (!before) return { x: p.x, y: p.y };
      return { x: before.x + (p.x - before.x) * view.alpha, y: before.y + (p.y - before.y) * view.alpha };
    };
    const visible = s.players.filter(
      (p) => p.alive || (p.deathTick !== null && s.tick - p.deathTick < TICK_RATE),
    );
    for (const p of [...visible].sort((a, b) => a.y - b.y)) {
      const { x, y } = lerp(p);
      ctx.globalAlpha = p.alive ? 1 : 1 - (s.tick - (p.deathTick ?? 0)) / TICK_RATE;
      drawPlayer(p, x, y, view.match.players[p.id].name, p.id === view.localId, time);
    }
    ctx.globalAlpha = 1;
  };

  return {
    draw: (view: MatchView, time: number) => {
      const s = view.match.round;
      fit(s);
      ctx.clearRect(0, 0, s.width * T, s.height * T);
      drawBoard(s, time);
      drawBombs(s, time);
      drawFlames(s, time);
      drawClosingWarning(s, time);
      drawPlayers(view, time);
    },
  };
};
