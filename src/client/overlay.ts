import { CLOSING_BANNER_TICKS, GO_BANNER_TICKS, TICK_RATE } from "../game/constants.ts";
import type { MatchState, Standing } from "../game/match.ts";
import { h, ordinal } from "./dom.ts";
import type { MatchView } from "./localMatch.ts";
import type { Theme } from "./theme.ts";

// Online games have no "Play again": the room goes back to its lobby by itself.
export interface OverlayActions {
  playAgain?: () => void;
  menu: () => void;
  menuLabel?: string;
}

export const createOverlay = (root: HTMLElement, theme: Theme, actions: OverlayActions) => {
  let shown = "";

  const nameTag = (m: MatchState, id: number, localId: number | null) => {
    const player = m.players[id];
    const tag = h(
      "span",
      id === localId ? "name-tag is-you" : "name-tag",
      h("span", "chip"),
      player.name,
    );
    tag.style.setProperty("--player-color", theme.playerColors[id] ?? "#fff");
    return tag;
  };

  const byPlace = (standings: Standing[]) => [...standings].sort((a, b) => a.place - b.place || a.id - b.id);

  const roundResults = (m: MatchState, localId: number | null) =>
    h(
      "div",
      "panel results",
      h("h2", "", `Round ${m.roundNumber} results`),
      h(
        "ol",
        "results-list",
        ...byPlace(m.lastRound ?? []).map((r) =>
          h(
            "li",
            "",
            h("span", "place", ordinal(r.place)),
            nameTag(m, r.id, localId),
            h("span", "points", `+${r.points}`),
          ),
        ),
      ),
      h("p", "muted", "Next round starting soon…"),
    );

  const podium = (m: MatchState, localId: number | null) => {
    const standings = byPlace(m.standings ?? []);
    const step = (place: number) =>
      h(
        "div",
        `podium-step place-${place}`,
        h("div", "podium-names", ...standings.filter((s) => s.place === place).map((s) => nameTag(m, s.id, localId))),
        h("div", "podium-block", h("span", "", ordinal(place))),
      );

    const buttons: HTMLElement[] = [];
    if (actions.playAgain) {
      const playAgain = h("button", "btn primary", "Play again");
      playAgain.addEventListener("click", actions.playAgain);
      buttons.push(playAgain);
    }
    const menu = h("button", "btn", actions.menuLabel ?? "Menu");
    menu.addEventListener("click", actions.menu);
    buttons.push(menu);

    return h(
      "div",
      "panel final",
      h("h2", "", "Final results"),
      h("div", "podium", step(2), step(1), step(3)),
      h(
        "ol",
        "results-list",
        ...standings.map((s) =>
          h("li", "", h("span", "place", ordinal(s.place)), nameTag(m, s.id, localId), h("span", "points", `${s.points} pts`)),
        ),
      ),
      actions.playAgain ? "" : h("p", "muted", "Back to the lobby in a moment…"),
      h("div", "actions", ...buttons),
    );
  };

  const contentFor = (m: MatchState, localId: number | null): [string, Node | null] => {
    switch (m.phase) {
      case "countdown": {
        const n = Math.ceil(m.phaseTicksLeft / TICK_RATE);
        return [`count-${n}`, h("div", "countdown", String(n))];
      }
      case "playing": {
        const tick = m.round.tick;
        if (tick < GO_BANNER_TICKS) return ["go", h("div", "countdown", "GO!")];
        const closesAt = m.round.closingStartTick;
        if (tick >= closesAt && tick < closesAt + CLOSING_BANNER_TICKS) {
          return ["closing", h("div", "banner", "Hurry! The arena is closing")];
        }
        return ["", null];
      }
      case "roundOver":
        return [`round-${m.roundNumber}`, roundResults(m, localId)];
      case "matchOver":
        return ["final", podium(m, localId)];
    }
  };

  return (view: MatchView) => {
    const [key, node] = contentFor(view.match, view.localId);
    if (key === shown) return;
    shown = key;
    root.replaceChildren(...(node ? [node] : []));
  };
};
