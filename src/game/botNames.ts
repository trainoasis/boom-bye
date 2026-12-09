import { shuffled } from "./rng.ts";
import type { RngState } from "./types.ts";

const BOT_NAMES = ["Brko", "Smrko", "Dušan", "Kmet", "YOLO", "Fani", "Koza", "Gripa"];

// There are more names than bot seats, so each match draws a fresh mix. A bot never gets
// the same name as a player in the match.
export const pickBotNames = (count: number, takenNames: string[], rng: RngState) => {
  const taken = new Set(takenNames.map((n) => n.toLowerCase()));
  return shuffled(BOT_NAMES, rng)
    .filter((name) => !taken.has(name.toLowerCase()))
    .slice(0, count);
};
