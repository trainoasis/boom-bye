import type { MatchPlayer } from "../game/match.ts";
import { CHAT_COOLDOWN_MS, MAX_CHAT_LENGTH } from "../net/constants.ts";
import { cleanChat, type ChatLine } from "../net/protocol.ts";
import { CHAT_COOLDOWN_MARGIN_MS, CHAT_SHOWN_LINES } from "./constants.ts";
import { h } from "./dom.ts";
import type { Theme } from "./theme.ts";

const LOCAL_COOLDOWN_MS = CHAT_COOLDOWN_MS + CHAT_COOLDOWN_MARGIN_MS;

interface ChatElements {
  root: HTMLElement;
  log: HTMLElement;
  form: HTMLFormElement;
  input: HTMLInputElement;
}

// Chat for online matches. Enter opens the box, Enter sends, Esc closes it. Only lines the
// server sends back are shown, so everyone sees the same chat.
export const createChat = (el: ChatElements, send: (text: string) => void) => {
  let players: MatchPlayer[] = [];
  let colors: string[] = [];
  let lastSentAt = -Infinity;
  el.input.maxLength = MAX_CHAT_LENGTH;

  window.addEventListener("keydown", (e) => {
    if (el.root.hidden || e.key !== "Enter" || e.repeat) return;
    if (e.target instanceof Element && e.target.closest("button, input, select, textarea, a")) return;
    e.preventDefault();
    el.input.focus();
  });

  el.input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") el.input.blur();
  });

  el.form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = cleanChat(el.input.value);
    if (text) {
      const now = performance.now();
      // Too soon: the text stays in the box so it can be sent a moment later.
      if (now - lastSentAt < LOCAL_COOLDOWN_MS) return;
      lastSentAt = now;
      send(text);
    }
    el.input.value = "";
    el.input.blur();
  });

  const close = () => {
    el.root.hidden = true;
    el.input.value = "";
    el.input.blur();
    el.log.replaceChildren();
  };

  return {
    open: (matchPlayers: MatchPlayer[], theme: Theme) => {
      close();
      players = matchPlayers;
      colors = theme.playerColors;
      el.root.hidden = false;
    },

    close,

    add: (lines: ChatLine[]) => {
      for (const line of lines) {
        const row = h(
          "li",
          "chat-line",
          h("span", "chat-name", players[line.from]?.name ?? "?"),
          " ",
          line.text,
        );
        row.style.setProperty("--player-color", colors[line.from] ?? "#fff");
        el.log.append(row);
      }
      while (el.log.children.length > CHAT_SHOWN_LINES) el.log.firstElementChild?.remove();
      el.log.scrollTop = el.log.scrollHeight;
    },
  };
};
