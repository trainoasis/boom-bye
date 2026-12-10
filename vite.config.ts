import type { Server } from "node:http";
import { defineConfig } from "vite";
import { attachGameServer } from "./server/socket.ts";

// Google Tag Manager container for visit counts. Empty turns it off.
const GTM_ID = "GTM-M8WC8K75";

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
    {
      // Only built pages load Tag Manager, so `npm run dev` visits aren't counted.
      name: "boom-bye-tag-manager",
      apply: "build",
      // The Google tag exactly as Tag Manager gives it for this container.
      transformIndexHtml: () =>
        GTM_ID
          ? [
              {
                tag: "script",
                attrs: { async: true, src: `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}` },
                injectTo: "head-prepend",
              },
              {
                tag: "script",
                injectTo: "head-prepend",
                children:
                  "window.dataLayer = window.dataLayer || [];" +
                  "function gtag(){dataLayer.push(arguments);}" +
                  "gtag('js', new Date());",
              },
            ]
          : [],
    },
  ],
});
