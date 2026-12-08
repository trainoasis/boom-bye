import { CLOSING_INTERVAL_TICKS, CLOSING_START_TICKS } from "./constants";
import type { RoundState } from "./types";

const orders = new Map<string, number[]>();

// Clockwise spiral over the inner cells, from the outer ring inwards, skipping pillars.
export const closingOrder = (width: number, height: number): number[] => {
  const key = `${width}x${height}`;
  const cached = orders.get(key);
  if (cached) return cached;

  const order: number[] = [];
  const add = (x: number, y: number) => {
    if (!(x % 2 === 0 && y % 2 === 0)) order.push(y * width + x);
  };
  let top = 1;
  let left = 1;
  let bottom = height - 2;
  let right = width - 2;
  while (top <= bottom && left <= right) {
    for (let x = left; x <= right; x++) add(x, top);
    for (let y = top + 1; y <= bottom; y++) add(right, y);
    if (top < bottom) for (let x = right - 1; x >= left; x--) add(x, bottom);
    if (left < right) for (let y = bottom - 1; y > top; y--) add(left, y);
    top++;
    left++;
    bottom--;
    right--;
  }
  orders.set(key, order);
  return order;
};

export const closingCellAt = (s: RoundState, tick: number): number | null => {
  const step = (tick - CLOSING_START_TICKS) / CLOSING_INTERVAL_TICKS;
  if (step < 0 || !Number.isInteger(step)) return null;
  return closingOrder(s.width, s.height)[step] ?? null;
};

// Cells that close within `horizonTicks`, with how many ticks are left until each closes.
export const upcomingClosings = (s: RoundState, horizonTicks: number): Array<[number, number]> => {
  const out: Array<[number, number]> = [];
  const order = closingOrder(s.width, s.height);
  const first = Math.max(0, Math.ceil((s.tick + 1 - CLOSING_START_TICKS) / CLOSING_INTERVAL_TICKS));
  for (let step = first; step < order.length; step++) {
    const inTicks = CLOSING_START_TICKS + step * CLOSING_INTERVAL_TICKS - s.tick;
    if (inTicks > horizonTicks) break;
    out.push([order[step], inTicks]);
  }
  return out;
};
