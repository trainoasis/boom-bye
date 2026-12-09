import { TICK_RATE } from "../game/constants.ts";
import { MAX_NAME_LENGTH } from "../net/constants.ts";
import type { SpecialKind } from "../game/types.ts";
import type { ServerMessage } from "../net/protocol.ts";
import { byId, h } from "./dom.ts";
import { SPECIAL_LABELS } from "./hud.ts";
import { lobbyStatus, type LobbyMessage } from "./lobby.ts";
import { connectToRoom, ERROR_TEXT, hasSeatIn, type RoomConnection } from "./net.ts";
import { spriteUrl, type Theme } from "./theme.ts";
import { renderThemePicker } from "./themePicker.ts";
import { createTouchPad } from "./touchPad.ts";

const NAME_KEY = "boom-bye:name";

// A phone used as a gamepad for a room shown on a big screen. It draws no board: it only
// sends the d-pad and bomb button to the server, one input per game tick, like a browser does.
export const runController = (room: string, themes: Theme[]) => {
  const joinForm = byId<HTMLFormElement>("pad-join");
  const nameInput = byId<HTMLInputElement>("pad-name");
  nameInput.maxLength = MAX_NAME_LENGTH;
  const errorText = byId("pad-error");
  const lobbyView = byId("pad-lobby");
  const gameView = byId("pad-game");
  const readyButton = byId<HTMLButtonElement>("pad-ready");
  const banner = byId("connection-banner");
  const actionButton = byId<HTMLButtonElement>("pad-action");
  const pad = createTouchPad(byId("pad-dpad"), byId("pad-bomb"), actionButton);
  let matchTheme: Theme | null = null;

  let connection: RoomConnection | null = null;
  let seatId: number | null = null;
  let lobby: LobbyMessage | null = null;
  let playing = false;
  let seq = 0;
  let sender: ReturnType<typeof setInterval> | undefined;
  let wakeLock: WakeLockSentinel | null = null;

  const showAlive = (alive: boolean) => {
    gameView.classList.toggle("is-out", !alive);
    byId("pad-out").hidden = alive;
    if (!alive) pad.release();
  };

  const showSpecial = (special: SpecialKind | null) => {
    actionButton.disabled = special === null;
    const src = special && matchTheme ? spriteUrl(matchTheme, `item.${special}`) : null;
    const icon = h("img", "pad-action-icon");
    icon.alt = "";
    if (src) icon.src = src;
    actionButton.replaceChildren(...(src ? [icon] : []), special ? SPECIAL_LABELS[special] : "No special");
  };

  const show = (view: HTMLElement) => {
    for (const v of [joinForm, lobbyView, gameView]) v.hidden = v !== view;
  };

  // Keeps the phone's screen from turning off in the middle of a round.
  const keepAwake = () => {
    if (wakeLock || document.hidden) return;
    navigator.wakeLock
      ?.request("screen")
      .then((lock) => {
        wakeLock = lock;
        lock.addEventListener("release", () => (wakeLock = null));
      })
      .catch(() => {});
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pad.release();
    else if (connection) keepAwake();
  });

  const stopPlaying = () => {
    playing = false;
    clearInterval(sender);
    pad.release();
  };

  // The colour is set on `colorOn`, so on the game view the d-pad can use it too.
  const playerLine = (el: HTMLElement, name: string, color: string | null, colorOn = el) => {
    el.replaceChildren(h("span", "chip"), name);
    colorOn.style.setProperty("--player-color", color ?? "var(--bb-muted)");
  };

  const showLobby = () => {
    stopPlaying();
    show(lobbyView);
    if (!lobby) return;
    const me = lobby.seats.find((s) => s.id === seatId);
    playerLine(byId("pad-me"), me?.name ?? nameInput.value, null);
    byId("pad-status").textContent = lobbyStatus(lobby, seatId ?? -1);
    readyButton.textContent = me?.ready ? "Not ready" : "I'm ready";
    readyButton.classList.toggle("primary", !me?.ready);
    readyButton.disabled = !me || lobby.playing;
  };

  const showGame = (msg: Extract<ServerMessage, { type: "start" }>) => {
    if (msg.you === null) return;
    matchTheme = themes.find((t) => t.id === msg.theme) ?? null;
    playerLine(byId("pad-player"), msg.players[msg.you].name, matchTheme?.playerColors[msg.you] ?? null, gameView);
    showAlive(true);
    showSpecial(null);
    show(gameView);
    if (playing) return;
    playing = true;
    sender = setInterval(() => {
      const input = pad.read();
      connection?.send({ type: "input", seq: seq++, dir: input.dir, bomb: input.bomb, action: input.action });
    }, 1000 / TICK_RATE);
  };

  const leave = (error: string | null = null) => {
    stopPlaying();
    connection?.leave();
    connection = null;
    lobby = null;
    seatId = null;
    banner.hidden = true;
    void wakeLock?.release();
    errorText.textContent = error ?? "";
    errorText.hidden = !error;
    show(joinForm);
  };

  const onMessage = (msg: ServerMessage) => {
    switch (msg.type) {
      case "welcome":
        seatId = msg.seatId;
        return;
      case "lobby": {
        lobby = msg;
        const me = msg.seats.find((s) => s.id === seatId);
        if (msg.playing && me?.inGame) return;
        showLobby();
        return;
      }
      case "start":
        showGame(msg);
        return;
      case "player":
        if (!msg.alive && !gameView.classList.contains("is-out")) navigator.vibrate?.([200, 80, 200]);
        showAlive(msg.alive);
        showSpecial(msg.special);
        return;
      case "error":
        leave(ERROR_TEXT[msg.code]);
        return;
      default:
        return;
    }
  };

  const join = (name: string) => {
    localStorage.setItem(NAME_KEY, name);
    lobby = null;
    show(lobbyView);
    byId("pad-status").textContent = "Connecting…";
    readyButton.disabled = true;
    renderThemePicker(byId("pad-themes"), themes, null, (picked) => connection?.send({ type: "vote", theme: picked.id }));
    keepAwake();
    connection = connectToRoom(
      { role: "controller", room, name },
      { onMessage, onStatus: (status) => (banner.hidden = status !== "reconnecting") },
    );
  };

  joinForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (name) join(name);
  });
  readyButton.addEventListener("click", () => {
    const me = lobby?.seats.find((s) => s.id === seatId);
    if (me) connection?.send({ type: "ready", ready: !me.ready });
  });
  byId("pad-leave").addEventListener("click", () => leave());

  byId("pad").hidden = false;
  const savedName = localStorage.getItem(NAME_KEY);
  nameInput.value = savedName ?? "";
  // A refresh mid-game drops you straight back into your seat.
  if (savedName && hasSeatIn(room)) join(savedName);
  else {
    show(joinForm);
    nameInput.focus();
  }
};
