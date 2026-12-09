import "./style.css";
import { FILL_WITH_BOTS_TO, MAX_NAME_LENGTH } from "../net/constants.ts";
import { isRoomCode, THEME_IDS, type ErrorCode, type ServerMessage, type ThemeId } from "../net/protocol.ts";
import { createChat } from "./chat.ts";
import { byId } from "./dom.ts";
import { runGameScreen } from "./gameScreen.ts";
import { SPEAKER_OFF, SPEAKER_ON } from "./icons.ts";
import { createLocalMatch } from "./localMatch.ts";
import { renderLobby, type LobbyMessage } from "./lobby.ts";
import { connectToRoom, hasSeatIn, type RoomConnection } from "./net.ts";
import { createNetMatch } from "./netMatch.ts";
import { createSound } from "./sound.ts";
import { applyThemeStyles, clearThemeStyles, loadTheme, type Theme } from "./theme.ts";
import { renderThemePicker } from "./themePicker.ts";

const NAME_KEY = "boom-bye:name";
const BOTS_KEY = "boom-bye:bots";
const THEME_KEY = "boom-bye:theme";

const ERROR_TEXT: Record<ErrorCode, string> = {
  "room-not-found": "That game doesn't exist any more. Start a new one.",
  "room-full": "That game is full (8 players).",
  "server-full": "The server is busy right now. Try again in a minute.",
  replaced: "You opened this game in another tab, so this tab left it.",
  "room-closed": "Something went wrong and the game was closed. Start a new one.",
};

const menuScreen = byId("menu");
const lobbyScreen = byId("lobby");
const gameScreen = byId("game");
const form = byId<HTMLFormElement>("menu-form");
const nameInput = byId<HTMLInputElement>("name");
const botsSelect = byId<HTMLSelectElement>("bots");
const menuError = byId("menu-error");
const playOnlineButton = byId<HTMLButtonElement>("play-online");
const leaveButton = byId<HTMLButtonElement>("leave");
const muteButton = byId<HTMLButtonElement>("mute");
const roomLink = byId<HTMLInputElement>("room-link");
const readyButton = byId<HTMLButtonElement>("ready");
const banner = byId("connection-banner");
const gameElements = { canvas: byId<HTMLCanvasElement>("board"), hud: byId("hud"), powers: byId("powers"), overlay: byId("overlay") };

const showScreen = (screen: HTMLElement) => {
  for (const s of [menuScreen, lobbyScreen, gameScreen]) s.hidden = s !== screen;
};

