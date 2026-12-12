# The Inkbound Atlas

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Ezreal23/inkbound-atlas-deckbuilder/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/Ezreal23/inkbound-atlas-deckbuilder/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A complete roguelike deckbuilder in plain static files — no build step, no
network, no external assets. You are the Mapmaker; your living atlas has begun
to fight back. Chart a branching route through 8 floors of ink-born creatures,
grow a deck of pen-strokes, poisons and burning verses, collect relics, and
redraw the final page: **The Unfinished**.

## How to play

- **Route:** click a glowing stop on the map — battles, elites, shops, rest
  sites, treasure, events, and the Boss on floor 8. Only reachable stops glow.
- **Combat:** you have **3 energy** and a **hand of 5** each turn. Click a card,
  then click a glowing enemy to target it (self/AoE cards play on click).
  Every enemy telegraphs its next move in an **intent badge** (⚔ Attack 12,
  🛡 Defend, ☠ Poison 3…) — block, kill, or weaken accordingly.
- **Statuses really tick:** Poison and Burn damage at turn start, Vulnerable
  adds 50% damage taken, Weak cuts attacks by 25%, Strength adds damage.
- **Build:** after each victory take gold and 1 of 3 cards (or skip). Elites and
  treasure grant relics with real effects. Shops sell cards/relics and remove
  cards; rest sites heal 30% or upgrade a card (it gains a **+**).
- **Keys:** `1`–`9` select/play cards, `E` or `Space` ends the turn, `Esc`
  cancels targeting, `R` starts a new run.
- **Seeds:** add `?seed=N` for a reproducible run. Screenshot scenes:
  `?shot=cover|battle|map|reward`.

## Run it

```sh
node serve.ts            # http://localhost:8080
node tools/verify-game.mjs        # headless logic checks (map, auto-player, statuses)
node tools/capture-shots.mjs      # regenerate screenshots/ with headless Chrome
MAKEFUN_OUTPUT_DIR=/tmp/ink-out node main.ts   # hand-in output + dossier.json
```

## Structure

- `game/index.html`, `game/style.css` — page shell and the ink/vellum art direction
- `game/src/seeded-rng.js` — mulberry32 seeded RNG (whole run from `?seed=N`)
- `game/src/card-library.js` — 25 cards as data (starter deck + 22-card reward pool, upgrades)
- `game/src/enemy-library.js` — 8 ink-born creatures, intent patterns, Boss phase two
- `game/src/map-gen.js` — 8-floor branching route generation + reachability proof
- `game/src/combat-rules.js` — turns, energy, piles, status ticking, enemy intents (pure logic)
- `game/src/run-state.js` — run state and the 8 relics
- `game/src/render-screens.js` — DOM rendering, fanned hand, inline-SVG creature silhouettes
- `game/src/boot-game.js` — game flow, mouse/keyboard input, screenshot scenes
- `main.ts` / `serve.ts` / `shots.json` — hand-in program, local server, shot list
- `tools/verify-game.mjs`, `tools/capture-shots.mjs` — verification and screenshots

MIT licensed (see `LICENSE`).
