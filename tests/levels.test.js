import test from "node:test";
import assert from "node:assert/strict";
import { PLAYER, canEat } from "../src/core/constants.js";
import { LEVELS, LEVEL_COUNT, levelAt, starsFor } from "../src/core/levels.js";
import { SPECIES, averageSize, speciesById } from "../src/core/species.js";

test("there are eight reefs with unique ids and names", () => {
  assert.equal(LEVEL_COUNT, 8);
  assert.equal(new Set(LEVELS.map((l) => l.id)).size, LEVEL_COUNT);
  assert.equal(new Set(LEVELS.map((l) => l.name)).size, LEVEL_COUNT);
  for (const level of LEVELS) assert.ok(level.tip.length > 12, `${level.id}: write a real tip`);
});

test("every spawn table names real fish and holds something a new fish can eat", () => {
  for (const level of LEVELS) {
    assert.ok(level.spawn.length >= 4, `${level.id}: too few species`);
    for (const entry of level.spawn) {
      assert.ok(speciesById(entry.id), entry.id);
      assert.ok(entry.weight > 0, `${level.id}/${entry.id}: weight`);
    }
    const snack = level.spawn.some((e) => {
      const s = speciesById(e.id);
      return !s.hazard && s.size[1] < PLAYER.startSize;
    });
    assert.ok(snack, `${level.id}: nothing a starting fish could swallow`);
  }
});

test("the reefs get harder: goals, crowds and scores all climb", () => {
  for (let i = 1; i < LEVEL_COUNT; i += 1) {
    assert.ok(LEVELS[i].goal > LEVELS[i - 1].goal, `${LEVELS[i].id}: goal should grow`);
    assert.ok(LEVELS[i].par[2] >= LEVELS[i - 1].par[2], `${LEVELS[i].id}: three-star par should grow`);
  }
  assert.ok(LEVELS[0].goal > PLAYER.startSize * 1.8, "the first reef still asks you to grow");
  assert.ok(LEVELS[LEVEL_COUNT - 1].goal < PLAYER.maxSize, "the last goal must be reachable");
});

test("each par is three rising scores", () => {
  for (const level of LEVELS) {
    assert.equal(level.par.length, 3);
    assert.ok(level.par[0] < level.par[1] && level.par[1] < level.par[2], level.id);
    assert.equal(starsFor(level, 0), 0);
    assert.equal(starsFor(level, level.par[0]), 1);
    assert.equal(starsFor(level, level.par[1]), 2);
    assert.equal(starsFor(level, level.par[2] + 1), 3);
  }
});

test("a boss is beatable exactly when you have reached the goal", () => {
  const bosses = LEVELS.filter((l) => l.boss);
  assert.ok(bosses.length >= 2, "at least two reefs end with a predator");
  for (const level of bosses) {
    const boss = speciesById(level.boss.species);
    assert.equal(boss.behaviour, "boss", level.id);
    assert.ok(canEat(level.goal, level.boss.size), `${level.id}: the boss must be edible at the goal size`);
    assert.ok(!canEat(level.goal * 0.85, level.boss.size), `${level.id}: the boss should not be an early snack`);
  }
});

test("every biome can be painted", () => {
  const decors = new Set();
  for (const level of LEVELS) {
    const biome = level.biome;
    assert.match(biome.water[0], /^#/, level.id);
    assert.match(biome.water[1], /^#/, level.id);
    assert.match(biome.sand, /^#/, level.id);
    assert.ok(biome.light > 0 && biome.light <= 1, level.id);
    decors.add(biome.decor);
  }
  assert.equal(decors.size, LEVEL_COUNT, "every reef looks different");
});

test("the biggest fish in the game turns up somewhere", () => {
  const used = new Set(LEVELS.flatMap((l) => [...l.spawn.map((e) => e.id), l.boss?.species]).filter(Boolean));
  const unused = SPECIES.filter((s) => !used.has(s.id)).map((s) => s.id);
  assert.deepEqual(unused, [], `never seen in any reef: ${unused}`);
  const biggest = [...SPECIES].sort((a, b) => averageSize(b) - averageSize(a))[0];
  assert.ok(used.has(biggest.id));
});

test("levelAt is strict about the index", () => {
  assert.equal(levelAt(0).id, "shallows");
  assert.throws(() => levelAt(99), /no level/);
});
