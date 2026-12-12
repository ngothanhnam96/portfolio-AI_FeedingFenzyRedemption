// One frame of the game: water, shoal, player, splashes and light. The
// renderer never changes the state — it only looks at it.

import { WORLD } from "../core/constants.js";
import { threatOf } from "../core/game.js";
import { speciesById } from "../core/species.js";
import { drawFish, drawPickup, drawPlayer } from "./art.js";
import { drawEffects, drawFrenzyEdge, drawHurtWash, drawTrail } from "./effects.js";
import { drawDecorNear, drawForeground, drawLight, drawMotes, drawWater, makeScene } from "./scene.js";

const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function createRenderer(canvas) {
  const ctx = canvas.getContext("2d", { alpha: false });
  let scene = null;
  let biome = null;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function setLevel(level, seed = 7) {
    biome = level.biome;
    scene = makeScene(level.biome, seed);
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const box = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(box.width * dpr));
    const height = Math.max(1, Math.round(box.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    scale = Math.min(width / WORLD.w, height / WORLD.h);
    offsetX = (width - WORLD.w * scale) / 2;
    offsetY = (height - WORLD.h * scale) / 2;
  }

  /** Turn a page point into a world point (for pointer steering). */
  function toWorld(clientX, clientY) {
    const box = canvas.getBoundingClientRect();
    const dpr = canvas.width / Math.max(1, box.width);
    const x = ((clientX - box.left) * dpr - offsetX) / scale;
    const y = ((clientY - box.top) * dpr - offsetY) / scale;
    return { x, y };
  }

  function draw(state, t) {
    if (!scene) return;
    resize();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#041223";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const shake = state.shake > 0 && !calm ? state.shake : 0;
    const sx = Math.sin(t * 61) * shake * 14 * scale;
    const sy = Math.cos(t * 47) * shake * 14 * scale;
    ctx.setTransform(scale, 0, 0, scale, offsetX + sx, offsetY + sy);
    ctx.beginPath();
    ctx.rect(0, 0, WORLD.w, WORLD.h);
    ctx.clip();

    const player = state.player;
    const pan = calm ? 0 : Math.max(-1, Math.min(1, (player.x / WORLD.w) * 2 - 1));
    drawWater(ctx, scene, biome, t, pan);
    for (const item of state.pickups) drawPickup(ctx, item, t);

    const shoal = [...state.fish].sort((a, b) => a.size - b.size);
    for (const fish of shoal) {
      const species = speciesById(fish.species);
      const near = Math.hypot(fish.x - player.x, fish.y - player.y) < fish.size + player.size + 230;
      const kind = threatOf(state, fish);
      const aura = !near ? null : kind === "food" ? "food" : kind === "danger" || kind === "hazard" ? "danger" : null;
      drawFish(ctx, fish, species, t, { aura });
    }

    drawTrail(ctx, player, t);
    drawPlayer(ctx, player, t, { frenzy: player.frenzy, hurt: player.stun > 0, calm });
    drawDecorNear(ctx, scene, biome, t);
    drawForeground(ctx, scene, biome, t);
    drawEffects(ctx, state, t);
    drawMotes(ctx, scene, biome, t);
    drawLight(ctx, biome, t);

    if (player.frenzy > 0) drawFrenzyEdge(ctx, player.frenzy);
    drawHurtWash(ctx, state.effects);
  }

  return { draw, resize, setLevel, toWorld, get scene() { return scene; } };
}
