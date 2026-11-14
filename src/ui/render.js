// One frame of the game: water, shoal, player, splashes and light. The
// renderer never changes the state — it only looks at it.

import { WORLD } from "../core/constants.js";
import { threatOf } from "../core/game.js";
import { speciesById } from "../core/species.js";
import { drawFish, drawPickup, drawPlayer, TAU } from "./art.js";
import { drawDecorNear, drawLight, drawMotes, drawWater, makeScene } from "./scene.js";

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
    const shake = state.shake > 0 ? state.shake : 0;
    const sx = Math.sin(t * 61) * shake * 14 * scale;
    const sy = Math.cos(t * 47) * shake * 14 * scale;
    ctx.setTransform(scale, 0, 0, scale, offsetX + sx, offsetY + sy);
    ctx.beginPath();
    ctx.rect(0, 0, WORLD.w, WORLD.h);
    ctx.clip();

    drawWater(ctx, scene, biome, t);
    for (const item of state.pickups) drawPickup(ctx, item, t);

    const shoal = [...state.fish].sort((a, b) => a.size - b.size);
    const player = state.player;
    for (const fish of shoal) {
      const species = speciesById(fish.species);
      const near = Math.hypot(fish.x - player.x, fish.y - player.y) < fish.size + player.size + 230;
      const kind = threatOf(state, fish);
      const aura = !near ? null : kind === "food" ? "food" : kind === "danger" || kind === "hazard" ? "danger" : null;
      drawFish(ctx, fish, species, t, { aura });
    }

    drawPlayer(ctx, player, t, { frenzy: player.frenzy, hurt: player.stun > 0 });
    drawDecorNear(ctx, scene, biome, t);
    drawEffects(ctx, state, t);
    drawMotes(ctx, scene, biome, t);
    drawLight(ctx, biome, t);

    if (player.frenzy > 0) {
      const hue = (t * 240) % 360;
      ctx.strokeStyle = `hsla(${hue}, 100%, 65%, 0.75)`;
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, WORLD.w - 14, WORLD.h - 14);
    }
    if (player.invuln > 0.9) {
      ctx.fillStyle = `rgba(255, 60, 70, ${(player.invuln - 0.9) * 0.35})`;
      ctx.fillRect(0, 0, WORLD.w, WORLD.h);
    }
  }

  return { draw, resize, setLevel, toWorld, get scene() { return scene; } };
}

function drawEffects(ctx, state, t) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const effect of state.effects) {
    const age = effect.t / effect.life;
    const fade = 1 - age;
    switch (effect.kind) {
      case "bite": {
        const r = (effect.size ?? 12) * (1 + age * 2.4);
        ctx.strokeStyle = `rgba(255, 245, 210, ${fade * 0.8})`;
        ctx.lineWidth = 4 * fade + 1;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, r, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 220, 150, ${fade * 0.9})`;
        for (let i = 0; i < 7; i += 1) {
          const a = (i / 7) * TAU + effect.x;
          const d = r * (0.8 + (i % 3) * 0.2);
          ctx.beginPath();
          ctx.arc(effect.x + Math.cos(a) * d, effect.y + Math.sin(a) * d, 2.6 * fade + 1, 0, TAU);
          ctx.fill();
        }
        break;
      }
      case "score": {
        const y = effect.y - age * 52;
        const big = effect.combo >= 3;
        ctx.font = `800 ${big ? 30 : 23}px "Baloo 2", system-ui, sans-serif`;
        ctx.lineWidth = 5;
        ctx.strokeStyle = `rgba(4, 20, 36, ${fade})`;
        ctx.fillStyle = big ? `rgba(255, 213, 79, ${fade})` : `rgba(255, 255, 255, ${fade})`;
        const text = effect.combo > 1 ? `+${effect.value}  x${effect.combo}` : `+${effect.value}`;
        ctx.strokeText(text, effect.x, y);
        ctx.fillText(text, effect.x, y);
        break;
      }
      case "sting":
      case "chomp": {
        const hurt = effect.kind === "chomp";
        const r = (hurt ? 70 : 42) * (0.4 + age * 1.6);
        ctx.strokeStyle = hurt ? `rgba(255, 70, 90, ${fade})` : `rgba(199, 125, 255, ${fade})`;
        ctx.lineWidth = 8 * fade + 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, r, 0, TAU);
        ctx.stroke();
        ctx.font = `800 ${hurt ? 34 : 26}px "Baloo 2", system-ui, sans-serif`;
        ctx.fillStyle = hurt ? `rgba(255,120,130,${fade})` : `rgba(226,190,255,${fade})`;
        ctx.fillText(hurt ? "ÁI!" : "ĐAU!", effect.x, effect.y - 54 - age * 24);
        break;
      }
      case "guard": {
        ctx.strokeStyle = `rgba(120, 225, 255, ${fade})`;
        ctx.lineWidth = 7 * fade + 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, 40 + age * 46, 0, TAU);
        ctx.stroke();
        break;
      }
      case "pickup": {
        ctx.strokeStyle = `rgba(255,255,255,${fade})`;
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * TAU;
          const d = 14 + age * 34;
          ctx.beginPath();
          ctx.moveTo(effect.x + Math.cos(a) * d, effect.y + Math.sin(a) * d);
          ctx.lineTo(effect.x + Math.cos(a) * (d + 10), effect.y + Math.sin(a) * (d + 10));
          ctx.stroke();
        }
        break;
      }
      case "frenzy": {
        const hue = (t * 240) % 360;
        ctx.strokeStyle = `hsla(${hue}, 100%, 65%, ${fade})`;
        ctx.lineWidth = 12 * fade + 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, 40 + age * 320, 0, TAU);
        ctx.stroke();
        break;
      }
      case "boss": {
        const blink = Math.sin(effect.t * 18) > 0;
        ctx.fillStyle = `rgba(200, 20, 40, ${fade * 0.22})`;
        ctx.fillRect(0, WORLD.h * 0.34, WORLD.w, 150);
        if (blink) {
          ctx.font = '900 76px "Baloo 2", system-ui, sans-serif';
          ctx.lineWidth = 8;
          ctx.strokeStyle = "rgba(10,0,10,0.8)";
          ctx.fillStyle = "#ffe066";
          ctx.strokeText("KẺ SĂN MỒI XUẤT HIỆN!", WORLD.w / 2, WORLD.h * 0.42);
          ctx.fillText("KẺ SĂN MỒI XUẤT HIỆN!", WORLD.w / 2, WORLD.h * 0.42);
        }
        break;
      }
      case "boss-down": {
        ctx.strokeStyle = `rgba(255, 230, 120, ${fade})`;
        ctx.lineWidth = 16 * fade + 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, 50 + age * 420, 0, TAU);
        ctx.stroke();
        break;
      }
      default:
        break;
    }
  }
  ctx.restore();
}
