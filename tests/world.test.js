import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_ASPECT, WORLD, setWorldShape } from "../src/core/constants.js";
import { createGame, step, stockReef } from "../src/core/game.js";
import { decide } from "../src/core/pilot.js";
import { DT } from "./support/sim.js";

test.afterEach(() => setWorldShape(DEFAULT_ASPECT));

test("the reef holds the same water whatever shape the screen is", () => {
  const area = WORLD.w * WORLD.h;
  for (const aspect of [16 / 9, 4 / 3, 1, 390 / 844, 21 / 9, 0.1, 9]) {
    setWorldShape(aspect);
    assert.ok(Math.abs(WORLD.w * WORLD.h - area) / area < 0.02, `${aspect}: area drifted`);
    assert.ok(WORLD.w > 300 && WORLD.h > 300, `${aspect}: ${WORLD.w}x${WORLD.h}`);
  }
});

test("silly shapes are clamped and junk is ignored", () => {
  setWorldShape(0.01);
  const tall = { ...WORLD };
  setWorldShape(99);
  const wide = { ...WORLD };
  assert.ok(tall.h > tall.w && wide.w > wide.h);
  assert.ok(tall.h / tall.w < 2.2, "never a letterbox slot");
  setWorldShape(NaN);
  assert.equal(WORLD.w, 1280, "junk falls back to the default shape");
  assert.equal(setWorldShape(DEFAULT_ASPECT), false, "no change is reported as no change");
});

test("a phone-shaped reef still plays: the fish stay in the water and the pilot eats", () => {
  setWorldShape(390 / 844);
  const state = stockReef(createGame(0, 4));
  for (let i = 0; i < 60 * 30; i += 1) step(state, DT, decide(state));
  assert.ok(state.stats.eaten > 5, `only ate ${state.stats.eaten} in a tall reef`);
  assert.ok(state.player.x >= 0 && state.player.x <= WORLD.w);
  assert.ok(state.player.y >= 0 && state.player.y <= WORLD.h);
  for (const fish of state.fish) assert.ok(fish.y > -5 && fish.y < WORLD.h + 5, "fish keep to the water");
});
