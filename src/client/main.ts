import "./style.css";
import { FILL_WITH_BOTS_TO, MAX_NAME_LENGTH } from "../net/constants.ts";
import { isRoomCode, THEME_IDS, type ServerMessage, type ThemeId } from "../net/protocol.ts";
import { createChat } from "./chat.ts";
import { runController } from "./controller.ts";
import { byId } from "./dom.ts";
import { runGameScreen } from "./gameScreen.ts";
import { SPEAKER_OFF, SPEAKER_ON } from "./icons.ts";
import { createLocalMatch } from "./localMatch.ts";
import { renderLobby, type LobbyMessage, type LobbyViewer } from "./lobby.ts";
import { connectToRoom, ERROR_TEXT, hasSeatIn, type RoomConnection, type RoomTarget } from "./net.ts";
import { createNetMatch } from "./netMatch.ts";
import { drawQrCode } from "./qrCanvas.ts";
import { createSound } from "./sound.ts";
import { applyThemeStyles, clearThemeStyles, loadTheme, type Theme } from "./theme.ts";
import { renderThemePicker } from "./themePicker.ts";

const NAME_KEY = "boom-bye:name";
const BOTS_KEY = "boom-bye:bots";
const THEME_KEY = "boom-bye:theme";

const menuScreen = byId("menu");
const lobbyScreen = byId("lobby");
const gameScreen = byId("game");
const form = byId<HTMLFormElement>("menu-form");
const nameInput = byId<HTMLInputElement>("name");
const botsSelect = byId<HTMLSelectElement>("bots");
const menuError = byId("menu-error");
const playOnlineButton = byId<HTMLButtonElement>("play-online");
const joinRoomButton = byId<HTMLButtonElement>("join-room");
const leaveButton = byId<HTMLButtonElement>("leave");
const muteButton = byId<HTMLButtonElement>("mute");
const roomLink = byId<HTMLInputElement>("room-link");
const padLink = byId<HTMLInputElement>("pad-link");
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
  const padRoom = params.get("pad");
  if (padRoom && isRoomCode(padRoom)) {
    runController(padRoom, themes);
    return;
  }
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
    // Opened from a friend's room link, the menu only asks for a name and a theme vote.
    form.classList.toggle("is-invite", inviteRoom !== null);
    byId("menu-modes").hidden = inviteRoom !== null;
    joinRoomButton.hidden = inviteRoom === null;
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
  // This browser is a big screen: it shows the room and plays no part in it.
  let screenMode = false;
  const viewer = (): LobbyViewer => (screenMode ? "screen" : (seatId ?? -1));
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
    screenMode = false;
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
    if (lobby) renderLobby(lobbyElements, lobby, viewer(), themes);
  };

  // The page's own address, and the two links that let others into the room.
  const showRoom = (room: string, own: string) => {
    const url = new URL(location.href);
    url.search = `?room=${room}`;
    roomLink.value = url.href;
    url.search = `?pad=${room}`;
    padLink.value = url.href;
    drawQrCode(byId<HTMLCanvasElement>("pad-qr"), url.href);
    url.search = `?${own}=${room}`;
    history.replaceState(null, "", url);
  };

  const onMessage = (msg: ServerMessage) => {
    switch (msg.type) {
      case "welcome":
        seatId = msg.seatId;
        showRoom(msg.room, "room");
        return;
      case "watching":
        showRoom(msg.room, "screen");
        return;
      case "lobby": {
        lobby = msg;
        const me = msg.seats.find((s) => s.id === seatId);
        if (msg.playing && (screenMode || me?.inGame)) {
          if (!lobbyScreen.hidden) renderLobby(lobbyElements, msg, viewer(), themes);
          return;
        }
        if (!lobbyScreen.hidden || stopGame) showLobby();
        else renderLobby(lobbyElements, msg, viewer(), themes);
        return;
      }
      case "start": {
        endGame();
        const send = (m: Parameters<RoomConnection["send"]>[0]) => connection?.send(m);
        netMatch = createNetMatch(msg.players, msg.you, send);
        matchTheme = themeById(msg.theme) ?? themes[0];
        if (msg.you !== null) chat.open(msg.players, matchTheme);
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

  const connect = (target: RoomTarget) => {
    sound.unlock();
    screenMode = target.role === "screen";
    roomLink.value = "";
    padLink.value = "";
    lobby = null;
    lobbyElements.seats.replaceChildren();
    readyButton.hidden = screenMode;
    byId("lobby-vote").hidden = screenMode;
    byId("lobby-panel").classList.toggle("is-screen", screenMode);
    showLobby();
    lobbyElements.status.textContent = "Connecting…";
    connection = connectToRoom(target, {
      onMessage,
      onStatus: (status) => {
        banner.hidden = status !== "reconnecting";
      },
    });
  };

  const goOnline = (name: string) => {
    myVote = theme.id;
    renderThemePicker(byId("lobby-themes"), themes, myVote, (picked) => {
      myVote = picked.id;
      connection?.send({ type: "vote", theme: picked.id });
    });
    connect({ role: "player", room: inviteRoom, name, vote: theme.id });
  };

  // Opened without a click (a refresh of the big screen), sound waits for the first one.
  const goScreen = (room: string | null) => {
    window.addEventListener("pointerdown", () => sound.unlock(), { once: true });
    connect({ role: "screen", room });
  };

  readyButton.addEventListener("click", () => {
    const me = lobby?.seats.find((s) => s.id === seatId);
    if (me) connection?.send({ type: "ready", ready: !me.ready });
  });
  byId("lobby-leave").addEventListener("click", () => leaveOnline());
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
    const input = byId<HTMLInputElement>(button.dataset.copy ?? "");
    button.addEventListener("click", () => {
      input.select();
      // The clipboard API only exists on https and localhost. Opened by a local network address
      // (to test with phones), only the old copy command works.
      const copied = window.isSecureContext ? navigator.clipboard.writeText(input.value) : Promise.reject();
      copied.catch(() => document.execCommand("copy"));
      button.textContent = "Copied";
      setTimeout(() => (button.textContent = "Copy"), 1500);
    });
  }
  byId("play-screen").addEventListener("click", () => goScreen(null));

  // Enter in the name field would press the first button in the form, Play vs bots. Make it
  // press the main one instead.
  nameInput.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    (inviteRoom ? joinRoomButton : playOnlineButton).click();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (!name) return;
    localStorage.setItem(NAME_KEY, name);
    localStorage.setItem(BOTS_KEY, botsSelect.value);
    if (e.submitter === playOnlineButton || e.submitter === joinRoomButton) goOnline(name);
    else startLocalGame(name, Number(botsSelect.value));
  });

  // A refresh mid-game drops you straight back into your seat.
  const savedName = localStorage.getItem(NAME_KEY);
  const screenRoom = params.get("screen");
  if (screenRoom && isRoomCode(screenRoom)) goScreen(screenRoom);
  else if (inviteRoom && savedName && hasSeatIn(inviteRoom)) goOnline(savedName);
  else showMenu();
};

main().catch((error: unknown) => {
  document.body.textContent = `Could not start the game: ${error instanceof Error ? error.message : String(error)}`;
});
