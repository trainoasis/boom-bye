# Working on Boom Bye

A browser bomb-maze party game for up to 8 players. TypeScript, Vite, canvas 2D, no runtime
dependencies. Everything is original: name, art, maps and code. Never copy assets, names or
levels from an existing game.

## Layout

- `src/game/` holds the rules. They are pure TypeScript with no DOM, no `Math.random` and no
  clocks. The browser runs this code for bot games, and the online server will run the same
  code later, so it must stay free of anything browser-only. (`src/client/` may use
  `Math.random` for visual-only effects.)
  - `round.ts` steps one round: movement, bombs, blasts, deaths, the closing arena.
  - `match.ts` handles 3 rounds, the countdowns, points and final standings, and drives the bots.
  - `bot.ts` is the bot player. `movement.ts` moves players along tile centres, with a
    corner assist. `map.ts` builds maps and spawns. `closing.ts` sets the closing arena order.
- `src/client/` holds the browser side: the menu, game loop, drawing, side panel and overlays.
  - `localMatch.ts` runs a match in the browser at a fixed 30 ticks per second.
  - `render.ts` draws only through theme keys (see README "Themes"). `players.ts` draws
    players with the walk waddle (`playerPose.ts`) and the death animation. `effects.ts`
    holds the blood, tears, dust and stains. These are visual only and use `Math.random`.
  - `sound.ts` makes the sounds with Web Audio. `matchSounds.ts` decides when to play them
    by comparing each tick with the last one, so it will work unchanged for online games.
- `public/themes/<id>/` holds the three themes: `slavic`, `space`, `library`.
- `scripts/art/` generates the built-in theme art (`npm run art`).

## Rules for changes

- Game state is plain JSON-friendly data, so it can be sent over the network later. Don't
  put class instances, Maps or functions in `RoundState` or `MatchState`.
- All randomness goes through `nextRandom(state.rng)`. The same seed and the same inputs must
  give the same round.
- Art and UI colours belong in the theme folder and in the CSS variables, not in code. Code
  colours are only fallbacks for missing sprites.
- Player names come from users. Put them in the page with `textContent` or the `h()` helper,
  never with `innerHTML`.

## Commands

- `npm run dev` starts the dev server.
- `npm test` runs the rules tests (Vitest). Tests sit next to the file they test.
- `npm run typecheck` runs `tsc --noEmit` (strict).
- `npm run build` builds the static site into `dist/`.

Run `npm test` and `npm run typecheck` before calling work done, and play a round in the
browser for anything that changes how the game feels.
