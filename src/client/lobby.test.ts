import { describe, expect, it } from "vitest";
import type { LobbySeat } from "../net/protocol.ts";
import { botsJoining, lobbyStatus } from "./lobby.ts";

const seat = (id: number, name: string, extra: Partial<LobbySeat> = {}): LobbySeat => ({
  id,
  name,
  ready: false,
  vote: null,
  connected: true,
  inGame: false,
  controller: false,
  ...extra,
});

describe("lobbyStatus", () => {
  it.each([
    ["alone", [seat(1, "Ana")], false, "Waiting for at least one more player. Send them the link."],
    [
      "someone not ready",
      [seat(1, "Ana", { ready: true }), seat(2, "Bor"), seat(3, "Cene", { connected: false })],
      false,
      "Waiting for Bor, Cene (reconnecting) to get ready.",
    ],
    ["all ready", [seat(1, "Ana", { ready: true }), seat(2, "Bor", { ready: true })], false, "Everyone is ready. Starting…"],
    ["joined mid-game", [seat(1, "Ana"), seat(2, "Bor", { inGame: true })], true, "A game is on right now. You'll join the next one."],
  ])("names who the room is waiting for: %s", (_, seats, playing, expected) => {
    expect(lobbyStatus({ type: "lobby", seats, playing, bots: false }, 1)).toBe(expected);
  });

  it("says how many bots will join to make 4 players", () => {
    const two = [seat(1, "Ana", { ready: true }), seat(2, "Bor")];
    expect(lobbyStatus({ type: "lobby", seats: two, playing: false, bots: true }, 1)).toBe(
      "Waiting for Bor to get ready. 2 bots will join.",
    );
    const three = [seat(1, "Ana", { ready: true }), seat(2, "Bor", { ready: true }), seat(3, "Cene", { ready: true })];
    expect(lobbyStatus({ type: "lobby", seats: three, playing: false, bots: true }, 1)).toBe(
      "Everyone is ready. Starting… 1 bot will join.",
    );
    expect(botsJoining({ type: "lobby", seats: two, playing: false, bots: false })).toBe(0);
  });
});
