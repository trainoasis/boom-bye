import { TICK_RATE } from "../game/constants.ts";
import type { MatchPlayer, MatchState } from "../game/match.ts";
import { movePlayer, speedPerTick } from "../game/movement.ts";
import type { Dir, Point, RoundPlayer } from "../game/types.ts";
import { applySnapshot, type ClientMessage, type Snapshot } from "../net/protocol.ts";
import type { MatchSession, MatchView } from "./localMatch.ts";

const STEP_MS = 1000 / TICK_RATE;
const MAX_CATCH_UP_MS = 250;
const MAX_KEPT_INPUTS = 120;
// When the server disagrees with where we drew our player, small differences slide away over
// about a tenth of a second; anything bigger than this jumps straight to the right place.
const SNAP_TILES = 1;
const CORRECTION_PER_SECOND = 12;

interface SentInput {
  seq: number;
  dir: Dir | null;
}

// A match the server runs. Other players are drawn sliding between the last two snapshots.
// Our own player is drawn ahead of the server: from the server's position, the inputs it hasn't
// used yet are replayed with the same movement rules, so a key press shows up at once.
// A big screen has no player (`localId` null): it sends nothing and only draws what arrives.
export const createNetMatch = (
  players: MatchPlayer[],
  localId: number | null,
  send: (msg: ClientMessage) => void,
): MatchSession & { apply: (snapshot: Snapshot) => void } => {
  let match: MatchState | null = null;
  let prev: Point[] | null = null;
  let arrivedAt = 0;
  // Our player exactly as the server last sent it, before any prediction is drawn over it.
  let serverMe: RoundPlayer | null = null;
  let ack = -1;
  let seq = 0;
  let sinceTick = 0;
  const sent: SentInput[] = [];
  const offset = { x: 0, y: 0 };
  let lastFrameAt = performance.now();

  const predict = (): RoundPlayer | null => {
    if (!match || !serverMe?.alive || match.phase !== "playing") return null;
    const me: RoundPlayer = { ...serverMe };
    let moved = false;
    for (const input of sent) {
      if (input.seq <= ack || !input.dir) continue;
      me.facing = input.dir;
      moved = movePlayer(match.round, me, input.dir, speedPerTick(me)) > 0;
    }
    // The part of the current tick that has already passed, so movement stays smooth.
    const holding = sent.at(-1)?.dir ?? null;
    if (holding) {
      me.facing = holding;
      moved = movePlayer(match.round, me, holding, speedPerTick(me) * (sinceTick / STEP_MS)) > 0 || moved;
    }
    me.moving = holding !== null && moved;
    return me;
  };

  return {
    apply: (snapshot) => {
      const drawnBefore = predict();
      const roundBefore = match?.round;
      const positions = roundBefore?.players.map((p) => ({ x: p.x, y: p.y })) ?? null;

      match = applySnapshot(match, snapshot, players);
      const sameRound = match.round === roundBefore;
      prev = sameRound ? positions : null;
      arrivedAt = performance.now();
      if (localId === null) return;
      serverMe = { ...match.round.players[localId] };
      ack = snapshot.acks[localId] ?? -1;
      while (sent.length > 0 && sent[0].seq <= ack) sent.shift();

      const drawnNow = predict();
      if (sameRound && drawnBefore && drawnNow) {
        offset.x += drawnBefore.x - drawnNow.x;
        offset.y += drawnBefore.y - drawnNow.y;
      }
      if (!sameRound || Math.hypot(offset.x, offset.y) > SNAP_TILES) offset.x = offset.y = 0;
    },

    advance: (elapsedMs, readInput): MatchView => {
      if (localId !== null) sinceTick += Math.min(elapsedMs, MAX_CATCH_UP_MS);
      while (sinceTick >= STEP_MS) {
        sinceTick -= STEP_MS;
        const input = readInput();
        send({ type: "input", seq, dir: input.dir, bomb: input.bomb });
        sent.push({ seq, dir: input.dir });
        seq++;
      }
      if (sent.length > MAX_KEPT_INPUTS) sent.splice(0, sent.length - MAX_KEPT_INPUTS);
      if (!match) throw new Error("No game state from the server yet");

      const now = performance.now();
      const fade = Math.exp(-((now - lastFrameAt) / 1000) * CORRECTION_PER_SECOND);
      lastFrameAt = now;
      offset.x *= fade;
      offset.y *= fade;

      let viewPrev = prev;
      const predicted = predict();
      if (predicted && localId !== null) {
        const shown = { x: predicted.x + offset.x, y: predicted.y + offset.y };
        Object.assign(match.round.players[localId], { ...shown, facing: predicted.facing, moving: predicted.moving });
        if (prev) {
          viewPrev = [...prev];
          viewPrev[localId] = shown;
        }
      }
      return { match, prev: viewPrev, alpha: Math.min(1, (now - arrivedAt) / STEP_MS), localId };
    },
  };
};
