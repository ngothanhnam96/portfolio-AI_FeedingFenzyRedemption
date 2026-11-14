// Every fish, bubble and treat in the game is drawn from code — no sprite
// sheets, nothing to download. Each species is built from the same parts
// (body, tail, fins, eye) so they feel like one shoal, and the shape, colours
// and stripes in species.js are what tell them apart.

const TAU = Math.PI * 2;

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const to = amount < 0 ? 0 : 255;
  const k = Math.abs(amount);
  const mix = (c) => Math.round(c + (to - c) * k);
  return `rgb(${mix((n >> 16) & 255)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

function bodyGradient(ctx, size, species) {
  const gradient = ctx.createLinearGradient(0, -size, 0, size);
  gradient.addColorStop(0, shade(species.body, 0.35));
  gradient.addColorStop(0.45, species.body);
  gradient.addColorStop(1, species.belly);
  return gradient;
}

/** The body outline, centred on 0,0 and facing right. */
function bodyPath(ctx, shape, size, puff = 0) {
  ctx.beginPath();
  switch (shape) {
    case "long":
      ctx.ellipse(0, 0, size * 1.55, size * 0.62, 0, 0, TAU);
      break;
    case "flat":
      ctx.moveTo(size * 1.05, 0);
      ctx.quadraticCurveTo(size * 0.35, -size * 1.25, -size * 0.55, -size * 0.75);
      ctx.quadraticCurveTo(-size * 1.0, 0, -size * 0.55, size * 0.75);
      ctx.quadraticCurveTo(size * 0.35, size * 1.25, size * 1.05, 0);
      break;
    case "ball":
      ctx.arc(0, 0, size * (0.92 + puff * 0.42), 0, TAU);
      break;
    case "shark":
      ctx.moveTo(size * 1.7, size * 0.05);
      ctx.quadraticCurveTo(size * 0.7, -size * 0.95, -size * 0.5, -size * 0.6);
      ctx.quadraticCurveTo(-size * 1.3, -size * 0.3, -size * 1.35, 0);
      ctx.quadraticCurveTo(-size * 1.2, size * 0.5, -size * 0.4, size * 0.7);
      ctx.quadraticCurveTo(size * 0.7, size * 0.85, size * 1.7, size * 0.05);
      break;
    default:
      ctx.ellipse(0, 0, size * 1.2, size * 0.88, 0, 0, TAU);
  }
  ctx.closePath();
}

function drawTail(ctx, species, size, wag) {
  const back = species.shape === "long" ? -size * 1.45 : species.shape === "shark" ? -size * 1.25 : -size * 1.1;
  ctx.save();
  ctx.translate(back, 0);
  ctx.rotate(wag);
  ctx.fillStyle = species.fin;
  ctx.beginPath();
  if (species.shape === "shark") {
    ctx.moveTo(size * 0.1, 0);
    ctx.lineTo(-size * 0.8, -size * 1.05);
    ctx.lineTo(-size * 0.45, 0);
    ctx.lineTo(-size * 0.8, size * 0.75);
  } else {
    ctx.moveTo(size * 0.1, 0);
    ctx.lineTo(-size * 0.85, -size * 0.8);
    ctx.quadraticCurveTo(-size * 0.5, 0, -size * 0.85, size * 0.8);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFins(ctx, species, size, wag) {
  ctx.fillStyle = species.fin;
  // dorsal
  ctx.beginPath();
  if (species.shape === "shark") {
    ctx.moveTo(size * 0.3, -size * 0.72);
    ctx.lineTo(size * 0.05, -size * 1.5);
    ctx.lineTo(-size * 0.35, -size * 0.55);
  } else {
    ctx.moveTo(size * 0.35, -size * 0.6);
    ctx.quadraticCurveTo(-size * 0.1, -size * 1.15 - size * 0.1 * Math.sin(wag * 2), -size * 0.55, -size * 0.45);
  }
  ctx.closePath();
  ctx.fill();
  // pectoral
  ctx.save();
  ctx.translate(size * 0.15, size * 0.25);
  ctx.rotate(wag * 0.6 + 0.25);
  ctx.beginPath();
  ctx.ellipse(0, size * 0.25, size * 0.42, size * 0.2, 0.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawStripes(ctx, species, size) {
  if (!species.stripes?.length) return;
  ctx.save();
  bodyPath(ctx, species.shape, size);
  ctx.clip();
  ctx.globalAlpha = 0.85;
  species.stripes.forEach((color, i) => {
    ctx.fillStyle = color;
    const x = size * (0.55 - i * 0.55);
    ctx.beginPath();
    ctx.ellipse(x, 0, size * 0.17, size * 1.4, 0.16, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - size * 0.75, 0, size * 0.13, size * 1.3, 0.16, 0, TAU);
    ctx.fill();
  });
  ctx.restore();
}

function drawEye(ctx, size, look = 0, angry = false) {
  const x = size * 0.62;
  const y = -size * 0.2;
  const r = Math.max(1.6, size * 0.2);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#15202b";
  ctx.beginPath();
  ctx.arc(x + r * 0.28 + look * r * 0.2, y, r * 0.55, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath();
  ctx.arc(x + r * 0.05, y - r * 0.38, r * 0.22, 0, TAU);
  ctx.fill();
  if (angry) {
    ctx.strokeStyle = "#1b2430";
    ctx.lineWidth = Math.max(1, size * 0.09);
    ctx.beginPath();
    ctx.moveTo(x - r * 1.1, y - r * 1.25);
    ctx.lineTo(x + r * 0.9, y - r * 0.5);
    ctx.stroke();
  }
}

function drawJelly(ctx, species, size, t, phase) {
  const squeeze = 1 + Math.sin(t * 2.4 + phase) * 0.12;
  ctx.globalAlpha = 0.92;
  const gradient = ctx.createLinearGradient(0, -size, 0, size);
  gradient.addColorStop(0, shade(species.body, 0.4));
  gradient.addColorStop(1, species.fin);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.1, size * 0.95 / squeeze, size * 0.8 * squeeze, 0, Math.PI, TAU);
  ctx.quadraticCurveTo(0, size * 0.4, -size * 0.95 / squeeze, -size * 0.1);
  ctx.fill();
  ctx.strokeStyle = species.belly;
  ctx.lineWidth = Math.max(1.2, size * 0.1);
  ctx.lineCap = "round";
  for (let i = -2; i <= 2; i += 1) {
    const x = (i / 2.4) * size * 0.75;
    ctx.beginPath();
    ctx.moveTo(x, size * 0.2);
    ctx.quadraticCurveTo(
      x + Math.sin(t * 3 + i + phase) * size * 0.35, size * 0.9,
      x + Math.sin(t * 2.2 + i * 1.7 + phase) * size * 0.5, size * 1.6,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.ellipse(-size * 0.3, -size * 0.45, size * 0.26, size * 0.14, -0.4, 0, TAU);
  ctx.fill();
}

function drawSpikes(ctx, size, puff) {
  if (puff < 0.1) return;
  ctx.fillStyle = "#4f772d";
  const r = size * (0.92 + puff * 0.42);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.12) * r, Math.sin(a - 0.12) * r);
    ctx.lineTo(Math.cos(a) * (r + size * 0.42 * puff), Math.sin(a) * (r + size * 0.42 * puff));
    ctx.lineTo(Math.cos(a + 0.12) * r, Math.sin(a + 0.12) * r);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * Draw one fish.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} fish  {x, y, size, face, phase, puff, vx, vy, boss}
 * @param {object} species an entry of SPECIES
 * @param {number} t seconds
 * @param {object} [opts] {aura: "food"|"danger"|null, alpha}
 */
export function drawFish(ctx, fish, species, t, opts = {}) {
  const size = fish.size;
  const speed = Math.hypot(fish.vx ?? 0, fish.vy ?? 0);
  const wag = Math.sin(t * (6 + Math.min(speed, 260) * 0.03) + (fish.phase ?? 0)) * 0.42;
  const tilt = Math.atan2(fish.vy ?? 0, Math.abs(fish.vx ?? 1)) * 0.45;

  ctx.save();
  ctx.translate(fish.x, fish.y);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;

  if (opts.aura) {
    const glow = ctx.createRadialGradient(0, 0, size * 0.6, 0, 0, size * 2.3);
    const color = opts.aura === "food" ? "255,220,120" : "255,70,90";
    glow.addColorStop(0, `rgba(${color},0.26)`);
    glow.addColorStop(1, `rgba(${color},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, size * 2.3, 0, TAU);
    ctx.fill();
  }

  ctx.scale(fish.face >= 0 ? 1 : -1, 1);
  ctx.rotate(fish.face >= 0 ? tilt : -tilt);

  if (species.glow) {
    ctx.shadowColor = species.body;
    ctx.shadowBlur = size * 1.1;
  }

  if (species.behaviour === "jelly") {
    drawJelly(ctx, species, size, t, fish.phase ?? 0);
    ctx.restore();
    return;
  }

  drawTail(ctx, species, size, wag);
  drawFins(ctx, species, size, wag);
  if (species.shape === "ball") drawSpikes(ctx, size, fish.puff ?? 0);

  bodyPath(ctx, species.shape, size, fish.puff ?? 0);
  ctx.fillStyle = bodyGradient(ctx, size, species);
  ctx.fill();
  ctx.shadowBlur = 0;
  drawStripes(ctx, species, size);
  bodyPath(ctx, species.shape, size, fish.puff ?? 0);
  ctx.strokeStyle = shade(species.body, -0.35);
  ctx.lineWidth = Math.max(1, size * 0.07);
  ctx.stroke();

  if (species.shape === "shark") {
    ctx.fillStyle = "rgba(20,30,40,0.85)";
    ctx.beginPath();
    ctx.moveTo(size * 1.68, size * 0.08);
    ctx.quadraticCurveTo(size * 0.9, size * 0.5, size * 0.25, size * 0.42);
    ctx.lineTo(size * 0.35, size * 0.6);
    ctx.quadraticCurveTo(size * 1.0, size * 0.75, size * 1.68, size * 0.08);
    ctx.fill();
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 5; i += 1) {
      const x = size * (1.5 - i * 0.26);
      ctx.beginPath();
      ctx.moveTo(x, size * 0.3);
      ctx.lineTo(x - size * 0.09, size * 0.48);
      ctx.lineTo(x + size * 0.09, size * 0.48);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = shade(species.body, -0.45);
    ctx.lineWidth = Math.max(1, size * 0.07);
    ctx.beginPath();
    ctx.arc(size * 1.0, size * 0.1, size * 0.18, -0.6, 1.0);
    ctx.stroke();
  }

  drawEye(ctx, size, 1, species.behaviour === "hunt" || species.behaviour === "boss");
  ctx.restore();
}

