import { shadow, spark, splatSvg, squeezedEyes, tearStreams, themeWriter, wailingMouth } from "./lib.mjs";

const { svg, manifest } = themeWriter("library");
const INK = "#1d2b66", PAPER = "#f6eedb", BROWN = "#7a5a36";
const BOOK_COLORS = ["#8e2b2b", "#2c5a8c", "#2f6b3a", "#c49a2c", "#6b3f8c", "#b5562a", "#3c7f7a", "#7a2f4f"];

const parquet =
  `<rect width="64" height="64" fill="#a8733f"/>` +
  [0, 16, 32, 48].map((y, i) => `<rect x="0" y="${y}" width="64" height="16" fill="${i % 2 ? "#a06d3a" : "#ad7843"}"/>`).join("") +
  `<path d="M0 16h64M0 32h64M0 48h64M40 0v16M18 16v16M52 32v16M28 48v16" stroke="#7f5229"/>` +
  `<path d="M6 7h14M44 23h10M8 40h18M34 57h12" stroke="#b98a55" stroke-width="1" opacity="0.7"/>`;
svg("floor.svg", parquet);

// Bookshelf wall: two shelves of book spines with gold bands.
const spines = (bottom, seed) => {
  let x = 5, out = "", n = seed;
  while (x < 57) {
    n = (n * 9301 + 49297) % 233280;
    const w = 5 + (n % 4);
    const h = 16 + (n % 7);
    const width = Math.min(w, 59 - x);
    const color = BOOK_COLORS[n % BOOK_COLORS.length];
    out += `<rect x="${x}" y="${bottom - h}" width="${width}" height="${h}" fill="${color}" stroke="#1a0f06" stroke-width="0.6"/>`;
    out += `<path d="M${x + 0.8} ${bottom - h + 3}h${width - 1.6}M${x + 0.8} ${bottom - 4}h${width - 1.6}" stroke="#e3c46a" stroke-width="1"/>`;
    x += width;
  }
  return out;
};
svg("wall.svg",
  `<rect width="64" height="64" fill="#4a2f18"/><rect x="4" y="4" width="56" height="56" fill="#24160a"/>` +
  spines(30, 7) + spines(58, 23) +
  `<rect x="2" y="29" width="60" height="4" fill="#6b4423"/><rect x="0" y="0" width="64" height="4" fill="#5c3a1d"/><rect x="0" y="59" width="64" height="5" fill="#5c3a1d"/>`);

const book = (x, y, w, color, tilt = 0) =>
  `<g transform="rotate(${tilt} ${x + w / 2} ${y + 4.5})"><rect x="${x}" y="${y}" width="${w}" height="9" rx="1.5" fill="${color}" stroke="#1a0f06" stroke-width="1"/>` +
  `<rect x="${x + w - 6}" y="${y + 1.5}" width="5" height="6" fill="${PAPER}"/><path d="M${x + w - 6} ${y + 3.5}h5M${x + w - 6} ${y + 5.5}h5" stroke="#c9bb99" stroke-width="0.6"/>` +
  `<path d="M${x + 3} ${y + 4.5}h${w - 12}" stroke="#e3c46a" stroke-width="1"/></g>`;
svg("block.svg",
  parquet + shadow(57, 24) +
  book(8, 46, 48, "#2c5a8c") + book(11, 37, 44, "#8e2b2b", -2) + book(7, 28, 46, "#2f6b3a", 1.5) + book(12, 19, 40, "#c49a2c", -3) + book(10, 10, 42, "#6b3f8c", 2));

const inkBottle = (s = 1, dx = 0, dy = 0) =>
  `<g transform="translate(${dx} ${dy}) scale(${s})">` +
  `<rect x="17" y="26" width="30" height="30" rx="7" fill="${INK}" stroke="#0d1435" stroke-width="2"/>` +
  `<rect x="26" y="18" width="12" height="9" rx="2" fill="${INK}" stroke="#0d1435" stroke-width="2"/>` +
  `<rect x="25" y="13" width="14" height="7" rx="2" fill="#c49a6c" stroke="${BROWN}" stroke-width="1.5"/>` +
  `<rect x="21" y="34" width="22" height="14" rx="2" fill="${PAPER}" stroke="#a88f63"/>` +
  `<path d="M32 37q-4 5-4 7a4 4 0 0 0 8 0q0-2-4-7z" fill="${INK}"/>` +
  `<path d="M20 30v16" stroke="#fff" stroke-width="2" opacity="0.3" stroke-linecap="round"/></g>`;
svg("bomb.svg", shadow(59, 15) + inkBottle() + `<path d="M32 13q2-7 9-8" stroke="#6b4a2b" stroke-width="2.4" fill="none" stroke-linecap="round"/>` + spark(43, 5));

