import { createHud } from "./hud.ts";
import { createKeyboard } from "./input.ts";
import type { MatchSession } from "./localMatch.ts";
import { createMatchSounds } from "./matchSounds.ts";
import { createOverlay, type OverlayActions } from "./overlay.ts";
import { createRenderer } from "./render.ts";
import type { Sound } from "./sound.ts";
import type { Theme } from "./theme.ts";

interface GameScreenElements {
  canvas: HTMLCanvasElement;
  hud: HTMLElement;
  powers: HTMLElement;
  overlay: HTMLElement;
}

// Runs one match on screen until stopped. Returns the stop function.
export const runGameScreen = (
  session: MatchSession,
  theme: Theme,
  elements: GameScreenElements,
  actions: OverlayActions,
  sound: Sound,
) => {
  const keyboard = createKeyboard();
  const playSounds = createMatchSounds(sound, theme.walkSound);
  const renderer = createRenderer(elements.canvas, theme);
  const hud = createHud(elements.hud, elements.powers, theme);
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