const main = async () => {
  const themes = await Promise.all(THEME_IDS.map(loadTheme));
  const themeById = (id: string | null) => themes.find((t) => t.id === id);
  const params = new URLSearchParams(location.search);
  let theme: Theme = themeById(params.get("theme")) ?? themeById(localStorage.getItem(THEME_KEY)) ?? themes[0];
  const pickTheme = (picked: Theme) => {
    theme = picked;
    localStorage.setItem(THEME_KEY, picked.id);
  };
  renderThemePicker(byId("themes"), themes, theme.id, pickTheme);

  const sound = createSound();
  const showMute = () => {
    const muted = sound.isMuted();
    muteButton.innerHTML = muted ? SPEAKER_OFF : SPEAKER_ON;
    muteButton.title = muted ? "Turn sound on (M)" : "Turn sound off (M)";
    muteButton.setAttribute("aria-label", muteButton.title);
    muteButton.setAttribute("aria-pressed", String(muted));
  };
  const toggleMute = () => {
    sound.unlock();
    sound.setMuted(!sound.isMuted());
    showMute();
  };
  muteButton.addEventListener("click", () => {
    toggleMute();
    // Otherwise Space, the bomb key, would press the focused button again.
    muteButton.blur();
  });
  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyM" && !e.repeat && !gameScreen.hidden && !(e.target instanceof HTMLInputElement)) toggleMute();
  });
  showMute();

  let stopGame: (() => void) | null = null;
  const endGame = () => {
    stopGame?.();
    stopGame = null;
  };
  let onLeave = () => {};
  leaveButton.addEventListener("click", () => onLeave());

  // --- Menu

  let inviteRoom = params.get("room");
  if (inviteRoom && !isRoomCode(inviteRoom)) inviteRoom = null;
  nameInput.maxLength = MAX_NAME_LENGTH;
  nameInput.value = localStorage.getItem(NAME_KEY) ?? "";
  botsSelect.value = localStorage.getItem(BOTS_KEY) ?? "3";

  const showMenu = (error: string | null = null) => {
    endGame();
    chat.close();
    clearThemeStyles();
    playOnlineButton.textContent = inviteRoom ? "Join the game" : "Play online";
    menuError.textContent = error ?? "";
    menuError.hidden = !error;
    showScreen(menuScreen);
    nameInput.focus();
  };

  // --- Playing against bots in this browser

  const startLocalGame = (name: string, bots: number) => {
    endGame();
    sound.unlock();
    applyThemeStyles(theme);
    showScreen(gameScreen);
    onLeave = () => showMenu();
    stopGame = runGameScreen(
      createLocalMatch(name, bots),
      theme,
      gameElements,
      { playAgain: () => startLocalGame(name, bots), menu: () => showMenu() },
      sound,
    );
  };

  // --- Playing online

  let connection: RoomConnection | null = null;
  let seatId: number | null = null;
  let lobby: LobbyMessage | null = null;
  let netMatch: ReturnType<typeof createNetMatch> | null = null;
  let matchTheme: Theme = theme;
  let myVote: ThemeId | null = null;
  const chat = createChat(
    { root: byId("chat"), log: byId("chat-log"), form: byId<HTMLFormElement>("chat-form"), input: byId<HTMLInputElement>("chat-input") },
    (text) => connection?.send({ type: "chat", text }),
  );

  const botsToggle = byId<HTMLInputElement>("lobby-bots");
  byId("lobby-bots-label").textContent = `Fill up to ${FILL_WITH_BOTS_TO} players with bots`;
  botsToggle.addEventListener("change", () => connection?.send({ type: "bots", on: botsToggle.checked }));
  const lobbyElements = { seats: byId("lobby-seats"), status: byId("lobby-status"), ready: readyButton, bots: botsToggle };

  const leaveOnline = (error: string | null = null) => {
    connection?.leave();
    connection = null;
    netMatch = null;
    lobby = null;
    seatId = null;
    banner.hidden = true;
    inviteRoom = null;
    history.replaceState(null, "", location.pathname);
    showMenu(error);
  };

  const showLobby = () => {
    endGame();
    chat.close();
    clearThemeStyles();
    showScreen(lobbyScreen);
    if (lobby) renderLobby(lobbyElements, lobby, seatId, themes);
  };

  const onMessage = (msg: ServerMessage) => {
    switch (msg.type) {
      case "welcome": {
        seatId = msg.seatId;
        const url = new URL(location.href);
        url.search = `?room=${msg.room}`;
        history.replaceState(null, "", url);
        roomLink.value = url.href;
        return;
      }
      case "lobby": {
        lobby = msg;
        const me = msg.seats.find((s) => s.id === seatId);
        if (msg.playing && me?.inGame) return;
        if (!lobbyScreen.hidden || stopGame) showLobby();
        else renderLobby(lobbyElements, msg, seatId, themes);
        return;
      }
      case "start": {
        endGame();
        const send = (m: Parameters<RoomConnection["send"]>[0]) => connection?.send(m);
        netMatch = createNetMatch(msg.players, msg.you, send);
        matchTheme = themeById(msg.theme) ?? themes[0];
        chat.open(msg.players, matchTheme);
        return;
      }
      case "state": {
        if (!netMatch) return;
        netMatch.apply(msg.snapshot);
        if (stopGame) return;
        applyThemeStyles(matchTheme);
        showScreen(gameScreen);
        onLeave = () => leaveOnline();
        stopGame = runGameScreen(netMatch, matchTheme, gameElements, { menu: () => leaveOnline(), menuLabel: "Leave" }, sound);
        return;
      }
      case "chat":
        chat.add(msg.lines);
        return;
      case "error":
        leaveOnline(ERROR_TEXT[msg.code]);
        return;
      case "pong":
        return;
    }
  };

  const goOnline = (name: string) => {
    sound.unlock();
    myVote = theme.id;
    roomLink.value = "";
    lobby = null;
    lobbyElements.seats.replaceChildren();
    showLobby();
    lobbyElements.status.textContent = "Connecting…";
    renderThemePicker(byId("lobby-themes"), themes, myVote, (picked) => {
      myVote = picked.id;
      connection?.send({ type: "vote", theme: picked.id });
    });
    connection = connectToRoom(
      { room: inviteRoom, name, vote: theme.id },
      {
        onMessage,
        onStatus: (status) => {
          banner.hidden = status !== "reconnecting";
        },
      },
    );
  };

  readyButton.addEventListener("click", () => {
    const me = lobby?.seats.find((s) => s.id === seatId);
    if (me) connection?.send({ type: "ready", ready: !me.ready });
  });
  byId("lobby-leave").addEventListener("click", () => leaveOnline());
  byId("copy-link").addEventListener("click", () => {
    roomLink.select();
    void navigator.clipboard?.writeText(roomLink.value);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (!name) return;
    localStorage.setItem(NAME_KEY, name);
    localStorage.setItem(BOTS_KEY, botsSelect.value);
    if (e.submitter === playOnlineButton) goOnline(name);
    else startLocalGame(name, Number(botsSelect.value));
  });

  // A refresh mid-game drops you straight back into your seat.
  const savedName = localStorage.getItem(NAME_KEY);
  if (inviteRoom && savedName && hasSeatIn(inviteRoom)) goOnline(savedName);
  else showMenu();
};

main().catch((error: unknown) => {
  document.body.textContent = `Could not start the game: ${error instanceof Error ? error.message : String(error)}`;
});
