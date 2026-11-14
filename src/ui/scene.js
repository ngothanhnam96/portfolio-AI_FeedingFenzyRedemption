// The water itself: eight reefs, each grown from a seed so the same level always
// looks the same. Three parallax layers (far silhouettes, decor on the sand,
// drifting plankton) plus light shafts, caustics and rising bubbles.

import { WORLD } from "../core/constants.js";
import { makeRng, range } from "../core/rng.js";
import { TAU } from "./art.js";

/** Build the static furniture of a reef. */
export function makeScene(biome, seed = 7) {
  const rng = makeRng(seed);
  const decor = [];
  const count = biome.decor === "open" ? 6 : 14;
  for (let i = 0; i < count; i += 1) {
    decor.push({
      x: range(rng, -40, WORLD.w + 40),
      scale: range(rng, 0.65, 1.5),
      hue: range(rng, -22, 22),
      phase: rng() * TAU,
      kind: Math.floor(rng() * 3),
      depth: rng() < 0.45 ? 0.55 : 1,
    });
  }
  const far = [];
  for (let i = 0; i < 7; i += 1) {
    far.push({ x: range(rng, -100, WORLD.w + 100), w: range(rng, 140, 420), h: range(rng, 80, 260) });
  }
  const plankton = [];
  for (let i = 0; i < 70; i += 1) {
    plankton.push({
      x: range(rng, 0, WORLD.w), y: range(rng, 0, WORLD.h),
      r: range(rng, 0.8, 2.6), speed: range(rng, 4, 22), phase: rng() * TAU,
    });
  }
  const bubbles = [];
  for (let i = 0; i < 26; i += 1) {
    bubbles.push({
      x: range(rng, 0, WORLD.w), y: range(rng, 0, WORLD.h),
      r: range(rng, 2, 7), speed: range(rng, 22, 60), phase: rng() * TAU,
    });
  }
  const rays = [];
  for (let i = 0; i < 6; i += 1) {
    rays.push({ x: range(rng, -100, WORLD.w), w: range(rng, 60, 190), tilt: range(rng, -0.35, 0.35), phase: rng() * TAU });
  }
  return { decor, far, plankton, bubbles, rays };
}

