import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import WebSocket, { WebSocketServer } from "ws";
import type { ServerMessage } from "../src/net/protocol.ts";
import { attachGameServer, GAME_SOCKET_PATH } from "./socket.ts";

// Real sockets against a real HTTP server on a free port.
let server: Server;
let game: ReturnType<typeof attachGameServer>;

const start = async () => {
  server = createServer();
  game = attachGameServer(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  return `ws://localhost:${(server.address() as AddressInfo).port}${GAME_SOCKET_PATH}`;
};

afterEach(async () => {
  game.close();
  await new Promise((resolve) => server.close(resolve));
});

const client = async (url: string) => {
  const ws = new WebSocket(url);
  const messages: ServerMessage[] = [];
  ws.on("message", (data) => messages.push(JSON.parse(data.toString())));
  await new Promise((resolve, reject) => {
    ws.once("open", resolve);
    ws.once("error", reject);
  });
  const waitFor = async <T extends ServerMessage["type"]>(type: T, from = 0) => {
    for (let i = 0; i < 200; i++) {
      const found = messages.slice(from).find((m): m is Extract<ServerMessage, { type: T }> => m.type === type);
      if (found) return found;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error(`no ${type} message`);
  };
  const send = (msg: unknown) => ws.send(typeof msg === "string" ? msg : JSON.stringify(msg));
  return { ws, messages, waitFor, send };
};

describe("game server", () => {
  it("creates a room, lets a friend join, starts the game and streams it", async () => {
    const url = await start();
    const a = await client(url);
    a.send({ type: "create", name: "Ana", vote: "space" });
    const { room } = await a.waitFor("welcome");

    const b = await client(url);
    b.send("not json");
    b.send({ type: "join", room, name: "Bor", token: null, vote: null });
    await b.waitFor("welcome");

    a.send({ type: "ready", ready: true });
    b.send({ type: "ready", ready: true });
    expect((await a.waitFor("start")).theme).toBe("space");
    expect((await b.waitFor("start")).you).toBe(1);
    // Two people plus two bots, which fill the room up to 4 by default.
    expect((await b.waitFor("state")).snapshot.round.players).toHaveLength(4);
    a.ws.close();
    b.ws.close();
  });

  it("puts a dropped player back in their seat in the running game", async () => {
    const url = await start();
    const a = await client(url);
    a.send({ type: "create", name: "Ana", vote: null });
    const { room } = await a.waitFor("welcome");
    const b = await client(url);
    b.send({ type: "join", room, name: "Bor", token: null, vote: null });
    const { token, seatId } = await b.waitFor("welcome");
    a.send({ type: "ready", ready: true });
    b.send({ type: "ready", ready: true });
    await b.waitFor("state");

    b.ws.terminate();
    const again = await client(url);
    again.send({ type: "join", room, name: "Bor", token, vote: null });
    expect((await again.waitFor("welcome")).seatId).toBe(seatId);
    expect((await again.waitFor("start")).you).toBe(1);
    await again.waitFor("state");
    a.ws.close();
    again.ws.close();
  });

  it("tells an older tab it was replaced when the same seat is opened again", async () => {
    const url = await start();
    const a = await client(url);
    a.send({ type: "create", name: "Ana", vote: null });
    const { room, token } = await a.waitFor("welcome");
    const copy = await client(url);
    copy.send({ type: "join", room, name: "Ana", token, vote: null });
    await copy.waitFor("welcome");
    expect((await a.waitFor("error")).code).toBe("replaced");
    copy.ws.close();
  });

  it("says so when a room doesn't exist", async () => {
    const url = await start();
    const a = await client(url);
    a.send({ type: "join", room: "zzzzzz", name: "Ana", token: null, vote: null });
    expect((await a.waitFor("error")).code).toBe("room-not-found");
    a.ws.close();
  });

  it("lets a big screen create a room that phones join as controllers", async () => {
    const url = await start();
    const screen = await client(url);
    screen.send({ type: "screen", room: null });
    const { room } = await screen.waitFor("watching");

    const seen = screen.messages.length;
    const phone = await client(url);
    phone.send({ type: "join", room, name: "Ana", token: null, vote: null, controller: true });
    await phone.waitFor("welcome");
    const lobby = await screen.waitFor("lobby", seen);
    expect(lobby.seats.map((s) => [s.name, s.controller])).toEqual([["Ana", true]]);

    const late = await client(url);
    late.send({ type: "screen", room: "zzzzzz" });
    expect((await late.waitFor("error")).code).toBe("room-not-found");
    for (const c of [screen, phone, late]) c.ws.close();
  });

  it("leaves other WebSocket paths to their own handler, like Vite's hot reload", async () => {
    const url = await start();
    const hmr = new WebSocketServer({ noServer: true });
    server.on("upgrade", (req, socket, head) => {
      if (req.url === "/hmr") hmr.handleUpgrade(req, socket, head, () => {});
    });
    const other = new WebSocket(url.replace(GAME_SOCKET_PATH, "/hmr"));
    await new Promise((resolve, reject) => {
      other.once("open", resolve);
      other.once("error", reject);
    });
    const a = await client(url);
    a.send({ type: "create", name: "Ana", vote: null });
    await a.waitFor("welcome");
    other.terminate();
    a.ws.close();
    hmr.close();
  });
});
