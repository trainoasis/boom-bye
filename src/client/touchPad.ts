import type { Dir, PlayerInput } from "../game/types.ts";

// A finger this close to the middle of the pad (as a share of its width) means "stand still".
const DEAD_ZONE = 0.12;

export interface TouchPad {
  read: () => PlayerInput;
  release: () => void;
  dispose: () => void;
}

// One finger on the pad steers by where it is from the middle, so it can slide from one
// direction to the next without lifting. The bomb button takes a second finger.
export const createTouchPad = (pad: HTMLElement, bomb: HTMLElement): TouchPad => {
  let finger: number | null = null;
  let dir: Dir | null = null;
  let bombQueued = false;

  const setDir = (next: Dir | null) => {
    dir = next;
    pad.dataset.dir = next ?? "";
  };

  const aim = (e: PointerEvent) => {
    const r = pad.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < r.width * DEAD_ZONE) setDir(null);
    else if (Math.abs(dx) > Math.abs(dy)) setDir(dx > 0 ? "right" : "left");
    else setDir(dy > 0 ? "down" : "up");
  };

  const onPadDown = (e: PointerEvent) => {
    e.preventDefault();
    if (finger !== null) return;
    finger = e.pointerId;
    pad.setPointerCapture(e.pointerId);
    aim(e);
  };
  const onPadMove = (e: PointerEvent) => {
    if (e.pointerId === finger) aim(e);
  };
  const onPadUp = (e: PointerEvent) => {
    if (e.pointerId !== finger) return;
    finger = null;
    setDir(null);
  };
  const onBombDown = (e: PointerEvent) => {
    e.preventDefault();
    bombQueued = true;
    bomb.classList.add("is-pressed");
    navigator.vibrate?.(25);
  };
  const onBombUp = () => bomb.classList.remove("is-pressed");
  const noMenu = (e: Event) => e.preventDefault();

  pad.addEventListener("pointerdown", onPadDown);
  pad.addEventListener("pointermove", onPadMove);
  pad.addEventListener("pointerup", onPadUp);
  pad.addEventListener("pointercancel", onPadUp);
  bomb.addEventListener("pointerdown", onBombDown);
  bomb.addEventListener("pointerup", onBombUp);
  bomb.addEventListener("pointercancel", onBombUp);
  bomb.addEventListener("pointerleave", onBombUp);
  // A long press would otherwise open the phone's text or image menu.
  pad.addEventListener("contextmenu", noMenu);
  bomb.addEventListener("contextmenu", noMenu);

  const release = () => {
    finger = null;
    setDir(null);
    bombQueued = false;
    bomb.classList.remove("is-pressed");
  };

  return {
    read: () => {
      const input = { dir, bomb: bombQueued };
      bombQueued = false;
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
      pad.removeEventListener("contextmenu", noMenu);
      bomb.removeEventListener("contextmenu", noMenu);
    },
  };
};