/**
 * The player's fish: a bright reef fish with a mouth that opens when it bites,
 * a shield bubble, a dash trail and a rainbow shimmer while frenzied.
 */
export function drawPlayer(ctx, player, t, { frenzy = 0, hurt = false } = {}) {
  const size = player.size;
  const speed = Math.hypot(player.vx, player.vy);
  const wag = Math.sin(t * (7 + Math.min(speed, 320) * 0.035)) * 0.5;
  const tilt = Math.atan2(player.vy, Math.abs(player.vx) + 40) * 0.5;
  const open = player.bite > 0 ? 1 : Math.max(0, Math.sin(t * 3) * 0.2);

  ctx.save();
  ctx.translate(player.x, player.y);

  if (frenzy > 0) {
    const glow = ctx.createRadialGradient(0, 0, size * 0.4, 0, 0, size * 2.6);
    const hue = (t * 260) % 360;
    glow.addColorStop(0, `hsla(${hue}, 100%, 70%, 0.55)`);
    glow.addColorStop(1, `hsla(${(hue + 60) % 360}, 100%, 60%, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, size * 2.6, 0, TAU);
    ctx.fill();
  }

  // A soft halo: in a busy reef you must be able to find your own fish at a glance.
  const halo = ctx.createRadialGradient(0, 0, size * 0.9, 0, 0, size * 2.1);
  halo.addColorStop(0, "rgba(255, 246, 214, 0.34)");
  halo.addColorStop(1, "rgba(255, 246, 214, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, size * 2.1, 0, TAU);
  ctx.fill();

  if (player.invuln > 0 && !hurt) ctx.globalAlpha = 0.55 + Math.sin(t * 28) * 0.35;

  ctx.scale(player.face >= 0 ? 1 : -1, 1);
  ctx.rotate(player.face >= 0 ? tilt : -tilt);

  const body = hurt ? "#ff6b6b" : "#ff8c2b";
  const belly = hurt ? "#ffd5d5" : "#ffe0a3";

  // tail
  ctx.save();
  ctx.translate(-size * 1.05, 0);
  ctx.rotate(wag);
  ctx.fillStyle = "#ffb703";
  ctx.beginPath();
  ctx.moveTo(size * 0.12, 0);
  ctx.lineTo(-size * 0.95, -size * 0.92);
  ctx.quadraticCurveTo(-size * 0.5, 0, -size * 0.95, size * 0.92);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#ffb703";
  ctx.beginPath();
  ctx.moveTo(size * 0.3, -size * 0.62);
  ctx.quadraticCurveTo(-size * 0.15, -size * 1.25, -size * 0.6, -size * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(size * 0.1, size * 0.3);
  ctx.rotate(wag * 0.7 + 0.3);
  ctx.beginPath();
  ctx.ellipse(0, size * 0.22, size * 0.45, size * 0.22, 0.5, 0, TAU);
  ctx.fill();
  ctx.restore();

  const gradient = ctx.createLinearGradient(0, -size, 0, size);
  gradient.addColorStop(0, "#ffd166");
  gradient.addColorStop(0.45, body);
  gradient.addColorStop(1, belly);
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 1.22, size * 0.9, 0, 0, TAU);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = "#c2410c";
  ctx.lineWidth = Math.max(1.2, size * 0.08);
  ctx.stroke();

  // cheek stripe
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 1.22, size * 0.9, 0, 0, TAU);
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath();
  ctx.ellipse(size * 0.2, 0, size * 0.16, size * 1.3, 0.2, 0, TAU);
  ctx.fill();
  ctx.restore();

  // mouth
  ctx.fillStyle = "#7c2d12";
  ctx.beginPath();
  ctx.moveTo(size * 1.22, size * 0.02);
  ctx.quadraticCurveTo(size * 0.82, size * (0.1 + open * 0.42), size * 0.78, size * (0.05 + open * 0.5));
  ctx.quadraticCurveTo(size * 0.95, size * 0.02, size * 1.22, size * 0.02);
  ctx.fill();

  drawEye(ctx, size, 1, false);
  ctx.restore();

  if (player.shield > 0) {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.strokeStyle = `rgba(150, 230, 255, ${0.55 + Math.sin(t * 5) * 0.2})`;
    ctx.lineWidth = Math.max(2, size * 0.12);
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.6, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = "rgba(180, 240, 255, 0.12)";
    ctx.fill();
    ctx.restore();
  }
}

const PICKUP_ART = {
  shield: { color: "#7ae1ff", ink: "#0a4f6b" },
  dash: { color: "#b5ff7a", ink: "#2f6b12" },
  pearl: { color: "#ffd8f3", ink: "#8a3f74" },
  feast: { color: "#ffb03b", ink: "#8a4a00" },
};

/** The little emblem inside a treat bubble, drawn as a path so no font is needed. */
function emblem(ctx, kind, r) {
  ctx.beginPath();
  switch (kind) {
    case "shield":
      ctx.moveTo(0, -r * 0.62);
      ctx.lineTo(r * 0.46, -r * 0.34);
      ctx.quadraticCurveTo(r * 0.46, r * 0.42, 0, r * 0.66);
      ctx.quadraticCurveTo(-r * 0.46, r * 0.42, -r * 0.46, -r * 0.34);
      ctx.closePath();
      break;
    case "dash":
      ctx.moveTo(r * 0.18, -r * 0.66);
      ctx.lineTo(-r * 0.42, r * 0.1);
      ctx.lineTo(-r * 0.04, r * 0.1);
      ctx.lineTo(-r * 0.2, r * 0.68);
      ctx.lineTo(r * 0.44, -r * 0.14);
      ctx.lineTo(r * 0.04, -r * 0.14);
      ctx.closePath();
      break;
    case "feast": {
      for (let i = 0; i < 10; i += 1) {
        const a = -Math.PI / 2 + (i / 10) * TAU;
        const d = i % 2 === 0 ? r * 0.66 : r * 0.28;
        const x = Math.cos(a) * d;
        const y = Math.sin(a) * d;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      break;
    }
    default:
      ctx.arc(0, 0, r * 0.46, 0, TAU);
  }
  ctx.fill();
}

/** Treats drift up through the water inside a soap-bubble. */
export function drawPickup(ctx, item, t) {
  const art = PICKUP_ART[item.kind] ?? PICKUP_ART.pearl;
  const r = 20 + Math.sin(t * 3 + item.phase) * 1.5;
  const fade = Math.min(1, item.life / 1.5);
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(item.x, item.y);
  const bubble = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r);
  bubble.addColorStop(0, "rgba(255,255,255,0.85)");
  bubble.addColorStop(0.5, `${art.color}66`);
  bubble.addColorStop(1, `${art.color}22`);
  ctx.fillStyle = bubble;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = art.ink;
  emblem(ctx, item.kind, r);
  if (item.kind === "pearl") {
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.arc(-r * 0.16, -r * 0.18, r * 0.14, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export { shade, TAU };
