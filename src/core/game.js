// The whole game rule-set, with no browser in sight: create a run, then call
// step(state, dt, input) sixty times a second. The renderer only reads state.

import { clamp, canEat, growthFrom, COMBO, FRENZY, MARGIN, PICKUP, PLAYER, WORLD } from "./constants.js";
import { levelAt } from "./levels.js";
import { makeRng, range, weighted } from "./rng.js";
import { speciesById } from "./species.js";

const MAX_DT = 1 / 30;
const MAX_EFFECTS = 90;
const PICKUP_KINDS = [
  { kind: "shield", weight: 3 },
  { kind: "dash", weight: 3 },
  { kind: "pearl", weight: 3 },
  { kind: "feast", weight: 2 },
];

/**
 * @typedef {object} Fish
 * @property {number} id
 * @property {string} species
 * @property {number} x @property {number} y
 * @property {number} vx @property {number} vy
 * @property {number} size
 * @property {number} face   -1 facing left, 1 facing right
 * @property {number} phase  wobble offset
 * @property {number} puff   0..1 for puffers
 * @property {boolean} [boss]
 * @property {boolean} [panic]
 */

/** Start a run on one level. The same seed always plays out the same way. */
export function createGame(levelIndex = 0, seed = 1) {
  const level = levelAt(levelIndex);
  // Deeper reefs hand you a bigger fish to begin with, or the first predator
  // would swallow you before you found a meal.
  const startSize = level.start ?? PLAYER.startSize;
  return {
    levelIndex,
    level,
    seed,
    startSize,
    rng: makeRng(seed),
    t: 0,
    phase: /** @type {"play"|"cleared"|"failed"} */ ("play"),
    player: {
      x: WORLD.w * 0.5, y: WORLD.h * 0.6,
      vx: 0, vy: 0,
      size: startSize,
      face: 1,
      invuln: PLAYER.invuln,
      stun: 0,
      shield: 0,
      dash: 0,
      frenzyMeter: 0,
      frenzy: 0,
      bite: 0,
    },
    fish: /** @type {Fish[]} */ ([]),
    pickups: [],
    effects: [],
    nextId: 1,
    spawnTimer: 0,
    pickupTimer: PICKUP.every * 0.6,
    bossSpawned: false,
    bossEaten: false,
    lives: PLAYER.lives,
    score: 0,
    combo: 0,
    comboTimer: 0,
    shake: 0,
    stats: { eaten: 0, maxCombo: 0, biggest: startSize, time: 0, stings: 0, pickups: 0 },
  };
}

/**
 * An empty reef feels dead, so a new run opens with fish already swimming
 * about — none of them close enough to eat you on the first frame.
 */
export function stockReef(state) {
  const wanted = Math.round(state.level.maxFish * 0.6);
  for (let i = 0; i < wanted; i += 1) {
    const fish = spawnFish(state, pickSpecies(state));
    for (let tries = 0; tries < 12; tries += 1) {
      fish.x = range(state.rng, fish.size, WORLD.w - fish.size);
      fish.y = range(state.rng, fish.size + 20, WORLD.h - fish.size - 20);
      const gap = Math.hypot(fish.x - state.player.x, fish.y - state.player.y);
      if (gap > fish.size + state.player.size + 140) break;
    }
  }
  return state;
}

/** How far through the level the player is, 0..1. */
export function progress(state) {
  const grown = state.player.size - state.startSize;
  const need = state.level.goal - state.startSize;
  return clamp(grown / need, 0, 1);
}

/** What this fish means to the player right now: food, danger or a sting. */
export function threatOf(state, fish) {
  const species = speciesById(fish.species);
  const frenzied = state.player.frenzy > 0;
  if (stings(fish, species) && !frenzied) return "hazard";
  if (canEat(state.player.size, effectiveSize(fish, species), frenzied)) return "food";
  if (effectiveSize(fish, species) > state.player.size) return "danger";
  return "neutral";
}

function stings(fish, species) {
  if (species.hazard) return true;
  return species.behaviour === "puffer" && fish.puff > 0.45;
}

function effectiveSize(fish, species) {
  if (species.behaviour === "puffer") return fish.size * (1 + fish.puff * 0.45);
  return fish.size;
}

export function comboMultiplier(combo) {
  return clamp(combo, 1, COMBO.max);
}

