import { randomBytes } from "node:crypto";
import { ROOM_CODE_LENGTH } from "../src/net/protocol.ts";
import { MAX_ROOMS } from "./constants.ts";
import { createRoom, type Room } from "./room.ts";

// No 0/o, 1/l/i, so codes are easy to read out loud.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

const randomCode = () =>
  [...randomBytes(ROOM_CODE_LENGTH)].map((byte) => ALPHABET[byte % ALPHABET.length]).join("");

export const createRooms = (maxRooms = MAX_ROOMS) => {
  const rooms = new Map<string, Room>();

  return {
    create: (now: number): Room | null => {
      if (rooms.size >= maxRooms) return null;
      let code = randomCode();
      while (rooms.has(code)) code = randomCode();
      const room = createRoom(code, now);
      rooms.set(code, room);
      return room;
    },
    get: (code: string) => rooms.get(code) ?? null,
    update: (now: number) => {
      for (const [code, room] of rooms) {
        try {
          room.update(now);
        } catch (error) {
          // A bug in one room must not stop every other game on the server.
          console.error(`Room ${code} failed and was closed`, error);
          room.fail();
        }
        if (room.isClosed()) rooms.delete(code);
      }
    },
    count: () => rooms.size,
  };
};