svg("flame.svg",
  `<defs><radialGradient id="f" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#d9d3ff"/><stop offset="0.4" stop-color="#6f5ae0"/><stop offset="0.8" stop-color="#2a1d7a"/><stop offset="1" stop-color="#140d40"/></radialGradient></defs>` +
  `<rect x="2" y="2" width="60" height="60" rx="18" fill="url(#f)"/>` +
  `<rect x="12" y="14" width="7" height="9" fill="${PAPER}" transform="rotate(-20 15 18)"/><rect x="44" y="40" width="6" height="8" fill="${PAPER}" transform="rotate(25 47 44)"/>` +
  `<circle cx="50" cy="14" r="2.5" fill="#140d40"/><circle cx="14" cy="50" r="2" fill="#140d40"/>`);

const card = (color) =>
  `<rect x="5" y="5" width="54" height="54" rx="6" fill="${PAPER}" stroke="${color}" stroke-width="2.5"/>` +
  `<path d="M10 20h44M10 32h44M10 44h44" stroke="#a9c4e8" stroke-width="0.8"/><path d="M17 8v48" stroke="#e8a0a0" stroke-width="0.8"/>`;
svg("item-bomb.svg", card(INK) + inkBottle(0.75, 8, 6));
// More fire: an ink blot with arrows out in all four directions, like a longer blast.
const arrow = (x1, y1, x2, y2) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const tip = (turn) => `${(x2 - 5 * Math.cos(a + turn)).toFixed(1)} ${(y2 - 5 * Math.sin(a + turn)).toFixed(1)}`;
  return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#5b46d1" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M${tip(-0.5)}L${x2} ${y2}L${tip(0.5)}" stroke="#5b46d1" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
};
svg("item-fire.svg", card("#6f5ae0") +
  `<path d="M32 22c5 0 4 4 8 4s5 4 3 7 1 6-3 8-5 3-8 3-6-2-8-4-5-3-4-7 0-6 3-8 4-3 9-3z" fill="#2a1d7a"/><circle cx="29" cy="29" r="2.2" fill="#8f7cff"/>` +
  arrow(32, 19, 32, 9) + arrow(32, 45, 32, 55) + arrow(19, 32, 9, 32) + arrow(45, 32, 55, 32));
svg("item-speed.svg", card("#e94b3c") +
  `<path d="M4 28h7M2 34h9M5 40h6" stroke="${BROWN}" stroke-width="1.8" stroke-linecap="round"/>` +
  `<path d="M13 42q0-13 8-15l6 6q8 2 14 2q13 0 15 9v3H13z" fill="#e94b3c" stroke="#7a2a20" stroke-width="1.5" stroke-linejoin="round"/>` +
  `<rect x="12" y="44" width="45" height="5" rx="2.5" fill="#fff" stroke="#999"/>` +
  `<path d="M25 33l4-3M29 35l4-3M33 37l4-3" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>`);
// Kick: a slipper sending an ink bottle sliding off the page.
svg("item-kick.svg", card("#2e9e5b") +
  inkBottle(0.42, 32, 2) +
  `<path d="M30 16h6M28 22h8M30 28h5" stroke="${BROWN}" stroke-width="1.8" stroke-linecap="round"/>` +
  `<path d="M12 22h12v12l12 3q8 2 8 8v3H12z" fill="#2e9e5b" stroke="#1d5e38" stroke-width="1.8" stroke-linejoin="round"/>` +
  `<rect x="11" y="47" width="35" height="5" rx="2.5" fill="#fff" stroke="#999"/>` +
  `<path d="M24 37l3-3M28 38l3-3" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/><path d="M12 26h12" stroke="#1d5e38" stroke-width="1.5"/>`);

svg("splat.svg", splatSvg("#b3121b", "#ff6b6b"));

// Players: bookworms in glasses and a sweater in the player colour, each carrying a book.
const colors = [
  ["#c0392b", "#6e1f17"], ["#2e6fb7", "#173a63"], ["#2f8f4e", "#174a28"], ["#d4a017", "#6e530b"],
  ["#7d3c98", "#401e4f"], ["#d35400", "#6e2c00"], ["#16a085", "#0a5244"], ["#c2185b", "#640c2f"],
];
const skins = ["#f4cfa6", "#8d5524", "#e0ac69", "#c68642", "#ffdbac", "#a0673f", "#f1c27d", "#d9a066"];
const hairColors = ["#4a2c1a", "#1b1b1b", "#9e9e9e", "#b5651d", "#2b1b12", "#e0c068", "#1b1b1b", "#7a3b1b"];
const styles = ["sidePart", "bun", "beard", "curly", "bun", "sidePart", "curly", "beard"];
const bookColors = ["#5d4037", "#283593", "#1b5e20", "#6a1b9a", "#b71c1c", "#004d40", "#37474f", "#795548"];

