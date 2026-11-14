// What the player keeps between sessions: best scores, stars and how far the
// campaign has opened up. Pure data in, pure data out — storage.js does the
// saving, and a corrupt save can never crash the game.

import { LEVELS, LEVEL_COUNT, starsFor } from "./levels.js";

export const SAVE_VERSION = 1;

export function newProgress() {
  return { version: SAVE_VERSION, unlocked: 1, best: {}, stars: {}, fed: 0, runs: 0 };
}

/** Rebuilds a progress object from anything that was in storage. */
export function restoreProgress(raw) {
  const fresh = newProgress();
  if (!raw || typeof raw !== "object") return fresh;
  const best = {};
  const stars = {};
  for (const level of LEVELS) {
    const score = Number(raw.best?.[level.id]);
    if (Number.isFinite(score) && score > 0) best[level.id] = Math.floor(score);
    const star = Number(raw.stars?.[level.id]);
    if (Number.isFinite(star) && star > 0) stars[level.id] = Math.min(3, Math.floor(star));
  }
  const unlocked = Number(raw.unlocked);
  return {
    version: SAVE_VERSION,
    unlocked: Number.isFinite(unlocked) ? Math.min(LEVEL_COUNT, Math.max(1, Math.floor(unlocked))) : 1,
    best,
    stars,
    fed: Math.max(0, Math.floor(Number(raw.fed) || 0)),
    runs: Math.max(0, Math.floor(Number(raw.runs) || 0)),
  };
}

export function isUnlocked(progress, index) {
  return index < progress.unlocked;
}

export function totalStars(progress) {
  return Object.values(progress.stars).reduce((sum, n) => sum + n, 0);
}

/**
 * Folds the end of a run into the progress. Clearing a reef opens the next one;
 * scores and stars only ever go up.
 * @returns {{progress: object, stars: number, best: boolean}}
 */
export function recordRun(progress, levelIndex, state) {
  const level = LEVELS[levelIndex];
  const next = {
    ...progress,
    best: { ...progress.best },
    stars: { ...progress.stars },
    fed: progress.fed + state.stats.eaten,
    runs: progress.runs + 1,
  };
  if (state.phase !== "cleared") return { progress: next, stars: 0, best: false };

  const stars = starsFor(level, state.score);
  const best = state.score > (progress.best[level.id] ?? 0);
  if (best) next.best[level.id] = state.score;
  next.stars[level.id] = Math.max(progress.stars[level.id] ?? 0, stars);
  next.unlocked = Math.max(progress.unlocked, Math.min(LEVEL_COUNT, levelIndex + 2));
  return { progress: next, stars, best };
}

/** Rank shown on the title card, earned with stars. */
export function rankOf(progress) {
  const stars = totalStars(progress);
  if (stars >= 22) return { name: "Chúa Tể Đại Dương", icon: "👑" };
  if (stars >= 16) return { name: "Cá Mập Săn Mồi", icon: "🦈" };
  if (stars >= 10) return { name: "Thợ Săn Rạn San Hô", icon: "🐠" };
  if (stars >= 5) return { name: "Cá Lớn Tập Sự", icon: "🐟" };
  return { name: "Cá Con", icon: "🐡" };
}
