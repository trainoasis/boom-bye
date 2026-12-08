# Boom Bye

A bomb-maze party game for the browser, for 2 to 8 players. Drop bombs, break blocks, grab
power-ups, and be the last one standing.

Right now you play against bots in your browser. Online rooms that you share with a link
come next (see Roadmap).

## Run it

```sh
npm install
npm run dev        # open the printed URL
npm test           # rules tests
npm run typecheck
npm run build      # static site in dist/
```

Move with the arrow keys or WASD. Drop a bomb with Space.

## Rules

- A bomb goes off after 2.5 s. The blast runs out in four lines, as far as the bomb's fire
  reaches. A line stops at a wall and at the first breakable block it hits.
- A blast that reaches another bomb sets it off too.
- Touching fire kills you.
- Broken blocks sometimes drop a power-up: an extra bomb, more fire, or more speed.
- After 1:30 the arena starts closing. Walls fill in from the outside, one tile every 0.2 s,
  and a wall that lands on you kills you. Change the 1:30 with `ARENA_CLOSES_AFTER_SECONDS`
  in `src/game/constants.ts`.
- Last one standing wins the round. Players who die at the same moment share a place.
- A match is 3 rounds. Each round gives 3 / 2 / 1 points for 1st / 2nd / 3rd. The podium at
  the end ranks players by total points.

## Themes

Everything you see on the board comes from a theme folder, so you can change the art
without touching the code.

```
public/themes/<name>/
  theme.json
  ...images (svg, png, webp)
  theme.css   (optional)
```

Open the game with `?theme=<name>` to use another theme. `default` is the folk village look
(hay bales, painted-egg bombs, folk-dress players). `basic` is the first plain placeholder art.

The default theme ships the Ruslan Display font in `fonts/`, under the SIL Open Font License
(`fonts/OFL.txt`). It is stored in the repo so players' browsers don't contact Google Fonts.

`theme.json`:

```jsonc
{
  "name": "Default",
  "tileSize": 48,                     // size the board is drawn at before scaling to fit
  "css": "theme.css",                 // optional, loaded after the base styles
  "playerColors": ["#ef4444", "..."], // 8 colours, used in the side panel and results
  "sprites": {
    "floor": "floor.svg",
    "wall": "wall.svg",
    "block": "block.svg",
    "bomb": "bomb.svg",
    "flame": "flame.svg",
    "item.bomb": "item-bomb.svg",
    "item.fire": "item-fire.svg",
    "item.speed": "item-speed.svg",
    "player.1": "player-1.svg"        // ...up to player.8
  }
}
```

A sprite is either a file name, or `{ "src": "walk.png", "frames": 4, "fps": 8 }` for an
animation laid out as frames side by side in one image. Player animations only play while
the player is moving.

The game uses the most detailed sprite the theme has and falls back step by step:

| Thing            | Keys tried, in order                                      |
| ---------------- | --------------------------------------------------------- |
| Player 1         | `player.1.up` (or `.down`, `.left`, `.right`), `player.1`, `player` |
| Fire             | `flame.h`, `flame.v` or `flame.center`, then `flame`      |
| Closing warning  | `closing`                                                 |

If a theme has no sprite for something, the game draws a plain coloured shape, so a half
finished theme still works.

Menus and panels use CSS variables (`--bb-bg`, `--bb-panel`, `--bb-accent`, `--bb-font`, and
more at the top of `src/client/style.css`). Override any of them in the theme's CSS file.

## Roadmap

1. Local game against bots. **Done.** Polishing it now.
2. Online rooms: create a room and share the link. Everyone types a name and clicks
   "I'm ready", and the lobby shows clearly who isn't ready yet. The countdown starts when
   everyone is ready. A server runs the same rules code. Then deploy to a host that supports
   WebSockets.
3. Chat during a game, so players can blame each other. Messages last only for that game.
4. Teams: 2 vs 2 and 4 vs 4.

## License

MIT
