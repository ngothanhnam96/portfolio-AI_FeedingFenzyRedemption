// Screens, the game loop and everything that glues the simulation to the page.

import { FRENZY, PLAYER, WORLD, setWorldShape } from "./core/constants.js";
import { clearBonus, createGame, progress as grownShare, step, stockReef } from "./core/game.js";
import { LEVELS, LEVEL_COUNT, starsFor } from "./core/levels.js";
import { decide } from "./core/pilot.js";
import { isUnlocked, rankOf, recordRun, restoreProgress, totalStars } from "./core/progress.js";
import { SPECIES } from "./core/species.js";
import { drawFish } from "./ui/art.js";
import { createAudio } from "./ui/audio.js";
import { createInput } from "./ui/input.js";
import { icon } from "./ui/icons.js";
import { createPost } from "./ui/fx/post.js";
import { createRenderer } from "./ui/render.js";
import { load, save } from "./ui/storage.js";
import { initAnalytics, track } from "./ui/analytics.js";

const $ = (id) => document.getElementById(id);
const body = document.body;
const canvas = $("sea");

const renderer = createRenderer(canvas);
// Glow on light rays, plankton, treat bubbles and the frenzy rainbow; the reef draws its own vignette.
const post = createPost(canvas, { bloom: 0.55, blur: 10, scale: 0.25, threshold: 3, exposure: 0.62, vignette: 0, spill: 0.3, grain: true });
const audio = createAudio();
const input = createInput(canvas, renderer.toWorld, {
  onPause: () => (screen === "play" ? pause() : screen === "pause" ? resume() : null),
  onMute: () => toggleSound(),
});

let progress = restoreProgress(load("progress", null));
let screen = "title";
let game = null;
let attract = null;
let levelIndex = 0;
let clock = 0;
let last = performance.now();
const seen = { eaten: 0, stings: 0, lives: PLAYER.lives, frenzy: 0, pickups: 0, combo: 0 };

/* ------------------------------------------------------------------ screens */

function show(name) {
  screen = name;
  body.dataset.screen = name;
  $("hud").setAttribute("aria-hidden", String(name !== "play"));
  if (name === "title" || name === "levels" || name === "help") startAttract();
}

function toast(text, ms = 2200) {
  const el = $("toast");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.hidden = true; }, ms);
}

/* ------------------------------------------------------------- attract mode */

function startAttract(index = Math.min(progress.unlocked - 1, LEVEL_COUNT - 1)) {
  const pick = Math.max(0, Math.min(index, LEVEL_COUNT - 1));
  attract = stockReef(createGame(pick, (Date.now() % 9973) + 1));
  setScene(pick);
}

let shownLevel = 0;
function setScene(index) {
  shownLevel = index;
  renderer.setLevel(LEVELS[index], index + 3);
}

/** Keep the reef the same shape as the window, and repaint its scenery to match. */
function fitWorld() {
  const changed = setWorldShape(window.innerWidth / window.innerHeight);
  if (changed) {
    setScene(shownLevel);
    for (const state of [game, attract]) {
      if (!state) continue;
      state.player.x = Math.min(state.player.x, WORLD.w - state.player.size);
      state.player.y = Math.min(state.player.y, WORLD.h - state.player.size);
    }
  }
  renderer.resize();
}

/* -------------------------------------------------------------------- play */

function openBrief(index) {
  levelIndex = index;
  const level = LEVELS[index];
  $("brief-no").textContent = `Rạn ${index + 1} / ${LEVEL_COUNT}`;
  $("brief-name").textContent = level.name;
  $("brief-goal").textContent = Math.round(level.goal);
  $("brief-boss").textContent = level.boss ? (level.boss.species === "orca" ? "🐋" : "🦈") : "—";
  $("brief-best").textContent = progress.best[level.id] ? progress.best[level.id].toLocaleString("vi-VN") : "—";
  $("brief-tip").textContent = level.tip;
  startAttract(index);
  show("brief");
}

