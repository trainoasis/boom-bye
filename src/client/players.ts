import { TICK_RATE } from "../game/constants.ts";
import type { RoundPlayer } from "../game/types.ts";
import type { Effects } from "./effects.ts";
import type { MatchView } from "./localMatch.ts";
import { createPoses } from "./playerPose.ts";
import { drawSprite, type Theme } from "./theme.ts";

const DEATH_SECONDS = 1.8;
const TEAR_SECONDS = 1.1;
const TEAR_EVERY_SECONDS = 0.05;
// Player sprites stand on their feet this far down the tile.
const FEET = 0.92;
const HEAD_HEIGHT = 0.62;

// Hop, then topple onto one side, lie still, fade away.
const deathPose = (t: number, id: number) => {
  const side = id % 2 === 0 ? 1 : -1;
  const hop = t < 0.4 ? Math.sin((t / 0.4) * Math.PI) * 0.35 : 0;
  const fall = Math.min(1, Math.max(0, (t - 0.25) / 0.35));
  const pop = t < 0.12 ? 1 + (t / 0.12) * 0.2 : 1.2 - Math.min(1, (t - 0.12) / 0.25) * 0.2;
  return {
    hop,
    angle: (side * fall * Math.PI) / 2,
    scale: pop,
    alpha: t < 1.2 ? 1 : Math.max(0, 1 - (t - 1.2) / (DEATH_SECONDS - 1.2)),
  };
};

export const createPlayerLayer = (ctx: CanvasRenderingContext2D, theme: Theme, effects: Effects) => {
  const T = theme.tileSize;
  const poses = createPoses(theme.motion);
  const bloodSpilled = new Set<number>();
  const nextTear = new Map<number, number>();

  const drawBody = (
    p: RoundPlayer,
    keys: string[],
    feetX: number,
    feetY: number,
    angle: number,
    scaleX: number,
    scaleY: number,
    time: number,
  ) => {
    ctx.save();
    ctx.translate(feetX, feetY);
    ctx.rotate(angle);
    ctx.scale(scaleX, scaleY);
    if (!drawSprite(ctx, theme, keys, -T / 2, -T * FEET, T, time, p.moving)) {
      ctx.fillStyle = theme.playerColors[p.id] ?? "#fff";
      ctx.beginPath();
      ctx.arc(0, -T * 0.45, T * 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  const drawName = (name: string, x: number, y: number, isLocal: boolean, font: string) => {
    ctx.font = `700 ${T * 0.26}px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.75)";
    ctx.fillStyle = isLocal ? "#ffe066" : "#ffffff";
    ctx.strokeText(name, (x + 0.5) * T, y * T + 2);
    ctx.fillText(name, (x + 0.5) * T, y * T + 2);
  };

  const drawAlive = (p: RoundPlayer, x: number, y: number, dt: number, time: number) => {
    const { pose, landed } = poses.update(p, x, y, dt, time);
    if (landed) effects.dust(x, y);
    const slot = p.id + 1;
    drawBody(
      p,
      [`player.${slot}.${p.facing}`, `player.${slot}`, "player"],
      (x + 0.5) * T,
      (y + 0.5 + FEET - 0.5 - pose.bob) * T,
      pose.tilt,
      pose.squashX,
      pose.squashY,
      time,
    );
  };

  const drawDying = (p: RoundPlayer, x: number, y: number, secondsDead: number, time: number) => {
    if (!bloodSpilled.has(p.id)) {
      bloodSpilled.add(p.id);
      if (secondsDead < 0.5) effects.bloodBurst(x, y);
    }
    const d = deathPose(secondsDead, p.id);
    if (secondsDead < TEAR_SECONDS && time >= (nextTear.get(p.id) ?? 0)) {
      effects.tears(x, y, HEAD_HEIGHT + d.hop);
      nextTear.set(p.id, time + TEAR_EVERY_SECONDS);
    }
    const slot = p.id + 1;
    ctx.globalAlpha = d.alpha;
    drawBody(
      p,
      [`player.${slot}.dead`, "player.dead", `player.${slot}`, "player"],
      (x + 0.5) * T,
      (y + FEET - d.hop) * T,
      d.angle,
      d.scale,
      d.scale,
      time,
    );
  };

  const draw = (view: MatchView, dt: number, time: number, font: string) => {
    const s = view.match.round;
    const at = (p: RoundPlayer) => {
      const before = view.prev?.[p.id];
      if (!before) return { x: p.x, y: p.y };
      return { x: before.x + (p.x - before.x) * view.alpha, y: before.y + (p.y - before.y) * view.alpha };
    };
    const secondsDead = (p: RoundPlayer) =>
      p.deathTick === null ? 0 : (s.tick - p.deathTick + view.alpha) / TICK_RATE;
    const shown = s.players.filter((p) => p.alive || secondsDead(p) < DEATH_SECONDS);

    for (const p of [...shown].sort((a, b) => a.y - b.y)) {
      const { x, y } = at(p);
      if (p.alive) drawAlive(p, x, y, dt, time);
      else drawDying(p, x, y, secondsDead(p), time);
      drawName(view.match.players[p.id].name, x, y, p.id === view.localId, font);
      ctx.globalAlpha = 1;
    }
  };

  return {
    draw,
    reset: () => {
      poses.reset();
      bloodSpilled.clear();
      nextTear.clear();
    },
  };
};
