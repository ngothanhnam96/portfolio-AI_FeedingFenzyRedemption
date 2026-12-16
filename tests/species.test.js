import test from "node:test";
import assert from "node:assert/strict";
import { PLAYER } from "../src/core/constants.js";
import { SPECIES, averageSize, isHazard, speciesById } from "../src/core/species.js";

const BEHAVIOURS = new Set(["drift", "dart", "hunt", "jelly", "puffer", "boss"]);
const SHAPES = new Set(["round", "long", "flat", "ball", "bell", "shark", "orca"]);
const HEX = /^#[0-9a-f]{6}$/i;

test("every species is described completely and sanely", () => {
  for (const s of SPECIES) {
    assert.ok(s.id && s.name, `${s.id}: needs an id and a Vietnamese name`);
    assert.ok(BEHAVIOURS.has(s.behaviour), `${s.id}: odd behaviour ${s.behaviour}`);
    assert.ok(SHAPES.has(s.shape ?? "round"), `${s.id}: odd shape ${s.shape}`);
    assert.ok(s.size[0] > 0 && s.size[1] >= s.size[0], `${s.id}: bad size range`);
    assert.ok(s.speed > 0 && s.speed < 400, `${s.id}: bad speed`);
    for (const key of ["body", "belly", "fin"]) assert.match(s[key], HEX, `${s.id}.${key}`);
    for (const stripe of s.stripes ?? []) assert.match(stripe, HEX, `${s.id} stripe`);
  }
});

test("ids and names are unique", () => {
  assert.equal(new Set(SPECIES.map((s) => s.id)).size, SPECIES.length);
  assert.equal(new Set(SPECIES.map((s) => s.name)).size, SPECIES.length);
});

test("the shoal covers every size class from snack to leviathan", () => {
  const sizes = SPECIES.map(averageSize).sort((a, b) => a - b);
  assert.ok(sizes[0] < PLAYER.startSize * 0.8, "something small enough for a starting fish");
  assert.ok(sizes[sizes.length - 1] > PLAYER.maxSize * 0.55, "something that can swallow a grown player");
  for (let i = 1; i < sizes.length; i += 1) {
    assert.ok(sizes[i] - sizes[i - 1] < PLAYER.maxSize * 0.28, `gap in the food chain near ${sizes[i]}`);
  }
});

test("only the jellyfish stings all the time, and the bosses hunt", () => {
  const hazards = SPECIES.filter(isHazard).map((s) => s.id);
  assert.deepEqual(hazards, ["jelly"]);
  for (const s of SPECIES.filter((x) => x.behaviour === "boss")) {
    assert.ok(s.points > 300, `${s.id}: a boss should be worth a lot`);
    assert.equal(s.size[0], s.size[1], `${s.id}: boss size comes from the level`);
  }
});

test("speciesById finds fish and complains about the rest", () => {
  assert.equal(speciesById("guppy").name, "Cá bảy màu");
  assert.throws(() => speciesById("kraken"), /unknown species/);
});
