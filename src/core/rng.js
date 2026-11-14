// Small deterministic random number generator (mulberry32).
// The whole simulation draws from one of these, so a seed replays exactly.

/** @returns {() => number} a function giving numbers in [0, 1). */
export function makeRng(seed = 1) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** A whole number in [min, max]. */
export function intRange(rng, min, max) {
  return Math.floor(min + rng() * (max - min + 1));
}

/** One entry of `list`, picked by its `weight` (defaults to 1). */
export function weighted(rng, list, weightOf = (item) => item.weight ?? 1) {
  let total = 0;
  for (const item of list) total += Math.max(0, weightOf(item));
  if (total <= 0) return list[0];
  let roll = rng() * total;
  for (const item of list) {
    roll -= Math.max(0, weightOf(item));
    if (roll < 0) return item;
  }
  return list[list.length - 1];
}

/** True with probability `p`. */
export function chance(rng, p) {
  return rng() < p;
}
