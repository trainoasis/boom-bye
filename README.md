# Boom Bye

A bomb-maze party game for the browser, for 2 to 8 players. Drop bombs, break blocks, grab
power-ups, and be the last one standing.

Play against bots in your browser, or online with friends: start a game, send them the
link, and everyone clicks "I'm ready".

## Run it

```sh
npm install
npm run dev        # open the printed URL; online rooms work here too
npm test           # rules, server and protocol tests
npm run typecheck
npm run build      # build the game into dist/
npm start          # production: serves dist/ and runs online rooms (PORT, default 8080)
```

Needs Node 22.18 or newer: the server runs its TypeScript files directly, with no build step.

### Testing locally

- **Online play on one computer.** Open the dev URL in two browser tabs: one makes a room, the
  other opens the room link.
- **Phones.** `npm run dev -- --host` lets other devices on your Wi-Fi reach the dev server.
  Open the game on the computer by the **Network** address Vite prints (not `localhost`), or
  the phone link and QR code will point the phone at itself. Then pick **Open big screen** and scan
  the QR code. On macOS, allow `node` through the firewall if asked.
- **Rare things.** To reach a feature quickly, raise its number in the constants files and set
  it back before committing. For example, `SPECIALS_PER_MAP` in `src/game/constants.ts` puts
  more specials (such as kick) on each map.

### With Docker

The image holds everything (Node, the built game, the server), so any host that can run a
container can run the game:

```sh
docker build -t boom-bye .
docker run -p 8080:8080 boom-bye   # open http://localhost:8080
```

The container listens on port 8080 (or `PORT`), answers health checks on `/health`, and runs
as a normal user. Run exactly one copy: rooms live in its memory.

### Published image

Every push to `main` runs the checks and, if they pass, publishes
`ghcr.io/trainoasis/boom-bye` with the tags `latest` and `sha-<commit>`, for amd64 and arm64
(`.github/workflows/image.yml`). The image is public, so no login is needed to pull it.

Running it in a cluster (for example Kubernetes):

- **One replica only**, and replace it rather than rolling it (`strategy: Recreate`), so two
  copies never run at once. Rooms live in memory, so an update or restart ends games in
  progress.
- **Port 8080**: the game page and the WebSocket on `/ws` share it. The ingress must allow
  WebSocket upgrades on `/ws`. Idle timeouts are no problem: browsers send a ping every 2
  seconds.
- **Health check**: `GET /health` returns `ok`.
- **Resources**: about 100 MB of memory when idle; 128 MB requested and 256 MB as a limit is
  plenty to start with.
- No volumes, secrets or settings are needed. It runs as user `node` (uid 1000) and stops
  within a second on SIGTERM.
- To pick up a new version, restart it with `imagePullPolicy: Always` on `latest`, or point it
  at a new `sha-` tag.

Move with the arrow keys or WASD. Drop a bomb with Space. Use your special with E. Mute with M
(or the button in the side panel). In online games, press Enter to chat, Enter again to send and Esc to close.

## Rules

- A bomb goes off after 2.5 s. The blast runs out in four lines, as far as the bomb's fire
  reaches. A line stops at a wall and at the first breakable block it hits.
- A blast that reaches another bomb sets it off too.
- Touching fire kills you.
- Broken blocks sometimes drop a power-up: an extra bomb, more fire, or more speed.
- Every map also hides one special under a block (`SPECIALS_PER_MAP`). Pick it up and press E
  to use it; you keep it until the round ends. A blast that reaches it before you do destroys
  it. Bots leave specials alone. The only special so far:
  - **Kick:** kicks the bomb you stand on, or the one right in front of you, the way you face.
    It slides until something stops it. At a wall, a block or a player it stops and waits out
    its fuse; into another bomb or into fire it goes off at once.
- The arena starts closing after 1:30 with 2 players, and sooner with more: 5 seconds less per
  extra player, down to 1:00 with 8. Walls fill in from the outside, one tile every 0.2 s, and
  a wall that lands on you kills you. Change the two ends with
  `ARENA_CLOSES_AFTER_SECONDS_2_PLAYERS` and `ARENA_CLOSES_AFTER_SECONDS_8_PLAYERS` in
  `src/game/constants.ts`.
