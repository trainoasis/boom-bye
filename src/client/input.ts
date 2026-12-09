import type { PlayerInput } from "../game/types.ts";
import { ACTION_KEYS, BOMB_KEYS, DIR_KEYS } from "./constants.ts";

export interface Keyboard {
  read: () => PlayerInput;
  dispose: () => void;
}

// The most recently pressed direction key wins while several are held.
export const createKeyboard = (): Keyboard => {
  const held: string[] = [];
  let bombQueued = false;
  let actionQueued = false;

  const onDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement) return;
    if (DIR_KEYS[e.code]) {
      e.preventDefault();
      if (!held.includes(e.code)) held.push(e.code);
    } else if (BOMB_KEYS.includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) bombQueued = true;
    } else if (ACTION_KEYS.includes(e.code)) {
      e.preventDefault();
      if (!e.repeat) actionQueued = true;
    }
  };
  const onUp = (e: KeyboardEvent) => {
    const i = held.indexOf(e.code);
    if (i !== -1) held.splice(i, 1);
  };
  const onBlur = () => {
    held.length = 0;
  };
  // Typing in a text box (the chat) lets go of every direction, so the player stops.
  const onFocusIn = (e: FocusEvent) => {
    if (e.target instanceof HTMLInputElement) held.length = 0;
  };

  window.addEventListener("keydown", onDown);
  window.addEventListener("keyup", onUp);
  window.addEventListener("blur", onBlur);
  window.addEventListener("focusin", onFocusIn);

  return {
    read: () => {
      const code = held.at(-1);
      const input = { dir: code ? DIR_KEYS[code] : null, bomb: bombQueued, action: actionQueued };
      bombQueued = false;
      actionQueued = false;
      return input;
    },
    dispose: () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focusin", onFocusIn);
    },
  };
};
