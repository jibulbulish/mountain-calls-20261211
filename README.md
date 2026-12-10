# When the Mountain Calls: The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/jibulbulish/mountain-calls-20261211/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/jibulbulish/mountain-calls-20261211/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser ASCII roguelike. One adventurer, `@`, crosses a seeded
mountain pass of **nine connected regions**, one keyboard turn at a time. Each seed
sets a single quest — **recover the Sun Relic, break the curse, or drive out the
Beast** — and a true clue, carved on a waystone in the Meadow, points the way. The
gear you find opens the way past the dangers: crampons for the ice, a rope for the
crevasse, a lantern for the Dark Hollow, a wool cloak for the blizzard. Finish the
quest and the pass itself changes behind you — rockfall seals the old trail and a
goat path opens elsewhere — before you carry word back to Pinefoot. Death ends
the run.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No network, no build step — plain static files.

- **Move / attack:** arrow keys, WASD, or HJKL (walk into an enemy to hit it)
- **Click** an adjacent tile to move or attack there
- **`.`** wait a turn · **`R`** rest and catch your breath (+1 HP) · **`Q`** drink a
  healing draught · **`T`** then a direction: throw a stone
- **`P`** pause · **`N`** a new seeded pass · **`Space`** start / play again

## Tactics

Every ordinary encounter is a choice, not a grind: fight in the open or lure
things into a narrow gate and take them one at a time; spend a stone from range
or save it; drink now or rest behind a rock while the mountain waits; push on
hurt through the blizzard or turn back for a draught. Wolves chase, bandits hit
hard, wraiths haunt the dark, and the Beast hits hardest of all.

## Screenshots

The four screenshots in `screenshots/` are real renders of the game running in a
headless browser (seed 3): the title and quest, mid-play with gear and the clue,
the Old Shrine at the far end of the pass, and a finished run — the mountain
letting the climber go.

## Credits

- Original game, written for this bounty. No external art or assets: the whole
  game is drawn in ASCII from its own code.
- Built on the make.fun game kit (`vendor/makefun-game.ts`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=b3dk6mxs&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
