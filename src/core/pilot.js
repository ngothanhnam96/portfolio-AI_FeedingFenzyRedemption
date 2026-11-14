// A simple auto-pilot: chase the best meal, keep away from anything bigger.
// It drives the attract-mode demo behind the title screen, and the tests use it
// to prove every reef can actually be cleared.

import { FRENZY, WORLD } from "./constants.js";
import { threatOf } from "./game.js";

/**
 * @param {object} state a game state from createGame/step
 * @returns {{dx: number, dy: number, frenzy: boolean}}
 */
export function decide(state) {
  const p = state.player;
  let fx = 0;
  let fy = 0;
  let danger = 0;

  for (const fish of state.fish) {
    const dx = fish.x - p.x;
    const dy = fish.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    const kind = threatOf(state, fish);
    if (kind === "danger" || kind === "hazard") {
      // Dodge where the fish is going, not where it is.
      const lead = Math.min(0.55, dist / 420);
      const ax = dx + fish.vx * lead;
      const ay = dy + fish.vy * lead;
      const aim = Math.hypot(ax, ay) || 1;
      const reach = fish.size + p.size + 190;
      if (aim < reach) {
        const push = (reach - aim) / reach;
        danger = Math.max(danger, push);
        fx -= (ax / aim) * push * 4.2;
        fy -= (ay / aim) * push * 4.2;
      }
    }
  }

  let best = null;
  let bestScore = -Infinity;
  for (const fish of state.fish) {
    if (threatOf(state, fish) !== "food") continue;
    const dx = fish.x - p.x;
    const dy = fish.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (fish.x < -20 || fish.x > WORLD.w + 20) continue;
    // Prefer a snack that lies away from trouble: fx/fy still points to safety.
    const safety = danger > 0.2 ? (fx * dx + fy * dy) / ((Math.hypot(fx, fy) || 1) * dist) : 0;
    const score = (fish.size * 9 + (fish.boss ? 900 : 0)) / (dist + 60) * (1 + safety * 0.6);
    if (score > bestScore) { bestScore = score; best = { dx, dy, dist }; }
  }
  for (const item of state.pickups) {
    const dx = item.x - p.x;
    const dy = item.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    const score = 140 / (dist + 60);
    if (score > bestScore) { bestScore = score; best = { dx, dy, dist }; }
  }

  if (best) {
    const weight = danger > 0.55 ? 0.35 : 1.6;
    fx += (best.dx / best.dist) * weight;
    fy += (best.dy / best.dist) * weight;
  } else {
    fx += Math.cos(state.t * 0.7) * 0.6;
    fy += Math.sin(state.t * 0.5) * 0.4;
  }

  // Do not get pinned against the glass.
  const edge = 90 + p.size;
  if (p.x < edge) fx += (edge - p.x) / edge * 1.6;
  if (p.x > WORLD.w - edge) fx -= (p.x - (WORLD.w - edge)) / edge * 1.6;
  if (p.y < edge) fy += (edge - p.y) / edge * 1.6;
  if (p.y > WORLD.h - edge) fy -= (p.y - (WORLD.h - edge)) / edge * 1.6;

  const len = Math.hypot(fx, fy) || 1;
  return {
    dx: fx / len,
    dy: fy / len,
    frenzy: p.frenzyMeter >= FRENZY.need && (danger > 0.4 || state.combo >= 2),
  };
}
