import test from "node:test";
import assert from "node:assert/strict";
import { chance, intRange, makeRng, range, weighted } from "../src/core/rng.js";

test("the same seed always gives the same numbers", () => {
  const a = makeRng(1234);
  const b = makeRng(1234);
  const c = makeRng(1235);
  const first = [a(), a(), a()];
  assert.deepEqual(first, [b(), b(), b()]);
  assert.notDeepEqual(first, [c(), c(), c()]);
});

test("numbers stay inside 0..1 and spread out", () => {
  const rng = makeRng(7);
  const buckets = new Array(10).fill(0);
  for (let i = 0; i < 4000; i += 1) {
    const n = rng();
    assert.ok(n >= 0 && n < 1, `${n} out of range`);
    buckets[Math.floor(n * 10)] += 1;
  }
  for (const count of buckets) assert.ok(count > 250, `lumpy distribution: ${buckets}`);
});

test("range and intRange respect their bounds", () => {
  const rng = makeRng(99);
  for (let i = 0; i < 500; i += 1) {
    const r = range(rng, -3, 5);
    assert.ok(r >= -3 && r < 5);
    const n = intRange(rng, 2, 4);
    assert.ok(Number.isInteger(n) && n >= 2 && n <= 4);
  }
});

test("weighted picks heavier entries more often and ignores negatives", () => {
  const rng = makeRng(5);
  const list = [{ id: "rare", weight: 1 }, { id: "common", weight: 9 }, { id: "never", weight: -4 }];
  const seen = { rare: 0, common: 0, never: 0 };
  for (let i = 0; i < 3000; i += 1) seen[weighted(rng, list).id] += 1;
  assert.equal(seen.never, 0);
  assert.ok(seen.common > seen.rare * 4, JSON.stringify(seen));
  assert.ok(seen.rare > 100, JSON.stringify(seen));
});

test("weighted copes with an all-zero list", () => {
  const rng = makeRng(2);
  assert.equal(weighted(rng, [{ id: "a", weight: 0 }, { id: "b", weight: 0 }]).id, "a");
});

test("chance is roughly fair", () => {
  const rng = makeRng(42);
  let hits = 0;
  for (let i = 0; i < 4000; i += 1) if (chance(rng, 0.25)) hits += 1;
  assert.ok(Math.abs(hits / 4000 - 0.25) < 0.03, `${hits / 4000}`);
});