- Last one standing wins the round. Players who die at the same moment share a place.
- A match is 3 rounds. Each round you get 1 point for every player you outlast, so only last
  place gets 0, and the round winner gets 1 bonus point (`WINNER_BONUS_POINTS`). With 8
  players that is 8 / 6 / 5 / 4 / 3 / 2 / 1 / 0. Players who die at the same moment share the
  place and its points, with no bonus if they were the last ones. The podium at the end ranks
  players by total points.

## Online play

- The menu has three modes: **Vs bots** (just you, on this computer), **Online** (you play on
  this computer and friends join) and **Big screen** (this screen only shows the game).
  Opening a room link shows only your name, the theme vote and **Join room**.
- **Create room** (Online) makes a room. Its link (`?room=abc123`) is shown in the lobby to send to
  friends. Up to 8 players.
- **Two links per room.** `?room=abc123` opens the game to play in a browser. `?pad=abc123`
  turns a phone into a controller: a d-pad, a bomb button and a special button (it lights up
  with the special's icon once you pick one up), plus "I'm ready" and the theme vote in the
  lobby. A phone shows no board, so it needs a screen everyone can see. It says
  "You're out!" (and vibrates, where the phone can) when its player dies. The lobby shows the
  phone link as a QR code too, so a phone can join by scanning it.
- **Open big screen** (Big screen) makes a room where this browser takes no seat and only
  shows the lobby and the game (`?screen=abc123`, so a refresh reconnects it). Players join
  with the phone link or the room link. Browser players and phone players can
  mix in one room. The big screen can switch bots on or off but doesn't vote or chat.
- **Bots fill the room up to 4 players** by default, so two friends play with two bots. Anyone
  can untick "Fill up to 4 players with bots" in the lobby for a plain 1 vs 1 (or 3 people
  without bots). With 4 or more people no bots join. The server runs the bots.
- Everyone votes for a theme and clicks **I'm ready**. The lobby shows who isn't ready yet.
  The 3-second countdown starts once at least 2 players are in and all of them are ready.
  Most votes wins the theme; a tie is settled at random.
- The server runs the match (the same rules code as the bot game) 30 times a second and
  sends everyone the result. Browsers only send key presses, one numbered input per tick.
- Your own player moves on your screen straight away: the browser replays the inputs the
  server hasn't used yet, with the same movement rules, on top of the server's position. Other
  players and everything else (bombs, deaths, points) show what the server says. If a browser
  stops sending inputs for half a second (a hidden tab, a stalled connection), the server
  stops that player.
- **Dropped connection:** the browser reconnects by itself within a few seconds and gets its
  seat back, even mid-game. A refresh does the same. While someone is gone their player
  stands still. In the lobby a seat is kept for 20 seconds before it is freed.
- **Leaving:** the Leave button frees your lobby seat at once. Leaving mid-game leaves your
  player standing still for the rest of the match.
- **Two tabs:** opening the same seat in a second tab (for example "Duplicate tab") moves you
  there, and the first tab drops out of the game with a message.
- **Joining late:** someone who opens the link during a game waits in the lobby and plays the
  next one.
- After the final results the room goes back to the lobby by itself (after 15 seconds), and
  everyone readies up again.
- Rooms live in the server's memory, so restarting the server ends all games. An
  unexpected error in one room closes only that room, not the server.

The code is in `server/` (rooms, WebSocket, production server) and `src/net/protocol.ts`
(every message, checked strictly on the server). Limits: 2 KB per message, about 60 messages
a second per player, 500 rooms.

## Themes

Pick a theme in the menu before you play:

- **Slavic village:** log cabins, thatched cottages, hayracks and beehouses behind a woven
  fence, hay bales to blow up, painted-egg bombs, players in folk dress.
- **Space:** asteroids, spiky mines, laser beams, aliens in flying saucers who bleed green.
- **Library:** book stacks, ink-bottle bombs, bookworms in glasses carrying books.

Everything you see on the board comes from a theme folder, so you can change the art
without touching the code.

```
public/themes/<id>/
  theme.json
  ...images (svg, png, webp)
  theme.css   (optional)
```

The three themes are listed in `THEME_IDS` in `src/client/main.ts`. `?theme=<id>` in the URL
picks one, otherwise the game uses the last one you picked.

`theme.json`:

```jsonc
{
  "name": "Space",                    // shown in the theme picker
  "tileSize": 48,                     // size the board is drawn at before scaling to fit
  "css": "theme.css",                 // optional, used during a game (menus keep the base look)
  "playerColors": ["#ff4d6d", "..."], // 8 colours, used in the side panel and results
  "effects": { "blood": "#5ed64a", "tear": "#9fe8ff", "dust": "#8fa0c8" }, // optional
  "sounds": { "walk": "hover" },      // optional: "grass", "carpet" or "hover"
  "motion": "hover",                  // optional: "walk" (waddle, the default) or "hover"
  "sprites": {
    "floor": "floor.svg",
    "wall": "wall.svg",
    "block": "block.svg",
    "bomb": "bomb.svg",
    "flame": "flame.svg",
    "item.bomb": "item-bomb.svg",
    "item.fire": "item-fire.svg",
    "item.speed": "item-speed.svg",
    "item.kick": "item-kick.svg",     // one per special, named after it
    "splat": "splat.svg",             // stain left where a player died
    "player.1": "player-1.svg",       // ...up to player.8
    "player.1.dead": "player-1-dead.svg"
  }
}
```

A sprite is either a file name, or `{ "src": "walk.png", "frames": 4, "fps": 8 }` for an
animation laid out as frames side by side in one image. Player animations only play while
the player is moving. A list of sprites (`"wall": ["house-1.svg", "house-2.svg"]`) gives
variants, and each tile picks one by its position, so a board of houses isn't all the same
house.

The game uses the most detailed sprite the theme has and falls back step by step:

| Thing            | Keys tried, in order                                                |
| ---------------- | ------------------------------------------------------------------- |
| Player 1         | `player.1.up` (or `.down`, `.left`, `.right`), `player.1`, `player` |
| Dead player 1    | `player.1.dead`, `player.dead`, then the normal player sprite       |
| Fire             | `flame.h`, `flame.v` or `flame.center`, then `flame`                |
| Outer wall       | `wall.border`, `wall`                                               |
| Closing wall     | `wall.closed`, `wall.border`, `wall`                                |
| Closing warning  | `closing`                                                           |

If a theme has no sprite for something, the game draws a plain coloured shape, so a half
finished theme still works. The waddle when walking, and the blood, tears and fall when
dying, are drawn by the game on top of any sprite. The theme only sets their colours.

Menus and panels use CSS variables (`--bb-bg`, `--bb-panel`, `--bb-accent`, `--bb-font`, and
more at the top of `src/client/style.css`). Override any of them in the theme's CSS file.

The built-in art is generated by `scripts/art/<id>.mjs`. Run `npm run art` to rebuild it. That
overwrites the SVGs and `theme.json` of all three themes, so don't run it after replacing art
by hand. `theme.css` and `fonts/` are written by hand and never overwritten.

Slavic uses the Ruslan Display font and Space uses Orbitron, both under the SIL Open Font
License (`fonts/OFL.txt` in each theme). They are stored in the repo so players' browsers
don't contact Google Fonts.

## Roadmap

1. Local game against bots. **Done.**
2. Online rooms with theme votes and "I'm ready", running on a host. **Done.**
3. Chat during an online game, so players can blame each other. Messages last only for that
   game. **Done.**

### Later ideas

- **More sound.** Bombs, deaths and your own walking have sounds (`src/client/sound.ts`,
  made with Web Audio, no files). Walking depends on the theme: grass steps, carpet steps,
  or a soft saucer warble. Still to do: a fuse hiss that speeds up, power-up
  pickups, countdown beeps and "GO", an alarm when the arena starts closing, a podium
  fanfare. Later, let each theme swap in its own sound
  files through `theme.json`, the same way it does art.
- **More specials.** Kick is in (see Rules); `src/game/specials.ts` says what a new one needs.
  Ideas:
  - Shield: a split second where you can't die, so you can escape a blast you'd otherwise
    walk into. It should be short and run out, so it saves you once rather than making you
    safe for long.
  - Bots that use specials.

## License

MIT
