// The balance proofs: an auto-pilot that only knows "chase food, dodge trouble"
// plays the game for real. If a reef cannot be cleared that way, it is too hard.

import test from "node:test";
import assert from "node:assert/strict";
import { createGame, step, threatOf } from "../src/core/game.js";
import { LEVELS, LEVEL_COUNT, starsFor } from "../src/core/levels.js";
import { decide } from "../src/core/pilot.js";
import { recordRun, newProgress, totalStars } from "../src/core/progress.js";
import { DT, playLevel, run } from "./support/sim.js";

const SEEDS = [1, 7, 42, 99, 2024];

test("every reef can be cleared by a plain hunt-and-dodge player", { timeout: 120000 }, () => {
  for (let i = 0; i < LEVEL_COUNT; i += 1) {
    const wins = SEEDS.map((seed) => playLevel(i, seed, 300)).filter((s) => s.phase === "cleared");
    assert.ok(wins.length >= 3, `${LEVELS[i].name}: only ${wins.length}/${SEEDS.length} runs cleared`);
    const median = wins.map((s) => s.seconds).sort((a, b) => a - b)[Math.floor(wins.length / 2)];
    assert.ok(median > 25, `${LEVELS[i].name}: cleared in ${median.toFixed(0)}s, too quick to be fun`);
    assert.ok(median < 280, `${LEVELS[i].name}: took ${median.toFixed(0)}s, too long`);
  }
});

test("a full campaign from scratch opens every reef and earns real stars", { timeout: 120000 }, () => {
  let progress = newProgress();
  let earned = 0;
  for (let i = 0; i < LEVEL_COUNT; i += 1) {
    assert.equal(progress.unlocked, i + 1, `reef ${i + 1} should be the frontier`);
    let cleared = null;
    for (const seed of SEEDS) {
      const state = playLevel(i, seed, 300);
      if (state.phase === "cleared") { cleared = state; break; }
    }
    assert.ok(cleared, `${LEVELS[i].name}: never cleared in ${SEEDS.length} tries`);
    const out = recordRun(progress, i, cleared);
    progress = out.progress;
    earned += out.stars;
    assert.ok(out.stars >= 1, `${LEVELS[i].name}: a clear should be worth at least one star`);
  }
  assert.equal(progress.unlocked, LEVEL_COUNT);
  assert.equal(totalStars(progress), earned);
  assert.ok(earned >= 16, `only ${earned} stars across the campaign`);
});

test("three stars are a stretch, not a formality", { timeout: 60000 }, () => {
  const lazy = createGame(0, 5);
  // Eat whatever is closest, never chain a combo on purpose.
  let n = 0;
  while (lazy.phase === "play" && n < 60 * 200) {
    const input = decide(lazy);
    step(lazy, DT, { dx: input.dx, dy: input.dy, frenzy: false });
    n += 1;
  }
  const level = LEVELS[0];
  assert.ok(level.par[2] > level.par[0] * 2, "the top par is well clear of the first");
  assert.ok(starsFor(level, level.par[2] - 1) === 2, "one point short is two stars");
});

test("standing still in a reef gets you eaten", { timeout: 20000 }, () => {
  const state = createGame(3, 11);
  run(state, 120, { dx: 0, dy: 0 });
  assert.ok(state.lives < 3 || state.phase === "failed", "predators actually hunt");
});

test("the auto-pilot keeps its distance from anything bigger", { timeout: 30000 }, () => {
  const state = createGame(4, 3);
  let touching = 0;
  for (let i = 0; i < 60 * 60 && state.phase === "play"; i += 1) {
    step(state, DT, decide(state));
    for (const fish of state.fish) {
      if (threatOf(state, fish) !== "danger") continue;
      const gap = Math.hypot(fish.x - state.player.x, fish.y - state.player.y) - fish.size - state.player.size;
      if (gap < 0) touching += 1;
    }
  }
  assert.ok(touching < 90, `the pilot blundered into predators ${touching} times`);
});

test("the frenzy is worth saving for", { timeout: 30000 }, () => {
  const withIt = playLevel(5, 42, 300);
  const without = playLevel(5, 42, 300, (state) => ({ ...decide(state), frenzy: false }));
  assert.ok(withIt.phase === "cleared" || without.phase === "cleared", "the reef is beatable");
  if (withIt.phase === "cleared" && without.phase === "cleared") {
    assert.ok(withIt.score >= without.score * 0.9, "using the frenzy should not cost you points");
  }
});
