import type { Dir, PlayerInput } from "../game/types.ts";
import { DEAD_ZONE, STICK_TRAVEL } from "./constants.ts";

export interface TouchPad {
  read: () => PlayerInput;
  release: () => void;
  dispose: () => void;
}

// One finger on the pad steers by where it is from the middle, so it can slide from one
// direction to the next without lifting. The knob follows the finger like a thumbstick. The bomb and action buttons take a second finger.
export const createTouchPad = (pad: HTMLElement, bomb: HTMLElement, action: HTMLButtonElement): TouchPad => {
  let finger: number | null = null;
  let dir: Dir | null = null;
  let bombQueued = false;
  let actionQueued = false;

  const setDir = (next: Dir | null) => {
    dir = next;
    pad.dataset.dir = next ?? "";
  };

  const moveKnob = (x: number, y: number) => {
    pad.style.setProperty("--knob-x", `${x}px`);
    pad.style.setProperty("--knob-y", `${y}px`);
  };

  const aim = (e: PointerEvent) => {
    const r = pad.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const scale = Math.min(1, (r.width * STICK_TRAVEL) / (Math.hypot(dx, dy) || 1));
    moveKnob(dx * scale, dy * scale);
    if (Math.hypot(dx, dy) < r.width * DEAD_ZONE) setDir(null);
    else if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? "right" : "left");
    else setDir(dy > 0 ? "down" : "up");
  };

  const onPadDown = (e: PointerEvent) => {
    e.preventDefault();
    if (finger !== null) return;
    finger = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    pad.classList.add("is-held");
    aim(e);
  };
  const onPadMove = (e: PointerEvent) => {
    if (e.pointerId === finger) aim(e);
  };
  const letGo = () => {
    finger = null;
    setDir(null);
    pad.classList.remove("is-held");
    moveKnob(0, 0);
  };
  const onPadUp = (e: PointerEvent) => {
    if (e.pointerId === finger) letGo();
  };
  const onBombDown = (e: PointerEvent) => {
    e.preventDefault();
    bombQueued = true;
    bomb.classList.add("is-pressed");
    navigator.vibrate?.(25);
  };
  const onBombUp = () => bomb.classList.remove("is-pressed");
  const onActionDown = (e: PointerEvent) => {
    e.preventDefault();
    if (action.disabled) return;
    actionQueued = true;
    action.classList.add("is-pressed");
    navigator.vibrate?.(25);
  };
  const onActionUp = () => action.classList.remove("is-pressed");
  const noMenu = (e: Event) => e.preventDefault();

  pad.addEventListener("pointerdown", onPadDown);
  pad.addEventListener("pointermove", onPadMove);
  pad.addEventListener("pointerup", onPadUp);
  pad.addEventListener("pointercancel", onPadUp);
  bomb.addEventListener("pointerdown", onBombDown);
  bomb.addEventListener("pointerup", onBombUp);
  bomb.addEventListener("pointercancel", onBombUp);
  bomb.addEventListener("pointerleave", onBombUp);
  action.addEventListener("pointerdown", onActionDown);
  action.addEventListener("pointerup", onActionUp);
  action.addEventListener("pointercancel", onActionUp);
  action.addEventListener("pointerleave", onActionUp);
  // A long press would otherwise open the phone's text or image menu.
  pad.addEventListener("contextmenu", noMenu);
  bomb.addEventListener("contextmenu", noMenu);
  action.addEventListener("contextmenu", noMenu);

  const release = () => {
    letGo();
    bombQueued = false;
    actionQueued = false;
    bomb.classList.remove("is-pressed");
    action.classList.remove("is-pressed");
  };

  return {
    read: () => {
      const input = { dir, bomb: bombQueued, action: actionQueued };
      bombQueued = false;
      actionQueued = false;
      return input;
    },
    release,
    dispose: () => {
      release();
      pad.removeEventListener("pointerdown", onPadDown);
      pad.removeEventListener("pointermove", onPadMove);
      pad.removeEventListener("pointerup", onPadUp);
      pad.removeEventListener("pointercancel", onPadUp);
      bomb.removeEventListener("pointerdown", onBombDown);
      bomb.removeEventListener("pointerup", onBombUp);
      bomb.removeEventListener("pointercancel", onBombUp);
      bomb.removeEventListener("pointerleave", onBombUp);
      action.removeEventListener("pointerdown", onActionDown);
      action.removeEventListener("pointerup", onActionUp);
      action.removeEventListener("pointercancel", onActionUp);
      action.removeEventListener("pointerleave", onActionUp);
      pad.removeEventListener("contextmenu", noMenu);
      bomb.removeEventListener("contextmenu", noMenu);
      action.removeEventListener("contextmenu", noMenu);
    },
  };
};
