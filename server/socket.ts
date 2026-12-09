import type { IncomingMessage, Server } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, type WebSocket } from "ws";
import { TICK_RATE } from "../src/game/constants.ts";
import { parseClientMessage, type ServerMessage } from "../src/net/protocol.ts";
import type { Conn, Room } from "./room.ts";
import { createRooms } from "./rooms.ts";

export const GAME_SOCKET_PATH = "/ws";
const MAX_MESSAGE_BYTES = 2048;
const HEARTBEAT_MS = 15_000;
// A slow connection skips game states while this much is still waiting to be sent.
const MAX_BUFFERED_BYTES = 256 * 1024;
// Per connection: a burst of up to 120 messages, refilled at 60 a second.
const RATE_BURST = 120;
const RATE_PER_SECOND = 60;

// Adds the game's WebSocket endpoint to an HTTP server. Other upgrade requests (such as
// Vite's own hot-reload socket in development) are left alone.
export const attachGameServer = (http: Server) => {
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });
  const rooms = createRooms();
  const alive = new WeakMap<WebSocket, boolean>();

  const onUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const { pathname } = new URL(req.url ?? "/", "http://localhost");
    if (pathname !== GAME_SOCKET_PATH) return;
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
  };
  http.on("upgrade", onUpgrade);

  wss.on("connection", (ws: WebSocket) => {
    let room: Room | null = null;
    let tokens = RATE_BURST;
    let refilledAt = performance.now();
    alive.set(ws, true);

    const conn: Conn = {
      send: (text, droppable) => {
        if (ws.readyState !== ws.OPEN) return;
        if (droppable && ws.bufferedAmount > MAX_BUFFERED_BYTES) return;
        ws.send(text);
      },
      close: () => ws.close(),
    };
    const reply = (msg: ServerMessage) => conn.send(JSON.stringify(msg));

    ws.on("pong", () => alive.set(ws, true));
    ws.on("message", (data, isBinary) => {
      const now = performance.now();
      tokens = Math.min(RATE_BURST, tokens + ((now - refilledAt) / 1000) * RATE_PER_SECOND);
      refilledAt = now;
      if (tokens < 1 || isBinary) return;
      tokens -= 1;

      const msg = parseClientMessage(data.toString());
      if (!msg) return;
      if (room) {
        try {
          room.handle(conn, msg, now);
        } catch (error) {
          console.error(`Room ${room.code} failed and was closed`, error);
          room.fail();
        }
        return;
      }
      if (msg.type === "create") {
        room = rooms.create(now);
        if (!room) {
          reply({ type: "error", code: "server-full" });
          return;
        }
        room.join(conn, msg.name, null, msg.vote, now);
      } else if (msg.type === "join") {
        room = rooms.get(msg.room);
        if (!room) {
          reply({ type: "error", code: "room-not-found" });
          return;
        }
        room.join(conn, msg.name, msg.token, msg.vote, now, msg.controller);
      } else if (msg.type === "screen") {
        room = msg.room ? rooms.get(msg.room) : rooms.create(now);
        if (!room) {
          reply({ type: "error", code: msg.room ? "room-not-found" : "server-full" });
          return;
        }
        room.watch(conn);
      } else if (msg.type === "ping") {
        reply({ type: "pong" });
      }
    });
    ws.on("close", () => room?.disconnect(conn, performance.now()));
    ws.on("error", () => ws.terminate());
  });

  // Runs every room twice per game tick; each room steps its match on a fixed clock.
  const loop = setInterval(() => rooms.update(performance.now()), 1000 / (TICK_RATE * 2));

  // Drops connections that stopped answering pings (a closed laptop, a lost network).
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.get(ws)) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      ws.ping();
    }
  }, HEARTBEAT_MS);

  return {
    rooms,
    close: () => {
      clearInterval(loop);
      clearInterval(heartbeat);
      http.off("upgrade", onUpgrade);
      for (const ws of wss.clients) ws.terminate();
      wss.close();
    },
  };
};