function startLevel(index) {
  levelIndex = index;
  game = stockReef(createGame(index, Math.floor(Math.random() * 100000) + 1));
  setScene(index);
  seen.eaten = 0; seen.stings = 0; seen.lives = game.lives; seen.frenzy = 0; seen.pickups = 0; seen.combo = 0;
  audio.unlock();
  audio.startMusic();
  show("play");
  track(`reef/start-${LEVELS[index].id}`);
}

function pause() {
  if (screen !== "play") return;
  show("pause");
}

function resume() {
  if (screen !== "pause") return;
  last = performance.now();
  show("play");
}

function finish() {
  const cleared = game.phase === "cleared";
  const outcome = recordRun(progress, levelIndex, game);
  progress = outcome.progress;
  save("progress", progress);
  const level = LEVELS[levelIndex];

  $("result-kicker").textContent = cleared ? "Sạch bóng rạn này" : "Bạn đã thành bữa tối";
  $("result-title").textContent = level.name;
  const stars = cleared ? outcome.stars : 0;
  $("result-stars").innerHTML = [0, 1, 2].map((i) => (i < stars ? "<b>★</b>" : "<i>★</i>")).join("");

  const tally = [
    ["Điểm", `<span class="big">${game.score.toLocaleString("vi-VN")}</span>`],
    ["Cá đã ăn", game.stats.eaten],
    ["Combo cao nhất", `x${game.stats.maxCombo}`],
    ["Cỡ cuối cùng", Math.round(game.player.size)],
    ["Thời gian", `${game.stats.time.toFixed(1)}s`],
  ];
  if (cleared) tally.push(["Thưởng về đích", `+${clearBonus(game).toLocaleString("vi-VN")}`]);
  if (!cleared) tally.push(["Cần đạt cỡ", Math.round(level.goal)]);
  $("result-tally").innerHTML = tally.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("");

  const buttons = [];
  if (cleared && levelIndex + 1 < LEVEL_COUNT) buttons.push(`<button class="btn primary" data-act="next">Rạn tiếp theo ${icon("arrow", 18)}</button>`);
  buttons.push(`<button class="btn${cleared ? "" : " primary"}" data-act="retry">${icon("rotate", 18)} Chơi lại</button>`);
  buttons.push(`<button class="btn ghost" data-go="levels">${icon("map", 18)} Chọn rạn</button>`);
  $("result-buttons").innerHTML = buttons.join("");

  if (cleared) {
    audio.clear();
    if (outcome.best) toast("Kỷ lục mới");
    else if (levelIndex + 1 === progress.unlocked - 1) toast("Đã mở khóa rạn mới");
  } else {
    audio.fail();
  }
  track(`reef/${cleared ? "clear" : "lose"}-${level.id}`);
  show("result");
}

/* ------------------------------------------------------------------ the loop */

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  clock += dt;

  if (screen === "play" && game) {
    step(game, dt, input.read(game.player));
    react();
    syncHud();
    if (game.phase !== "play") finish();
  } else if (attract && screen !== "pause" && screen !== "result") {
    step(attract, dt, decide(attract));
    if (attract.phase !== "play") startAttract(attract.levelIndex);
  }

  const shown = (screen === "play" || screen === "pause" || screen === "result") ? game : attract;
  if (shown) {
    renderer.draw(shown, clock);
    post.frame();
  }
  requestAnimationFrame(frame);
}

/** Turn changes in the simulation into sound. */
function react() {
  const stats = game.stats;
  if (stats.eaten > seen.eaten) {
    audio.bite(game.player.size);
    if (game.combo >= 2 && game.combo !== seen.combo) audio.combo(Math.min(game.combo, 8));
    seen.eaten = stats.eaten;
  }
  seen.combo = game.combo;
  if (stats.stings > seen.stings) { audio.sting(); seen.stings = stats.stings; }
  if (stats.pickups > seen.pickups) { audio.pickup(); seen.pickups = stats.pickups; }
  if (game.lives < seen.lives) { audio.chomp(); post.flash("#ff3b5c", 260, 0.35); seen.lives = game.lives; }
  if (game.player.frenzy > 0 && seen.frenzy <= 0) { audio.frenzy(); post.flash("#ffe066", 320, 0.3); }
  seen.frenzy = game.player.frenzy;
}

