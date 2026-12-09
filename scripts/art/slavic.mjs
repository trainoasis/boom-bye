import { egg, shadow, spark, splatSvg, squeezedEyes, tearStreams, themeWriter, wailingMouth } from "./lib.mjs";

const { svg, manifest } = themeWriter("slavic");
const RED = "#c62828", DARK_RED = "#7f1414", CREAM = "#fbf3e2", GOLD = "#f2b631";

const daisy = (x, y) =>
  [0, 72, 144, 216, 288].map((a) => `<circle cx="${(x + 2 * Math.cos((a * Math.PI) / 180)).toFixed(2)}" cy="${(y + 2 * Math.sin((a * Math.PI) / 180)).toFixed(2)}" r="1.4" fill="#fffaf0"/>`).join("") +
  `<circle cx="${x}" cy="${y}" r="1.1" fill="${GOLD}"/>`;

svg("floor.svg",
  `<rect width="64" height="64" fill="#5e9a3a"/><rect x="0.5" y="0.5" width="63" height="63" fill="none" stroke="#558c34"/>` +
  `<path d="M9 21l2-5 2 5M45 41l2-5 2 5M25 55l2-5 2 5M53 23l1.5-4 1.5 4" stroke="#4a7f2e" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
  daisy(50, 12) + daisy(14, 44) + `<circle cx="36" cy="27" r="1.6" fill="#3f6fd1"/><circle cx="31" cy="48" r="1.4" fill="${RED}"/>`);

// Walls: village buildings inside the board, a woven fence around it.
const GRASS = `<rect width="64" height="64" fill="#5e9a3a"/>`;
const ground = `<ellipse cx="32" cy="58" rx="27" ry="4.5" fill="rgba(0,0,0,0.28)"/>`;
// Shingle lines across a roof that peaks at (32, top) and is halfWidth wide at its base.
const shingles = (top, base, halfWidth = 28) => [1, 2, 3].map((i) => {
  const y = top + ((base - top) * i) / 4;
  const half = (halfWidth * i) / 4 - 2;
  return `<path d="M${32 - half} ${y}h${half * 2}" stroke="rgba(0,0,0,0.25)" stroke-width="1.2"/>`;
}).join("");

// Log cabin with blue shutters and a chimney.
const logCabin =
  GRASS + ground +
  `<rect x="43" y="9" width="7" height="14" fill="#8d8d8d" stroke="#5f5f5f"/>` +
  `<rect x="10" y="30" width="44" height="27" fill="#8b5a2b"/>` +
  [33, 38, 43, 48, 53].map((y) => `<path d="M10 ${y}h44" stroke="#5e3a19" stroke-width="1.4"/><circle cx="10" cy="${y - 2.5}" r="2.6" fill="#b07a45" stroke="#5e3a19"/><circle cx="54" cy="${y - 2.5}" r="2.6" fill="#b07a45" stroke="#5e3a19"/>`).join("") +
  `<path d="M3 32L32 9L61 32Z" fill="#5d4037" stroke="#3e2723" stroke-width="1.5" stroke-linejoin="round"/>` + shingles(9, 32, 29) +
  `<path d="M15 31L32 18L49 31Z" fill="#a1673a" stroke="#3e2723"/><path d="M32 22l3 3-3 3-3-3z" fill="${RED}"/>` +
  `<rect x="19" y="37" width="7" height="13" fill="#1e5bb8" stroke="#0f2f63"/><rect x="38" y="37" width="7" height="13" fill="#1e5bb8" stroke="#0f2f63"/>` +
  `<rect x="26" y="37" width="12" height="13" fill="#ffe08a" stroke="#f2e8d5" stroke-width="2"/><path d="M32 37v13M26 43.5h12" stroke="#f2e8d5" stroke-width="1.6"/>`;

// Whitewashed cottage with a thatched roof and geraniums in the window box.
const cottage =
  GRASS + ground +
  `<rect x="11" y="31" width="42" height="26" fill="#f3ead7" stroke="#cbbf9f"/><rect x="11" y="52" width="42" height="5" fill="#c9b58f"/>` +
  `<rect x="36" y="38" width="11" height="19" rx="1" fill="#7a4a1a" stroke="#4e2d0e"/><circle cx="44" cy="48" r="1" fill="#f2b631"/>` +
  `<rect x="16" y="37" width="13" height="10" fill="#8fc3ff" stroke="#6b4226" stroke-width="2"/><path d="M22.5 37v10" stroke="#6b4226" stroke-width="1.5"/>` +
  `<rect x="15" y="47" width="15" height="3.5" fill="#6b4226"/>` +
  [17, 20.5, 24, 27.5].map((x, i) => `<circle cx="${x}" cy="46" r="1.9" fill="${i % 2 ? "#e53935" : "#d81b60"}"/>`).join("") +
  `<path d="M5 34Q8 20 19 12L45 12Q56 20 59 34Z" fill="#d9b25a" stroke="#a8822f" stroke-width="1.5"/>` +
  [14, 20, 26, 32, 38, 44, 50].map((x) => `<path d="M${x} 15q-1 9-2 18" stroke="#b8902f" stroke-width="1.2" fill="none"/>`).join("") +
  `<path d="M6 33.5h52" stroke="#a8822f" stroke-width="2"/>`;

// Kozolec: a wooden hayrack with hay hung between the rungs, under a small roof.
const hayrack =
  GRASS + ground +
  [12, 30, 48].map((x) => `<rect x="${x}" y="17" width="4.5" height="41" fill="#6b4226" stroke="#3e2723"/>`).join("") +
  [23, 30, 37, 44, 51].map((y) => `<path d="M10 ${y}h44" stroke="#8b5a33" stroke-width="2"/>`).join("") +
  [[16.5, 24, 13.5], [34.5, 24, 13.5], [16.5, 31, 13.5], [34.5, 38, 13.5], [16.5, 45, 13.5], [34.5, 45, 13.5]]
    .map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="5" rx="2" fill="#e2b84a"/><path d="M${x + 2} ${y + 5}l-1 3M${x + 7} ${y + 5}l1 3M${x + 11} ${y + 5}l-1 2" stroke="#d9a63a" stroke-width="1.2"/>`).join("") +
  `<path d="M5 20L32 7L59 20Z" fill="#5d4037" stroke="#3e2723" stroke-width="1.5" stroke-linejoin="round"/>` + shingles(7, 20, 27);

// Čebelnjak: a beehouse with painted hive fronts and a couple of bees.
const hiveColors = ["#e53935", "#1e5bb8", "#f2b631", "#2e8b3e", "#7b3fa0", "#e8711a", "#12857f", "#d81b60"];
const beehouse =
  GRASS + ground +
  `<rect x="9" y="28" width="46" height="29" fill="#a1673a" stroke="#5e3a19"/>` +
  hiveColors.map((c, i) => {
    const x = 12 + (i % 4) * 10.5, y = 31 + Math.floor(i / 4) * 12.5;
    return `<rect x="${x}" y="${y}" width="9" height="10" rx="1" fill="${c}" stroke="#3e2723" stroke-width="0.8"/><circle cx="${x + 4.5}" cy="${y + 4}" r="1.5" fill="#fbf3e2"/><rect x="${x + 2.5}" y="${y + 7.5}" width="4" height="1.2" fill="#1a1a1a"/>`;
  }).join("") +
  `<path d="M4 30L32 12L60 30Z" fill="#b23a2a" stroke="#6e1f17" stroke-width="1.5" stroke-linejoin="round"/>` + shingles(12, 30, 28) +
  [[52, 20], [58, 26]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="1.6" fill="#f2b631"/><path d="M${x - 0.5} ${y - 1.5}v3" stroke="#1a1a1a" stroke-width="0.9"/><ellipse cx="${x}" cy="${y - 2}" rx="1.5" ry="1" fill="#fff" opacity="0.8"/>`).join("");

