// The eight reefs. A level says what swims there, how big you must grow and
// what the water looks like; the renderer reads `biome` and nothing else.

/**
 * @typedef {object} Level
 * @property {string} id
 * @property {string} name
 * @property {string} tip         one line of advice on the loading card
 * @property {number} goal        size you must reach to clear the water
 * @property {number} [start]     the size you arrive at (deeper reefs hand you a bigger fish)
 * @property {number} maxFish     how many fish share the reef at once
 * @property {number} spawnEvery  seconds between spawns (scaled by crowding)
 * @property {{id: string, weight: number}[]} spawn
 * @property {{species: string, size: number}} [boss] must be eaten last
 * @property {[number, number, number]} par  score needed for 1, 2 and 3 stars
 * @property {object} biome
 */

/** @type {Level[]} */
export const LEVELS = [
  {
    id: "shallows",
    name: "Rạn San Hô Nông",
    tip: "Ăn mọi con cá nhỏ hơn bạn. Ăn liên tiếp để nhân điểm!",
    goal: 34,
    maxFish: 22,
    spawnEvery: 0.55,
    spawn: [
      { id: "guppy", weight: 6 },
      { id: "neon", weight: 4 },
      { id: "clown", weight: 3 },
      { id: "angel", weight: 2 },
      { id: "tuna", weight: 1 },
    ],
    par: [6000, 11000, 15500],
    biome: {
      water: ["#43c6e8", "#0b6fa4"], sand: "#f5e0b0", decor: "coral",
      light: 1, plankton: "#eaffff",
    },
  },
  {
    id: "anemone",
    name: "Vườn Hải Quỳ",
    tip: "Cá nóc phồng lên khi bạn tới gần — chờ nó xẹp rồi hãy đớp.",
    goal: 42,
    maxFish: 24,
    spawnEvery: 0.52,
    spawn: [
      { id: "guppy", weight: 5 },
      { id: "neon", weight: 4 },
      { id: "clown", weight: 4 },
      { id: "angel", weight: 3 },
      { id: "puffer", weight: 2 },
      { id: "tuna", weight: 2 },
    ],
    par: [8000, 14000, 20000],
    biome: {
      water: ["#3fb8d8", "#07557f"], sand: "#f0d6a8", decor: "anemone",
      light: 0.95, plankton: "#fff0fb",
    },
  },
  {
    id: "kelp",
    name: "Rừng Rong Biển",
    tip: "Sứa lửa đốt đau và làm đứt chuỗi combo. Tránh xa!",
    goal: 53,
    start: 19,
    maxFish: 25,
    spawnEvery: 0.50,
    spawn: [
      { id: "guppy", weight: 4 },
      { id: "neon", weight: 4 },
      { id: "clown", weight: 4 },
      { id: "angel", weight: 3 },
      { id: "jelly", weight: 2 },
      { id: "tuna", weight: 3 },
      { id: "grouper", weight: 2 },
    ],
    par: [11000, 19000, 27000],
    biome: {
      water: ["#2f9e8f", "#063f45"], sand: "#d9c48a", decor: "kelp",
      light: 0.85, plankton: "#d8ffe9",
    },
  },
  {
    id: "wreck",
    name: "Xác Tàu Đắm",
    tip: "Lớn đủ rồi thì quay lại xử con cá mập đang rình bạn.",
    goal: 80,
    start: 23,
    maxFish: 26,
    spawnEvery: 0.48,
    spawn: [
      { id: "guppy", weight: 3 },
      { id: "neon", weight: 3 },
      { id: "clown", weight: 4 },
      { id: "angel", weight: 4 },
      { id: "puffer", weight: 2 },
      { id: "jelly", weight: 2 },
      { id: "tuna", weight: 3 },
      { id: "grouper", weight: 3 },
    ],
    boss: { species: "shark", size: 76 },
    par: [19000, 33000, 47000],
    biome: {
      water: ["#2a7fa0", "#04293c"], sand: "#c9b183", decor: "wreck",
      light: 0.75, plankton: "#cfe9ff",
    },
  },
  {
    id: "ice",
    name: "Hang Băng",
    tip: "Cá nhồng bơi rất nhanh — đổi hướng gấp để cắt đuôi nó.",
    goal: 96,
    start: 28,
    maxFish: 27,
    spawnEvery: 0.46,
    spawn: [
      { id: "neon", weight: 4 },
      { id: "clown", weight: 4 },
      { id: "angel", weight: 4 },
      { id: "puffer", weight: 2 },
      { id: "jelly", weight: 2 },
      { id: "tuna", weight: 4 },
      { id: "grouper", weight: 3 },
      { id: "barracuda", weight: 2 },
    ],
    par: [27000, 47000, 67000],
    biome: {
      water: ["#8ad7f0", "#124a79"], sand: "#e8f4ff", decor: "ice",
      light: 1, plankton: "#ffffff",
    },
  },
  {
    id: "abyss",
    name: "Vực Thẳm Phát Sáng",
    tip: "Trong bóng tối, cứ nhìn ánh sáng mà bơi.",
    goal: 108,
    start: 31,
    maxFish: 26,
    spawnEvery: 0.48,
    spawn: [
      { id: "neon", weight: 5 },
      { id: "clown", weight: 3 },
      { id: "jelly", weight: 3 },
      { id: "tuna", weight: 3 },
      { id: "lantern", weight: 4 },
      { id: "grouper", weight: 3 },
      { id: "barracuda", weight: 2 },
    ],
    par: [33000, 58000, 83000],
    biome: {
      water: ["#15335e", "#02040f"], sand: "#1b2742", decor: "abyss",
      light: 0.35, plankton: "#7bf1ff",
    },
  },
  {
    id: "volcano",
    name: "Miệng Núi Lửa Ngầm",
    tip: "Nước nóng đông đúc: dùng Cuồng Ăn để thoát hiểm.",
    goal: 124,
    start: 35,
    maxFish: 29,
    spawnEvery: 0.42,
    spawn: [
      { id: "guppy", weight: 3 },
      { id: "clown", weight: 3 },
      { id: "angel", weight: 3 },
      { id: "puffer", weight: 3 },
      { id: "jelly", weight: 3 },
      { id: "tuna", weight: 4 },
      { id: "lantern", weight: 3 },
      { id: "grouper", weight: 4 },
      { id: "barracuda", weight: 3 },
    ],
    par: [48000, 85000, 120000],
    biome: {
      water: ["#6b2f3a", "#1a0a12"], sand: "#3a1d20", decor: "volcano",
      light: 0.55, plankton: "#ffb08a",
    },
  },
  {
    id: "open",
    name: "Đại Dương Mở",
    tip: "Bữa cuối cùng là cá voi sát thủ. Ăn cho đủ lớn đã!",
    goal: 150,
    start: 44,
    maxFish: 30,
    spawnEvery: 0.42,
    spawn: [
      { id: "neon", weight: 3 },
      { id: "clown", weight: 3 },
      { id: "angel", weight: 3 },
      { id: "puffer", weight: 2 },
      { id: "jelly", weight: 3 },
      { id: "tuna", weight: 5 },
      { id: "lantern", weight: 3 },
      { id: "grouper", weight: 4 },
      { id: "barracuda", weight: 4 },
    ],
    boss: { species: "orca", size: 144 },
    par: [52000, 92000, 130000],
    biome: {
      water: ["#2e6fd9", "#031a3d"], sand: "#1d3a63", decor: "open",
      light: 0.9, plankton: "#dff3ff",
    },
  },
];

export const LEVEL_COUNT = LEVELS.length;

/** @returns {Level} */
export function levelAt(index) {
  const level = LEVELS[index];
  if (!level) throw new Error(`no level ${index}`);
  return level;
}

/** 0–3 stars for a score on a level. */
export function starsFor(level, score) {
  let stars = 0;
  for (const need of level.par) if (score >= need) stars += 1;
  return stars;
}
