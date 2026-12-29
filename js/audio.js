// Everything is synthesised, so there is nothing to download. What hears the world through earmuffs.
let ctx, master, muff, vol = 1, forced = false;
let userMute = false;
try { userMute = localStorage.getItem('mm-mute') === '1'; } catch { /* storage blocked in some iframes */ }

export function wake() { context()?.resume().catch(() => {}); }
export function context() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); muff = ctx.createBiquadFilter();
    muff.type = 'lowpass'; muff.frequency.value = 20000; muff.connect(master); master.connect(ctx.destination); level();
  }
  return ctx;
}
const level = () => { if (master) master.gain.value = userMute || forced ? 0 : 0.5 * vol; };
export const isMuted = () => userMute || forced;
export function toggleMute() { userMute = !userMute; try { localStorage.setItem('mm-mute', userMute ? '1' : '0'); } catch { /* ignore */ } level(); return userMute; }
export function forceMute(v) { forced = v; level(); }
export function deafen(on) { vol = on ? 0.55 : 1; if (muff) muff.frequency.value = on ? 170 : 20000; level(); }

function tone(f, t = 0, d = 0.15, type = 'sine', g = 0.4, to = f) {
  if (!ctx) return;
  const at = ctx.currentTime + t, o = ctx.createOscillator(), a = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + d);
  a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(g, at + 0.008); a.gain.exponentialRampToValueAtTime(0.001, at + d);
  o.connect(a).connect(muff); o.start(at); o.stop(at + d + 0.02);
}
function noise(t, d, f, g = 0.4, q = 0.8) {
  if (!ctx) return;
  const at = ctx.currentTime + t, b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * d), ctx.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 2;
  const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), a = ctx.createGain();
  s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; a.gain.value = g;
  s.connect(fl).connect(a).connect(muff); s.start(at);
}
export const sfx = {
  ui: () => tone(520, 0, 0.07, 'triangle', 0.25, 700),
  gesture: () => { tone(300, 0, 0.09, 'triangle', 0.25, 460); },
  beep: (t) => { const hot = t <= 20; tone(hot ? 1180 : 880, 0, 0.06, 'square', hot ? 0.16 : 0.07); if (t <= 10) tone(1180, 0.5, 0.06, 'square', 0.16); },
  touch: () => { noise(0, 0.08, 300, 0.7); tone(150, 0, 0.1, 'sine', 0.5, 90); },
  feel: () => noise(0, 0.05, 1500, 0.3, 2),
  thud: () => { noise(0, 0.1, 180, 0.6); tone(110, 0, 0.12, 'sine', 0.4, 60); },
  click: () => { noise(0, 0.04, 2400, 0.5, 2); tone(220, 0, 0.06, 'square', 0.15, 140); },
  snip: () => { noise(0, 0.05, 3800, 0.7, 3); noise(0.07, 0.08, 2600, 0.6, 3); },
  drum: () => tone(190, 0, 0.3, 'sine', 0.7, 70),
  hum: () => tone(240, 0, 0.3, 'triangle', 0.2),
  horn: (beat) => [...beat].forEach((b, i) => b === 'B' ? tone(120, i * 0.42, 0.36, 'sawtooth', 0.45, 82) : tone(980, i * 0.42, 0.09, 'triangle', 0.5, 900)),
  say: () => { for (let i = 0; i < 3; i++) tone(330 + Math.random() * 160, i * 0.09, 0.08, 'sawtooth', 0.13, 260 + Math.random() * 200); },
  step: () => { tone(660, 0, 0.1, 'triangle', 0.3); tone(880, 0.09, 0.14, 'triangle', 0.3); },
  solved: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.08, 0.22, 'triangle', 0.32)),
  strike: () => { tone(160, 0, 0.45, 'sawtooth', 0.4, 70); tone(170, 0, 0.45, 'square', 0.2, 72); },
  boom: () => { noise(0, 1.8, 90, 2.4, 0.4); noise(0, 0.5, 900, 0.9, 0.4); tone(90, 0, 1.4, 'sine', 0.9, 24); },
  won: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => { tone(f, i * 0.12, 0.2, 'triangle', 0.35); tone(f / 2, i * 0.12, 0.2, 'square', 0.08); }),
};
