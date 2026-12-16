// Every fish, bubble and treat in the game is drawn from code — no sprite
// sheets, nothing to download. Each species is built from the same parts, so
// they read as one shoal, and the profile, colours and stripes in species.js
// are what tell them apart.
//
// The fish are put together the way a real one is, because that is what the
// eye reads as "fish" rather than "coloured oval":
//
//   * a fusiform body — deepest at the shoulder, just behind the head, then
//     tapering to a thin caudal peduncle where the tail attaches;
//   * fins that are translucent membranes stretched over bony rays, not flat
//     opaque triangles;
//   * countershading — dark back, bright flank, pale belly — plus a specular
//     sheen along the upper flank;
//   * a gill cover, a lateral line and rows of scales.
//
// Detail is gated on size: a 9 px guppy skips scales and rays, a 110 px shark
// gets all of it. Thirty fish share the reef at most, so the cost stays flat.

const TAU = Math.PI * 2;

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const to = amount < 0 ? 0 : 255;
  const k = Math.abs(amount);
  const mix = (c) => Math.round(c + (to - c) * k);
  return `rgb(${mix((n >> 16) & 255)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

/** The same colour, translucent — fin membranes let the water through. */
function rgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** A point on a quadratic curve, so fin rays can be hung off the fin's own edge. */
function qpoint(p0, p1, p2, t) {
  const u = 1 - t;
  return [
    u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0],
    u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1],
  ];
}

// ------------------------------------------------------------------ anatomy

// L/D are the half length and half depth in body units; `ped` is the depth of
// the caudal peduncle (the narrow waist in front of the tail); `shoulder` is
// how far back the body is deepest, and `snout` how drawn-out the head is.
const PROFILE = {
  round: { L: 1.20, D: 0.88, ped: 0.17, shoulder: 0.30, snout: 0.60, belly: 1.00 },
  long:  { L: 1.55, D: 0.62, ped: 0.13, shoulder: 0.24, snout: 0.74, belly: 0.94 },
  flat:  { L: 1.05, D: 1.02, ped: 0.13, shoulder: 0.36, snout: 0.44, belly: 1.04 },
  ball:  { L: 1.00, D: 1.00, ped: 0.30, shoulder: 0.40, snout: 0.60, belly: 1.00 },
  shark: { L: 1.70, D: 0.84, ped: 0.15, shoulder: 0.30, snout: 0.80, belly: 0.86 },
  orca:  { L: 1.62, D: 0.98, ped: 0.17, shoulder: 0.34, snout: 0.62, belly: 0.90 }, // blunt head, deep chest
};

// Fin sizes as a fraction of the body's half depth, and the cut of the tail.
// Fast open-water fish (long) get a deeply forked tail; reef fish a rounded
// one; the angelfish (flat) trades tail for towering dorsal and anal fins.
const FINS = {
  round: { dorsal: 0.44, anal: 0.32, pect: 0.48, tail: { span: 0.82, spread: 0.76, notch: 0.86 } },
  long:  { dorsal: 0.46, anal: 0.36, pect: 0.40, tail: { span: 0.98, spread: 1.00, notch: 0.42 } },
  flat:  { dorsal: 0.52, anal: 0.44, pect: 0.42, tail: { span: 0.64, spread: 0.72, notch: 0.90 } },
  ball:  { dorsal: 0.30, anal: 0.26, pect: 0.42, tail: { span: 0.56, spread: 0.54, notch: 0.92 } },
  shark: { dorsal: 0.72, anal: 0.32, pect: 0.74, tail: { span: 0.88, spread: 0.92, notch: 0.50 } },
  orca:  { dorsal: 1.15, anal: 0.28, pect: 0.95, tail: { span: 0.80, spread: 0.96, notch: 0.62 } },
};
const isShark = (shape) => shape === "shark" || shape === "orca";

function profileOf(shape) { return PROFILE[shape] ?? PROFILE.round; }
function finsOf(shape) { return FINS[shape] ?? FINS.round; }

/** The body outline, centred on 0,0 and facing right. */
function bodyPath(ctx, shape, size, puff = 0) {
  if (shape === "ball") {
    ctx.beginPath();
    ctx.arc(0, 0, size * (0.92 + puff * 0.42), 0, TAU);
    ctx.closePath();
    return;
  }
  const p = profileOf(shape);
  const L = size * p.L;
  const D = size * p.D;
  const ped = size * p.ped;
  const B = D * p.belly;
  const sx = L * p.snout;             // where the snout blends into the head
  const shx = L - 2 * L * p.shoulder; // the deepest point of the back
  ctx.beginPath();
  ctx.moveTo(L, -D * 0.04);                                                     // snout tip
  ctx.bezierCurveTo(sx, -D * 0.76, shx + L * 0.22, -D, shx, -D);                // over the head to the shoulder
  ctx.bezierCurveTo(-L * 0.45, -D * 0.92, -L * 0.72, -ped * 1.9, -L, -ped);     // back, narrowing to the peduncle
  ctx.lineTo(-L, ped);                                                          // the peduncle itself
  ctx.bezierCurveTo(-L * 0.72, ped * 1.9, -L * 0.45, B * 0.90, shx, B);         // belly, forward
  ctx.bezierCurveTo(shx + L * 0.22, B, sx, D * 0.70, L, -D * 0.04);             // under the jaw
  ctx.closePath();
}

/**
 * Countershading: fish are dark on top and pale underneath so they vanish
 * against both the deep and the sky. The bright band at 0.52 is the flank
 * catching the light from above.
 */
function bodyGradient(ctx, size, species) {
  const D = size * profileOf(species.shape).D;
  const gradient = ctx.createLinearGradient(0, -D, 0, D);
  gradient.addColorStop(0, shade(species.body, -0.42));
  gradient.addColorStop(0.26, species.body);
  gradient.addColorStop(0.52, shade(species.body, 0.26));
  gradient.addColorStop(0.78, species.belly);
  gradient.addColorStop(1, shade(species.belly, 0.24));
  return gradient;
}

/** Thin bony rays fanning out from a fin's base to its edge. */
function finRays(ctx, base, tips, color, width) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const tip of tips) {
    ctx.moveTo(base[0], base[1]);
    ctx.lineTo(tip[0], tip[1]);
  }
  ctx.stroke();
}

/**
 * One fin: a membrane swept from base0 out over `peak` and back to base1,
 * with rays if the fish is big enough on screen for them to read.
 */
function fin(ctx, species, size, base0, peak, base1, rays) {
  ctx.fillStyle = rgba(species.fin, 0.74);
  ctx.beginPath();
  ctx.moveTo(base0[0], base0[1]);
  ctx.quadraticCurveTo(peak[0], peak[1], base1[0], base1[1]);
  ctx.closePath();
  ctx.fill();
  if (!rays || size < 11) return;
  const root = [(base0[0] + base1[0]) / 2, (base0[1] + base1[1]) / 2];
  const tips = [];
  for (let i = 1; i <= 4; i += 1) tips.push(qpoint(base0, peak, base1, i / 5));
  finRays(ctx, root, tips, rgba(species.fin, 0.5), Math.max(0.5, size * 0.022));
}

/**
 * The caudal fin. It hinges on the peduncle and sweeps with the wag, and it is
 * forked to the degree the species needs: `notch` pulls the trailing edge back
 * towards the base, which is what makes a tuna's tail look like a tuna's.
 */
function drawTail(ctx, species, size, wag) {
  const p = profileOf(species.shape);
  const cut = finsOf(species.shape).tail;
  const span = size * p.L * cut.span * 0.62;
  const spread = size * p.D * cut.spread * 1.15;
  // A shark's tail is heterocercal: the upper lobe is markedly the longer one.
  const upper = species.shape === "shark" ? spread * 1.22 : spread; // an orca's flukes are level

  ctx.save();
  ctx.translate(-size * p.L, 0);
  ctx.rotate(wag);
  const base = [size * 0.06, 0];
  const topTip = [-span, -upper];
  const botTip = [-span, spread];
  const notch = [-span * cut.notch, 0];

  ctx.fillStyle = rgba(species.fin, 0.86);
  ctx.beginPath();
  ctx.moveTo(base[0], base[1]);
  ctx.quadraticCurveTo(-span * 0.42, -upper * 0.86, topTip[0], topTip[1]);
  ctx.quadraticCurveTo(notch[0], notch[1], botTip[0], botTip[1]);
  ctx.quadraticCurveTo(-span * 0.42, spread * 0.86, base[0], base[1]);
  ctx.closePath();
  ctx.fill();

  if (size >= 10) {
    const tips = [];
    for (let i = 1; i <= 3; i += 1) tips.push(qpoint(base, [-span * 0.42, -upper * 0.86], topTip, i / 4));
    for (let i = 1; i <= 3; i += 1) tips.push(qpoint(base, [-span * 0.42, spread * 0.86], botTip, i / 4));
    tips.push(topTip, botTip);
    finRays(ctx, base, tips, rgba(species.fin, 0.55), Math.max(0.5, size * 0.024));
  }
  ctx.restore();
}

/** Dorsal, anal, pelvic and pectoral — the set a real fish carries. */
function drawFins(ctx, species, size, wag) {
  const p = profileOf(species.shape);
  const f = finsOf(species.shape);
  const L = size * p.L;
  const D = size * p.D;
  const B = D * p.belly;
  const sway = Math.sin(wag * 2) * size * 0.06;

  if (isShark(species.shape)) {
    // The one unmistakable silhouette: a tall, raked, solid dorsal.
    ctx.fillStyle = species.fin;
    ctx.beginPath();
    ctx.moveTo(L * 0.26, -D * 0.80);
    ctx.quadraticCurveTo(L * 0.04, -D * (0.80 + f.dorsal) - size * 0.3, -L * 0.20, -D * 0.62);
    ctx.closePath();
    ctx.fill();
    // Second dorsal and anal, far back, as on a real shark.
    ctx.fillStyle = rgba(species.fin, 0.9);
    ctx.beginPath();
    ctx.moveTo(-L * 0.62, -D * 0.34);
    ctx.quadraticCurveTo(-L * 0.74, -D * 0.72, -L * 0.84, -D * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-L * 0.58, B * 0.34);
    ctx.quadraticCurveTo(-L * 0.72, B * 0.74, -L * 0.82, B * 0.26);
    ctx.closePath();
    ctx.fill();
  } else {
    // Dorsal, riding the back and rippling a little with the swim.
    fin(ctx, species, size,
      [L * 0.34, -D * 0.84],
      [-L * 0.08, -D * (1 + f.dorsal) - sway],
      [-L * 0.52, -D * 0.52], true);
    // Anal fin, the dorsal's partner underneath.
    fin(ctx, species, size,
      [-L * 0.10, B * 0.86],
      [-L * 0.42, B * (1 + f.anal) + sway * 0.6],
      [-L * 0.64, B * 0.44], true);
    // Pelvic pair, low on the belly behind the gills.
    fin(ctx, species, size,
      [L * 0.20, B * 0.74],
      [L * 0.02, B * (1 + f.anal * 0.7)],
      [-L * 0.14, B * 0.70], false);
  }

  // Pectoral, on the near flank: it sculls, so it swings with the wag.
  ctx.save();
  ctx.translate(L * 0.22, D * 0.18);
  ctx.rotate(wag * 0.55 + 0.3);
  const reach = size * f.pect;
  ctx.fillStyle = rgba(species.fin, 0.66);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-reach * 0.5, reach * 1.25, -reach * 1.15, reach * 0.55);
  ctx.quadraticCurveTo(-reach * 0.45, reach * 0.3, 0, 0);
  ctx.closePath();
  ctx.fill();
  if (size >= 11) {
    const tips = [];
    for (let i = 1; i <= 3; i += 1) {
      tips.push(qpoint([0, 0], [-reach * 0.5, reach * 1.25], [-reach * 1.15, reach * 0.55], i / 4));
    }
    finRays(ctx, [0, 0], tips, rgba(species.fin, 0.45), Math.max(0.5, size * 0.02));
  }
  ctx.restore();
}

/**
 * Scale rows. Each scale shows only its rear rim, so a single stroked path of
 * small backward-bulging arcs reads as a scaled flank for the cost of one
 * stroke. Too small to see below ~16 px, so it is skipped there.
 */
function drawScales(ctx, species, size, puff) {
  if (size < 16 || species.shape === "ball") return;
  const p = profileOf(species.shape);
  const r = size * 0.21;
  ctx.save();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.11)";
  ctx.lineWidth = Math.max(0.5, size * 0.016);
  ctx.beginPath();
  const rows = Math.ceil((size * p.D * 1.2) / (r * 0.74));
  const cols = Math.ceil((size * p.L * 2) / r);
  for (let row = -rows; row <= rows; row += 1) {
    const y = row * r * 0.74;
    const offset = (row & 1) ? r * 0.5 : 0;
    for (let col = -cols; col <= cols; col += 1) {
      const x = col * r + offset;
      const a0 = Math.PI * 0.62;
      const a1 = Math.PI * 1.38;
      ctx.moveTo(x + Math.cos(a0) * r * 0.52, y + Math.sin(a0) * r * 0.52);
      ctx.arc(x, y, r * 0.52, a0, a1, false);
    }
  }
  ctx.stroke();
  ctx.restore();
}

/** A soft light around the bioluminescent fish. */
function drawGlow(ctx, color, size) {
  const halo = ctx.createRadialGradient(0, 0, size * 0.5, 0, 0, size * 2);
  halo.addColorStop(0, rgba(color, 0.4));
  halo.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, size * 2, 0, TAU);
  ctx.fill();
}

/** Stripes and scales run past the edge, so they share one clip to the body. */
function drawPattern(ctx, species, size, puff) {
  const striped = species.stripes?.length;
  const scaled = size >= 16 && species.shape !== "ball";
  if (!striped && !scaled) return;
  ctx.save();
  bodyPath(ctx, species.shape, size, puff);
  ctx.clip();
  drawStripes(ctx, species, size, puff);
  drawScales(ctx, species, size, puff);
  ctx.restore();
}

/** Vertical banding, leaning back the way a clownfish's bands do. */
function drawStripes(ctx, species, size, puff) {
  if (!species.stripes?.length) return;
  const p = profileOf(species.shape);
  const D = size * p.D;
  ctx.save();
  ctx.globalAlpha = 0.88;
  species.stripes.forEach((color, i) => {
    ctx.fillStyle = color;
    const w = size * 0.19;
    const lean = size * 0.15;
    for (const cx of [size * (0.62 - i * 0.62), size * (-0.18 - i * 0.62)]) {
      ctx.beginPath();
      ctx.moveTo(cx + lean, -D * 1.4);
      ctx.quadraticCurveTo(cx - w * 0.2, 0, cx - lean, D * 1.4);
      ctx.lineTo(cx - lean + w, D * 1.4);
      ctx.quadraticCurveTo(cx + w * 0.85, 0, cx + lean + w, -D * 1.4);
      ctx.closePath();
      ctx.fill();
    }
  });
  ctx.restore();
}

/**
 * The sheen along the upper flank, where the light from the surface skims the
 * curve of the back. It is what makes a fish look wet.
 */
function drawSheen(ctx, species, size, puff) {
  const p = profileOf(species.shape);
  const L = size * p.L;
  const D = size * p.D;
  ctx.save();
  const sheen = ctx.createLinearGradient(0, -D, 0, D * 0.2);
  sheen.addColorStop(0, "rgba(255, 255, 255, 0.30)");
  sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.ellipse(L * 0.12, -D * 0.52, L * 0.62, D * 0.34, -0.06, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The gill cover behind the head, and the faint lateral line down the flank. */
function drawGillAndLine(ctx, species, size, puff) {
  const p = profileOf(species.shape);
  const L = size * p.L;
  const D = size * p.D;
  ctx.save();

  // Operculum: one clean curve from the top of the head to under the jaw.
  ctx.strokeStyle = shade(species.body, -0.5);
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = Math.max(0.8, size * 0.045);
  ctx.beginPath();
  ctx.moveTo(L * 0.50, -D * 0.74);
  ctx.quadraticCurveTo(L * 0.30, 0, L * 0.52, D * 0.70);
  ctx.stroke();

  if (size >= 14) {
    // Lateral line: the row of sense organs every fish wears, bowing over the
    // pectoral and running straight back to the tail.
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = Math.max(0.6, size * 0.022);
    ctx.beginPath();
    ctx.moveTo(L * 0.44, -D * 0.12);
    ctx.quadraticCurveTo(0, -D * 0.30, -L * 0.94, -D * 0.06);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEye(ctx, size, look = 0, angry = false, iris = "#d9a13b") {
  const x = size * 0.66;
  const y = -size * 0.24;
  const r = Math.max(1.4, size * 0.17);
  // A real fish eye is mostly pupil, ringed by a thin metallic iris — not the
  // big white cartoon sclera.
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#0b1016";
  ctx.beginPath();
  ctx.arc(x + look * r * 0.14, y, r * 0.68, 0, TAU);
  ctx.fill();
  // One small, sharp catchlight: wet, convex, lit from above.
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.beginPath();
  ctx.arc(x + r * 0.3, y - r * 0.38, Math.max(0.5, r * 0.2), 0, TAU);
  ctx.fill();
  if (angry) {
    ctx.strokeStyle = "#1b2430";
    ctx.lineWidth = Math.max(1, size * 0.09);
    ctx.beginPath();
    ctx.moveTo(x - r * 1.3, y - r * 1.5);
    ctx.lineTo(x + r * 1.1, y - r * 0.6);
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

/** A puffer's spines: short cones, lit on the side the light comes from. */
function drawSpikes(ctx, size, puff) {
  if (puff < 0.1) return;
  const r = size * (0.92 + puff * 0.42);
  const len = size * 0.42 * puff;
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * TAU;
    ctx.fillStyle = Math.sin(a) < 0 ? "#5f8f35" : "#44662a";
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.1) * r, Math.sin(a - 0.1) * r);
    ctx.lineTo(Math.cos(a) * (r + len), Math.sin(a) * (r + len));
    ctx.lineTo(Math.cos(a + 0.1) * r, Math.sin(a + 0.1) * r);
    ctx.closePath();
    ctx.fill();
  }
}

/**
 * The killer whale's livery: a white patch behind and above the eye, a grey saddle behind the
 * dorsal fin, and a white throat that sweeps up the flank in a pointed lobe. Clipped to the body
 * so it follows the outline.
 */
function drawOrcaMarks(ctx, species, size, puff) {
  const p = profileOf(species.shape);
  const L = size * p.L;
  const D = size * p.D;
  ctx.save();
  bodyPath(ctx, species.shape, size, puff);
  ctx.clip();
  // throat and belly: white up to a lobe on the flank
  ctx.fillStyle = "#f6f9fc";
  ctx.beginPath();
  ctx.moveTo(L * 1.05, D * 0.06);
  ctx.quadraticCurveTo(L * 0.62, D * 0.16, L * 0.30, D * 0.02);
  ctx.quadraticCurveTo(-L * 0.02, D * 0.30, -L * 0.50, D * 0.20);
  ctx.lineTo(-L * 0.58, D * 1.2);
  ctx.lineTo(L * 1.05, D * 1.2);
  ctx.closePath();
  ctx.fill();
  // the eye patch
  ctx.fillStyle = "#f6f9fc";
  ctx.beginPath();
  ctx.ellipse(size * 0.50, -size * 0.36, size * 0.30, size * 0.11, -0.28, 0, TAU);
  ctx.fill();
  // the grey saddle
  ctx.fillStyle = "rgba(150, 160, 172, 0.55)";
  ctx.beginPath();
  ctx.ellipse(-L * 0.08, -D * 0.62, L * 0.17, D * 0.20, 0.25, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** A shark's jaw: gum line, teeth, and the five gill slits behind the eye. */
function drawSharkHead(ctx, species, size) {
  const p = profileOf(species.shape);
  const L = size * p.L;
  const D = size * p.D;
  ctx.fillStyle = "rgba(18, 26, 34, 0.88)";
  ctx.beginPath();
  ctx.moveTo(L * 0.98, D * 0.10);
  ctx.quadraticCurveTo(L * 0.52, D * 0.52, L * 0.14, D * 0.44);
  ctx.lineTo(L * 0.20, D * 0.64);
  ctx.quadraticCurveTo(L * 0.58, D * 0.80, L * 0.98, D * 0.10);
  ctx.fill();
  ctx.fillStyle = "#f7fbff";
  for (let i = 0; i < 6; i += 1) {
    const x = L * (0.86 - i * 0.13);
    const y = D * (0.30 + i * 0.03);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - size * 0.055, y + size * 0.16);
    ctx.lineTo(x + size * 0.055, y + size * 0.16);
    ctx.closePath();
    ctx.fill();
  }
  if (species.shape === "orca") return; // an orca has no gill slits
  ctx.strokeStyle = shade(species.body, -0.4);
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = Math.max(0.8, size * 0.03);
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const x = L * (0.40 - i * 0.09);
    ctx.moveTo(x, -D * 0.34);
    ctx.quadraticCurveTo(x - size * 0.05, 0, x, D * 0.26);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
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
  const puff = fish.puff ?? 0;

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

  if (species.glow) drawGlow(ctx, species.body, size);

  if (species.behaviour === "jelly") {
    drawJelly(ctx, species, size, t, fish.phase ?? 0);
    ctx.restore();
    return;
  }

  // Behind the body: the tail and the fins that show past the outline.
  drawTail(ctx, species, size, wag);
  drawFins(ctx, species, size, wag);
  if (species.shape === "ball") drawSpikes(ctx, size, puff);

  bodyPath(ctx, species.shape, size, puff);
  ctx.fillStyle = bodyGradient(ctx, size, species);
  ctx.fill();

  // On the body: pattern, then scales, then the wet highlight over the lot.
  drawPattern(ctx, species, size, puff);
  drawSheen(ctx, species, size, puff);
  if (species.shape === "orca") drawOrcaMarks(ctx, species, size, puff);
  drawGillAndLine(ctx, species, size, puff);

  bodyPath(ctx, species.shape, size, puff);
  ctx.strokeStyle = shade(species.body, -0.65);
  ctx.lineWidth = Math.max(0.8, size * 0.05);
  ctx.stroke();

  if (isShark(species.shape)) {
    drawSharkHead(ctx, species, size);
  } else {
    // A small mouth line at the tip of the snout.
    const p = profileOf(species.shape);
    ctx.strokeStyle = shade(species.body, -0.5);
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = Math.max(0.8, size * 0.05);
    ctx.beginPath();
    ctx.moveTo(size * p.L * 0.97, size * p.D * 0.02);
    ctx.quadraticCurveTo(size * p.L * 0.80, size * p.D * 0.26, size * p.L * 0.66, size * p.D * 0.22);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const hunter = species.behaviour === "hunt" || species.behaviour === "boss";
  drawEye(ctx, size, 1, hunter, hunter ? "#e0b341" : shade(species.fin, 0.45));
  ctx.restore();
}

/**
 * The player's fish: the same anatomy as the shoal, in reef colours, with a
 * mouth that opens when it bites, a shield bubble and a frenzy shimmer. It
 * keeps its halo so you can always pick it out of a crowded reef.
 */
export function drawPlayer(ctx, player, t, { frenzy = 0, hurt = false, calm = false } = {}) {
  const size = player.size;
  const speed = Math.hypot(player.vx, player.vy);
  const wag = Math.sin(t * (7 + Math.min(speed, 320) * 0.035)) * 0.5;
  const tilt = Math.atan2(player.vy, Math.abs(player.vx) + 40) * 0.5;
  const open = player.bite > 0 ? 1 : Math.max(0, Math.sin(t * 3) * 0.2);

  // The player wears the same species contract as everyone else, so it is
  // drawn by the same parts rather than a second, divergent fish.
  const self = {
    shape: "round",
    body: hurt ? "#ff6b6b" : "#ff8c2b",
    belly: hurt ? "#ffd5d5" : "#ffe0a3",
    fin: "#ffb703",
    stripes: null,
    behaviour: "player",
  };
  const p = profileOf(self.shape);
  const L = size * p.L;
  const D = size * p.D;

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

  // Blinking says "safe for a moment"; with reduced motion it is a steady fade instead.
  if (player.invuln > 0 && !hurt) ctx.globalAlpha = calm ? 0.6 : 0.55 + Math.sin(t * 28) * 0.35;

  ctx.scale(player.face >= 0 ? 1 : -1, 1);
  ctx.rotate(player.face >= 0 ? tilt : -tilt);

  drawTail(ctx, self, size, wag);
  drawFins(ctx, self, size, wag);

  bodyPath(ctx, self.shape, size, 0);
  ctx.fillStyle = bodyGradient(ctx, size, self);
  ctx.fill();

  // The one marking that makes the player's fish its own: a pale cheek bar.
  ctx.save();
  bodyPath(ctx, self.shape, size, 0);
  ctx.clip();
  ctx.fillStyle = "rgba(255, 255, 255, 0.68)";
  ctx.beginPath();
  ctx.moveTo(L * 0.30, -D * 1.3);
  ctx.quadraticCurveTo(L * 0.14, 0, L * 0.22, D * 1.3);
  ctx.lineTo(L * 0.40, D * 1.3);
  ctx.quadraticCurveTo(L * 0.32, 0, L * 0.48, -D * 1.3);
  ctx.closePath();
  ctx.fill();
  drawScales(ctx, self, size, 0);
  ctx.restore();

  drawSheen(ctx, self, size, 0);
  drawGillAndLine(ctx, self, size, 0);

  bodyPath(ctx, self.shape, size, 0);
  ctx.strokeStyle = "#c2410c";
  ctx.lineWidth = Math.max(1, size * 0.055);
  ctx.stroke();

  // Mouth — it really opens, which is the whole game.
  ctx.fillStyle = "#7c2d12";
  ctx.beginPath();
  ctx.moveTo(L * 0.99, D * 0.02);
  ctx.quadraticCurveTo(L * 0.70, D * (0.14 + open * 0.52), L * 0.62, D * (0.06 + open * 0.62));
  ctx.quadraticCurveTo(L * 0.82, D * 0.02, L * 0.99, D * 0.02);
  ctx.fill();

  drawEye(ctx, size, 1, false, "#ffd166");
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

export const PICKUP_ART = {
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
