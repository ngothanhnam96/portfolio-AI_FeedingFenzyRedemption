import test from "node:test";
import assert from "node:assert/strict";
import { SPECIES } from "../src/core/species.js";
import { drawFish, drawPickup, drawPlayer, shade } from "../src/ui/art.js";
import { assertClean, fakeCtx } from "./support/ctx.js";

const base = { x: 400, y: 300, vx: 80, vy: -20, face: 1, phase: 0.7, puff: 0 };

test("every species draws cleanly at any size, facing either way", () => {
  for (const species of SPECIES) {
    for (const size of [4, 18, 64]) {
      for (const face of [1, -1]) {
        const ctx = fakeCtx();
        drawFish(ctx, { ...base, size, face, puff: 0.6 }, species, 1.37);
        assertClean(ctx, assert, `${species.id} @${size} face ${face}`);
      }
    }
  }
});

test("a fish is painted in its own colours", () => {
  for (const species of SPECIES) {
    const ctx = fakeCtx();
    drawFish(ctx, { ...base, size: 24 }, species, 0.5);
    const inks = ctx.colors.join(" ");
    assert.ok(inks.includes(species.fin) || inks.includes(species.body), `${species.id}: no body colour used`);
  }
});

test("two different species never draw the same picture", () => {
  const prints = new Map();
  for (const species of SPECIES) {
    const ctx = fakeCtx();
    drawFish(ctx, { ...base, size: 20, vx: 0, vy: 0 }, species, 0);
    const print = `${ctx.calls.join(",")}|${ctx.numbers.map((n) => n.toFixed(2)).join(",")}|${ctx.colors.join(",")}`;
    assert.ok(!prints.has(print), `${species.id} looks exactly like ${prints.get(print)}`);
    prints.set(print, species.id);
  }
});

test("the aura marks food and danger without upsetting the drawing", () => {
  for (const aura of ["food", "danger", null]) {
    const ctx = fakeCtx();
    drawFish(ctx, { ...base, size: 20 }, SPECIES[0], 2, { aura, alpha: 0.6 });
    assertClean(ctx, assert, `aura ${aura}`);
  }
  const plain = fakeCtx();
  const lit = fakeCtx();
  drawFish(plain, { ...base, size: 20 }, SPECIES[0], 2, { aura: null });
  drawFish(lit, { ...base, size: 20 }, SPECIES[0], 2, { aura: "danger" });
  assert.ok(lit.calls.length > plain.calls.length, "the aura adds something");
});

test("the player draws cleanly in every state", () => {
  const states = [
    { size: 9, bite: 0, invuln: 0, shield: 0, frenzy: 0 },
    { size: 30, bite: 0.2, invuln: 0, shield: 1, frenzy: 0 },
    { size: 70, bite: 0, invuln: 1.2, shield: 0, frenzy: 3 },
  ];
  for (const extra of states) {
    for (const face of [1, -1]) {
      const ctx = fakeCtx();
      const player = { x: 300, y: 200, vx: -120, vy: 40, face, ...extra };
      drawPlayer(ctx, player, 4.2, { frenzy: extra.frenzy, hurt: extra.invuln > 0 });
      assertClean(ctx, assert, `player ${JSON.stringify(extra)}`);
    }
  }
});

test("every treat draws cleanly and fades out", () => {
  for (const kind of ["shield", "dash", "pearl", "feast", "mystery"]) {
    const ctx = fakeCtx();
    drawPickup(ctx, { kind, x: 100, y: 120, phase: 1.2, life: 0.4 }, 3.1);
    assertClean(ctx, assert, kind);
  }
});

test("shade lightens and darkens without leaving the colour space", () => {
  const mid = "#808080";
  assert.equal(shade(mid, 0), "rgb(128, 128, 128)");
  assert.equal(shade(mid, 1), "rgb(255, 255, 255)");
  assert.equal(shade(mid, -1), "rgb(0, 0, 0)");
  for (const value of [shade("#ff0000", 0.4), shade("#00ff88", -0.4)]) {
    const parts = value.match(/\d+/g).map(Number);
    for (const n of parts) assert.ok(n >= 0 && n <= 255, value);
  }
});

test("with reduced motion the protected player fades instead of blinking", () => {
  // Every opacity the drawing sets, at two moments a blink would tell apart.
  const alphas = (calm) => [0.1, 0.17].map((t) => {
    const ctx = fakeCtx();
    const seen = [];
    const spy = new Proxy(ctx, { set(obj, prop, value) { if (prop === "globalAlpha") seen.push(value); obj[prop] = value; return true; } });
    drawPlayer(spy, { ...base, size: 20, bite: 0, invuln: 1, shield: 0 }, t, { calm });
    return seen[0];
  });
  assert.deepEqual(alphas(true), [0.6, 0.6]);
  const [first, second] = alphas(false);
  assert.notEqual(first, second);
});