["wall-1.svg", "wall-2.svg", "wall-3.svg", "wall-4.svg"].forEach((name, i) => svg(name, [logCabin, cottage, hayrack, beehouse][i]));

// Woven wattle fence around the village.
svg("fence.svg",
  GRASS +
  `<path d="M0 58h64" stroke="#4a7f2e" stroke-width="5"/>` +
  [8, 32, 56].map((x) => `<rect x="${x - 2.5}" y="12" width="5" height="47" rx="2.5" fill="#6b4226" stroke="#3e2723"/>`).join("") +
  [22, 31, 40, 49].map((y, i) => `<path d="M0 ${y}${i % 2 ? "Q8 " + (y + 3) + " 16 " + y + "T32 " + y + "T48 " + y + "T64 " + y : "Q8 " + (y - 3) + " 16 " + y + "T32 " + y + "T48 " + y + "T64 " + y}" stroke="#a87a4a" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M0 ${y - 1.5}${i % 2 ? "Q8 " + (y + 1.5) + " 16 " + (y - 1.5) + "T32 " + (y - 1.5) + "T48 " + (y - 1.5) + "T64 " + (y - 1.5) : "Q8 " + (y - 4.5) + " 16 " + (y - 1.5) + "T32 " + (y - 1.5) + "T48 " + (y - 1.5) + "T64 " + (y - 1.5)}" stroke="#c49a6c" stroke-width="1.2" fill="none"/>`).join(""));

