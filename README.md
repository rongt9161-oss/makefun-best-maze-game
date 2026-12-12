[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/rongt9161-oss/makefun-best-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/rongt9161-oss/makefun-best-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

# Lantern Labyrinth

A complete maze game for the make.fun "Make the best maze game" bounty.
You carry a lantern through a dark labyrinth: only the ring of light around
you is lit, and the map in the corner fills in as you explore. Find the
brass key, open the locked gate, and reach the glowing exit portal before
the timer runs out — each level is a bigger maze with more dead ends, more
keys, and less time per step.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and
visit http://localhost:8080). Move with WASD / arrow keys or click a
neighbouring tile; hold Shift to dash. Every step is counted, the clock
is always running, and backtracking through explored corridors is free —
but the lantern oil burns down, so the light ring shrinks the longer a
level takes. Grab oil flasks to refill it.

## Layout

- `game/` — the static game (canvas, ES modules, no network, no library)
- `screenshots/` — real renders of the game, cover first
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit library, unchanged
