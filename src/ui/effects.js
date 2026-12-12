// Short-lived responses to what just happened: bites, points, stings, treats.
// Each one takes the colour of what caused it. Like the rest of the renderer
// it only reads the state, so a frame can be redrawn at any time.

import { WORLD } from "../core/constants.js";
import { speciesById } from "../core/species.js";
import { PICKUP_ART, TAU } from "./art.js";
import { drawBubble } from "./scene.js";

const FONT = 'ui-rounded, "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif';
const PICKUP_NAMES = { shield: "Khiên", dash: "Tăng tốc", pearl: "Ngọc trai", feast: "Nạp Cuồng Ăn" };
const GOLD = "#ffd166";
const HURT = "#ff5a6e";
const STING = "#c77dff";
const GUARD = "#7ae1ff";

export function drawEffects(ctx, state) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  for (const effect of state.effects) {
    const age = Math.min(1, effect.t / effect.life);
    ctx.save();
    ctx.globalAlpha = 1 - age;
    draw(ctx, effect, age);
    ctx.restore();
  }
  ctx.restore();
}

function draw(ctx, effect, age) {
  const { x, y } = effect;
  const fade = 1 - age;
  switch (effect.kind) {
    case "bite": {
      const r = (effect.size ?? 12) * (1 + age * 1.8);
      const color = effect.species ? speciesById(effect.species).body : GOLD;
      ring(ctx, x, y, r, "#fff5d2", 3 * fade + 1);
      scraps(ctx, x, y, r, color, 8, 3.4 * fade + 1);
      bubbles(ctx, x, y, age, 5, r * 0.7);
      break;
    }
    case "score": {
      const big = effect.combo >= 3;
      const text = effect.combo > 1 ? `+${effect.value}  x${effect.combo}` : `+${effect.value}`;
      label(ctx, text, x, y - age * 52, big ? 30 : 23, big ? GOLD : "#ffffff");
      break;
    }
    case "sting":
    case "chomp": {
      const hurt = effect.kind === "chomp";
      const r = (hurt ? 70 : 42) * (0.4 + age * 1.2);
      ring(ctx, x, y, r, hurt ? HURT : STING, 7 * fade + 2);
      scraps(ctx, x, y, r * 1.15, hurt ? HURT : STING, 6, 4 * fade + 1);
      if (hurt) bubbles(ctx, x, y, age, 9, 46);
      label(ctx, hurt ? "ÁI!" : "ĐAU!", x, y - 54 - age * 24, hurt ? 34 : 26, hurt ? "#ff9aa5" : "#e2beff");
      break;
    }
    case "guard":
      ring(ctx, x, y, 40 + age * 46, GUARD, 7 * fade + 2);
      scraps(ctx, x, y, 44 + age * 54, GUARD, 10, 3 * fade + 1);
      break;
    case "pickup": {
      const art = PICKUP_ART[effect.what] ?? PICKUP_ART.pearl;
      ring(ctx, x, y, 18 + age * 36, art.color, 4 * fade + 1);
      bubbles(ctx, x, y, age, 6, 30);
      if (PICKUP_NAMES[effect.what]) label(ctx, PICKUP_NAMES[effect.what], x, y - 36 - age * 30, 22, art.color);
      break;
    }
    case "frenzy":
      ring(ctx, x, y, 40 + age * 280, GOLD, 10 * fade + 2);
      bubbles(ctx, x, y, age, 12, 70);
      break;
    case "boss":
      banner(ctx, "Kẻ săn mồi xuất hiện!", age);
      break;
    case "boss-down":
      ring(ctx, x, y, 50 + age * 420, GOLD, 16 * fade + 2);
      scraps(ctx, x, y, 80 + age * 300, GOLD, 18, 7 * fade + 1);
      bubbles(ctx, x, y, age, 16, 130);
      break;
    default:
      break;
  }
}

function ring(ctx, x, y, r, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
}

/** Bits thrown outward from a hit, placed from the hit's own position. */
function scraps(ctx, x, y, r, color, count, size) {
  ctx.fillStyle = color;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * TAU + x;
    const d = r * (0.85 + (i % 3) * 0.18);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, size * (1 - (i % 2) * 0.35), 0, TAU);
    ctx.fill();
  }
}

/** A puff of bubbles that spreads and rises. */
function bubbles(ctx, x, y, age, count, spread) {
  for (let i = 0; i < count; i += 1) {
    const a = i * 2.4 + y;
    const d = spread * (0.3 + ((i * 0.37) % 0.7)) * (0.5 + age);
    const rise = age * (30 + (i % 4) * 14);
    drawBubble(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6 - rise, 2.5 + (i % 3) * 1.8, (1 - age) * 0.9);
  }
}

function label(ctx, text, x, y, size, color) {
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#041424";
  ctx.fillStyle = color;
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
}

/** One steady warning that fades in and out; nothing blinks. */
function banner(ctx, text, age) {
  const y = WORLD.h * 0.4;
  ctx.globalAlpha = Math.min(1, age * 8, (1 - age) * 3);
  ctx.fillStyle = "rgba(60,4,16,0.72)";
  ctx.fillRect(0, y - 46, WORLD.w, 92);
  ctx.fillStyle = HURT;
  ctx.fillRect(0, y - 46, WORLD.w, 3);
  ctx.fillRect(0, y + 43, WORLD.w, 3);
  label(ctx, text, WORLD.w / 2, y, Math.min(52, WORLD.w * 0.06), GOLD);
}

/**
 * A red wash just after a hit. It follows the hit itself, not the player's
 * invulnerability, which also runs when a level starts.
 */
export function drawHurtWash(ctx, effects) {
  let alpha = 0;
  for (const effect of effects) {
    if (effect.kind === "chomp") alpha = Math.max(alpha, (0.5 - effect.t) * 0.5);
    if (effect.kind === "sting") alpha = Math.max(alpha, (0.25 - effect.t) * 0.4);
  }
  if (alpha <= 0) return;
  ctx.fillStyle = `rgba(255, 60, 70, ${alpha})`;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
}

/** Warm light around the edges while the frenzy lasts. */
export function drawFrenzyEdge(ctx, remaining) {
  const strength = Math.min(1, remaining);
  const edge = ctx.createRadialGradient(WORLD.w / 2, WORLD.h / 2, WORLD.h * 0.4, WORLD.w / 2, WORLD.h / 2, Math.max(WORLD.w, WORLD.h) * 0.62);
  edge.addColorStop(0, "rgba(255,196,60,0)");
  edge.addColorStop(1, `rgba(255,196,60,${0.45 * strength})`);
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
}

/** Bubbles left behind a fish that is swimming hard. */
export function drawTrail(ctx, player, t) {
  const speed = Math.hypot(player.vx ?? 0, player.vy ?? 0);
  if (speed < 90) return;
  const ux = player.vx / speed;
  const uy = player.vy / speed;
  for (let i = 0; i < 6; i += 1) {
    const life = (t * 1.7 + i / 6) % 1;
    const back = player.size * 1.3 + life * (30 + player.size);
    const side = Math.sin(i * 2.6 + t * 3) * player.size * 0.35;
    drawBubble(ctx, player.x - ux * back - uy * side, player.y - uy * back + ux * side - life * 14, 1.6 + (i % 3), (1 - life) * 0.7);
  }
}