svg("block.svg",
  `<rect width="64" height="64" fill="#5e9a3a"/>` +
  `<rect x="5" y="9" width="54" height="49" rx="10" fill="#e2b84a" stroke="#a37519" stroke-width="2.5"/>` +
  `<path d="M11 19h9M28 23h7M11 33h8M27 37h9M48 30h5M11 47h8M27 50h8M47 45h6" stroke="#c99428" stroke-width="2" stroke-linecap="round"/>` +
  `<path d="M22 9v49M42 9v49" stroke="#8a5a1c" stroke-width="3"/>` +
  `<path d="M10 15q4-4 10-4" stroke="#f5d784" stroke-width="2.5" fill="none" stroke-linecap="round"/>` +
  `<path d="M29 9l-3-5M34 9l2-5M49 10l4-4M14 10l-3-4" stroke="#d9a63a" stroke-width="1.8" stroke-linecap="round"/>`);

svg("bomb.svg",
  shadow(59, 13) +
  `<path d="${egg(32, 12, 38, 46)}" fill="${RED}" stroke="${DARK_RED}" stroke-width="2"/>` +
  `<path d="M14.5 36q17.5 6 35 0M14.6 46q17.4 6 34.8 0" stroke="${CREAM}" stroke-width="2.6" fill="none"/>` +
  `<path d="M16 41.6l4-3 4 3 4-3 4 3 4-3 4 3 4-3 4 3" stroke="${GOLD}" stroke-width="1.8" fill="none" stroke-linejoin="round"/>` +
  `<path d="M32 19l3.5 4.5-3.5 4.5-3.5-4.5z" fill="${CREAM}"/><circle cx="24" cy="27" r="1.6" fill="${CREAM}"/><circle cx="40" cy="27" r="1.6" fill="${CREAM}"/>` +
  `<circle cx="32" cy="53" r="1.5" fill="${CREAM}"/>` +
  `<path d="M32 12q2-7 9-7" stroke="#6b4a2b" stroke-width="2.4" fill="none" stroke-linecap="round"/>` + spark(43, 5));

svg("flame.svg",
  `<defs><radialGradient id="f" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#fff3c4"/><stop offset="0.35" stop-color="#ffc93c"/><stop offset="0.75" stop-color="#f0621f"/><stop offset="1" stop-color="${RED}"/></radialGradient></defs>` +
  `<rect x="2" y="2" width="60" height="60" rx="18" fill="url(#f)"/>`);

const badge = (stitchColor) =>
  `<rect x="5" y="5" width="54" height="54" rx="10" fill="${CREAM}" stroke="${stitchColor}" stroke-width="3"/>` +
  `<rect x="10" y="10" width="44" height="44" rx="6" fill="none" stroke="${stitchColor}" stroke-width="1.5" stroke-dasharray="3 2"/>`;
svg("item-bomb.svg", badge(RED) +
  `<path d="${egg(32, 16, 24, 31)}" fill="${RED}" stroke="${DARK_RED}" stroke-width="1.5"/>` +
  `<path d="M21 34q11 4 22 0" stroke="${CREAM}" stroke-width="2" fill="none"/><path d="M22 38.5l3-2 3 2 3-2 3 2 3-2 3 2 3-2" stroke="${GOLD}" stroke-width="1.4" fill="none"/>` +
  `<path d="M32 22l2.5 3-2.5 3-2.5-3z" fill="${CREAM}"/>`);
