import { FILL_WITH_BOTS_TO, MIN_PLAYERS } from "../net/constants.ts";
import type { LobbySeat, ServerMessage } from "../net/protocol.ts";
import { h } from "./dom.ts";
import type { Theme } from "./theme.ts";

export type LobbyMessage = Extract<ServerMessage, { type: "lobby" }>;

interface LobbyElements {
  seats: HTMLElement;
  status: HTMLElement;
  ready: HTMLButtonElement;
  bots: HTMLInputElement;
}

const seatLabel = (s: LobbySeat) => (s.connected ? s.name : `${s.name} (reconnecting)`);

export const botsJoining = (lobby: LobbyMessage) =>
  lobby.bots ? Math.max(0, FILL_WITH_BOTS_TO - lobby.seats.length) : 0;

export const lobbyStatus = (lobby: LobbyMessage, mySeatId: number | null): string => {
  const me = lobby.seats.find((s) => s.id === mySeatId);
  if (!me) return "Joining…";
  if (lobby.playing) return me.inGame ? "Starting…" : "A game is on right now. You'll join the next one.";
  if (lobby.seats.length < MIN_PLAYERS) return "Waiting for at least one more player. Send them the link.";
  const bots = botsJoining(lobby);
  const botNote = bots === 0 ? "" : bots === 1 ? " 1 bot will join." : ` ${bots} bots will join.`;
  const waiting = lobby.seats.filter((s) => !s.ready);
  if (waiting.length === 0) return `Everyone is ready. Starting…${botNote}`;
  return `Waiting for ${waiting.map(seatLabel).join(", ")} to get ready.${botNote}`;
};

export const renderLobby = (els: LobbyElements, lobby: LobbyMessage, mySeatId: number | null, themes: Theme[]) => {
  const themeName = (id: string | null) => themes.find((t) => t.id === id)?.name ?? "";
  els.seats.replaceChildren(
    ...lobby.seats.map((s) => {
      const notes = [
        !s.connected && "reconnecting",
        lobby.playing && !s.inGame && "joins the next game",
        s.vote && `votes ${themeName(s.vote)}`,
      ].filter((note): note is string => Boolean(note));
      return h(
        "li",
        s.id === mySeatId ? "lobby-seat is-you" : "lobby-seat",
        h("span", s.ready ? "ready-badge is-ready" : "ready-badge", s.ready ? "Ready" : "Not ready"),
        h("span", "seat-name", s.id === mySeatId ? `${s.name} (you)` : s.name),
        h("span", "seat-notes", notes.join(" · ")),
      );
    }),
  );
  els.status.textContent = lobbyStatus(lobby, mySeatId);
  const me = lobby.seats.find((s) => s.id === mySeatId);
  els.ready.textContent = me?.ready ? "Not ready" : "I'm ready";
  els.ready.classList.toggle("primary", !me?.ready);
  els.ready.disabled = !me || lobby.playing;
  els.bots.checked = lobby.bots;
  els.bots.disabled = lobby.playing;
};
