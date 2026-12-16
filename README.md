<p align="center">
  <img src="docs/banner.svg" alt="Reef Rush" width="100%">
</p>

<p align="center">
  <b>Eat smaller fish, grow, and dodge the bigger ones. Hand-drawn reefs, sharks and an orca boss.</b>
</p>

<p align="center">
  <img alt="dependencies" src="https://img.shields.io/badge/dependencies-0-3f9a2f?style=flat-square"> <img alt="tests" src="https://img.shields.io/badge/tests-78%20passing-3f9a2f?style=flat-square"> <img alt="levels" src="https://img.shields.io/badge/levels-8-1b8fb5?style=flat-square"> <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-ES%20modules-f6c445?style=flat-square">
</p>

<p align="center">
  <img src="docs/screens/boss7.png" alt="Swimming with a great orca in the open ocean" width="88%">
</p>

An original eat-or-be-eaten reef game for the browser. You start as a small reef fish. Swallow
anything smaller than you, keep away from anything bigger, and grow until you can eat the
predator that has been hunting you, across 8 reefs.

Zero dependencies, no build step, no image or sound files. Every fish, coral, light ray and
bubble is drawn in code on a canvas, and the sound is made with WebAudio.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screens/title.png" alt="Title screen"><br><b>Title screen</b><br><sub>Pick a reef; stars are kept for each level.</sub></td>
    <td width="50%"><img src="docs/screens/reef.png" alt="Rạn San Hô Nông"><br><b>Rạn San Hô Nông</b><br><sub>The shallow reef, where you start small.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screens/deep.png" alt="Deeper water"><br><b>Deeper water</b><br><sub>Light fades and the fish get bigger.</sub></td>
    <td width="50%"><img src="docs/screens/boss3.png" alt="Xác Tàu Đắm"><br><b>Xác Tàu Đắm</b><br><sub>A big shark patrols the wreck.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screens/boss7.png" alt="Đại Dương Mở"><br><b>Đại Dương Mở</b><br><sub>An orca with a white belly and eye patch.</sub></td>
  </tr>
</table>

## Features

- **Eat, grow, survive.** Growth is based on mass, so a near-equal fish is a feast and a tiny
  snack barely counts. Anything bigger than you takes a life (you have 3).
- **Combos up to x8.** Keep eating within 2.4 seconds to multiply your points.
- **Cuồng Ăn (frenzy).** Fill the meter, press Space (or tap the bar), and for 6 seconds you can
  swallow fish 1.5× your size, eat jellyfish, and score double.
- **12 species with their own behaviour:**
  - Darting neons and clownfish bolt when you get close.
  - Puffers inflate and sting.
  - Jellyfish always sting.
  - Groupers, lanternfish and barracudas hunt you.
  - Two bosses: a shark (reef 4) and an orca (reef 8). Each spawns near the end of its reef and
    panics once you outgrow it.
- **8 reefs, each with its own look.** Coral shallows, an anemone garden, a kelp forest, a ship
  wreck, an ice cave, a glowing abyss, an undersea volcano and the open ocean. Each has light
  rays, caustics, drifting plankton and scenery that sways at two depths.
- **Treat bubbles.** A shield takes one hit, a lightning bolt gives speed, a pearl gives points,
  and a star fills the frenzy meter.
- **Readable at a glance.**
  - A soft halo marks your fish.
  - Nearby food glows warm and nearby danger glows red.
  - The HUD shows growth, lives, score, combo and the frenzy bar.
- **Fits any screen.** The reef changes shape with the window but always holds the same amount
  of water. A phone held upright gets a tall reef instead of a letterboxed strip.
- **Lively menus.**
  - The title screen plays the game by itself in the background.
  - A fish book in the help screen shows each species.
  - Stars per reef, ranks from Cá Con to Chúa Tể Đại Dương, and progress saved in the browser.

## Run it

```bash
npm start    # http://127.0.0.1:5173
npm test     # 70 tests, ~3 s, no dependencies
```

Controls: the fish follows the mouse or your finger. WASD and the arrow keys also work. Space
starts the frenzy, P or Esc pauses, M mutes.

## What the tests prove

- **Every reef can be cleared** by a simple autopilot that only chases food and dodges danger.
  It must win at least 3 of 5 seeds, and its median clear time must be between 25 s and 280 s.
- **A full campaign from scratch** unlocks all 8 reefs and earns at least one star on each.
- **Rules:**
  - Eating, mass-based growth, combo build-up and decay, and losing a life to a bigger fish.
  - Grace time after a hit, shields, jellyfish stings, and puffers that are safe to eat only
    once they deflate.
  - Frenzy: needs a full meter, eats bigger fish, pays double, then runs out.
  - Boss reefs end only when the boss is eaten.
  - The reef never runs out of food, fish that leave the screen are removed, and replays are
    deterministic.
- **The art draws cleanly in Node.** A stub canvas records every call. Every species, the
  player in every state, each treat and each reef must draw with no NaN or broken colour and
  balanced save/restore. No two species or reefs may look identical.
- **Reef shape:** any aspect ratio keeps the same area, and a phone-shaped reef still plays.

## Docs

| | |
|---|---|
| [01-SPEC](docs/01-SPEC.md) | Goal, game loop, requirements |
| [02-DESIGN](docs/02-DESIGN.md) | Architecture, growth model, AI, rendering, UX |
| [03-TASKS](docs/03-TASKS.md) | What was built |
| [04-TESTING](docs/04-TESTING.md) | Test suites, browser check, tuning log |
| [05-DEPLOY](docs/05-DEPLOY.md) | GitHub Pages, analytics |

## Licence

BSD 3-Clause — see [LICENSE](LICENSE). An original game: no names, art or sound from any
commercial title.


## Visual finish

The shared post-processing kit (`src/ui/fx/post.js`) adds bloom and light spill to light rays, plankton, treat bubbles and glowing deep-sea fish, plus flashes for a lost life and the frenzy.
