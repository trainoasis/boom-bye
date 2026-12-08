import { drawSprite, type EffectKind, type Theme } from "./theme.ts";

// Flying drops have a fake height (z) above the floor and fall back down under gravity.
const GRAVITY = 9;
const MAX_STAINS = 400;

// Blood stays fresh for a while, then dries up. Small drops vanish completely; the big splat
// where someone died fades to a faint mark that lasts until the round ends.
const STAIN_FRESH_SECONDS = 3;
const STAIN_FADE_SECONDS = 4;
const SPLAT_MARK_ALPHA = 0.25;

// Positions are in tiles (a whole number is a tile centre), speeds in tiles per second.
interface Particle {
  kind: EffectKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
}

interface Stain {
  x: number;
  y: number;
  size: number;
  angle: number;
  sprite: boolean;
  age: number;
}

// 0 while fresh, rising to 1 once fully dried.
const dried = (s: Stain) => Math.min(1, Math.max(0, (s.age - STAIN_FRESH_SECONDS) / STAIN_FADE_SECONDS));

const rand = (min: number, max: number) => min + Math.random() * (max - min);

export const createEffects = (theme: Theme) => {
  let particles: Particle[] = [];
  let stains: Stain[] = [];

  const spawn = (p: Omit<Particle, "age">) => particles.push({ ...p, age: 0 });
  const addStain = (stain: Omit<Stain, "age">) => {
    stains.push({ ...stain, age: 0 });
    if (stains.length > MAX_STAINS) stains = stains.slice(-MAX_STAINS);
  };

  const bloodBurst = (x: number, y: number) => {
    addStain({ x, y, size: rand(1, 1.25), angle: rand(0, Math.PI * 2), sprite: true });
    for (let i = 0; i < 24; i++) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(0.8, 3.4);
      spawn({
        kind: "blood",
        x,
        y,
        z: 0.35,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.7,
        vz: rand(1.5, 4.2),
        life: 2,
        size: rand(0.045, 0.1),
      });
    }
  };

  // Cartoon fountain tears, one jet to each side of the head.
  const tears = (x: number, y: number, headHeight: number) => {
    for (const side of [-1, 1]) {
      spawn({
        kind: "tear",
        x: x + side * 0.12,
        y,
        z: headHeight,
        vx: side * rand(1.1, 2.3),
        vy: rand(-0.35, 0.35),
        vz: rand(1.4, 2.8),
        life: 1.1,
        size: rand(0.045, 0.075),
      });
    }
  };

  const dust = (x: number, y: number) => {
    spawn({
      kind: "dust",
      x: x + rand(-0.18, 0.18),
      y: y + 0.38,
      z: 0.02,
      vx: rand(-0.4, 0.4),
      vy: rand(-0.1, 0.1),
      vz: rand(0.2, 0.5),
      life: 0.45,
      size: rand(0.06, 0.11),
    });
  };

  const update = (dt: number) => {
    for (const p of particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "dust") {
        p.z += p.vz * dt;
        continue;
      }
      p.vz -= GRAVITY * dt;
      p.z += p.vz * dt;
      if (p.z > 0) continue;
      p.z = 0;
      if (p.kind === "blood") {
        addStain({ x: p.x, y: p.y, size: p.size * 2.4, angle: 0, sprite: false });
        p.age = p.life;
      } else {
        p.vx *= 0.2;
        p.vy *= 0.2;
        p.vz = 0;
      }
    }
    particles = particles.filter((p) => p.age < p.life);
    for (const s of stains) s.age += dt;
    stains = stains.filter((s) => s.sprite || dried(s) < 1);
  };

  const drawStains = (ctx: CanvasRenderingContext2D, T: number, time: number) => {
    for (const s of stains) {
      const cx = (s.x + 0.5) * T;
      const cy = (s.y + 0.5) * T;
      const fade = dried(s);
      const size = s.size * T * (1 - fade * 0.15);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(s.angle);
      ctx.globalAlpha = s.sprite ? 1 - fade * (1 - SPLAT_MARK_ALPHA) : (1 - fade) * 0.85;
      if (!(s.sprite && drawSprite(ctx, theme, ["splat"], -size / 2, -size / 2, size, time))) {
        ctx.fillStyle = theme.effectColors.blood;
        ctx.beginPath();
        ctx.ellipse(0, 0, size * 0.35, size * 0.26, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  };

  const drawParticles = (ctx: CanvasRenderingContext2D, T: number) => {
    for (const p of particles) {
      const cx = (p.x + 0.5) * T;
      const cy = (p.y + 0.5 - p.z) * T;
      const r = p.size * T;
      ctx.globalAlpha = p.kind === "blood" ? 1 : 1 - p.age / p.life;
      ctx.fillStyle = theme.effectColors[p.kind];
      ctx.beginPath();
      if (p.kind === "tear") {
        // A drop shape: round bottom, pointed towards where it came from.
        ctx.moveTo(cx - Math.sign(p.vx) * r * 1.8, cy - r * 1.2);
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
      } else {
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  return {
    bloodBurst,
    tears,
    dust,
    update,
    drawStains,
    drawParticles,
    clear: () => {
      particles = [];
      stains = [];
    },
  };
};

export type Effects = ReturnType<typeof createEffects>;
