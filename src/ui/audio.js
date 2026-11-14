// Sound without files: short WebAudio blips, plus a slow four-chord pad that
// drifts under the game. Everything is created on the first click, because
// browsers will not let a page make noise before that.

const CHORDS = [
  [196.0, 246.94, 293.66],
  [174.61, 220.0, 261.63],
  [164.81, 207.65, 246.94],
  [146.83, 185.0, 220.0],
];

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let musicTimer = null;
  let chord = 0;
  const state = { sound: true, music: true };

  function ensure() {
    if (ctx) return ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(master);
    return ctx;
  }

  function blip(freq, { type = "sine", time = 0.16, gain = 0.2, slide = 0 } = {}) {
    if (!state.sound || !ensure()) return;
    if (ctx.state === "suspended") ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + time);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(gain, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + time);
    osc.connect(env).connect(master);
    osc.start(now);
    osc.stop(now + time + 0.02);
  }

  function noise(time = 0.3, gain = 0.25) {
    if (!state.sound || !ensure()) return;
    const frames = Math.floor(ctx.sampleRate * time);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    const env = ctx.createGain();
    env.gain.value = gain;
    source.connect(filter).connect(env).connect(master);
    source.start();
  }

  function playChord() {
    if (!ctx || !state.music) return;
    const now = ctx.currentTime;
    for (const freq of CHORDS[chord % CHORDS.length]) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.075, now + 1.6);
      env.gain.linearRampToValueAtTime(0.0001, now + 4.2);
      osc.connect(env).connect(musicGain);
      osc.start(now);
      osc.stop(now + 4.4);
    }
    chord += 1;
  }

  function startMusic() {
    if (!ensure() || musicTimer) return;
    musicGain.gain.value = 1;
    playChord();
    musicTimer = setInterval(playChord, 4000);
  }

  function stopMusic() {
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
    if (musicGain) musicGain.gain.value = 0;
  }

  return {
    state,
    unlock() { ensure(); if (ctx?.state === "suspended") ctx.resume(); },
    setSound(on) { state.sound = on; },
    setMusic(on) { state.music = on; if (on) startMusic(); else stopMusic(); },
    startMusic() { if (state.music) startMusic(); },
    stopMusic,
    bite(size) { blip(420 + Math.max(0, 260 - size * 4), { type: "triangle", time: 0.12, gain: 0.18, slide: 180 }); },
    combo(step) { blip(520 * (1 + step * 0.12), { type: "square", time: 0.1, gain: 0.1, slide: 120 }); },
    sting() { blip(180, { type: "sawtooth", time: 0.3, gain: 0.16, slide: -90 }); },
    chomp() { noise(0.45, 0.3); blip(110, { type: "sawtooth", time: 0.4, gain: 0.2, slide: -60 }); },
    pickup() { blip(880, { type: "sine", time: 0.18, gain: 0.16, slide: 420 }); },
    frenzy() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, { type: "square", time: 0.18, gain: 0.14 }), i * 70)); },
    clear() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, { type: "triangle", time: 0.3, gain: 0.18 }), i * 130)); },
    fail() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, { type: "sawtooth", time: 0.32, gain: 0.15 }), i * 150)); },
    click() { blip(640, { type: "square", time: 0.06, gain: 0.09 }); },
  };
}
