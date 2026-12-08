import { CLOSING_START_TICKS, TICK_RATE } from "../game/constants";
import type { ItemKind, RoundPlayer } from "../game/types";
import type { MatchView } from "./localMatch";
import { h } from "./dom";
import { spriteUrl, type Theme } from "./theme";

// Each power shows the theme's picture of the item that raises it.
const POWERS: Array<{ item: ItemKind; label: string; value: (p: RoundPlayer) => number }> = [
  { item: "bomb", label: "Bombs", value: (p) => p.maxBombs },
  { item: "fire", label: "Fire", value: (p) => p.range },
  { item: "speed", label: "Speed", value: (p) => p.speedLevel },
];

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export const createHud = (root: HTMLElement, theme: Theme) => {
  let shown = "";

  return (view: MatchView) => {
    const { match: m, localId } = view;
    const r = m.round;
    const secondsLeft = Math.max(0, Math.ceil((CLOSING_START_TICKS - r.tick) / TICK_RATE));
    const me = r.players[localId];
    const key = JSON.stringify([
      m.roundNumber,
      secondsLeft,
      m.scores,
      r.players.map((p) => p.alive),
      [me.maxBombs, me.range, me.speedLevel],
    ]);
    if (key === shown) return;
    shown = key;

    const rows = m.players.map((player) => {
      const alive = r.players[player.id].alive;
      const row = h(
        "li",
        alive ? "hud-player" : "hud-player is-out",
        h("span", "chip"),
        h("span", "hud-name", player.id === localId ? `${player.name} (you)` : player.name),
        h("span", "hud-points", String(m.scores[player.id])),
      );
      row.style.setProperty("--player-color", theme.playerColors[player.id] ?? "#fff");
      return row;
    });

    root.replaceChildren(
      h("div", "hud-round", `Round ${m.roundNumber} / ${m.roundsTotal}`),
      secondsLeft > 0
        ? h("div", "hud-timer", clock(secondsLeft))
        : h("div", "hud-timer is-closing", "Closing!"),
      h("ol", "hud-players", ...rows),
      h(
        "dl",
        "hud-powers",
        ...POWERS.flatMap(({ item, label, value }) => {
          const src = spriteUrl(theme, `item.${item}`);
          const icon = h("img", "hud-power-icon");
          icon.alt = "";
          if (src) icon.src = src;
          return [h("dt", "", ...(src ? [icon] : []), label), h("dd", "", String(value(me)))];
        }),
      ),
    );
  };
};