/** Water gradient, far silhouettes and the sand. */
export function drawWater(ctx, scene, biome, t) {
  const gradient = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  gradient.addColorStop(0, biome.water[0]);
  gradient.addColorStop(1, biome.water[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);

  drawRays(ctx, scene, biome, t);

  // Far hills, barely there.
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = biome.water[1];
  for (const hill of scene.far) {
    ctx.beginPath();
    ctx.moveTo(hill.x - hill.w / 2, WORLD.h);
    ctx.quadraticCurveTo(hill.x, WORLD.h - hill.h, hill.x + hill.w / 2, WORLD.h);
    ctx.fill();
  }
  ctx.restore();

  drawFloor(ctx, biome);
  for (const item of scene.decor) if (item.depth < 1) drawDecor(ctx, item, biome, t, 0.45);
}

/** Decor in front of the fish-free background but behind the shoal. */
export function drawDecorNear(ctx, scene, biome, t) {
  for (const item of scene.decor) if (item.depth >= 1) drawDecor(ctx, item, biome, t, 1);
}

function drawFloor(ctx, biome) {
  const top = WORLD.h - 86;
  const gradient = ctx.createLinearGradient(0, top, 0, WORLD.h);
  gradient.addColorStop(0, `${biome.sand}00`);
  gradient.addColorStop(0.45, biome.sand);
  gradient.addColorStop(1, biome.sand);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(0, WORLD.h);
  ctx.lineTo(0, top + 30);
  for (let x = 0; x <= WORLD.w; x += 80) {
    ctx.quadraticCurveTo(x + 40, top + (x % 160 === 0 ? 6 : 48), x + 80, top + 26);
  }
  ctx.lineTo(WORLD.w, WORLD.h);
  ctx.closePath();
  ctx.fill();
}

function drawRays(ctx, scene, biome, t) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const ray of scene.rays) {
    const sway = Math.sin(t * 0.25 + ray.phase) * 36;
    const alpha = (0.05 + 0.035 * Math.sin(t * 0.6 + ray.phase)) * (biome.light ?? 1);
    const gradient = ctx.createLinearGradient(0, 0, 0, WORLD.h * 0.95);
    gradient.addColorStop(0, `rgba(255,255,255,${alpha * 2.2})`);
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(ray.x + sway, -20);
    ctx.lineTo(ray.x + sway + ray.w, -20);
    ctx.lineTo(ray.x + sway + ray.w * 2.3 + ray.tilt * 400, WORLD.h);
    ctx.lineTo(ray.x + sway + ray.tilt * 400 - 40, WORLD.h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** Plankton and bubbles, drawn over the fish for depth. */
export function drawMotes(ctx, scene, biome, t) {
  ctx.save();
  ctx.fillStyle = biome.plankton ?? "#ffffff";
  ctx.globalAlpha = 0.35;
  for (const mote of scene.plankton) {
    const y = (mote.y - t * mote.speed) % WORLD.h;
    const x = mote.x + Math.sin(t * 0.7 + mote.phase) * 16;
    ctx.beginPath();
    ctx.arc(x, y < 0 ? y + WORLD.h : y, mote.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 1.2;
  for (const bubble of scene.bubbles) {
    const y = WORLD.h - ((t * bubble.speed + bubble.phase * 120) % (WORLD.h + 60));
    const x = bubble.x + Math.sin(t * 1.6 + bubble.phase) * 14;
    ctx.beginPath();
    ctx.arc(x, y, bubble.r, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}

/** Caustics near the surface and a vignette that deepens with the biome. */
export function drawLight(ctx, biome, t) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.16 * (biome.light ?? 1);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    for (let x = 0; x <= WORLD.w; x += 24) {
      const y = 24 + i * 26 + Math.sin(x * 0.012 + t * 1.3 + i) * 10 + Math.sin(x * 0.03 - t) * 4;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  const dark = 1 - (biome.light ?? 1);
  const vignette = ctx.createRadialGradient(WORLD.w / 2, WORLD.h / 2, WORLD.h * 0.28, WORLD.w / 2, WORLD.h / 2, WORLD.h * 0.92);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, `rgba(0,0,0,${0.16 + dark * 0.58})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
}

/* ------------------------------------------------------------------- decor */

function drawDecor(ctx, item, biome, t, depth) {
  ctx.save();
  ctx.translate(item.x, WORLD.h - 62);
  ctx.scale(item.scale * depth, item.scale * depth);
  ctx.globalAlpha = depth < 1 ? 0.45 : 1;
  const sway = Math.sin(t * 0.9 + item.phase) * 0.09;
  switch (biome.decor) {
    case "coral": coral(ctx, item, sway); break;
    case "anemone": anemone(ctx, item, t, sway); break;
    case "kelp": kelp(ctx, item, t); break;
    case "wreck": wreck(ctx, item, sway); break;
    case "ice": ice(ctx, item); break;
    case "abyss": abyssRock(ctx, item, t); break;
    case "volcano": vent(ctx, item, t); break;
    default: openRock(ctx, item); break;
  }
  ctx.restore();
}

function branch(ctx, x, y, angle, len, width, depth, color, tip) {
  if (depth === 0 || len < 5) return;
  const x2 = x + Math.cos(angle) * len;
  const y2 = y + Math.sin(angle) * len;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + Math.cos(angle - 0.3) * len * 0.6, y + Math.sin(angle - 0.3) * len * 0.6, x2, y2);
  ctx.stroke();
  if (depth === 1) {
    ctx.fillStyle = tip;
    ctx.beginPath();
    ctx.arc(x2, y2, width * 0.85, 0, TAU);
    ctx.fill();
    return;
  }
  branch(ctx, x2, y2, angle - 0.52, len * 0.74, width * 0.72, depth - 1, color, tip);
  branch(ctx, x2, y2, angle + 0.46, len * 0.7, width * 0.72, depth - 1, color, tip);
  if (depth > 2) branch(ctx, x2, y2, angle + 0.04, len * 0.6, width * 0.6, depth - 1, color, tip);
}

function coral(ctx, item, sway) {
  const palettes = [["#ff5d8f", "#ffd6e8"], ["#ff9e4f", "#ffe3b0"], ["#43c78d", "#d6ffe6"]];
  const [color, tip] = palettes[item.kind % palettes.length];
  ctx.rotate(sway * 0.3);
  // a soft rock the coral grows out of
  ctx.fillStyle = "rgba(255, 196, 160, 0.5)";
  ctx.beginPath();
  ctx.ellipse(0, 2, 42, 14, 0, Math.PI, TAU);
  ctx.fill();
  branch(ctx, 0, 0, -Math.PI / 2, 52, 16, 4, color, tip);
  branch(ctx, -26, 2, -Math.PI / 2 - 0.3, 32, 11, 3, color, tip);
  // brain coral beside it
  ctx.fillStyle = "#f08ab0";
  ctx.beginPath();
  ctx.ellipse(34, -10, 22, 16, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.lineWidth = 2.5;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.arc(34, -10 + i * 7, 14 - Math.abs(i) * 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
}

function anemone(ctx, item, t, sway) {
  ctx.fillStyle = "#b25eff";
  ctx.beginPath();
  ctx.ellipse(0, -6, 20, 12, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = item.kind === 1 ? "#ffd6e0" : "#ff9ecf";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  for (let i = -5; i <= 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 3.4, -8);
    ctx.quadraticCurveTo(i * 5 + Math.sin(t * 1.6 + i + item.phase) * 9, -34, i * 6.5 + sway * 40, -52);
    ctx.stroke();
  }
}

function kelp(ctx, item, t) {
  ctx.strokeStyle = item.kind === 0 ? "#2d6a4f" : "#40916c";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  const height = 230 + item.kind * 60;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let y = 0; y > -height; y -= 28) {
    ctx.lineTo(Math.sin((y / 46) + t * 0.9 + item.phase) * 20, y);
  }
  ctx.stroke();
  ctx.fillStyle = "#52b788";
  for (let y = -30; y > -height; y -= 48) {
    const x = Math.sin((y / 46) + t * 0.9 + item.phase) * 20;
    ctx.beginPath();
    ctx.ellipse(x + 14, y, 15, 6, -0.5, 0, TAU);
    ctx.fill();
  }
}

function wreck(ctx, item, sway) {
  ctx.fillStyle = "#3b2f2a";
  if (item.kind === 0) {
    ctx.beginPath();
    ctx.moveTo(-90, 0);
    ctx.quadraticCurveTo(-70, -54, 0, -58);
    ctx.quadraticCurveTo(80, -56, 96, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#54423a";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-10, -56);
    ctx.lineTo(-18, -150);
    ctx.stroke();
  } else if (item.kind === 1) {
    ctx.beginPath();
    ctx.ellipse(0, -16, 22, 28, sway, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#6b5a4f";
    ctx.fillRect(-22, -22, 44, 7);
  } else {
    ctx.fillStyle = "#4a5a52";
    ctx.beginPath();
    ctx.moveTo(-40, 0);
    ctx.lineTo(-14, -46);
    ctx.lineTo(24, -38);
    ctx.lineTo(44, 0);
    ctx.closePath();
    ctx.fill();
  }
}

function ice(ctx, item) {
  ctx.fillStyle = "rgba(226,246,255,0.85)";
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(-10, -70 - item.kind * 24);
  ctx.lineTo(12, -30);
  ctx.lineTo(38, -62);
  ctx.lineTo(48, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.moveTo(-10, -70 - item.kind * 24);
  ctx.lineTo(-2, -24);
  ctx.lineTo(-18, -20);
  ctx.closePath();
  ctx.fill();
}

function abyssRock(ctx, item, t) {
  ctx.fillStyle = "#101a2c";
  ctx.beginPath();
  ctx.moveTo(-52, 0);
  ctx.lineTo(-24, -54 - item.kind * 20);
  ctx.lineTo(18, -34);
  ctx.lineTo(54, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(123, 241, 255, ${0.55 + Math.sin(t * 2 + item.phase) * 0.35})`;
  for (let i = 0; i < 4; i += 1) {
    ctx.beginPath();
    ctx.arc(-30 + i * 20, -14 - (i % 2) * 18, 3.2, 0, TAU);
    ctx.fill();
  }
}

function vent(ctx, item, t) {
  ctx.fillStyle = "#2b1216";
  ctx.beginPath();
  ctx.moveTo(-46, 0);
  ctx.lineTo(-14, -56 - item.kind * 18);
  ctx.lineTo(16, -52);
  ctx.lineTo(48, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(255, 138, 60, ${0.5 + Math.sin(t * 3 + item.phase) * 0.3})`;
  ctx.beginPath();
  ctx.ellipse(0, -50, 13, 6, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 0.45;
  for (let i = 0; i < 4; i += 1) {
    const y = -60 - ((t * 48 + i * 60 + item.phase * 30) % 220);
    ctx.beginPath();
    ctx.arc(Math.sin(y * 0.04) * 12, y, 4 + i, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function openRock(ctx, item) {
  ctx.fillStyle = "rgba(10,36,70,0.75)";
  ctx.beginPath();
  ctx.ellipse(0, 6, 70 + item.kind * 20, 26, 0, Math.PI, TAU);
  ctx.fill();
}
