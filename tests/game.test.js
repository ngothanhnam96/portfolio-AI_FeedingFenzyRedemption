import test from "node:test";
import assert from "node:assert/strict";
import { COMBO, FRENZY, PICKUP, PLAYER, WORLD, canEat, growthFrom } from "../src/core/constants.js";
import { clearBonus, comboMultiplier, createGame, progress, step, stockReef, threatOf } from "../src/core/game.js";
import { LEVELS } from "../src/core/levels.js";
import { speciesById } from "../src/core/species.js";
import { DT, run } from "./support/sim.js";

/** Drop a fish right on top of the player so the next step collides. */
function place(state, species, extra = {}) {
  const spec = speciesById(species);
  const fish = {
    id: 9000 + state.fish.length,
    species,
    x: state.player.x, y: state.player.y,
    vx: 0, vy: 0,
    size: (spec.size[0] + spec.size[1]) / 2,
    speed: spec.speed,
    face: 1, phase: 0, puff: 0, burst: 0,
    ...extra,
  };
  state.fish.push(fish);
  return fish;
}

test("a fresh run starts small, alive and with everything to play for", () => {
  const state = createGame(0, 1);
  assert.equal(state.phase, "play");
  assert.equal(state.player.size, PLAYER.startSize);
  assert.equal(state.lives, PLAYER.lives);
  assert.equal(state.score, 0);
  assert.equal(progress(state), 0);
  assert.equal(state.level.id, LEVELS[0].id);
});

test("a new reef already has fish in it, and none of them lands on the player", () => {
  for (let i = 0; i < 8; i += 1) {
    const state = stockReef(createGame(i, i + 1));
    assert.ok(state.fish.length >= Math.round(state.level.maxFish * 0.5), `reef ${i}: too empty`);
    for (const fish of state.fish) {
      const gap = Math.hypot(fish.x - state.player.x, fish.y - state.player.y) - fish.size - state.player.size;
      assert.ok(gap > 80, `reef ${i}: a ${fish.species} started in the player's mouth`);
      assert.ok(fish.x > 0 && fish.x < WORLD.w, `reef ${i}: stocked off screen`);
    }
  }
});

test("deeper reefs hand you a bigger fish to start with", () => {
  const sizes = LEVELS.map((_, i) => createGame(i, 1).player.size);
  assert.equal(sizes[0], PLAYER.startSize);
  assert.ok(sizes[7] > sizes[0] * 2, "the last reef is no place for a minnow");
  for (let i = 1; i < sizes.length; i += 1) assert.ok(sizes[i] >= sizes[i - 1], `reef ${i + 1} shrank the player`);
  for (let i = 0; i < sizes.length; i += 1) {
    assert.ok(LEVELS[i].goal > sizes[i] * 2, `reef ${i + 1}: not enough growing to do`);
  }
});

test("the player swims where it is told and never leaves the water", () => {
  const state = createGame(0, 2);
  run(state, 1.2, { dx: 1, dy: 0 });
  assert.ok(state.player.x > WORLD.w * 0.5 + 60, "should have moved right");
  run(state, 12, { dx: 1, dy: 1 });
  assert.ok(state.player.x <= WORLD.w - state.player.size + 0.001);
  assert.ok(state.player.y <= WORLD.h - state.player.size + 0.001);
  run(state, 12, { dx: -1, dy: -1 });
  assert.ok(state.player.x >= state.player.size - 0.001);
  assert.ok(state.player.y >= state.player.size - 0.001);
});

test("swallowing a smaller fish grows you, pays you and starts a combo", () => {
  const state = createGame(0, 3);
  const before = state.player.size;
  const guppy = place(state, "guppy");
  step(state, DT, {});
  assert.ok(!state.fish.includes(guppy), "the guppy is gone");
  assert.ok(state.player.size > before, "the player grew");
  assert.ok(state.score > 0, "points scored");
  assert.equal(state.combo, 1);
  assert.equal(state.stats.eaten, 1);
});

test("growth is mass-based: a tiny snack barely counts, a near-equal meal is a feast", () => {
  const small = growthFrom(40, 5);
  const big = growthFrom(40, 38);
  assert.ok(big > small * 8, `${big} should dwarf ${small}`);
  assert.ok(growthFrom(80, 40) < growthFrom(20, 10) * 4, "the late game does not snowball");
  assert.ok(growthFrom(10, 9) < 10, "one meal never doubles you");
});