// A layered folk flame: each colour is a smaller copy of the one behind it.
const flame = (cx, top, w, h, colors) => colors.map((c, i) => {
  const k = 1 - i * 0.28, ww = w * k, hh = h * k, t = top + h - hh, l = cx - ww / 2, r = cx + ww / 2, b = top + h;
  return `<path d="M${cx} ${t}C${cx + ww * 0.15} ${t + hh * 0.25} ${r} ${t + hh * 0.38} ${r} ${t + hh * 0.66}C${r} ${b - hh * 0.08} ${cx + ww * 0.25} ${b} ${cx} ${b}C${cx - ww * 0.25} ${b} ${l} ${b - hh * 0.08} ${l} ${t + hh * 0.66}C${l} ${t + hh * 0.45} ${cx - ww * 0.28} ${t + hh * 0.4} ${cx - ww * 0.18} ${t + hh * 0.22}C${cx - ww * 0.08} ${t + hh * 0.34} ${cx - ww * 0.02} ${t + hh * 0.36} ${cx + ww * 0.02} ${t + hh * 0.3}C${cx - ww * 0.04} ${t + hh * 0.18} ${cx - ww * 0.02} ${t + hh * 0.08} ${cx} ${t}Z" fill="${c}"/>`;
}).join("");
// More fire: a kres, the midsummer bonfire.
svg("item-fire.svg", badge("#e65100") +
  `<path d="M15 51L49 41" stroke="#6b4226" stroke-width="7" stroke-linecap="round"/><path d="M15 41L49 51" stroke="#8b5a2b" stroke-width="7" stroke-linecap="round"/>` +
  `<circle cx="15" cy="51" r="3.4" fill="#c49a6c" stroke="#6b4226"/><circle cx="49" cy="51" r="3.4" fill="#c49a6c" stroke="#6b4226"/>` +
  flame(32, 11, 28, 35, [RED, "#f57c00", "#ffd23f"]) +
  `<circle cx="20" cy="18" r="1.4" fill="#f57c00"/><circle cx="45" cy="15" r="1.2" fill="#ffd23f"/><circle cx="42" cy="22" r="1" fill="#f57c00"/>`);
svg("item-speed.svg", badge("#6d4c2b") +
  `<path d="M27 17q-3-4 0-7M33 17q-3-4 0-7" stroke="#9e9e9e" stroke-width="1.8" fill="none" stroke-linecap="round"/>` +
  `<path d="M22 22h20l4 25q0 5-5 5H23q-5 0-5-5z" fill="#c9893a" stroke="#7a4a1a" stroke-width="2" stroke-linejoin="round"/>` +
  `<path d="M19 22h26" stroke="#7a4a1a" stroke-width="3" stroke-linecap="round"/><path d="M20 22l-4-3" stroke="#7a4a1a" stroke-width="2.5" stroke-linecap="round"/>` +
  `<path d="M44 30l12-8" stroke="#5b3a1e" stroke-width="4" stroke-linecap="round"/>` +
  `<path d="M21 37h24" stroke="${RED}" stroke-width="2" stroke-dasharray="3 2"/>`);
// Kick: a leg in a woven bast shoe (lapti), kicking a little egg bomb away.
const weave = [...Array(12)].map((_, i) => {
  const o = i * 4;
  return `<path d="M${o} 30l20 20M${o + 20} 30l-20 20" stroke="#a8743a" stroke-width="1"/>`;
}).join("");
svg("item-kick.svg", badge(GOLD) +
  `<defs><clipPath id="lapti"><path d="M14 36q0-3 3-3h12q2 3 6 4l8 2q5 1 5 5t-5 4H17q-3 0-3-3z"/></clipPath></defs>` +
  `<rect x="15" y="14" width="13" height="21" rx="2" fill="${CREAM}" stroke="#7a4a1a" stroke-width="1.5"/>` +
  `<path d="M15 18l13 6M28 18l-13 6M15 26l13 6M28 26l-13 6" stroke="${RED}" stroke-width="1.8"/>` +
  `<path d="M14 36q0-3 3-3h12q2 3 6 4l8 2q5 1 5 5t-5 4H17q-3 0-3-3z" fill="#d9b46a"/>` +
  `<g clip-path="url(#lapti)">${weave}</g>` +
  `<path d="M14 36q0-3 3-3h12q2 3 6 4l8 2q5 1 5 5t-5 4H17q-3 0-3-3z" fill="none" stroke="#7a4a1a" stroke-width="1.8" stroke-linejoin="round"/>` +
  `<path d="M36 18h5M34 24h6" stroke="#6d4c2b" stroke-width="1.8" stroke-linecap="round"/>` +
  `<path d="${egg(45, 15, 10, 13)}" fill="${RED}" stroke="${DARK_RED}" stroke-width="1.3"/>` +
  `<path d="M41.5 23q3.5 2 7 0" stroke="${CREAM}" stroke-width="1.3" fill="none"/>`);

