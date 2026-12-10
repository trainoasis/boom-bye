# Working on Boom Bye

A browser bomb-maze party game for up to 8 players. TypeScript, Vite, canvas 2D. The only
runtime dependencies are `ws` (the server's WebSocket) and `uqr` (QR codes in the lobby).
Everything is original: name, art, maps and code. Never copy assets, names or
levels from an existing game.

## Layout

- `src/game/` holds the rules. They are pure TypeScript with no DOM, no `Math.random` and no
  clocks. The browser runs this code for bot games, and the online server will run the same
  code later, so it must stay free of anything browser-only. (`src/client/` may use
  `Math.random` for visual-only effects.)
  - `round.ts` steps one round: movement, bombs, blasts, deaths, the closing arena.
  - `match.ts` handles 3 rounds, the countdowns, points and final standings, and drives the bots.
  - `bot.ts` is the bot player; `botNames.ts` picks their names (shared by bot games and
    online rooms). `movement.ts` moves players along tile centres, with a
    corner assist. `map.ts` builds maps and spawns. `closing.ts` sets the closing arena order.
  - `specials.ts` holds the specials (items that give you an action on the E key, such as
    kick) and the sliding of kicked bombs.
- `src/client/` holds the browser side: the menu, game loop, drawing, side panel and overlays.
  - `localMatch.ts` runs a match in the browser at a fixed 30 ticks per second.
  - `render.ts` draws only through theme keys (see README "Themes"). `players.ts` draws
    players with the walk waddle (`playerPose.ts`) and the death animation. `effects.ts`
    holds the blood, tears, dust and stains. These are visual only and use `Math.random`.
  - `sound.ts` makes the sounds with Web Audio. `matchSounds.ts` decides when to play them
    by comparing each tick with the last one, so it will work unchanged for online games.
  - `net.ts` keeps the connection to an online room (reconnects, pings). `netMatch.ts` turns
    server snapshots into the same `MatchSession` the bot game uses, and predicts your own
    player by replaying unacknowledged inputs with `movePlayer`. Movement must stay exactly the
    same on server and browser, so keep `movement.ts` free of anything only one side has.
    `lobby.ts` draws the lobby. `controller.ts` is the phone controller (`?pad=<room>`), with
    the touch d-pad in `touchPad.ts`. It gets no game states, only a `player` message when its
    player dies, comes back, or picks up or loses a special. `qrCanvas.ts` draws the lobby's QR code for the phone link. A big screen (`?screen=<room>`) runs the normal game
    screen with no player of its own (`localId` is null). `chat.ts` is the in-game chat box (online games only); the
    server keeps the match's chat and forgets it when the match ends.
- `src/net/protocol.ts` defines every message between browser and server and checks what
  browsers send. Snapshots leave out what players shouldn't see (items under blocks, the seed).
- `server/` runs online rooms: `room.ts` (seats, big screens, ready, votes, the match loop; no sockets, so it
  is tested with fake connections), `socket.ts` (the `/ws` WebSocket, limits, heartbeat),
  `main.ts` (production server). In development a Vite plugin in `vite.config.ts` runs the
  same rooms inside `npm run dev`. Another plugin there adds Google Tag Manager (`GTM_ID`, for visit
  counts) to built pages only, so dev visits aren't counted.
- `public/themes/<id>/` holds the three themes: `slavic`, `space`, `library`.
- `scripts/art/` generates the built-in theme art (`npm run art`).
- `Dockerfile` builds the game and packs it with the server into one image (Node 24). If the
  server starts importing a new folder, add it to the `COPY` lines.
- `.github/workflows/image.yml` runs typecheck, tests and build on every push to `main`, then
  publishes the image to `ghcr.io/trainoasis/boom-bye`. A failing check means no new image.

## Rules for changes

- Numbers someone may want to tune go in the area's constants file, not in the code that uses
  them: `src/game/constants.ts` (rules, maps, bots), `src/net/constants.ts` (room settings
  shared by browser and server), `server/constants.ts` (room timings, connection limits),
  `src/client/constants.ts` (keys, timings, effects, sound levels). Colours stay in the themes.

- Game state is plain JSON-friendly data, so it can be sent over the network later. Don't
  put class instances, Maps or functions in `RoundState` or `MatchState`.
- All randomness goes through `nextRandom(state.rng)`. The same seed and the same inputs must
  give the same round.
- Art and UI colours belong in the theme folder and in the CSS variables, not in code. Code
  colours are only fallbacks for missing sprites.
- Player names come from users. Put them in the page with `textContent` or the `h()` helper,
  never with `innerHTML`.
- The server runs TypeScript directly with Node, so every relative import needs its `.ts`
  ending and only type syntax Node can strip is allowed (`tsc` enforces both).
- The server decides everything in an online game. Never trust an id, position or theme from a
  browser; add any new message to `parseClientMessage` with strict checks.

## Commands

- `npm run dev` starts the dev server.
- `npm test` runs the tests (Vitest). Tests sit next to the file they test.
- `npm start` runs the production server after `npm run build`.
- `npm run typecheck` runs `tsc --noEmit` (strict).
- `npm run build` builds the static site into `dist/`.

Run `npm test` and `npm run typecheck` before calling work done, and play a round in the
browser for anything that changes how the game feels.
