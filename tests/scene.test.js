import test from "node:test";
import assert from "node:assert/strict";
import { WORLD } from "../src/core/constants.js";
import { LEVELS } from "../src/core/levels.js";
import { drawDecorNear, drawLight, drawMotes, drawWater, makeScene } from "../src/ui/scene.js";
import { assertClean, fakeCtx } from "./support/ctx.js";

test("the same seed always grows the same reef", () => {
  const a = makeScene(LEVELS[0].biome, 5);
  const b = makeScene(LEVELS[0].biome, 5);
  const c = makeScene(LEVELS[0].biome, 6);
  assert.deepEqual(a.decor, b.decor);
  assert.notDeepEqual(a.decor, c.decor);
});

test("scenery stays inside the water, with depth layers and plenty of motes", () => {
  for (const level of LEVELS) {
    const scene = makeScene(level.biome, 3);
    assert.ok(scene.decor.length >= 6, level.id);
    assert.ok(scene.plankton.length > 40 && scene.bubbles.length > 10, level.id);
    assert.ok(scene.rays.length >= 4, level.id);
    for (const item of scene.decor) {
      assert.ok(item.x > -120 && item.x < WORLD.w + 120, `${level.id}: decor off screen`);
      assert.ok(item.scale > 0.3 && item.scale < 2, `${level.id}: odd decor scale`);
    }
    for (const mote of scene.plankton) {
      assert.ok(mote.x >= 0 && mote.x <= WORLD.w && mote.y >= 0 && mote.y <= WORLD.h, level.id);
    }
    assert.ok(scene.decor.some((d) => d.depth < 1) && scene.decor.some((d) => d.depth >= 1), `${level.id}: needs near and far decor`);
  }
});

test("every biome paints cleanly, at several moments in time", () => {
  for (const level of LEVELS) {
    const scene = makeScene(level.biome, 9);
    for (const t of [0, 1.7, 12.4, 90]) {
      const ctx = fakeCtx();
      drawWater(ctx, scene, level.biome, t);
      drawDecorNear(ctx, scene, level.biome, t);
      drawMotes(ctx, scene, level.biome, t);
      drawLight(ctx, level.biome, t);
      assertClean(ctx, assert, `${level.id} @${t}s`);
      assert.ok(ctx.calls.includes("fillRect"), `${level.id}: no water drawn`);
    }
  }
});

test("each reef looks different from the others", () => {
  const prints = new Map();
  for (const level of LEVELS) {
    const ctx = fakeCtx();
    const scene = makeScene(level.biome, 4);
    drawWater(ctx, scene, level.biome, 2);
    drawDecorNear(ctx, scene, level.biome, 2);
    const print = `${ctx.calls.join(",")}|${ctx.colors.join(",")}`;
    assert.ok(!prints.has(print), `${level.id} is a copy of ${prints.get(print)}`);
    prints.set(print, level.id);
  }
});

test("the dark reefs really are darker", () => {
  const abyss = LEVELS.find((l) => l.id === "abyss");
  const shallows = LEVELS[0];
  assert.ok(abyss.biome.light < shallows.biome.light * 0.6);
});
