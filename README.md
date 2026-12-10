# When the Mountain Calls — an ASCII Roguelike

[![make.fun bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![make.fun rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/maelaozera/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![make.fun reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/maelaozera/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser roguelike drawn in ASCII. One adventurer, `@`,
crosses a seeded mountain pass of nine connected regions, one keyboard turn
at a time. Each seed sets exactly one quest — recover a relic, break a curse,
or drive out a beast — and a true clue at the trailhead cairn points the way.
The gear found in the pass gates the danger: crampons cross the ice field of
Region 5, a rope crosses the cliff to Region 7, a lantern lights the Dark
Cleft of Region 6. Settle the quest and the pass changes behind you: an
avalanche seals the old trail, a crack opens a new one, and the storm drives
wolves down. Death ends the run, and the run reports its outcome.

## How it plays

- Move with the arrow keys, WASD, or HJKL. `.` waits a turn, `R` eats a ration.
- Ordinary encounters are choices, not bumps: a wolf pack or a crag cat
  offers four options — fight, spend a ration, use the gear you carry, or
  back away — and each costs something different: health, food, or time.
- The HUD names the seed, the region (1–9), the quest, the clue, and the gear.
- The same seed always builds the same mountain.

## Play it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts
# then open http://localhost:8080
```

No network is needed: the game is static files, and it loads nothing from
outside them. `?seed=N` fixes the mountain; `?shot=cover|encounter|return|end`
stages a scene for a screenshot.

## Layout

- `game/src/config.js` — the map's size, regions, tiles, monsters, gear, quests.
- `game/src/random.js` — the seeded dice.
- `game/src/world.js` — the mountain: generation, movement, the quest, the changed pass.
- `game/src/encounters.js` — the encounters and their tactical choices.
- `game/src/input.js` — the keyboard.
- `game/src/render.js` — drawing only: map, HUD, log, panels.
- `game/src/shots.js` — the screenshot scenes and their autopilot.
- `game/src/main.js` — boot and the one loop.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.

## Art

All art is ASCII drawn by this game itself; no external asset pack is used
and no itch.io pack is bundled. The system monospace font is the only typeface.

## License

MIT — see [LICENSE](LICENSE).