let hudCache = {};
function syncHud() {
  const pct = Math.round(grownShare(game) * 100);
  if (hudCache.pct !== pct) {
    $("grow-fill").style.width = `${pct}%`;
    $("grow-text").textContent = game.level.boss && pct >= 100 ? "Ăn kẻ săn mồi" : `${pct}%`;
    hudCache.pct = pct;
  }
  if (hudCache.score !== game.score) {
    $("score").textContent = game.score.toLocaleString("vi-VN");
    hudCache.score = game.score;
  }
  if (hudCache.lives !== game.lives) {
    $("lives").innerHTML = [0, 1, 2].map((i) => `<i class="${i < game.lives ? "" : "spent"}">🐟</i>`).join("");
    hudCache.lives = game.lives;
  }
  const combo = game.combo >= 2 ? Math.min(game.combo, 8) : 0;
  if (hudCache.combo !== combo) {
    $("combo").hidden = combo === 0;
    if (combo) { $("combo-x").textContent = `x${combo}`; $("combo").classList.remove("punch"); }
    hudCache.combo = combo;
  }
  const player = game.player;
  const live = player.frenzy > 0;
  const fill = live ? (player.frenzy / FRENZY.time) * 100 : (player.frenzyMeter / FRENZY.need) * 100;
  if (Math.abs((hudCache.frenzy ?? -1) - fill) > 0.8) {
    $("frenzy-fill").style.width = `${fill}%`;
    hudCache.frenzy = fill;
  }
  const ready = !live && player.frenzyMeter >= FRENZY.need;
  if (hudCache.ready !== ready || hudCache.live !== live) {
    $("frenzy-btn").classList.toggle("ready", ready);
    $("frenzy-btn").classList.toggle("live", live);
    hudCache.ready = ready;
    hudCache.live = live;
  }
  if (hudCache.level !== game.levelIndex) {
    $("hud-level").textContent = game.level.name;
    hudCache.level = game.levelIndex;
  }
}

/* ------------------------------------------------------------------ chrome */

function buildLevels() {
  const grid = $("level-grid");
  grid.innerHTML = LEVELS.map((level, i) => {
    const open = isUnlocked(progress, i);
    const stars = progress.stars[level.id] ?? 0;
    const best = progress.best[level.id];
    const art = level.boss ? (level.boss.species === "orca" ? "🐋" : "🦈") : ["🐠", "🪸", "🌿", "⚓", "🧊", "✨", "🌋", "🌊"][i];
    return `
      <button class="level" data-level="${i}" ${open ? "" : "disabled"}>
        <div class="level-art" style="background: linear-gradient(170deg, ${level.biome.water[0]}, ${level.biome.water[1]})"><span>${art}</span></div>
        <div class="level-body">
          <b>${i + 1}. ${level.name}</b>
          <small>Cỡ cần đạt ${Math.round(level.goal)}${best ? ` • KL ${best.toLocaleString("vi-VN")}` : ""}</small>
          <div class="level-stars">${[0, 1, 2].map((s) => (s < stars ? "★" : "<i>★</i>")).join("")}</div>
        </div>
        ${open ? "" : `<div class="lock">${icon("lock", 28)}</div>`}
      </button>`;
  }).join("");
  $("levels-stars").textContent = totalStars(progress);
}

function buildFishbook() {
  const book = $("fishbook");
  book.innerHTML = SPECIES.map((s) => `
    <div class="fish-card${s.hazard ? " bad" : ""}">
      <canvas width="108" height="88" data-species="${s.id}"></canvas>
      <div><b>${s.name}</b><small>${s.hazard ? "Chích đau" : s.behaviour === "boss" ? "Trùm cuối" : `cỡ ${Math.round(s.size[0])}–${Math.round(s.size[1])}`}</small></div>
    </div>`).join("");
  for (const node of book.querySelectorAll("canvas")) {
    const species = SPECIES.find((s) => s.id === node.dataset.species);
    const ctx = node.getContext("2d");
    const size = species.behaviour === "boss" ? 17 : 26;
    ctx.save();
    ctx.translate(54, 44);
    const scale = species.shape === "shark" ? 0.9 : 1;
    ctx.scale(scale, scale);
    drawFish(ctx, { x: 0, y: 0, size, face: 1, phase: 0, puff: 0, vx: 40, vy: 0 }, species, 0.3);
    ctx.restore();
  }
}

