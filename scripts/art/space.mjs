import { blobPath, shadow, splatSvg, tearStreams, themeWriter } from "./lib.mjs";

const { svg, manifest } = themeWriter("space");
const CYAN = "#34e1ff", ALIEN = "#8ee07a", ALIEN_DARK = "#3f8a32";

const deck =
  `<rect width="64" height="64" fill="#141a36"/><path d="M0 .5h64M.5 0v64" stroke="#222b55"/>` +
  [[12, 14, 0.9], [47, 9, 0.7], [30, 40, 1.1], [54, 50, 0.8], [8, 52, 0.6], [22, 58, 0.5]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="0.8"/>`).join("") +
  `<path d="M40 25v6M37 28h6" stroke="#9fd8ff" stroke-width="0.8"/>`;
svg("floor.svg", deck);

svg("wall.svg",
  `<rect width="64" height="64" fill="#232a48"/><rect x="2" y="2" width="60" height="60" rx="5" fill="#4a5680"/>` +
  `<rect x="2" y="48" width="60" height="14" rx="5" fill="#3b4570"/>` +
  `<path d="M5 8q0-3 3-3h50" stroke="#7083b8" stroke-width="2.5" fill="none" stroke-linecap="round"/>` +
  `<rect x="2" y="26" width="60" height="12" fill="#1c2240"/><rect x="2" y="29" width="60" height="6" fill="${CYAN}" opacity="0.3"/><rect x="2" y="30.5" width="60" height="3" fill="${CYAN}"/>` +
  [[8, 12], [56, 12], [8, 54], [56, 54]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8" fill="#9aa8d0"/>`).join(""));

svg("block.svg",
  deck +
  `<path d="${blobPath(32, 33, 21, 2.1)}" fill="#8a7766" stroke="#4f4136" stroke-width="2"/>` +
  `<circle cx="24" cy="28" r="5" fill="#6f5f52"/><circle cx="40" cy="40" r="4" fill="#6f5f52"/><circle cx="39" cy="22" r="2.5" fill="#6f5f52"/>` +
  `<path d="M20 25.5a5 5 0 0 1 7-1.5M37.5 37.5a4 4 0 0 1 5-1" stroke="#b09d89" stroke-width="1.4" fill="none"/>` +
  `<path d="M17 22q6-10 18-10" stroke="#b09d89" stroke-width="2" fill="none" stroke-linecap="round"/>`);

const MINE_RED = "#ff3b3b";
// A light silver mine with a red glow, so it stands out on the dark deck.
const mine = (cx, cy, r, spikeLength) =>
  `<defs><radialGradient id="halo"><stop offset="0.45" stop-color="${MINE_RED}" stop-opacity="0.55"/><stop offset="1" stop-color="${MINE_RED}" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="metal" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#d3daf0"/><stop offset="1" stop-color="#8f9bc2"/></radialGradient></defs>` +
  `<circle cx="${cx}" cy="${cy}" r="${r + spikeLength + 6}" fill="url(#halo)"/>` +
  [0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
    const t = (a * Math.PI) / 180;
    const x1 = (cx + (r - 2) * Math.cos(t)).toFixed(1), y1 = (cy + (r - 2) * Math.sin(t)).toFixed(1);
    const x2 = (cx + (r + spikeLength) * Math.cos(t)).toFixed(1), y2 = (cy + (r + spikeLength) * Math.sin(t)).toFixed(1);
    return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#2b3150" stroke-width="5.5" stroke-linecap="round"/><path d="M${x1} ${y1}L${x2} ${y2}" stroke="#e6ebf8" stroke-width="3" stroke-linecap="round"/>`;
  }).join("") +
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#metal)" stroke="#2b3150" stroke-width="2"/>` +
  `<circle cx="${cx}" cy="${cy}" r="${r * 0.62}" fill="#3a4268" stroke="${MINE_RED}" stroke-width="2"/>` +
  `<circle cx="${cx}" cy="${cy}" r="${r * 0.45}" fill="${MINE_RED}" opacity="0.45"/><circle cx="${cx}" cy="${cy}" r="${r * 0.3}" fill="${MINE_RED}"/>` +
  `<circle cx="${cx - r * 0.1}" cy="${cy - r * 0.1}" r="${r * 0.1}" fill="#fff"/>`;

svg("bomb.svg", shadow(59, 14) + mine(32, 36, 16, 6));

