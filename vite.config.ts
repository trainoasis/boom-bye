import type { Server } from "node:http";
import { defineConfig } from "vite";
import { attachGameServer } from "./server/socket.ts";

export default defineConfig({
  plugins: [
    {
      // In development the online rooms run inside Vite's own server, so `npm run dev` is
      // all you need. In production `npm start` runs them (see server/main.ts).
      name: "boom-bye-game-server",
      configureServer(server) {
        if (server.httpServer) attachGameServer(server.httpServer as Server);
      },
    },
  ],
});
