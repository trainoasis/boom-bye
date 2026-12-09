import type { ClientMessage, ErrorCode, ServerMessage, ThemeId } from "../net/protocol.ts";

const PING_EVERY_MS = 2000;
// No answer to a ping for this long means the connection is dead, even if the browser
// hasn't noticed yet.
const SILENCE_LIMIT_MS = 5_000;
const RETRY_DELAYS_MS = [500, 1000, 2000, 4000, 8000];

export const ERROR_TEXT: Record<ErrorCode, string> = {
  "room-not-found": "That game doesn't exist any more. Start a new one.",
  "room-full": "That game is full.",
  "server-full": "The server is busy right now. Try again in a minute.",
  replaced: "You opened this game in another tab, so this tab left it.",
  "room-closed": "Something went wrong and the game was closed. Start a new one.",
};

// Per tab, so two tabs in one browser are two different players.
const seatKey = (room: string) => `boom-bye:seat:${room}`;

export const hasSeatIn = (room: string) => sessionStorage.getItem(seatKey(room)) !== null;

export type ConnectionStatus = "connecting" | "connected" | "reconnecting";

export interface RoomConnection {
  send: (msg: ClientMessage) => void;
  leave: () => void;
}

interface Handlers {
  onMessage: (msg: ServerMessage) => void;
  onStatus: (status: ConnectionStatus) => void;
}

// A player in this browser, a phone used as a controller, or a big screen with no seat.
export type RoomTarget =
  | { role: "player"; room: string | null; name: string; vote: ThemeId | null }
  | { role: "controller"; room: string; name: string }
  | { role: "screen"; room: string | null };

// Joins a room (or creates one when `room` is null) and keeps the connection alive. If it
// drops, it reconnects and rejoins the same seat with the token the server gave us.
export const connectToRoom = (target: RoomTarget, handlers: Handlers): RoomConnection => {
  const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`;
  let room = target.room;
  let socket: WebSocket | null = null;
  let left = false;
  let attempt = 0;
  // When we sent a ping that nothing has come back after yet. Counting from the ping (not
  // from the last message) stays correct when a background tab runs its timers late.
  let waitingSince: number | null = null;
  let pinger: ReturnType<typeof setInterval> | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const send = (msg: ClientMessage) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(msg));
  };

  const retryLater = () => {
    clearInterval(pinger);
    handlers.onStatus("reconnecting");
    retry = setTimeout(open, RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)]);
    attempt++;
  };

  const open = () => {
    handlers.onStatus(attempt === 0 ? "connecting" : "reconnecting");
    const ws = new WebSocket(url);
    socket = ws;
    waitingSince = null;

    ws.onopen = () => {
      if (target.role === "screen") {
        send({ type: "screen", room });
      } else if (room) {
        const token = sessionStorage.getItem(seatKey(room));
        const vote = target.role === "player" ? target.vote : null;
        send({ type: "join", room, name: target.name, token, vote, controller: target.role === "controller" });
      } else if (target.role === "player") {
        send({ type: "create", name: target.name, vote: target.vote });
      }
      pinger = setInterval(() => {
        if (waitingSince !== null && performance.now() - waitingSince > SILENCE_LIMIT_MS) {
          // A stalled link can take a long time to report itself closed, so don't wait for it.
          ws.onclose = null;
          ws.close();
          socket = null;
          retryLater();
          return;
        }
        if (waitingSince === null) {
          waitingSince = performance.now();
          send({ type: "ping" });
        }
      }, PING_EVERY_MS);
    };

    ws.onmessage = (event) => {
      waitingSince = null;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (msg.type === "welcome") {
        room = msg.room;
        sessionStorage.setItem(seatKey(msg.room), msg.token);
      }
      if (msg.type === "welcome" || msg.type === "watching") {
        room = msg.room;
        attempt = 0;
        handlers.onStatus("connected");
      }
      // Errors (room gone, room full) won't fix themselves, so stop retrying.
      if (msg.type === "error") left = true;
      handlers.onMessage(msg);
    };

    ws.onclose = () => {
      clearInterval(pinger);
      if (left || socket !== ws) return;
      retryLater();
    };
  };

  open();

  return {
    send,
    leave: () => {
      send({ type: "leave" });
      left = true;
      clearTimeout(retry);
      clearInterval(pinger);
      socket?.close();
    },
  };
};