test("the combo climbs while you keep eating and dies when you stop", () => {
  const state = createGame(0, 4);
  for (let i = 0; i < 4; i += 1) {
    place(state, "guppy");
    step(state, DT, {});
  }
  assert.equal(state.combo, 4);
  assert.equal(comboMultiplier(state.combo), 4);
  run(state, COMBO.window + 0.2, {});
  assert.equal(state.combo, 0, "the chain lapses");
  assert.equal(comboMultiplier(state.combo), 1);
  assert.equal(comboMultiplier(99), COMBO.max, "the multiplier is capped");
});

test("a bigger fish costs a life, shrinks you and cannot bite twice at once", () => {
  const state = createGame(0, 5);
  state.player.invuln = 0;
  state.player.size = 30;
  const before = state.player.size;
  place(state, "grouper");
  step(state, DT, {});
  assert.equal(state.lives, PLAYER.lives - 1);
  assert.ok(state.player.size < before, "a bite costs size");
  assert.ok(state.player.invuln > 0, "you get a moment of grace");
  const lives = state.lives;
  place(state, "grouper");
  step(state, DT, {});
  assert.equal(state.lives, lives, "the grace period held");
});

test("three bites and the run is over", () => {
  const state = createGame(0, 6);
  for (let i = 0; i < 3; i += 1) {
    state.player.invuln = 0;
    place(state, "barracuda");
    step(state, DT, {});
  }
  assert.equal(state.lives, 0);
  assert.equal(state.phase, "failed");
  step(state, DT, {});
  assert.equal(state.phase, "failed", "a finished run stays finished");
});

test("a shield bubble eats the first hit instead of you", () => {
  const state = createGame(0, 7);
  state.player.invuln = 0;
  state.player.shield = 1;
  place(state, "barracuda");
  step(state, DT, {});
  assert.equal(state.lives, PLAYER.lives, "no life lost");
  assert.equal(state.player.shield, 0, "the bubble popped");
});

test("a jellyfish stings without eating you, and becomes food in a frenzy", () => {
  const state = createGame(7, 8);
  state.player.invuln = 0;
  state.player.size = 60;
  const jelly = place(state, "jelly");
  step(state, DT, {});
  assert.equal(state.lives, PLAYER.lives, "a sting is not a death");
  assert.equal(state.stats.stings, 1);
  assert.ok(state.fish.includes(jelly), "the jellyfish is still there");
  assert.equal(threatOf(state, jelly), "hazard");

  state.player.frenzy = FRENZY.time;
  state.player.invuln = 0;
  assert.equal(threatOf(state, jelly), "food");
  jelly.x = state.player.x;
  jelly.y = state.player.y;
  step(state, DT, {});
  assert.ok(!state.fish.includes(jelly), "frenzy swallows jellyfish");
});

test("a puffer inflates when you come close and is only edible once it relaxes", () => {
  const state = createGame(7, 9);
  state.player.size = 45;
  const puffer = place(state, "puffer", { x: state.player.x + 120, y: state.player.y });
  run(state, 0.6, {});
  assert.ok(puffer.puff > 0.45, "it puffed up");
  assert.equal(threatOf(state, puffer), "hazard");
  puffer.x = WORLD.w - 40;
  puffer.y = 60;
  run(state, 1.2, {});
  assert.ok(puffer.puff < 0.3, "it deflates once you back off");
  assert.equal(threatOf(state, puffer), "food");
});

test("frenzy needs a full meter, then swallows fish above your weight for double points", () => {
  const state = createGame(7, 10);
  state.player.size = 50;
  step(state, DT, { frenzy: true });
  assert.equal(state.player.frenzy, 0, "an empty meter does nothing");

  state.player.frenzyMeter = FRENZY.need;
  step(state, DT, { frenzy: true });
  assert.ok(state.player.frenzy > 0, "the frenzy is on");
  assert.equal(state.player.frenzyMeter, 0, "and the meter is spent");

  const tuna = place(state, "tuna", { size: 64 });
  assert.ok(64 > state.player.size, "the tuna outweighs the player");
  assert.ok(canEat(state.player.size, 64, true), "but not during a frenzy");
  const before = state.score;
  step(state, DT, {});
  assert.ok(!state.fish.includes(tuna));
  assert.ok(state.score - before >= 64 * 2.4 * 2, "double points while frenzied");

  run(state, FRENZY.time + 0.2, {});
  assert.equal(state.player.frenzy, 0, "it runs out");
});