function syncTitle() {
  const rank = rankOf(progress);
  $("rank-icon").textContent = rank.icon;
  $("rank-name").textContent = rank.name;
  $("rank-stars").textContent = totalStars(progress);
  $("play-btn").innerHTML = `${icon("play", 18)} ${progress.unlocked > 1 ? "Chơi tiếp" : "Chơi"}`;
}

function toggleSound() {
  const on = !audio.state.sound;
  audio.setSound(on);
  $("sound-btn").setAttribute("aria-pressed", String(on));
  save("sound", on);
}

/* ------------------------------------------------------------------- events */

document.addEventListener("click", (event) => {
  const go = event.target.closest("[data-go]");
  if (go) {
    audio.click();
    const to = go.dataset.go;
    if (to === "levels") buildLevels();
    if (to === "title") syncTitle();
    show(to);
    return;
  }
  const level = event.target.closest("[data-level]");
  if (level && !level.disabled) {
    audio.click();
    openBrief(Number(level.dataset.level));
    return;
  }
  const act = event.target.closest("[data-act]");
  if (act) {
    audio.click();
    if (act.dataset.act === "next") openBrief(Math.min(levelIndex + 1, LEVEL_COUNT - 1));
    if (act.dataset.act === "retry") startLevel(levelIndex);
  }
});

$("play-btn").addEventListener("click", () => { audio.unlock(); openBrief(Math.min(progress.unlocked - 1, LEVEL_COUNT - 1)); });
$("levels-btn").addEventListener("click", () => { buildLevels(); show("levels"); });
$("help-btn").addEventListener("click", () => show("help"));
$("dive-btn").addEventListener("click", () => startLevel(levelIndex));
$("pause-btn").addEventListener("click", pause);
$("resume-btn").addEventListener("click", resume);
$("restart-btn").addEventListener("click", () => startLevel(levelIndex));
$("frenzy-btn").addEventListener("click", () => input.requestFrenzy());
$("sound-btn").addEventListener("click", toggleSound);
$("music-btn").addEventListener("click", () => {
  const on = !audio.state.music;
  audio.setMusic(on);
  $("music-btn").setAttribute("aria-pressed", String(on));
  save("music", on);
});
window.addEventListener("resize", fitWorld);
window.addEventListener("orientationchange", fitWorld);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && screen === "play") pause();
  last = performance.now();
});

/* -------------------------------------------------------------------- start */

audio.setSound(load("sound", true) !== false);
audio.setMusic(load("music", true) !== false);
$("sound-btn").setAttribute("aria-pressed", String(audio.state.sound));
$("music-btn").setAttribute("aria-pressed", String(audio.state.music));
buildFishbook();
buildLevels();
syncTitle();
show("title");
fitWorld();
initAnalytics();
requestAnimationFrame(frame);

if (new URLSearchParams(location.search).has("debug")) {
  window.__rr = {
    get state() { return screen === "play" ? game : attract; },
    get progress() { return progress; },
    get screen() { return screen; },
    play: startLevel,
    brief: openBrief,
    show,
    bot(on = true) { window.__rr.auto = on; },
    auto: false,
    grant(n) {
      progress = restoreProgress({ ...progress, unlocked: n });
      save("progress", progress);
      buildLevels();
      syncTitle();
    },
    wipe() { progress = restoreProgress(null); save("progress", progress); buildLevels(); syncTitle(); },
    stars: () => starsFor(LEVELS[levelIndex], game?.score ?? 0),
  };
  // With the bot on, the real run plays itself — handy for screenshots.
  const realRead = input.read;
  input.read = (player) => (window.__rr.auto && game ? decide(game) : realRead(player));
}
