import { FILL_WITH_BOTS_TO, MIN_PLAYERS } from "../net/constants.ts";
import type { LobbySeat, ServerMessage } from "../net/protocol.ts";
import { h } from "./dom.ts";
import type { Theme } from "./theme.ts";

export type LobbyMessage = Extract<ServerMessage, { type: "lobby" }>;

// Who is looking at the lobby: a player (by seat id) or the big screen.
export type LobbyViewer = number | "screen";

interface LobbyElements {
  seats: HTMLElement;
  status: HTMLElement;
  ready: HTMLButtonElement;
  bots: HTMLInputElement;
}

const seatLabel = (s: LobbySeat) => (s.connected ? s.name : `${s.name} (reconnecting)`);

export const botsJoining = (lobby: LobbyMessage) =>
  lobby.bots ? Math.max(0, FILL_WITH_BOTS_TO - lobby.seats.length) : 0;

export const lobbyStatus = (lobby: LobbyMessage, viewer: LobbyViewer): string => {
  const screen = viewer === "screen";
  const me = lobby.seats.find((s) => s.id === viewer);
  if (!me && !screen) return "Joining…";
  if (lobby.playing) {
    if (screen) return "A game is on. It shows here in a moment.";
    return me?.inGame ? "Starting…" : "A game is on right now. You'll join the next one.";
  }
  if (lobby.seats.length < MIN_PLAYERS) {
    return screen
      ? "Waiting for players. At least two need to join, on phones or computers."
      : "Waiting for at least one more player. Send them the link.";
  }
  const bots = botsJoining(lobby);
  const botNote = bots === 0 ? "" : bots === 1 ? " 1 bot will join." : ` ${bots} bots will join.`;
  const waiting = lobby.seats.filter((s) => !s.ready);
  if (waiting.length === 0) return `Everyone is ready. Starting…${botNote}`;
  return `Waiting for ${waiting.map(seatLabel).join(", ")} to get ready.${botNote}`;
};

export const renderLobby = (els: LobbyElements, lobby: LobbyMessage, viewer: LobbyViewer, themes: Theme[]) => {
  const themeName = (id: string | null) => themes.find((t) => t.id === id)?.name ?? "";
  els.seats.replaceChildren(
    ...lobby.seats.map((s) => {
      const notes = [
        !s.connected && "reconnecting",
        s.controller && "on a phone",
        lobby.playing && !s.inGame && "joins the next game",
        s.vote && `votes ${themeName(s.vote)}`,
      ].filter((note): note is string => Boolean(note));
      return h(
        "li",
        s.id === viewer ? "lobby-seat is-you" : "lobby-seat",
        h("span", s.ready ? "ready-badge is-ready" : "ready-badge", s.ready ? "Ready" : "Not ready"),
        h("span", "seat-name", s.id === viewer ? `${s.name} (you)` : s.name),
        h("span", "seat-notes", notes.join(" · ")),
      );
    }),
  );
  // The first sentence says what the room waits for; anything after it is a smaller hint.
  const [headline, ...hint] = lobbyStatus(lobby, viewer).split(/(?<=\.) /);
  els.status.replaceChildren(headline, ...(hint.length > 0 ? [h("span", "lobby-status-hint", hint.join(" "))] : []));
  const me = lobby.seats.find((s) => s.id === viewer);
  els.ready.textContent = me?.ready ? "Not ready" : "I'm ready";
  els.ready.classList.toggle("primary", !me?.ready);
  els.ready.disabled = !me || lobby.playing;
  els.ready.hidden = viewer === "screen";
  els.bots.checked = lobby.bots;
  els.bots.disabled = lobby.playing;
};
