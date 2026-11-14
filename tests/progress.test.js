import test from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../src/core/game.js";
import { LEVELS, LEVEL_COUNT } from "../src/core/levels.js";
import { isUnlocked, newProgress, rankOf, recordRun, restoreProgress, totalStars } from "../src/core/progress.js";

function finished(levelIndex, score, phase = "cleared") {
  const state = createGame(levelIndex, 1);
  state.score = score;
  state.phase = phase;
  state.stats.eaten = 12;
  return state;
}

test("a new player has only the first reef", () => {
  const progress = newProgress();
  assert.equal(progress.unlocked, 1);
  assert.ok(isUnlocked(progress, 0));
  assert.ok(!isUnlocked(progress, 1));
  assert.equal(totalStars(progress), 0);
});

test("clearing a reef opens the next one and records the stars", () => {
  const first = recordRun(newProgress(), 0, finished(0, LEVELS[0].par[1]));
  assert.equal(first.stars, 2);
  assert.equal(first.progress.unlocked, 2);
  assert.equal(first.progress.best.shallows, LEVELS[0].par[1]);
  assert.ok(first.best);
  assert.equal(first.progress.fed, 12);
});

test("losing records the attempt but unlocks nothing", () => {
  const out = recordRun(newProgress(), 0, finished(0, 9999, "failed"));
  assert.equal(out.stars, 0);
  assert.equal(out.progress.unlocked, 1);
  assert.deepEqual(out.progress.best, {});
  assert.equal(out.progress.runs, 1);
});

test("scores and stars only ever go up", () => {
  let progress = recordRun(newProgress(), 0, finished(0, LEVELS[0].par[2])).progress;
  const worse = recordRun(progress, 0, finished(0, 10));
  assert.equal(worse.progress.best.shallows, LEVELS[0].par[2]);
  assert.equal(worse.progress.stars.shallows, 3);
  assert.equal(worse.best, false);
  progress = worse.progress;
  assert.equal(progress.unlocked, 2, "replaying an old reef does not close anything");
});

test("replaying an early reef never takes back later unlocks", () => {
  let progress = newProgress();
  for (let i = 0; i < 4; i += 1) progress = recordRun(progress, i, finished(i, LEVELS[i].par[0])).progress;
  assert.equal(progress.unlocked, 5);
  progress = recordRun(progress, 0, finished(0, 50)).progress;
  assert.equal(progress.unlocked, 5);
});

test("the last reef does not unlock a ninth", () => {
  const last = LEVEL_COUNT - 1;
  const progress = recordRun({ ...newProgress(), unlocked: LEVEL_COUNT }, last, finished(last, 99999)).progress;
  assert.equal(progress.unlocked, LEVEL_COUNT);
});

test("a junk save never crashes the game", () => {
  for (const junk of [null, undefined, 42, "nope", [], { unlocked: "lots" }, { best: null, stars: 7 }]) {
    const progress = restoreProgress(junk);
    assert.equal(progress.unlocked >= 1 && progress.unlocked <= LEVEL_COUNT, true);
    assert.deepEqual(progress.best, {});
    assert.equal(totalStars(progress), 0);
  }
  const trimmed = restoreProgress({ unlocked: 99, best: { shallows: 1200.7, ghost: 50 }, stars: { shallows: 9 }, fed: -3 });
  assert.equal(trimmed.unlocked, LEVEL_COUNT);
  assert.equal(trimmed.best.shallows, 1200);
  assert.equal(trimmed.best.ghost, undefined);
  assert.equal(trimmed.stars.shallows, 3);
  assert.equal(trimmed.fed, 0);
});

test("ranks climb with stars and top out at a full house", () => {
  const stars = (n) => {
    const progress = newProgress();
    LEVELS.slice(0, Math.ceil(n / 3)).forEach((level, i) => {
      progress.stars[level.id] = Math.min(3, n - i * 3);
    });
    return rankOf(progress).name;
  };
  assert.equal(stars(0), "Cá Con");
  assert.notEqual(stars(6), stars(0));
  assert.notEqual(stars(12), stars(6));
  assert.equal(stars(24), "Chúa Tể Đại Dương");
});