svg("splat.svg", splatSvg("#b3121b", "#ff6b6b"));

// Players: folk-doll heads with rosy cheeks, a tunic in the player colour, and one of four hats.
const colors = [
  ["#d32f2f", "#7f1414"], ["#1e5bb8", "#0f2f63"], ["#2e8b3e", "#14491f"], ["#e0a800", "#7a5a00"],
  ["#7b3fa0", "#3f1c55"], ["#e8711a", "#7a360a"], ["#12857f", "#08403d"], ["#d14a8b", "#6d1f47"],
];
const hats = {
  ushanka: () =>
    `<rect x="16" y="21" width="6" height="12" rx="3" fill="#8d6e63" stroke="#4e342e" stroke-width="1.2"/><rect x="42" y="21" width="6" height="12" rx="3" fill="#8d6e63" stroke="#4e342e" stroke-width="1.2"/>` +
    `<path d="M18 20Q18 8 32 8Q46 8 46 20Z" fill="#6d4c3d" stroke="#4e342e" stroke-width="1.2"/>` +
    `<rect x="17" y="16" width="30" height="7" rx="3.5" fill="#8d6e63" stroke="#4e342e" stroke-width="1.2"/><circle cx="32" cy="12.5" r="2.2" fill="${RED}"/>`,
  kerchief: (scarf) =>
    `<path d="M16.5 27Q16.5 10 32 10Q47.5 10 47.5 27Q47.5 37 40 41L36.5 38.5Q44 33 43 24Q32 15 21 24Q20 33 27.5 38.5L24 41Q16.5 37 16.5 27Z" fill="${scarf}" stroke="#2b1b12" stroke-width="1.2"/>` +
    `<circle cx="24" cy="15" r="1.3" fill="#fff"/><circle cx="32" cy="12.5" r="1.3" fill="#fff"/><circle cx="40" cy="15" r="1.3" fill="#fff"/><circle cx="19" cy="23" r="1.3" fill="#fff"/><circle cx="45" cy="23" r="1.3" fill="#fff"/>` +
    `<path d="M28.5 40.5l3.5 4.5 3.5-4.5z" fill="${scarf}" stroke="#2b1b12" stroke-width="1"/>`,
  strawHat: () =>
    `<path d="M23 18Q23 6 32 6Q41 6 41 18Z" fill="#e6c36a" stroke="#a6822d" stroke-width="1.4"/>` +
    `<ellipse cx="32" cy="18" rx="19" ry="4.5" fill="#e6c36a" stroke="#a6822d" stroke-width="1.4"/><rect x="23" y="13" width="18" height="3.5" fill="${RED}"/>` +
    `<path d="M17 18.5h30" stroke="#c9a24a" stroke-width="0.8" stroke-dasharray="2 1.5"/>`,
  wreath: () =>
    `<path d="M20 22q-5 8-3 17" stroke="${RED}" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M44 22q5 8 3 17" stroke="#1e5bb8" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
    `<path d="M19 25Q19 13 32 13Q45 13 45 25Q40 18.5 32 18.5Q24 18.5 19 25Z" fill="#6b3e1f"/>` +
    [[20, 18, RED], [25, 13.5, "#fffaf0"], [32, 12, "#1e5bb8"], [39, 13.5, "#fffaf0"], [44, 18, RED]]
      .map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#4caf50"/><circle cx="${x}" cy="${y}" r="2.4" fill="${c}"/><circle cx="${x}" cy="${y}" r="0.9" fill="${GOLD}"/>`).join(""),
};
const looks = [
  ["ushanka", true], ["kerchief", false, RED], ["strawHat", true], ["wreath", false],
  ["ushanka", false], ["kerchief", false, "#1e3a8a"], ["strawHat", false], ["wreath", false],
];
const moustache = `<path d="M25 32.5q3.5-3 7 0q3.5-3 7 0q-3.5 3-7 .5q-3.5 2.5-7-.5z" fill="#4a2c1a"/>`;