test("treats do what they promise", () => {
  const state = createGame(0, 11);
  const drop = (kind) => {
    state.pickups.push({ id: 1, kind, x: state.player.x, y: state.player.y, vy: 0, phase: 0, life: 5 });
    step(state, DT, {});
  };
  drop("shield");
  assert.equal(state.player.shield, PICKUP.shieldHits);
  drop("dash");
  assert.ok(state.player.dash > 0);
  const score = state.score;
  drop("pearl");
  assert.equal(state.score, score + PICKUP.pearl);
  drop("feast");
  assert.equal(state.player.frenzyMeter, FRENZY.need);
  assert.equal(state.stats.pickups, 4);
  assert.equal(state.pickups.length, 0);
});

test("reaching the goal clears a plain reef", () => {
  const state = createGame(0, 12);
  state.player.size = LEVELS[0].goal - 0.05;
  place(state, "guppy");
  step(state, DT, {});
  assert.equal(state.phase, "cleared");
  assert.ok(state.score > clearBonus(state) - 1, "the finishing purse was paid");
});

test("a boss reef is only over when the predator is eaten", () => {
  const index = LEVELS.findIndex((l) => l.boss);
  const state = createGame(index, 13);
  const level = LEVELS[index];
  state.player.size = level.goal + 2;
  run(state, 0.2, {});
  assert.equal(state.phase, "play", "being big enough is not enough");
  assert.ok(state.bossSpawned, "the predator turned up");
  const boss = state.fish.find((f) => f.boss);
  assert.ok(boss, "a boss is in the water");
  boss.x = state.player.x;
  boss.y = state.player.y;
  step(state, DT, {});
  assert.equal(state.bossEaten, true);
  assert.equal(state.phase, "cleared");
});

test("the predator only shows up near the end, and panics once you outgrow it", () => {
  const index = LEVELS.findIndex((l) => l.boss);
  const state = createGame(index, 14);
  run(state, 2, {});
  assert.equal(state.bossSpawned, false, "not while you are still a snack");
  assert.ok(progress(state) < 0.78);
  state.player.size = LEVELS[index].goal;
  run(state, 0.5, {});
  const boss = state.fish.find((f) => f.boss);
  assert.ok(boss.panic, "it runs from a bigger mouth");
});

test("the reef always holds something you can eat", () => {
  const state = createGame(4, 15);
  let starved = 0;
  for (let i = 0; i < 60 * 25; i += 1) {
    step(state, DT, {});
    if (state.t > 3) {
      const food = state.fish.filter((f) => threatOf(state, f) === "food").length;
      if (food === 0) starved += 1;
    }
  }
  assert.ok(starved < 60, `the player had nothing to hunt for ${(starved / 60).toFixed(1)}s`);
});

test("fish that swim off the edge are forgotten", () => {
  const state = createGame(0, 16);
  run(state, 30, {});
  assert.ok(state.fish.length <= LEVELS[0].maxFish + 3, `${state.fish.length} fish piled up`);
  for (const fish of state.fish) {
    assert.ok(fish.x > -500 && fish.x < WORLD.w + 500, "no ghosts far off screen");
  }
});

test("the same seed and the same keys replay exactly", () => {
  const play = () => {
    const state = createGame(2, 777);
    let n = 0;
    while (state.phase === "play" && n < 60 * 40) {
      step(state, DT, { dx: Math.sin(n / 37), dy: Math.cos(n / 53), frenzy: n % 600 === 0 });
      n += 1;
    }
    return state;
  };
  const a = play();
  const b = play();
  assert.equal(a.score, b.score);
  assert.equal(a.stats.eaten, b.stats.eaten);
  assert.equal(a.player.size, b.player.size);
  assert.equal(a.phase, b.phase);
});

test("finishing fast with lives in hand pays better", () => {
  const quick = createGame(0, 17);
  quick.lives = 3;
  quick.stats.time = 40;
  quick.player.size = 20;
  const slow = createGame(0, 17);
  slow.lives = 1;
  slow.stats.time = 200;
  slow.player.size = 20;
  assert.ok(clearBonus(quick) > clearBonus(slow) + 1000);
  assert.ok(clearBonus(slow) > 0, "a slow win still pays");
});

test("effects are published for the renderer but never pile up", () => {
  const state = createGame(0, 18);
  for (let i = 0; i < 200; i += 1) {
    place(state, "guppy");
    step(state, DT, {});
  }
  assert.ok(state.effects.length <= 90, `${state.effects.length} effects`);
  assert.ok(state.effects.some((e) => e.kind === "bite"));
  run(state, 2, {});
  for (const effect of state.effects) {
    assert.ok(effect.t < effect.life, "spent effects are swept up");
    assert.ok(effect.t <= 2, "nothing from before the two quiet seconds survived");
  }
});