/** Advance the simulation. `input` is {dx, dy, frenzy} with dx/dy in -1..1. */
export function step(state, dt, input = {}) {
  if (state.phase !== "play") return state;
  const d = Math.min(Math.max(dt, 0), MAX_DT);
  state.t += d;
  state.stats.time += d;

  movePlayer(state, d, input);
  runSpawns(state, d);
  moveFish(state, d);
  movePickups(state, d);
  collide(state);
  tickTimers(state, d);
  checkGoal(state);
  tickEffects(state, d);
  return state;
}

/* ------------------------------------------------------------------ player */

function movePlayer(state, d, input) {
  const p = state.player;
  if (input.frenzy && p.frenzy <= 0 && p.frenzyMeter >= FRENZY.need) {
    p.frenzy = FRENZY.time;
    p.frenzyMeter = 0;
    state.shake = Math.max(state.shake, 0.35);
    addEffect(state, { kind: "frenzy", x: p.x, y: p.y, life: 0.9 });
  }

  let dx = input.dx ?? 0;
  let dy = input.dy ?? 0;
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  if (p.stun > 0) { dx *= 0.25; dy *= 0.25; }

  const top = PLAYER.speed * (1 - PLAYER.sizeDrag * p.size)
    * (p.frenzy > 0 ? FRENZY.speed : 1)
    * (p.dash > 0 ? PICKUP.dashSpeed : 1);
  p.vx += dx * PLAYER.accel * d;
  p.vy += dy * PLAYER.accel * d;
  const drag = Math.exp(-PLAYER.drag * d);
  p.vx *= drag;
  p.vy *= drag;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > top) { p.vx = (p.vx / speed) * top; p.vy = (p.vy / speed) * top; }

  p.x += p.vx * d;
  p.y += p.vy * d;
  const r = p.size;
  if (p.x < r) { p.x = r; p.vx = Math.abs(p.vx) * 0.3; }
  if (p.x > WORLD.w - r) { p.x = WORLD.w - r; p.vx = -Math.abs(p.vx) * 0.3; }
  if (p.y < r) { p.y = r; p.vy = Math.abs(p.vy) * 0.3; }
  if (p.y > WORLD.h - r) { p.y = WORLD.h - r; p.vy = -Math.abs(p.vy) * 0.3; }
  if (Math.abs(p.vx) > 12) p.face = p.vx > 0 ? 1 : -1;
}

/* ----------------------------------------------------------------- spawning */

function runSpawns(state, d) {
  const level = state.level;
  state.spawnTimer -= d;
  if (state.spawnTimer <= 0 && state.fish.length < level.maxFish) {
    state.spawnTimer = level.spawnEvery * range(state.rng, 0.7, 1.3);
    let choice = pickSpecies(state);
    // The reef never turns into a wall of predators: past a third of the fish,
    // anything that could swallow you is swapped for something you can chase.
    if (isBigger(state, choice) && countDanger(state) >= Math.ceil(level.maxFish * 0.34)) {
      const food = edibleChoices(state);
      if (food.length) choice = weighted(state.rng, food).id;
    }
    spawnFish(state, choice);
  }
  // Never leave the player with nothing to hunt.
  if (countFood(state) < 4 && state.fish.length < level.maxFish + 2) {
    const food = edibleChoices(state);
    if (food.length) spawnFish(state, weighted(state.rng, food).id);
  }

  if (level.boss && !state.bossSpawned && progress(state) >= 0.78) {
    state.bossSpawned = true;
    spawnBoss(state);
  }

  state.pickupTimer -= d;
  if (state.pickupTimer <= 0) {
    state.pickupTimer = PICKUP.every * range(state.rng, 0.8, 1.25);
    if (state.rng() < PICKUP.chance) spawnPickup(state);
  }
}

/** Fish near the player's own weight class are the most likely to turn up. */
function pickSpecies(state) {
  const target = state.player.size * 0.7;
  const spread = state.player.size * 0.8 + 9;
  const list = state.level.spawn.map((entry) => {
    const species = speciesById(entry.id);
    const mid = (species.size[0] + species.size[1]) / 2;
    const fit = Math.exp(-((mid - target) ** 2) / (2 * spread * spread));
    const risky = mid > state.player.size ? 0.45 : 1;
    return { id: entry.id, weight: entry.weight * (0.1 + fit) * risky };
  });
  return weighted(state.rng, list).id;
}

function isBigger(state, speciesId) {
  const species = speciesById(speciesId);
  return (species.size[0] + species.size[1]) / 2 > state.player.size;
}

function countDanger(state) {
  let n = 0;
  for (const fish of state.fish) {
    const kind = threatOf(state, fish);
    if (kind === "danger" || kind === "hazard") n += 1;
  }
  return n;
}