// Lasers: a burst where the mine was, and beams along each line.
const beam = (vertical) => {
  const grad = vertical ? `x1="0" y1="0" x2="1" y2="0"` : `x1="0" y1="0" x2="0" y2="1"`;
  const rect = vertical ? `<rect x="18" y="0" width="28" height="64" fill="url(#b)"/><rect x="30" y="0" width="4" height="64" fill="#fff"/>` : `<rect x="0" y="18" width="64" height="28" fill="url(#b)"/><rect x="0" y="30" width="64" height="4" fill="#fff"/>`;
  return `<defs><linearGradient id="b" ${grad}><stop offset="0" stop-color="${CYAN}" stop-opacity="0"/><stop offset="0.3" stop-color="${CYAN}" stop-opacity="0.7"/><stop offset="0.5" stop-color="#e8fdff"/><stop offset="0.7" stop-color="${CYAN}" stop-opacity="0.7"/><stop offset="1" stop-color="${CYAN}" stop-opacity="0"/></linearGradient></defs>${rect}`;
};
const burst =
  `<defs><radialGradient id="c"><stop offset="0" stop-color="#fff"/><stop offset="0.35" stop-color="#bff6ff"/><stop offset="0.7" stop-color="${CYAN}" stop-opacity="0.8"/><stop offset="1" stop-color="${CYAN}" stop-opacity="0"/></radialGradient></defs>` +
  `<circle cx="32" cy="32" r="30" fill="url(#c)"/><path d="M32 4l4 24 24 4-24 4-4 24-4-24-24-4 24-4z" fill="#fff" opacity="0.9"/>`;
svg("flame.svg", burst);
svg("flame-center.svg", burst);
svg("flame-h.svg", beam(false));
svg("flame-v.svg", beam(true));

const badge = (color) =>
  `<rect x="5" y="5" width="54" height="54" rx="10" fill="#141b3d" stroke="${color}" stroke-width="3"/>` +
  `<path d="M11 19v-8h8M45 11h8v8M53 45v8h-8M19 53h-8v-8" stroke="${color}" stroke-width="2" fill="none" opacity="0.7"/>`;
svg("item-bomb.svg", badge(CYAN) + mine(32, 32, 9, 4));
svg("item-fire.svg", badge("#ff4dcf") +
  `<path d="M14 25h22q9 0 9 7t-9 7h-7l-4 10h-7l3-10h-8z" fill="#c0c8e0" stroke="#4a5680" stroke-width="1.5" stroke-linejoin="round"/>` +
  `<path d="M20 29v6M25 29v6" stroke="#4a5680" stroke-width="1.5"/>` +
  `<path d="M46 32h10" stroke="#ff4dcf" stroke-width="5" stroke-linecap="round" opacity="0.4"/><path d="M46 32h10" stroke="#ffd1f3" stroke-width="2" stroke-linecap="round"/>`);
svg("item-speed.svg", badge("#4dff88") +
  `<g transform="rotate(45 32 32)">` +
  `<path d="M32 11q8 8 8 21v8h-16v-8q0-13 8-21z" fill="#e6ebf5" stroke="#4a5680" stroke-width="1.5"/>` +
  `<circle cx="32" cy="26" r="3.5" fill="${CYAN}" stroke="#4a5680"/>` +
  `<path d="M24 33l-6 9h6zM40 33l6 9h-6z" fill="#ff4d6d"/><path d="M27 40q5 13 5 13q0 0 5-13z" fill="#ffd84d"/></g>`);
// Kick: a moon boot sending a mine off with a streak behind it.
svg("item-kick.svg", badge("#ffa94d") +
  `<g transform="translate(45 20) scale(0.55) translate(-32 -32)">${mine(32, 32, 9, 4)}</g>` +
  `<path d="M26 17h8M24 23h9" stroke="#ffa94d" stroke-width="2" stroke-linecap="round" opacity="0.8"/>` +
  `<path d="M14 26h14v11q10 0 14 5q3 4 0 8H14z" fill="#e6ebf5" stroke="#4a5680" stroke-width="1.8" stroke-linejoin="round"/>` +
  `<path d="M14 44h28" stroke="#4a5680" stroke-width="1.5"/><path d="M14 30h14M14 34h14" stroke="#ffa94d" stroke-width="2"/>`);

svg("splat.svg", splatSvg("#5ed64a", "#c6ff9e"));

