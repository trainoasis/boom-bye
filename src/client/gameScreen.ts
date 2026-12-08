import { createHud } from "./hud";
import { createKeyboard } from "./input";
import type { MatchSession } from "./localMatch";
import { createMatchSounds } from "./matchSounds";
import { createOverlay } from "./overlay";
import { createRenderer } from "./render";
import type { Sound } from "./sound";
import type { Theme } from "./theme";

interface GameScreenElements {
  canvas: HTMLCanvasElement;
  hud: HTMLElement;
  overlay: HTMLElement;
}

interface GameScreenActions {
  playAgain: () => void;
  menu: () => void;
}

// Runs one match on screen until stopped. Returns the stop function.
export const runGameScreen = (
  session: MatchSession,
  theme: Theme,
  elements: GameScreenElements,
  actions: GameScreenActions,
  sound: Sound,
) => {
  const keyboard = createKeyboard();
  const playSounds = createMatchSounds(sound, theme.walkSound);
  const renderer = createRenderer(elements.canvas, theme);
  const hud = createHud(elements.hud, theme);
  const overlay = createOverlay(elements.overlay, theme, actions);

  let last = performance.now();
  let frameId = 0;
  const frame = (now: number) => {
    const view = session.advance(now - last, keyboard.read);
    last = now;
    renderer.draw(view, now / 1000);
    hud(view);
    overlay(view);
    playSounds(view.match, view.localId);
    frameId = requestAnimationFrame(frame);
  };
  frameId = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(frameId);
    keyboard.dispose();
    sound.hover(false, 0);
  };
};
