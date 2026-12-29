// Everything is synthesised, so there is nothing to download. Echo hears the world through very good headphones.
let ctx, master, muff, sfxBus, musicBus, forced = false, deaf = false;
const vol = { master: 0.8, music: 0.6, sfx: 0.9 };

export function wake() { context()?.resume().catch(() => {}); }
export function context() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); muff = ctx.createBiquadFilter(); sfxBus = ctx.createGain(); musicBus = ctx.createGain();
    muff.type = 'lowpass'; sfxBus.connect(muff); musicBus.connect(muff); muff.connect(master); master.connect(ctx.destination); level();
  }
  return ctx;
}
function level() {
  if (!master) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(forced ? 0 : vol.master * (deaf ? 0.4 : 0.6), t, 0.03); muff.frequency.setTargetAtTime(deaf ? 190 : 20000, t, 0.05);
  sfxBus.gain.setTargetAtTime(vol.sfx, t, 0.03); musicBus.gain.setTargetAtTime(vol.music * 0.5, t, 0.03);
}
export function setVolumes(v) { Object.assign(vol, v); level(); }
export function forceMute(v) { forced = v; level(); }
export function deafen(on) { if (deaf !== on) { deaf = on; level(); } }

function tone(f, t = 0, d = 0.15, type = 'sine', g = 0.4, to = f, bus = sfxBus, at = ctx && ctx.currentTime + t) {
  if (!ctx || ctx.state !== 'running') return;
  const o = ctx.createOscillator(), a = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + d);
  a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(g, at + 0.008); a.gain.exponentialRampToValueAtTime(0.001, at + d);
  o.connect(a).connect(bus); o.start(at); o.stop(at + d + 0.02);
}
let hiss;
function noise(t, d, f, g = 0.4, q = 0.8, bus = sfxBus, at = ctx && ctx.currentTime + t) {
  if (!ctx || ctx.state !== 'running') return;
  if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const x = hiss.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain();
  s.buffer = hiss; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; a.gain.setValueAtTime(g, at); a.gain.exponentialRampToValueAtTime(0.001, at + d);
  s.connect(fl).connect(a).connect(bus); s.start(at, Math.random()); s.stop(at + d);
}
const VOICE = { blind: 190, deaf: 330, mute: 260 };
export const sfx = {
  ui: () => tone(520, 0, 0.07, 'triangle', 0.25, 700),
  hover: () => tone(700, 0, 0.03, 'sine', 0.08),
  gesture: () => { noise(0, 0.12, 900, 0.25, 1); tone(300, 0.02, 0.09, 'triangle', 0.2, 460); },
  beep: (t) => { const hot = t <= 20; tone(hot ? 1180 : 880, 0, 0.06, 'square', hot ? 0.14 : 0.045); if (t <= 10) tone(1180, 0.5, 0.06, 'square', 0.14); },
  feel: () => noise(0, 0.05, 1500, 0.22, 2),
  thud: () => { noise(0, 0.1, 180, 0.6); tone(110, 0, 0.12, 'sine', 0.4, 60); },
  click: () => { noise(0, 0.04, 2400, 0.5, 2); tone(220, 0, 0.06, 'square', 0.15, 140); },
  clack: () => { noise(0, 0.05, 1700, 0.5, 2); tone(300, 0, 0.06, 'square', 0.12, 200); },
  flip: () => { noise(0, 0.03, 3000, 0.5, 3); tone(500, 0.02, 0.05, 'square', 0.12, 380); },
  tick: () => { noise(0, 0.03, 3400, 0.5, 4); tone(900, 0, 0.03, 'square', 0.08); },
  lever: () => { noise(0, 0.25, 500, 0.5, 1); tone(140, 0.05, 0.2, 'sawtooth', 0.25, 80); },
  snip: () => { noise(0, 0.05, 3800, 0.7, 3); noise(0.07, 0.08, 2600, 0.6, 3); },
  note: (id) => tone([0, 330, 415, 494, 659][id] || 440, 0, 0.35, 'triangle', 0.45),
  warp: () => tone(300, 0, 0.18, 'triangle', 0.35, 900),
  radio: (n) => { for (let i = 0; i < n; i++) { tone(740, i * 0.42, 0.2, 'square', 0.2, 860); tone(370, i * 0.42, 0.2, 'triangle', 0.35, 430); } },
  say: (role = 'deaf', len = 6) => { for (let i = 0; i < Math.min(12, len); i++) { const f = VOICE[role] * (0.85 + Math.random() * 0.5); tone(f, i * 0.085, 0.075, 'sawtooth', 0.1, f * (0.8 + Math.random() * 0.5)); } },
  ook: (p = 1) => { tone(280 * p, 0, 0.12, 'triangle', 0.4, 420 * p); tone(330 * p, 0.14, 0.18, 'triangle', 0.4, 200 * p); },
  squeak: () => { tone(900, 0, 0.09, 'triangle', 0.4, 1500); tone(1400, 0.12, 0.12, 'triangle', 0.35, 800); },
  secret: () => [659, 784, 988, 1319, 988, 1319].forEach((f, i) => tone(f, i * 0.09, 0.2, 'triangle', 0.3)),
  pop: () => { tone(200, 0, 0.09, 'sine', 0.5, 620); noise(0, 0.04, 1200, 0.3); },
  rise: () => { noise(0, 0.9, 400, 0.25, 1); tone(80, 0, 0.9, 'sawtooth', 0.15, 190); },
  step: () => { tone(660, 0, 0.1, 'triangle', 0.3); tone(880, 0.09, 0.14, 'triangle', 0.3); },
  solved: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.22, 'triangle', 0.32)),
  strike: () => { tone(160, 0, 0.45, 'sawtooth', 0.4, 70); tone(170, 0, 0.45, 'square', 0.2, 72); noise(0, 0.3, 700, 0.5); },
  boom: () => { noise(0, 1.8, 90, 3, 0.4); noise(0, 0.6, 900, 1.2, 0.4); tone(90, 0, 1.4, 'sine', 0.9, 24); },
  won: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => { tone(f, i * 0.12, 0.2, 'triangle', 0.35); tone(f / 2, i * 0.12, 0.2, 'square', 0.08); }),
};