// Players: aliens flying saucers in the player colour. Four kinds of alien.
const colors = [
  ["#ff4d6d", "#8a1530"], ["#4dabff", "#154a8a"], ["#4dff88", "#158a3d"], ["#ffd84d", "#8a6d15"],
  ["#b84dff", "#5a158a"], ["#ff9f4d", "#8a4a15"], ["#4dfff0", "#158a82"], ["#ff4dcf", "#8a1570"],
];
const antenna = (x1, x2, top = 9) => `<path d="M${x1} 17L${x2} ${top}" stroke="${ALIEN_DARK}" stroke-width="1.6"/><circle cx="${x2}" cy="${top}" r="2.2" fill="#ffe14d" stroke="${ALIEN_DARK}"/>`;
const eye = (x, y, rx = 2.6, ry = 3.6) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#111"/><circle cx="${x - 0.8}" cy="${y - 1.2}" r="0.9" fill="#fff"/>`;
const xEye = (x, y, s = 2) => `<path d="M${x - s} ${y - s}l${2 * s} ${2 * s}M${x + s} ${y - s}l${-2 * s} ${2 * s}" stroke="#111" stroke-width="1.8" stroke-linecap="round"/>`;
const kinds = [
  { top: antenna(28, 24) + antenna(36, 40), eyes: [[28, 23], [36, 23]] },
  { top: antenna(32, 32, 7), eyes: [[32, 23, 4, 4.6]] },
  { top: `<path d="M25 18l-2-5 4 3zM39 18l2-5-4 3z" fill="${ALIEN_DARK}"/>`, eyes: [[26.5, 24, 2, 2.8], [32, 21, 2, 2.8], [37.5, 24, 2, 2.8]] },
  { top: `<path d="M27 17q-3-4 0-8M32 16q2-4-1-8M37 17q3-4 0-8" stroke="${ALIEN}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`, eyes: [[28, 23], [36, 23]] },
];
colors.forEach(([fill, dark], i) => {
  const kind = kinds[i % kinds.length];
  const head = kind.top + `<ellipse cx="32" cy="25" rx="9" ry="9.5" fill="${ALIEN}" stroke="${ALIEN_DARK}" stroke-width="1.4"/>`;
  const saucer =
    `<ellipse cx="32" cy="43" rx="14" ry="5" fill="${dark}"/>` +
    `<ellipse cx="32" cy="38" rx="23" ry="7" fill="${fill}" stroke="${dark}" stroke-width="2"/>` +
    [18, 25, 32, 39, 46].map((x) => `<circle cx="${x}" cy="39" r="1.6" fill="#fff6b0"/>`).join("") +
    `<path d="M14 35q18-6 36 0" stroke="#fff" stroke-width="1.4" fill="none" opacity="0.45"/>`;
  const alive = kind.eyes.map(([x, y, rx, ry]) => eye(x, y, rx, ry)).join("") + `<path d="M30 29.5q2 1.5 4 0" stroke="${ALIEN_DARK}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
  const dead =
    kind.eyes.map(([x, y]) => xEye(x, y)).join("") + `<ellipse cx="32" cy="29.8" rx="2.2" ry="1.8" fill="#1d3d15"/>` + tearStreams(28, 36, 25, 30.5) +
    `<path d="M20 37l4 2-2 2 4 1" stroke="#fff" stroke-width="1.3" fill="none"/>` +
    `<circle cx="46" cy="30" r="3" fill="#9e9e9e" opacity="0.7"/><circle cx="49" cy="25" r="2.2" fill="#9e9e9e" opacity="0.5"/>`;
  svg(`player-${i + 1}.svg`, shadow(59.5, 16) + head + alive + saucer);
  svg(`player-${i + 1}-dead.svg`, shadow(59.5, 16) + head + dead + saucer);
});

svg("stars.svg",
  [[10, 12, 0.8], [70, 30, 1.2], [40, 60, 0.7], [100, 90, 1], [20, 100, 0.6], [85, 8, 0.5], [55, 110, 0.9], [115, 50, 0.6]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="0.7"/>`).join(""),
  "0 0 120 120", 120, 120);

manifest({
  name: "Space",
  playerColors: colors.map(([c]) => c),
  effects: { blood: "#5ed64a", tear: "#9fe8ff", dust: "#8fa0c8" },
  sounds: { walk: "hover" },
  motion: "hover",
  flames: ["flame", "flame.center", "flame.h", "flame.v"],
});