const hair = {
  sidePart: (c) => `<path d="M19 25Q19 12 32 12Q46 12 45 24Q40 17 30 18Q24 19 19 25Z" fill="${c}"/>`,
  bun: (c) => `<circle cx="32" cy="11" r="5" fill="${c}"/><path d="M19 25Q19 13 32 13Q45 13 45 25Q41 18 32 18Q23 18 19 25Z" fill="${c}"/>`,
  beard: (c) => `<path d="M20 22q1-6 4-7M44 22q-1-6-4-7" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M20 30Q21 42 32 42Q43 42 44 30Q39 35.5 32 35.5Q25 35.5 20 30Z" fill="${c}"/>`,
  curly: (c) => [[21, 19], [25, 15], [30, 13], [35, 13], [40, 15], [43, 19], [19, 24], [45, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="${c}"/>`).join(""),
};
const glasses = (cracked) =>
  `<path d="M22.9 26h-3.4M41.1 26h3.4M31 26.2h2" stroke="#2b2b2b" stroke-width="1.4"/>` +
  `<circle cx="27" cy="26.5" r="4.4" fill="#fff" fill-opacity="0.25" stroke="#2b2b2b" stroke-width="1.6"/><circle cx="37" cy="26.5" r="4.4" fill="#fff" fill-opacity="0.25" stroke="#2b2b2b" stroke-width="1.6"/>` +
  (cracked ? `<path d="M24 23.5l2.5 2.5-1 2 3 2M39 23l-1.5 3 2 1.5" stroke="#2b2b2b" stroke-width="0.9" fill="none"/>` : `<path d="M24.5 24.5q1-1.5 2.5-1.5M34.5 24.5q1-1.5 2.5-1.5" stroke="#fff" stroke-width="1" fill="none"/>`);

colors.forEach(([fill, dark], i) => {
  const skin = skins[i], style = styles[i];
  const body =
    `<path d="M17 58Q16 42 24 38.5L40 38.5Q48 42 47 58Z" fill="${fill}" stroke="${dark}" stroke-width="2"/>` +
    `<path d="M26.5 38.5L32 45.5L37.5 38.5Z" fill="#f3f3f3"/>` +
    `<circle cx="32" cy="27" r="13" fill="${skin}" stroke="rgba(0,0,0,0.35)" stroke-width="1.4"/>`;
  const holdBook =
    `<rect x="21" y="45" width="22" height="13" rx="1.5" fill="${bookColors[i]}" stroke="#1a0f06" stroke-width="1"/>` +
    `<path d="M25 49.5h14M25 53h9" stroke="#e3c46a" stroke-width="1.2"/>` +
    `<circle cx="21" cy="51" r="2.6" fill="${skin}" stroke="rgba(0,0,0,0.35)"/><circle cx="43" cy="51" r="2.6" fill="${skin}" stroke="rgba(0,0,0,0.35)"/>`;
  const mouthY = style === "beard" ? 33 : 33.5;
  const alive =
    `<circle cx="27" cy="26.5" r="1.5" fill="#2b1a12"/><circle cx="37" cy="26.5" r="1.5" fill="#2b1a12"/>` +
    `<path d="M29.5 ${mouthY}q2.5 2 5 0" stroke="#5a2a1a" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
  const dead = squeezedEyes(27, 37, 26.5) + wailingMouth(34.5) + tearStreams(26, 38, 30, 38);
  const hairLayer = hair[style](hairColors[i]);
  svg(`player-${i + 1}.svg`, shadow() + body + hairLayer + alive + glasses(false) + holdBook);
  svg(`player-${i + 1}-dead.svg`, shadow() + body + hairLayer + dead + glasses(true) + holdBook);
});

svg("wallpaper.svg",
  `<rect width="40" height="40" fill="#1f2b23"/><path d="M0 0v40M20 0v40" stroke="#26352b" stroke-width="6"/>` +
  `<path d="M10 14l3 6-3 6-3-6z" fill="#2c3d31"/><path d="M30 34l3 6-3 6-3-6zM30 -6l3 6-3 6-3-6z" fill="#2c3d31"/>`,
  "0 0 40 40", 40, 40);

manifest({
  name: "Library",
  playerColors: colors.map(([c]) => c),
  effects: { blood: "#b3121b", tear: "#6ec6ff", dust: "#e8d9b5" },
  sounds: { walk: "carpet" },
});
