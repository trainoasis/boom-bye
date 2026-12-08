// Production server: serves the built game from dist/ and runs online rooms on /ws.
// Start with `npm run build && npm start`. Needs Node 22.18+ (it runs TypeScript directly).

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer, type ServerResponse } from "node:http";
import { extname, resolve, sep } from "node:path";
import { attachGameServer, GAME_SOCKET_PATH } from "./socket.ts";

const DIST = resolve(import.meta.dirname, "../dist");
const PORT = Number(process.env.PORT) || 8080;

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

const sendFile = async (res: ServerResponse, file: string, head: boolean) => {
  const info = await stat(file);
  if (!info.isFile()) throw new Error("not a file");
  res.writeHead(200, {
    "content-type": CONTENT_TYPES[extname(file)] ?? "application/octet-stream",
    "content-length": info.size,
    // Built assets have a content hash in their name, so they never change.
    "cache-control": file.includes(`${sep}assets${sep}`) ? "public, max-age=31536000, immutable" : "no-cache",
    "x-content-type-options": "nosniff",
  });
  if (head) res.end();
  else createReadStream(file).pipe(res);
};

// Returns a file inside dist/, or null for anything that would reach outside it.
const fileFor = (pathname: string) => {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  const file = resolve(DIST, `.${decoded}`);
  return file.startsWith(DIST + sep) ? file : null;
};

const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url ?? "/", "http://localhost");
  if (pathname === "/health") {
    res.writeHead(200, { "content-type": "text/plain" }).end("ok");
    return;
  }
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405).end();
    return;
  }
  const head = req.method === "HEAD";
  const file = pathname === "/" ? resolve(DIST, "index.html") : fileFor(pathname);
  if (!file) {
    res.writeHead(404).end();
    return;
  }
  try {
    await sendFile(res, file, head);
  } catch {
    // Unknown paths without a file extension get the game page; missing files get a 404.
    if (extname(file)) res.writeHead(404).end();
    else await sendFile(res, resolve(DIST, "index.html"), head).catch(() => res.writeHead(500).end());
  }
});

attachGameServer(server);
// Only the game socket upgrades; anything else is closed instead of left hanging.
server.on("upgrade", (req, socket) => {
  if (new URL(req.url ?? "/", "http://localhost").pathname !== GAME_SOCKET_PATH) socket.destroy();
});
server.listen(PORT, () => console.log(`Boom Bye running on http://localhost:${PORT}`));

// In a container Node runs as the first process and ignores stop signals unless told
// otherwise, so `docker stop` would hang for 10 seconds. Games live in memory and end here.
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    console.log(`Got ${signal}, stopping`);
    process.exit(0);
  });
}