function edibleChoices(state) {
  const size = state.player.size;
  const list = state.level.spawn
    .map((entry) => ({ id: entry.id, weight: entry.weight, species: speciesById(entry.id) }))
    .filter((e) => !e.species.hazard && e.species.size[1] < size * 0.9);
  return list.length ? list : state.level.spawn.map((e) => ({ id: e.id, weight: e.weight }));
}

function countFood(state) {
  let n = 0;
  for (const fish of state.fish) if (threatOf(state, fish) === "food") n += 1;
  return n;
}

function spawnFish(state, speciesId) {
  const species = speciesById(speciesId);
  const fromLeft = state.rng() < 0.5;
  const size = range(state.rng, species.size[0], species.size[1]);
  const speed = species.speed * range(state.rng, 0.85, 1.15);
  const fish = {
    id: state.nextId++,
    species: speciesId,
    x: fromLeft ? -MARGIN * 0.5 - size : WORLD.w + MARGIN * 0.5 + size,
    y: range(state.rng, size + 20, WORLD.h - size - 20),
    vx: (fromLeft ? 1 : -1) * speed,
    vy: 0,
    size,
    speed,
    face: fromLeft ? 1 : -1,
    phase: state.rng() * Math.PI * 2,
    puff: 0,
    burst: 0,
  };
  state.fish.push(fish);
  return fish;
}

function spawnBoss(state) {
  const { species, size } = state.level.boss;
  const fromLeft = state.rng() < 0.5;
  state.fish.push({
    id: state.nextId++,
    species,
    x: fromLeft ? -size : WORLD.w + size,
    y: WORLD.h * 0.5,
    vx: 0, vy: 0,
    size,
    speed: speciesById(species).speed,
    face: fromLeft ? 1 : -1,
    phase: 0,
    puff: 0,
    burst: 0,
    boss: true,
  });
  state.shake = Math.max(state.shake, 0.6);
  addEffect(state, { kind: "boss", x: WORLD.w / 2, y: WORLD.h / 2, life: 1.6 });
}

function spawnPickup(state) {
  const choice = weighted(state.rng, PICKUP_KINDS);
  state.pickups.push({
    id: state.nextId++,
    kind: choice.kind,
    x: range(state.rng, 90, WORLD.w - 90),
    y: WORLD.h + 30,
    vy: -range(state.rng, 26, 40),
    phase: state.rng() * Math.PI * 2,
    life: PICKUP.life,
  });
}

/* --------------------------------------------------------------------- fish */

function moveFish(state, d) {
  const p = state.player;
  for (const fish of state.fish) {
    const species = speciesById(fish.species);
    const dx = p.x - fish.x;
    const dy = p.y - fish.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    switch (species.behaviour) {
      case "drift":
        fish.vx = Math.sign(fish.vx || fish.face) * fish.speed;
        fish.vy = Math.sin(state.t * 1.4 + fish.phase) * fish.size * 1.1;
        break;
      case "dart": {
        fish.burst -= d;
        if (fish.burst <= 0) fish.burst = range(state.rng, 0.8, 1.7);
        const pulse = fish.burst > 0.9 ? 1.5 : 0.55;
        const scared = dist < 190 && fish.size < p.size;
        if (scared) {
          fish.vx = -nx * fish.speed * 1.7;
          fish.vy = -ny * fish.speed * 1.3;
        } else {
          fish.vx = Math.sign(fish.vx || fish.face) * fish.speed * pulse;
          fish.vy = Math.sin(state.t * 2.6 + fish.phase) * fish.size * 1.6;
        }
        break;
      }
      case "hunt": {
        const hungry = p.size < fish.size * 0.98 && dist < 430;
        if (hungry) {
          fish.vx += nx * fish.speed * 2.4 * d;
          fish.vy += ny * fish.speed * 2.4 * d;
        } else if (p.size > fish.size && dist < 260) {
          fish.vx -= nx * fish.speed * 2.0 * d;
          fish.vy -= ny * fish.speed * 2.0 * d;
        } else {
          fish.vx += Math.sign(fish.vx || fish.face) * fish.speed * 1.4 * d;
          fish.vy += Math.sin(state.t * 1.1 + fish.phase) * fish.speed * 0.5 * d;
        }
        capSpeed(fish, fish.speed * 1.25);
        break;
      }
      case "jelly":
        fish.vx = Math.sign(fish.vx || fish.face) * fish.speed * 0.55;
        fish.vy = Math.sin(state.t * 0.9 + fish.phase) * fish.speed * 1.4;
        break;
      case "puffer": {
        const near = dist < 110 + fish.size;
        fish.puff = clamp(fish.puff + (near ? 3.2 : -1.6) * d, 0, 1);
        fish.vx = Math.sign(fish.vx || fish.face) * fish.speed * (1 - fish.puff * 0.7);
        fish.vy = Math.sin(state.t * 1.1 + fish.phase) * fish.size * 0.8;
        break;
      }
      case "boss": {
        fish.panic = p.size >= fish.size * 0.94;
        const dir = fish.panic ? -1 : 1;
        const urge = fish.panic ? 1.5 : 2.2;
        fish.vx += nx * fish.speed * urge * dir * d;
        fish.vy += ny * fish.speed * urge * dir * d;
        bounceInside(fish);
        capSpeed(fish, fish.speed * (fish.panic ? 1.15 : 1));
        break;
      }
      default:
        break;
    }

    fish.x += fish.vx * d;
    fish.y += fish.vy * d;
    if (species.behaviour !== "boss") {
      const r = fish.size;
      if (fish.y < r) { fish.y = r; fish.vy = Math.abs(fish.vy); }
      if (fish.y > WORLD.h - r) { fish.y = WORLD.h - r; fish.vy = -Math.abs(fish.vy); }
    }
    if (Math.abs(fish.vx) > 4) fish.face = fish.vx > 0 ? 1 : -1;
  }

  state.fish = state.fish.filter((fish) => (
    fish.x > -MARGIN - fish.size * 2
    && fish.x < WORLD.w + MARGIN + fish.size * 2
  ));
}

