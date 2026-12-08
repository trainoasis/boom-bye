import "./style.css";
import { byId } from "./dom";
import { SPEAKER_OFF, SPEAKER_ON } from "./icons";
import { runGameScreen } from "./gameScreen";
import { createLocalMatch } from "./localMatch";
import { createSound } from "./sound";
import { applyThemeStyles, loadTheme } from "./theme";
import { renderThemePicker } from "./themePicker";

const NAME_KEY = "boom-bye:name";
const BOTS_KEY = "boom-bye:bots";
const THEME_KEY = "boom-bye:theme";
const THEME_IDS = ["slavic", "space", "library"];

const menuScreen = byId("menu");
const gameScreen = byId("game");
const form = byId<HTMLFormElement>("menu-form");
const nameInput = byId<HTMLInputElement>("name");
const botsSelect = byId<HTMLSelectElement>("bots");
const leaveButton = byId<HTMLButtonElement>("leave");
const muteButton = byId<HTMLButtonElement>("mute");

const main = async () => {
  const themes = await Promise.all(THEME_IDS.map(loadTheme));
  const themeById = (id: string | null) => themes.find((t) => t.id === id);
  let theme =
    themeById(new URLSearchParams(location.search).get("theme")) ??
    themeById(localStorage.getItem(THEME_KEY)) ??
    themes[0];
  applyThemeStyles(theme);
  renderThemePicker(byId("themes"), themes, theme.id, (picked) => {
    theme = picked;
    localStorage.setItem(THEME_KEY, picked.id);
    applyThemeStyles(picked);
  });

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
    if (e.code === "KeyM" && !e.repeat && !gameScreen.hidden) toggleMute();
  });
  showMute();

  let stopGame: (() => void) | null = null;

  nameInput.value = localStorage.getItem(NAME_KEY) ?? "";
  botsSelect.value = localStorage.getItem(BOTS_KEY) ?? "3";

  const showMenu = () => {
    stopGame?.();
    stopGame = null;
    gameScreen.hidden = true;
    menuScreen.hidden = false;
    nameInput.focus();
  };

  const startGame = (name: string, bots: number) => {
    stopGame?.();
    sound.unlock();
    menuScreen.hidden = true;
    gameScreen.hidden = false;
    stopGame = runGameScreen(
      createLocalMatch(name, bots),
      theme,
      { canvas: byId("board"), hud: byId("hud"), overlay: byId("overlay") },
      { playAgain: () => startGame(name, bots), menu: showMenu },
      sound,
    );
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (!name) return;
    localStorage.setItem(NAME_KEY, name);
    localStorage.setItem(BOTS_KEY, botsSelect.value);
    startGame(name, Number(botsSelect.value));
  });
  leaveButton.addEventListener("click", showMenu);

  showMenu();
};

main().catch((error: unknown) => {
  document.body.textContent = `Could not start the game: ${error instanceof Error ? error.message : String(error)}`;
});
