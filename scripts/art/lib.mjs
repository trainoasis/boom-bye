import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../public/themes");

// Returns a function that writes one SVG into public/themes/<id>/.
export const themeWriter = (id) => {
  const dir = join(root, id);
  mkdirSync(dir, { recursive: true });
  const svg = (name, body, viewBox = "0 0 64 64", width = 128, height = 128) =>
    writeFileSync(
      join(dir, name),
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}">${body}</svg>\n`,
    );
  const manifest = ({ name, playerColors, effects, sounds, motion, wall = "wall.svg", flames = ["flame"], extra = {} }) => {
    const sprites = {
      floor: "floor.svg",
      wall,
      block: "block.svg",
      bomb: "bomb.svg",
      ...Object.fromEntries(flames.map((key) => [key, `${key.replace(".", "-")}.svg`])),
      "item.bomb": "item-bomb.svg",
      "item.fire": "item-fire.svg",
      "item.speed": "item-speed.svg",
      "item.kick": "item-kick.svg",
      splat: "splat.svg",
      ...extra,
    };
    for (let i = 1; i <= 8; i++) {
      sprites[`player.${i}`] = `player-${i}.svg`;
      sprites[`player.${i}.dead`] = `player-${i}-dead.svg`;
    }
    const json = { name, tileSize: 48, css: "theme.css", playerColors, effects, sounds, motion, sprites };
    writeFileSync(join(dir, "theme.json"), `${JSON.stringify(json, null, 2)}\n`);
  };
  return { svg, manifest };
};

// A lumpy blob, for blood and goo splats.
export const blobPath = (cx, cy, radius, seed) => {
  const points = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    const r = radius * (1 + 0.22 * Math.sin(a * 3 + seed) + 0.14 * Math.cos(a * 5 + seed * 2));
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(points[13], points[0]);
  let d = `M${start[0].toFixed(1)} ${start[1].toFixed(1)}`;
  points.forEach((p, i) => {
    const m = mid(p, points[(i + 1) % points.length]);
    d += `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${m[0].toFixed(1)} ${m[1].toFixed(1)}`;
  });
  return `${d}Z`;
};

export const splatSvg = (color, light) =>
  `<path d="${blobPath(32, 32, 17, 1.3)}" fill="${color}"/>` +
  [[9, 14, 3.5], [55, 20, 2.6], [52, 52, 3.2], [12, 50, 2.4], [33, 6, 2]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join("") +
  `<ellipse cx="26" cy="26" rx="5" ry="3" fill="${light}" opacity="0.5"/>`;

export const egg = (cx, top, w, h) => {
  const bottom = top + h, mid = top + h * 0.6, l = cx - w / 2, r = cx + w / 2;
  return `M${cx} ${top}C${cx - w * 0.33} ${top} ${l} ${mid - h * 0.22} ${l} ${mid}C${l} ${bottom - h * 0.12} ${cx - w * 0.3} ${bottom} ${cx} ${bottom}C${cx + w * 0.3} ${bottom} ${r} ${bottom - h * 0.12} ${r} ${mid}C${r} ${mid - h * 0.22} ${cx + w * 0.33} ${top} ${cx} ${top}Z`;
};

export const spark = (x, y) =>
  `<path d="M${x} ${y - 4.5}l1.6 3.4 3.7.3-2.8 2.4.9 3.6-3.4-1.9-3.2 2 .8-3.6-2.8-2.4 3.7-.4z" fill="#ffd23f"/><circle cx="${x}" cy="${y}" r="1.6" fill="#ff6b1a"/>`;

export const shadow = (cy = 59.5, rx = 15) => `<ellipse cx="32" cy="${cy}" rx="${rx}" ry="3.5" fill="rgba(0,0,0,0.3)"/>`;

// Tear streams down both cheeks, for the dead faces.
export const tearStreams = (leftX, rightX, top, bottom) =>
  `<path d="M${leftX} ${top}q-1.5 ${(bottom - top) / 2}-2.5 ${bottom - top}M${rightX} ${top}q1.5 ${(bottom - top) / 2} 2.5 ${bottom - top}" stroke="#6ec6ff" stroke-width="2.2" fill="none" stroke-linecap="round"/>` +
  `<circle cx="${leftX - 2.5}" cy="${bottom + 1.5}" r="1.6" fill="#6ec6ff"/><circle cx="${rightX + 2.5}" cy="${bottom + 1.5}" r="1.6" fill="#6ec6ff"/>`;

export const squeezedEyes = (lx, rx, y, color = "#2b1a12") =>
  `<path d="M${lx - 2} ${y - 2}l3.5 2-3.5 2M${rx + 2} ${y - 2}l-3.5 2 3.5 2" stroke="${color}" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;

export const wailingMouth = (y) =>
  `<ellipse cx="32" cy="${y}" rx="3.2" ry="2.8" fill="#5a1a14"/><ellipse cx="32" cy="${y + 1.4}" rx="1.8" ry="1" fill="#e57373"/>`;
