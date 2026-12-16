// Everything that swims. `behaviour` drives the AI in game.js, the rest is
// looks: colours are read by the renderer, which draws every fish from code.
//
// behaviour:
//   drift  – crosses the reef, bobbing gently
//   dart   – crosses in nervous bursts, bolts away from a bigger mouth
//   hunt   – chases you while you are smaller than it
//   jelly  – floats up and down; stings, never food (unless you are frenzied)
//   puffer – drifts, but puffs up when you come close and stings while puffed
//   boss   – patrols the reef and hunts hard; the level's final meal

/**
 * @typedef {object} Species
 * @property {string} id
 * @property {string} name      Vietnamese name shown in the fish book
 * @property {"drift"|"dart"|"hunt"|"jelly"|"puffer"|"boss"} behaviour
 * @property {[number, number]} size   size range in world units
 * @property {number} speed     cruising speed
 * @property {string} body      main colour
 * @property {string} belly     lighter underside
 * @property {string} fin       fins and tail
 * @property {string[]} [stripes]
 * @property {string} [shape]   renderer hint: round | long | flat | bell | ball | shark | orca
 * @property {number} [points]  score weight (defaults to the size)
 * @property {boolean} [hazard] touching it hurts instead of feeding you
 * @property {boolean} [glow]   bioluminescent
 */

/** @type {Species[]} */
export const SPECIES = [
  {
    id: "guppy", name: "Cá bảy màu", behaviour: "drift", shape: "round",
    size: [8.5, 11.9], speed: 58, body: "#ffd166", belly: "#fff0c2", fin: "#ff9f1c",
  },
  {
    id: "neon", name: "Cá neon", behaviour: "dart", shape: "long",
    size: [7.6, 11], speed: 104, body: "#4cc9f0", belly: "#caf0f8", fin: "#ef476f",
    stripes: ["#ef476f"],
  },
  {
    id: "clown", name: "Cá hề", behaviour: "dart", shape: "round",
    size: [13.6, 18.7], speed: 88, body: "#ff7b25", belly: "#ffd6b0", fin: "#ffffff",
    stripes: ["#ffffff"],
  },
  {
    id: "angel", name: "Cá thần tiên", behaviour: "drift", shape: "flat",
    size: [18.7, 25.5], speed: 66, body: "#f6c453", belly: "#fff6d8", fin: "#2b2d42",
    stripes: ["#2b2d42"],
  },
  {
    id: "puffer", name: "Cá nóc", behaviour: "puffer", shape: "ball",
    size: [22, 29], speed: 46, body: "#b5e48c", belly: "#edf6e5", fin: "#76c893",
  },
  {
    id: "jelly", name: "Sứa lửa", behaviour: "jelly", shape: "bell", hazard: true,
    size: [25.5, 35.7], speed: 34, body: "#c77dff", belly: "#e8d7ff", fin: "#ff8fab", glow: true,
  },
  {
    id: "tuna", name: "Cá ngừ", behaviour: "drift", shape: "long",
    size: [35.7, 47.6], speed: 118, body: "#4895ef", belly: "#dbeafe", fin: "#1d3557",
  },
  {
    id: "grouper", name: "Cá mú", behaviour: "hunt", shape: "round",
    size: [49.3, 62.9], speed: 84, body: "#9d4edd", belly: "#e0c3fc", fin: "#5a189a",
    stripes: ["#3c096c"],
  },
  {
    id: "lantern", name: "Cá đèn lồng", behaviour: "hunt", shape: "round", glow: true,
    size: [42.5, 56], speed: 96, body: "#2a9d8f", belly: "#a8f0e4", fin: "#ffd60a",
  },
  {
    id: "barracuda", name: "Cá nhồng", behaviour: "hunt", shape: "long",
    size: [71.4, 88.4], speed: 148, body: "#7f8c99", belly: "#dce3ea", fin: "#2f3e46",
  },
  {
    id: "shark", name: "Cá mập trắng", behaviour: "boss", shape: "shark",
    size: [109, 109], speed: 132, body: "#5b7a92", belly: "#eef3f7", fin: "#33495c",
    points: 600,
  },
  {
    id: "orca", name: "Cá voi sát thủ", behaviour: "boss", shape: "orca",
    size: [146, 146], speed: 142, body: "#20262e", belly: "#f3f7fb", fin: "#0b0e12",
    points: 1200,
  },
];

const BY_ID = new Map(SPECIES.map((s) => [s.id, s]));

/** @returns {Species} */
export function speciesById(id) {
  const found = BY_ID.get(id);
  if (!found) throw new Error(`unknown species: ${id}`);
  return found;
}

/** Touching this fish hurts, it never feeds you (jellyfish, a puffed-up puffer). */
export function isHazard(species) {
  return species.hazard === true;
}

/** The middle of a species' size range — used for balance checks and the fish book. */
export function averageSize(species) {
  return (species.size[0] + species.size[1]) / 2;
}
