import test from "node:test";
import assert from "node:assert/strict";
import { LEVELS } from "../src/core/levels.js";
import { speciesById } from "../src/core/species.js";
import { drawEffects, drawFrenzyEdge, drawHurtWash, drawTrail } from "../src/ui/effects.js";
import { drawForeground, makeScene } from "../src/ui/scene.js";
import { assertClean, fakeCtx } from "./support/ctx.js";

const KINDS = ["bite", "score", "sting", "chomp", "guard", "pickup", "frenzy", "boss", "boss-down"];
const effect = (kind, t) => ({ kind, t, life: 1, x: 300, y: 200, size: 18, species: "neon", what: "dash", value: 40, combo: 3 });

const paint = (effects) => {
  const ctx = fakeCtx();
  drawEffects(ctx, { effects });
  return ctx;
};

test("every effect draws cleanly from its first moment to its last", () => {
  for (const kind of KINDS) {
    for (const t of [0, 0.5, 1]) assertClean(paint([effect(kind, t)]), assert, `${kind} @${t}`);
  }
});

test("bite scraps take the colour of the fish that was eaten", () => {
  assert.ok(paint([effect("bite", 0.2)]).colors.includes(speciesById("neon").body));
});

test("the predator warning stays put instead of blinking", () => {
  const frames = [0.4, 0.45, 0.5, 0.55].map((t) => paint([effect("boss", t)]).calls.join());
  assert.equal(new Set(frames).size, 1);
});

test("frenzy edge, swimming trail and foreground draw cleanly", () => {
  const ctx = fakeCtx();
  drawFrenzyEdge(ctx, 3);
  drawTrail(ctx, { x: 500, y: 300, vx: 200, vy: -40, size: 24 }, 2.5);
  drawForeground(ctx, makeScene(LEVELS[0].biome, 2), LEVELS[0].biome, 2.5);
  assertClean(ctx, assert, "extras");
});

test("the red wash follows a hit and nothing else", () => {
  const wash = (effects) => { const ctx = fakeCtx(); drawHurtWash(ctx, effects); assertClean(ctx, assert, "wash"); return ctx.calls; };
  assert.equal(wash([]).length, 0);
  assert.equal(wash([{ kind: "bite", t: 0 }]).length, 0);
  assert.ok(wash([{ kind: "chomp", t: 0.1 }]).includes("fillRect"));
  assert.equal(wash([{ kind: "chomp", t: 0.7 }]).length, 0);
});

test("a resting fish leaves no trail", () => {
  const ctx = fakeCtx();
  drawTrail(ctx, { x: 500, y: 300, vx: 0, vy: 0, size: 24 }, 2.5);
  assert.equal(ctx.calls.length, 0);
});
