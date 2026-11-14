// Tuning numbers for Reef Rush. The simulation works in "world units" (pixels of
// a 1280 x 720 reef); the canvas scales that box to whatever space the screen has.

export const WORLD = { w: 1280, h: 720 };

/** The reef always holds this much water, however the screen is shaped. */
const AREA = 1280 * 720;
export const DEFAULT_ASPECT = 16 / 9;

/**
 * Reshape the reef to fit the screen: a phone held upright gets a tall, narrow
 * reef instead of a letterboxed strip. The surface area stays the same, so the
 * shoal is never more or less crowded than it was designed to be.
 * @returns {boolean} true when the shape actually changed
 */
export function setWorldShape(aspect) {
  const a = clamp(Number.isFinite(aspect) && aspect > 0 ? aspect : DEFAULT_ASPECT, 0.52, 2.2);
  const h = Math.round(Math.sqrt(AREA / a));
  const w = Math.round(h * a);
  if (w === WORLD.w && h === WORLD.h) return false;
  WORLD.w = w;
  WORLD.h = h;
  return true;
}

/** How far outside the reef a fish may swim before it is forgotten. */
export const MARGIN = 220;

export const PLAYER = {
  startSize: 15,
  maxSize: 200,
  accel: 2200,
  drag: 3.4,
  speed: 330,
  /** Big fish are a little slower: speed * (1 - sizeDrag * size). */
  sizeDrag: 0.0019,
  /** Growth is mass-based: new size = sqrt(size^2 + growth * prey^2). */
  growth: 0.16,
  /** A hit costs this share of your size. */
  hitLoss: 0.1,
  /** Seconds you cannot be hurt after a hit or a respawn. */
  invuln: 1.6,
  /** Seconds you barely steer after a sting. */
  stun: 0.55,
  lives: 3,
};

export const FRENZY = {
  /** Points of meter needed; one bite adds prey size. */
  need: 110,
  time: 6,
  /** While it lasts you can swallow fish up to this much bigger than you. */
  edge: 1.5,
  speed: 1.3,
  /** The meter drains once it is spent, and slowly while idle. */
  idleDrain: 2.5,
};

export const COMBO = {
  /** Seconds after a bite in which the next bite keeps the chain alive. */
  window: 2.4,
  max: 8,
};

export const PICKUP = {
  /** Seconds between chances for a treat to appear. */
  every: 9,
  chance: 0.75,
  life: 11,
  shieldHits: 1,
  dashTime: 5,
  dashSpeed: 1.45,
  pearl: 250,
};

/** A fish of `size` is drawn (and collides) as a circle of this radius. */
export function radiusOf(size) {
  return size;
}

/** You may swallow prey strictly smaller than you (a bit bigger while frenzied). */
export function canEat(eaterSize, preySize, frenzied = false) {
  return preySize < eaterSize * (frenzied ? FRENZY.edge : 1);
}

/**
 * Growth is mass-based, so one meal is worth a share of your own bulk rather
 * than a flat lump: a shrimp barely moves a whale, a near-equal fish is a feast.
 * It also tapers near the maximum so the last reef cannot snowball.
 */
export function growthFrom(playerSize, preySize) {
  const grown = Math.sqrt(playerSize * playerSize + PLAYER.growth * preySize * preySize);
  const room = Math.max(0.35, 1 - playerSize / (PLAYER.maxSize * 1.25));
  return (grown - playerSize) * room;
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}
