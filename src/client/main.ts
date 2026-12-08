import "./style.css";
import { byId } from "./dom";
import { runGameScreen } from "./gameScreen";
import { createLocalMatch } from "./localMatch";
import { loadTheme } from "./theme";

const NAME_KEY = "boom-bye:name";
const BOTS_KEY = "boom-bye:bots";

const menuScreen = byId("menu");
const gameScreen = byId("game");
const form = byId<HTMLFormElement>("menu-form");
const nameInput = byId<HTMLInputElement>("name");
const botsSelect = byId<HTMLSelectElement>("bots");
const leaveButton = byId<HTMLButtonElement>("leave");

const themeParam = new URLSearchParams(location.search).get("theme") ?? "default";
const themeName = /^[a-z0-9-]+$/.test(themeParam) ? themeParam : "default";

const main = async () => {
  const theme = await loadTheme(themeName);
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
    menuScreen.hidden = true;
    gameScreen.hidden = false;
    stopGame = runGameScreen(
      createLocalMatch(name, bots),
      theme,
      { canvas: byId("board"), hud: byId("hud"), overlay: byId("overlay") },
      { playAgain: () => startGame(name, bots), menu: showMenu },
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
