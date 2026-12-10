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
      transformIndexHtml: () =>
        GTM_ID
          ? [
              {
                tag: "script",
                injectTo: "head-prepend",
                children:
                  "(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});" +
                  "var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';" +
                  "j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);" +
                  `})(window,document,'script','dataLayer','${GTM_ID}');`,
              },
            ]
          : [],
    },
  ],
});