function capSpeed(fish, top) {
  const speed = Math.hypot(fish.vx, fish.vy);
  if (speed > top) { fish.vx = (fish.vx / speed) * top; fish.vy = (fish.vy / speed) * top; }
}

function bounceInside(fish) {
  const r = fish.size;
  if (fish.x < r) { fish.x = r; fish.vx = Math.abs(fish.vx); }
  if (fish.x > WORLD.w - r) { fish.x = WORLD.w - r; fish.vx = -Math.abs(fish.vx); }
  if (fish.y < r) { fish.y = r; fish.vy = Math.abs(fish.vy); }
  if (fish.y > WORLD.h - r) { fish.y = WORLD.h - r; fish.vy = -Math.abs(fish.vy); }
}

function movePickups(state, d) {
  for (const item of state.pickups) {
    item.life -= d;
    item.y += item.vy * d;
    item.x += Math.sin(state.t * 1.6 + item.phase) * 22 * d;
  }
  state.pickups = state.pickups.filter((item) => item.life > 0 && item.y > -40);
}

/* --------------------------------------------------------------- collisions */

function collide(state) {
  const p = state.player;
  const frenzied = p.frenzy > 0;
  const survivors = [];

  for (const fish of state.fish) {
    const species = speciesById(fish.species);
    const size = effectiveSize(fish, species);
    const reach = p.size + size * 0.82;
    const dx = fish.x - p.x;
    const dy = fish.y - p.y;
    if (dx * dx + dy * dy > reach * reach) { survivors.push(fish); continue; }

    if (stings(fish, species) && !frenzied) {
      sting(state, fish);
      survivors.push(fish);
    } else if (canEat(p.size, size, frenzied)) {
      eat(state, fish, species);
    } else if (size > p.size) {
      hit(state, fish);
      survivors.push(fish);
    } else {
      survivors.push(fish);
    }
  }
  state.fish = survivors;

  state.pickups = state.pickups.filter((item) => {
    const reach = p.size + 26;
    if ((item.x - p.x) ** 2 + (item.y - p.y) ** 2 > reach * reach) return true;
    takePickup(state, item);
    return false;
  });
}

function eat(state, fish, species) {
  const p = state.player;
  p.size = Math.min(PLAYER.maxSize, p.size + growthFrom(p.size, fish.size));
  p.bite = 0.18;
  p.frenzyMeter = Math.min(FRENZY.need, p.frenzyMeter + fish.size * (fish.boss ? 3 : 1));

  state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
  state.comboTimer = COMBO.window;
  const mult = comboMultiplier(state.combo);
  const base = species.points ?? Math.round(fish.size * 2.4);
  const points = Math.round(base * mult * (p.frenzy > 0 ? 2 : 1));
  state.score += points;

  state.stats.eaten += 1;
  state.stats.maxCombo = Math.max(state.stats.maxCombo, mult);
  state.stats.biggest = Math.max(state.stats.biggest, p.size);
  state.shake = Math.max(state.shake, fish.boss ? 0.7 : Math.min(0.22, fish.size / 220));

  addEffect(state, { kind: "bite", x: fish.x, y: fish.y, size: fish.size, species: fish.species, life: 0.45 });
  addEffect(state, { kind: "score", x: fish.x, y: fish.y, life: 0.95, value: points, combo: mult });
  if (fish.boss) {
    state.bossEaten = true;
    addEffect(state, { kind: "boss-down", x: fish.x, y: fish.y, life: 1.4 });
  }
}