colors.forEach(([fill, dark], i) => {
  const [hat, hasMoustache, scarf] = looks[i];
  const body =
    `<path d="M17 58Q16 42 24 38.5L40 38.5Q48 42 47 58Z" fill="${fill}" stroke="${dark}" stroke-width="2"/>` +
    `<rect x="17.3" y="47" width="29.4" height="4.5" fill="${CREAM}"/>` +
    [22, 27, 32, 37, 42].map((x) => `<path d="M${x} 49.25l2-2 2 2-2 2z" fill="${RED}"/>`).join("") +
    `<circle cx="32" cy="27" r="13" fill="#f4cfa6" stroke="#8a5a3c" stroke-width="1.6"/>` +
    `<circle cx="24.5" cy="31" r="2.8" fill="#e57373" opacity="0.75"/><circle cx="39.5" cy="31" r="2.8" fill="#e57373" opacity="0.75"/>`;
  const alive =
    `<circle cx="27.5" cy="26.5" r="1.9" fill="#2b1a12"/><circle cx="36.5" cy="26.5" r="1.9" fill="#2b1a12"/>` +
    (hasMoustache ? moustache : `<path d="M29.5 33.5q2.5 2 5 0" stroke="#8a3a2a" stroke-width="1.4" fill="none" stroke-linecap="round"/>`);
  const dead = squeezedEyes(27.5, 36.5, 26.5) + wailingMouth(35.2) + (hasMoustache ? moustache : "") + tearStreams(26, 38, 29, 37);
  svg(`player-${i + 1}.svg`, shadow() + body + alive + hats[hat](scarf));
  svg(`player-${i + 1}-dead.svg`, shadow() + body + dead + hats[hat](scarf));
});

// UI decorations used by theme.css
svg("embroidery.svg",
  `<path d="M6 1l5 5-5 5-5-5z" fill="${RED}"/><path d="M6 4l2 2-2 2-2-2z" fill="${CREAM}"/><path d="M17 4v4M15 6h4" stroke="${RED}" stroke-width="1.6"/>`,
  "0 0 24 12", 24, 12);
svg("pattern.svg",
  `<path d="M24 4l20 20-20 20L4 24z" fill="none" stroke="rgba(150,100,60,0.10)" stroke-width="2"/><circle cx="24" cy="24" r="2.5" fill="rgba(198,40,40,0.10)"/>`,
  "0 0 48 48", 48, 48);
svg("ornament.svg",
  `<path d="M10 12h70M120 12h70" stroke="${RED}" stroke-width="2" stroke-dasharray="4 3"/>` +
  `<path d="M100 1l11 11-11 11-11-11z" fill="${RED}"/><path d="M100 6l6 6-6 6-6-6z" fill="${CREAM}"/><path d="M100 9.5l2.5 2.5-2.5 2.5-2.5-2.5z" fill="${RED}"/>` +
  `<path d="M84 12l-5-5-5 5 5 5zM116 12l5-5 5 5-5 5z" fill="${GOLD}"/><circle cx="6" cy="12" r="3" fill="${RED}"/><circle cx="194" cy="12" r="3" fill="${RED}"/>`,
  "0 0 200 24", 200, 24);

manifest({
  name: "Slavic village",
  wall: ["wall-1.svg", "wall-2.svg", "wall-3.svg", "wall-4.svg"],
  extra: { "wall.border": "fence.svg" },
  playerColors: colors.map(([c]) => c),
  effects: { blood: "#b3121b", tear: "#6ec6ff", dust: "#d8c7a3" },
  sounds: { walk: "grass" },
});