// ---------- music: a small space-funk band that hurries up with the clock ----------
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const SONGS = {
  menu: { bpm: 108, bass: [36, 0, 0, 36, 0, 0, 43, 0, 41, 0, 0, 41, 0, 43, 0, 46], chords: [[60, 63, 67, 70], [65, 69, 72, 75], [58, 62, 65, 69], [67, 71, 74, 77]], roots: [0, 5, -2, 7], tune: [72, 0, 75, 0, 79, 77, 0, 75, 0, 72, 0, 70, 0, 72, 0, 0], lead: 'triangle' },
  play: { bpm: 100, bass: [33, 0, 33, 0, 0, 36, 0, 33, 0, 0, 39, 38, 0, 36, 0, 0], chords: [[57, 60, 64], [57, 60, 64], [53, 57, 60], [52, 56, 59]], roots: [0, 0, -4, -5], tune: [0, 0, 0, 0, 69, 0, 0, 71, 0, 0, 72, 0, 0, 0, 0, 0], lead: 'sine' },
  disco: { bpm: 124, bass: [36, 48, 36, 48, 36, 48, 36, 48, 36, 48, 36, 48, 36, 48, 43, 46], chords: [[60, 64, 67, 71], [57, 60, 64, 67], [65, 69, 72, 76], [67, 71, 74, 77]], roots: [0, -3, 5, 7], tune: [79, 0, 76, 79, 0, 81, 0, 79, 0, 76, 0, 74, 72, 0, 74, 76], lead: 'square' },
};
let song = null, step = 0, next = 0, rush = 1;
export function music(name, speed = 1) { rush = speed; if (song === name) return; song = name; step = 0; next = 0; }
setInterval(() => {
  if (!song || !ctx || ctx.state !== 'running' || document.hidden) { next = 0; return; }
  const S = SONGS[song]; if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.22) {
    const i = step % 16, bar = Math.floor(step / 16) % 4, root = S.roots[bar], b = musicBus, at = next + (i % 2 ? 0.012 : 0);
    if (S.bass[i]) tone(hz(S.bass[i] + root), 0, 0.2, 'triangle', 0.55, hz(S.bass[i] + root) * 0.99, b, at);
    if (i % 8 === 0 || (song === 'disco' && i % 4 === 0)) tone(130, 0, 0.16, 'sine', 0.7, 45, b, at);
    if (i % 8 === 4) noise(0, 0.13, 1800, 0.3, 0.7, b, at);
    if (i % 2 === 0) noise(0, 0.035, 8000, i % 4 === 2 ? 0.16 : 0.07, 1, b, at);
    if (i === 3 || i === 6 || i === 11) for (const n of S.chords[bar]) tone(hz(n), 0, 0.12, 'square', 0.035, hz(n), b, at);
    if (S.tune[i] && (Math.floor(step / 64) % 2 || song === 'disco') && (bar + i) % 5) tone(hz(S.tune[i] + (bar === 3 ? 2 : 0)), 0, 0.22, S.lead, song === 'disco' ? 0.05 : 0.14, hz(S.tune[i]), b, at);
    next += 15 / (S.bpm * rush); step++;
  }
}, 60);