function sting(state, fish) {
  const p = state.player;
  if (p.invuln > 0) return;
  if (p.shield > 0) { p.shield -= 1; p.invuln = 0.8; addEffect(state, { kind: "guard", x: p.x, y: p.y, life: 0.5 }); return; }
  p.stun = PLAYER.stun;
  p.invuln = PLAYER.invuln * 0.7;
  p.size = Math.max(state.startSize * 0.75, p.size * (1 - PLAYER.hitLoss * 0.45));
  p.vx = (p.x - fish.x) * 2.2;
  p.vy = (p.y - fish.y) * 2.2;
  breakCombo(state);
  state.stats.stings += 1;
  state.shake = Math.max(state.shake, 0.4);
  addEffect(state, { kind: "sting", x: p.x, y: p.y, life: 0.6 });
}

function hit(state, fish) {
  const p = state.player;
  if (p.invuln > 0) return;
  if (p.shield > 0) {
    p.shield -= 1;
    p.invuln = 1;
    state.shake = Math.max(state.shake, 0.3);
    addEffect(state, { kind: "guard", x: p.x, y: p.y, life: 0.5 });
    return;
  }
  state.lives -= 1;
  p.size = Math.max(state.startSize * 0.75, p.size * (1 - PLAYER.hitLoss));
  p.invuln = PLAYER.invuln;
  p.stun = PLAYER.stun;
  breakCombo(state);
  state.shake = Math.max(state.shake, 0.8);
  addEffect(state, { kind: "chomp", x: p.x, y: p.y, size: fish.size, life: 0.8 });
  if (state.lives <= 0) {
    state.lives = 0;
    state.phase = "failed";
  } else {
    p.x = WORLD.w * 0.5;
    p.y = WORLD.h * 0.6;
    p.vx = 0;
    p.vy = 0;
  }
}

function takePickup(state, item) {
  const p = state.player;
  switch (item.kind) {
    case "shield": p.shield += PICKUP.shieldHits; break;
    case "dash": p.dash = PICKUP.dashTime; break;
    case "pearl": state.score += PICKUP.pearl; break;
    case "feast": p.frenzyMeter = FRENZY.need; break;
    default: break;
  }
  state.stats.pickups += 1;
  addEffect(state, { kind: "pickup", x: item.x, y: item.y, life: 0.7, what: item.kind });
}

function breakCombo(state) {
  state.combo = 0;
  state.comboTimer = 0;
}

/* ------------------------------------------------------------------- timers */

function tickTimers(state, d) {
  const p = state.player;
  p.invuln = Math.max(0, p.invuln - d);
  p.stun = Math.max(0, p.stun - d);
  p.dash = Math.max(0, p.dash - d);
  p.bite = Math.max(0, p.bite - d);
  p.frenzy = Math.max(0, p.frenzy - d);
  if (p.frenzy <= 0 && p.frenzyMeter < FRENZY.need) {
    p.frenzyMeter = Math.max(0, p.frenzyMeter - FRENZY.idleDrain * d);
  }
  state.shake = Math.max(0, state.shake - d * 1.8);
  if (state.comboTimer > 0) {
    state.comboTimer -= d;
    if (state.comboTimer <= 0) breakCombo(state);
  }
}

function checkGoal(state) {
  if (state.phase !== "play") return;
  const big = state.player.size >= state.level.goal;
  const done = state.level.boss ? state.bossEaten : big;
  if (!done) return;
  state.phase = "cleared";
  state.score += clearBonus(state);
}

/** Finishing pays: a flat purse, spare lives, your final bulk and a clock bonus. */
export function clearBonus(state) {
  const quick = Math.max(0, Math.round(3000 - state.stats.time * 14));
  return 600 + state.lives * 400 + Math.round(state.player.size * 14) + quick;
}

/* ------------------------------------------------------------------ effects */

function addEffect(state, effect) {
  state.effects.push({ t: 0, ...effect });
  if (state.effects.length > MAX_EFFECTS) state.effects.splice(0, state.effects.length - MAX_EFFECTS);
}

function tickEffects(state, d) {
  for (const effect of state.effects) effect.t += d;
  state.effects = state.effects.filter((effect) => effect.t < effect.life);
}
