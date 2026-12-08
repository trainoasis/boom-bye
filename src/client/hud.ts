import { CLOSING_START_TICKS, TICK_RATE } from "../game/constants";
import type { MatchView } from "./localMatch";
import { h } from "./dom";
import type { Theme } from "./theme";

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
        h("dt", "", "Bombs"),
        h("dd", "", String(me.maxBombs)),
        h("dt", "", "Fire"),
        h("dd", "", String(me.range)),
        h("dt", "", "Speed"),
        h("dd", "", String(me.speedLevel)),
      ),
    );
  };
};
