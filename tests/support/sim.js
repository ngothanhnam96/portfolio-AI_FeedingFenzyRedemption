// Shared test harness: run a whole level headlessly with the auto-pilot.

import { createGame, step, stockReef } from "../../src/core/game.js";
import { decide } from "../../src/core/pilot.js";

const DT = 1 / 60;

/**
 * Plays one level to the end (or until `seconds` of game time run out).
 * @returns {object} the final state, with `seconds` added.
 */
export function playLevel(levelIndex, seed = 1, seconds = 240, input = decide) {
  const state = stockReef(createGame(levelIndex, seed));
  let elapsed = 0;
  while (state.phase === "play" && elapsed < seconds) {
    step(state, DT, input(state));
    elapsed += DT;
  }
  state.seconds = elapsed;
  return state;
}

/** Runs a level with a fixed input, handy for checking single rules. */
export function run(state, seconds, input = {}) {
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    step(state, DT, typeof input === "function" ? input(state) : input);
  }
  return state;
}

export { DT };
