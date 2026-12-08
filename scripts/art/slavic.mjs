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

const diamonds = [8, 20, 32, 44, 56].map((x) => `<path d="M${x} 30.5l5.5 5.5-5.5 5.5-5.5-5.5z" fill="${RED}"/><circle cx="${x}" cy="36" r="1.3" fill="${CREAM}"/>`).join("");
svg("wall.svg",
  `<rect width="64" height="64" fill="#6b4226"/><rect x="2" y="2" width="60" height="60" rx="4" fill="#f2e8d5"/>` +
  `<rect x="2" y="2" width="60" height="10" rx="4" fill="#8b5a33"/><rect x="2" y="9" width="60" height="3" fill="#6b4226"/>` +
  `<path d="M2 28.5h60M2 43.5h60" stroke="${RED}" stroke-width="1.2" stroke-dasharray="2 2"/>` + diamonds +
  `<rect x="2" y="54" width="60" height="8" rx="3" fill="#ddcfb5"/>`);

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
svg("item-fire.svg", badge("#e65100") +
  `<path d="M24 23C18 31 20 46 34 52c6 2 8-2 4-6-8-6-8-16-6-22z" fill="#d32f2f" stroke="${DARK_RED}" stroke-width="1.5"/>` +
  `<path d="M24.5 28c-2 6-1 13 4 18" stroke="#ff8a80" stroke-width="2" fill="none" stroke-linecap="round"/>` +
  `<path d="M22 23q5-5 11 0z" fill="#388e3c"/><path d="M28 21q0-6 7-8" stroke="#2e7d32" stroke-width="3" fill="none" stroke-linecap="round"/>`);
svg("item-speed.svg", badge("#6d4c2b") +
  `<path d="M27 17q-3-4 0-7M33 17q-3-4 0-7" stroke="#9e9e9e" stroke-width="1.8" fill="none" stroke-linecap="round"/>` +
  `<path d="M22 22h20l4 25q0 5-5 5H23q-5 0-5-5z" fill="#c9893a" stroke="#7a4a1a" stroke-width="2" stroke-linejoin="round"/>` +
  `<path d="M19 22h26" stroke="#7a4a1a" stroke-width="3" stroke-linecap="round"/><path d="M20 22l-4-3" stroke="#7a4a1a" stroke-width="2.5" stroke-linecap="round"/>` +
  `<path d="M44 30l12-8" stroke="#5b3a1e" stroke-width="4" stroke-linecap="round"/>` +
  `<path d="M21 37h24" stroke="${RED}" stroke-width="2" stroke-dasharray="3 2"/>`);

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
  playerColors: colors.map(([c]) => c),
  effects: { blood: "#b3121b", tear: "#6ec6ff", dust: "#d8c7a3" },
  sounds: { walk: "grass" },
});
