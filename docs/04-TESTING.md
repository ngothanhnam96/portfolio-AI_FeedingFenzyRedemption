# 04 · Testing

`npm test` runs `node --test`: 70 tests in about 3 seconds, no dependencies.

| Suite | What it proves |
|-------|----------------|
| `rng.test.js` | Deterministic seeds, even spread, ranges, weighted picks, chance |
| `species.test.js` | Complete and valid species, unique ids and names, no gaps in the food chain, bosses |
| `levels.test.js` | 8 unique reefs, valid spawn tables with starter food, rising goals and par, bosses edible exactly at the goal, distinct biomes |
| `game.test.js` | Start state, stocked reef, start size per reef, movement and walls, eating, growth model, combo, hits and lives, shield, jellyfish, puffer, frenzy, treats, clearing, bosses, food guarantee, cleanup, determinism, clear bonus, effects |
| `progress.test.js` | Unlocks, stars and best scores only go up, junk saves, ranks |
| `art.test.js` | Every species, the player and each treat draw cleanly on a recording stub canvas; species never look identical |
| `scene.test.js` | Reefs are seeded, scenery stays in bounds, every biome draws cleanly at any time, reefs look different, dark reefs are darker |
| `world.test.js` | Any aspect ratio keeps the same area, extreme shapes are clamped, a phone-shaped reef plays |
| `proof.test.js` | Every reef clearable by the autopilot, a full campaign from scratch, three stars are a stretch, standing still gets you eaten, the autopilot avoids predators, frenzy is worth using |

## Browser check

Headless Edge over the DevTools protocol, driven through the real buttons, with the `?debug`
hook `window.__rr` (state, play, bot, grant):

| Check | Result |
|-------|--------|
| Title with live demo, help + fish book, reef select | ✅ |
| Briefing → dive → autopilot play: growth, combo x8 | ✅ |
| Frenzy from the HUD button | ✅ |
| Pause / resume | ✅ |
| Clear reef 1 → result 2★, "Kỷ lục mới!", reef 2 unlocked | ✅ |
| Wreck, abyss, volcano, open ocean + orca boss banner | ✅ |
| Phone 390 × 844: reef fills the screen in portrait | ✅ |
| Reload keeps progress | ✅ |
| Frame rate (headless) | ~108 fps |
| Console errors | none |

Headless Edge must be started with `--disable-renderer-backgrounding` and
`--disable-backgrounding-occluded-windows`. Without them `requestAnimationFrame` never fires
and the game looks frozen.

## Tuning log

| Problem found | Fix |
|---------------|-----|
| Reefs cleared in 5–20 s after eating 5 fish | Mass-based growth instead of a flat amount per meal |
| The autopilot was swamped by predators late on | Predator cap (a third of the reef) and spawns weighted by size |
| Fish too small to read in the browser (player 18 px across) | All fish and goals ×1.7 |
| Reef 8 killed you before your first meal | Deeper reefs set a bigger start size |
| Reefs started empty and the title demo showed bare water | `stockReef` fills 60% of the reef at the start |
| Portrait phone showed a thin strip | Adaptive world shape |
