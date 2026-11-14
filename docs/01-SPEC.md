# 01 · Spec

## Goal

A browser game in the eat-or-be-eaten genre. It must look polished enough to hold a player's
attention, play well with a mouse, a keyboard or a touch screen, and have no dependencies.

## Game loop

1. Pick a reef. A briefing card shows the goal size, whether a boss waits, and your best score.
2. Swim. Eat smaller fish, avoid bigger ones, chain bites into combos, and save the frenzy for
   a crowded moment.
3. Reach the goal size. On a boss reef the boss appears at 78% of the way there and must be
   eaten to finish.
4. See the result card: stars, score breakdown, and Next / Retry / Reef select.

## Requirements

| # | Requirement |
|---|-------------|
| R1 | 8 reefs, each with its own look, fish mix and goal; reef N+1 unlocks when reef N is cleared |
| R2 | At least 10 species with different behaviour, including hazards and 2 bosses |
| R3 | Combo, frenzy and 4 kinds of treat |
| R4 | 1–3 stars per reef; best scores and stars only go up; progress saved in localStorage |
| R5 | Mouse, touch and keyboard steering; pause; sound and music toggles |
| R6 | Fills phones and desktops with no letterboxing and no horizontal scrolling |
| R7 | Pure simulation in `src/core`, deterministic for a given seed and input |
| R8 | Every reef provably beatable by a simple autopilot |
