# 02 · Design

## Architecture

```
src/core/   pure rules: no DOM, deterministic, fully tested
  constants.js  tuning, canEat, growthFrom, adaptive world shape
  species.js    12 species: behaviour, size, speed, colours
  levels.js     8 reefs: goal, start size, spawn table, boss, par, biome
  game.js       createGame / stockReef / step: movement, spawning, AI, collisions, scoring
  pilot.js      autopilot used by the title-screen demo and by the balance proofs
  progress.js   save data: unlocks, best scores, stars, rank
  rng.js        mulberry32 and weighted picks
src/ui/     browser side
  art.js        fish, player and treat drawing (canvas paths, gradients)
  scene.js      water, light rays, far layers, sand litter, scenery, foreground, bubbles
  effects.js    responses to bites, hits and treats; hurt wash, frenzy glow, swim trail
  render.js     one frame: draw order, auras, screen shake
  input.js      pointer and keyboard steering
  audio.js      synthesised sound effects and a slow chord pad
src/main.js screens, game loop, HUD, sounds triggered by state changes
```

## Growth model

A meal adds mass: `new = sqrt(size² + 0.16 · prey²)`, tapered near the maximum size. A
near-equal fish is a feast and a snack barely counts. The formula does not depend on scale,
which made it safe to make every fish 1.7× bigger late in development.

Deeper reefs start you bigger (`level.start`). Otherwise the first predator in reef 8 eats you
before you find a meal.

## Spawning

- **Weighted by size.** Species near 70% of your size are the most likely to spawn, so the
  menu moves up as you grow. Fish bigger than you are weighted down.
- **Predator cap.** Once a third of the reef could swallow you, a would-be predator is swapped
  for prey.
- **Food guarantee.** With fewer than 4 edible fish around, an edible one is spawned.
- **Stocked start.** A new run opens with 60% of the fish already swimming, none near you.

## Behaviour

| Behaviour | Species | What it does |
|-----------|---------|--------------|
| drift | guppy, angelfish, tuna | Crosses the reef, bobbing gently |
| dart | neon, clownfish | Swims in bursts, flees a bigger mouth |
| hunt | grouper, lanternfish, barracuda | Chases you while you are smaller, backs off once you are bigger |
| puffer | pufferfish | Inflates near you; stings while puffed, safe to eat once deflated |
| jelly | fire jellyfish | Bobs up and down and always stings (edible only during a frenzy) |
| boss | shark, orca | Hunts hard and stays in the reef; panics once you outgrow it |

The orca has its own body shape (`orca` in `src/ui/art.js`): a blunt head, deep chest, tall dorsal fin
and level flukes, with the white eye patch, white throat and belly lobe, and grey saddle of a real
killer whale, so it no longer reads as a dark shark.

## Rendering and UX

- Every fish is drawn from the same parts: a gradient body, a tail that wags faster when the
  fish swims faster, fins, stripes clipped to the body, and an eye. Hunters get angry brows.
  Sharks get a toothy mouth. Glowing species get a shadow glow.
- Draw order:
  1. Water gradient and light rays.
  2. Two silhouette layers shaped by the reef, sliding slightly against the player.
  3. Sand and its pebbles, shells and starfish.
  4. Far scenery.
  5. Treats.
  6. Fish, smallest first.
  7. Swim trail and player.
  8. Near scenery and corner leaves.
  9. Effects.
  10. Plankton and bubbles.
  11. Surface glints and vignette.
  12. Frenzy glow and hurt wash.
- Within a short distance of you, food glows warm and threats glow red.
- The HUD is DOM (crisp text) laid over the canvas. It is updated only when a value changes.
- The title screen runs a live autopilot game behind a blurred glass overlay, so the first
  thing a player sees is the game moving.
- The world reshapes to the window's aspect ratio (clamped to 0.52–2.2) and keeps the same
  area. On a phone held upright the reef is tall and narrow and fills the screen.
