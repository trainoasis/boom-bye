import { TICK_RATE } from "../game/constants.ts";
import type { ItemKind, RoundPlayer, SpecialKind } from "../game/types.ts";
import type { MatchView } from "./localMatch.ts";
import { ACTION_KEYS, HUD_REORDER_MS } from "./constants.ts";
import { h } from "./dom.ts";
import { spriteUrl, type Theme } from "./theme.ts";

// Each power shows the theme's picture of the item that raises it.
const POWERS: Array<{ item: ItemKind; label: string; value: (p: RoundPlayer) => number }> = [
  { item: "bomb", label: "Bombs", value: (p) => p.maxBombs },
  { item: "fire", label: "Fire", value: (p) => p.range },
  { item: "speed", label: "Speed", value: (p) => p.speedLevel },
];

export const SPECIAL_LABELS: Record<SpecialKind, string> = { kick: "Kick" };
// "KeyE" is shown as "E".
const ACTION_KEY_LABEL = ACTION_KEYS[0].replace(/^Key/, "");

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export const createHud = (root: HTMLElement, powersRoot: HTMLElement, theme: Theme) => {
  let shown = "";

  return (view: MatchView) => {
    const { match: m, localId } = view;
    const r = m.round;
    const secondsLeft = Math.max(0, Math.ceil((r.closingStartTick - r.tick) / TICK_RATE));
    const me = localId === null ? null : r.players[localId];
    const key = JSON.stringify([
      m.roundNumber,
      secondsLeft,
      m.scores,
      r.players.map((p) => p.alive),
      me && [me.maxBombs, me.range, me.speedLevel, me.special],
    ]);
    if (key === shown) return;
    shown = key;

    // Living players first by score, then the dead, most recently fallen first.
    const order = [...m.players].sort((a, b) => {
      const pa = r.players[a.id];
      const pb = r.players[b.id];
      if (pa.alive !== pb.alive) return pa.alive ? -1 : 1;
      const deathOrder = (pb.deathTick ?? 0) - (pa.deathTick ?? 0);
      return deathOrder || m.scores[b.id] - m.scores[a.id] || a.id - b.id;
    });
    const rows = order.map((player) => {
      const alive = r.players[player.id].alive;
      const row = h(
        "li",
        alive ? "hud-player" : "hud-player is-out",
        h("span", "chip"),
        h("span", "hud-name", player.id === localId ? `${player.name} (you)` : player.name),
        h("span", "hud-points", String(m.scores[player.id])),
      );
      row.style.setProperty("--player-color", theme.playerColors[player.id] ?? "#fff");
      row.dataset.id = String(player.id);
      return row;
    });

    const oldTops = new Map(
      [...root.querySelectorAll<HTMLElement>(".hud-player")].map((row) => [
        row.dataset.id,
        row.getBoundingClientRect().top,
      ]),
    );
    root.replaceChildren(
      h("div", "hud-round", `Round ${m.roundNumber} / ${m.roundsTotal}`),
      secondsLeft > 0
        ? h("div", "hud-timer", clock(secondsLeft))
        : h("div", "hud-timer is-closing", "Closing!"),
      h("ol", "hud-players", ...rows),
    );
    const legendRow = (item: ItemKind | null, label: string, value: string, valueClass = "") => {
      const src = item ? spriteUrl(theme, `item.${item}`) : null;
      const icon = h("img", "hud-power-icon");
      icon.alt = "";
      if (src) icon.src = src;
      return [h("dt", "", src ? icon : h("span", "hud-power-icon"), label), h("dd", valueClass, value)];
    };
    // A big screen has no player of its own, so it shows no legend.
    powersRoot.hidden = !me;
    powersRoot.replaceChildren(
      ...(!me
        ? []
        : [
            ...POWERS.flatMap(({ item, label, value }) => legendRow(item, label, String(value(me)))),
            ...(me.special
              ? legendRow(me.special, SPECIAL_LABELS[me.special], ACTION_KEY_LABEL, "hud-key")
              : legendRow(null, "Special", "–", "is-empty")),
          ]),
    );

    // Slide rows from their old place to the new one, so a reorder is easy to follow.
    for (const row of rows) {
      const before = oldTops.get(row.dataset.id);
      const shift = before === undefined ? 0 : before - row.getBoundingClientRect().top;
      if (shift !== 0) {
        row.animate([{ transform: `translateY(${shift}px)` }, { transform: "none" }], {
          duration: HUD_REORDER_MS,
          easing: "ease-out",
        });
      }
    }
  };
};
