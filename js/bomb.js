// The bomb in 3D: a black board full of dynamite, with toy-like modules that pop out of it.
import { T, mesh, group, at, box, ball, cyl, pill, ring, tube, toon, freshToon, glow, halo, canvasTex, sticker, label, damp, bake, live, INK } from './kit.js';
import { DIRS } from './rules.js';
import { digit } from './sim.js';

export const HEX = { red: '#ff3b52', yellow: '#ffd21f', green: '#35d45f', blue: '#3b8dff', white: '#ffffff' };
const H = Math.PI / 2, PLATE = { wires: '#ff9f43', button: '#a06bff', switches: '#2bd4c4', symbols: '#ff78b4', dial: '#5b8cff', disco: '#3a3270', maze: '#6fe07a', radio: '#ffcf4a' };

export function layout(n) {
  if (n === 1) return [{ x: 0, y: 0, s: 1.9 }];
  if (n === 2) return [-1, 1].map((k) => ({ x: k * 0.41, y: 0, s: 1.5 }));
  if (n === 3) return [-1, 0, 1].map((k) => ({ x: k * 0.55, y: 0, s: 1.06 }));
  const row = (c, y) => Array.from({ length: c }, (_, i) => ({ x: (i - (c - 1) / 2) * (c === 2 ? 0.62 : 0.55), y, s: 1.03 }));
  return n === 4 ? [...row(2, 0.27), ...row(2, -0.27)] : [...row(3, 0.27), ...row(n - 3, -0.27)];
}

// ---------- pictures on canvases ----------
const nums = new Map();
const num = (n, s = 0.05, col = INK) => { const k = n + col; if (!nums.has(k)) nums.set(k, label(String(n), 1, 1, { px: 64, fill: col }).material.map); return sticker(s, s, nums.get(k)); };
const P = {
  banana: (g) => { g.beginPath(); g.moveTo(24, 22); g.quadraticCurveTo(18, 88, 82, 84); g.quadraticCurveTo(92, 74, 78, 70); g.quadraticCurveTo(44, 68, 40, 20); g.closePath(); g.fill(); },
  moon: (g) => { g.beginPath(); g.arc(50, 50, 34, 0.9, 5.4); g.arc(66, 40, 27, 4.6, 1.5, true); g.fill(); },
  rocket: (g) => { g.beginPath(); g.moveTo(50, 8); g.quadraticCurveTo(74, 36, 66, 70); g.lineTo(34, 70); g.quadraticCurveTo(26, 36, 50, 8); g.fill(); g.beginPath(); g.moveTo(32, 52); g.lineTo(14, 80); g.lineTo(36, 72); g.moveTo(68, 52); g.lineTo(86, 80); g.lineTo(64, 72); g.moveTo(42, 74); g.lineTo(50, 94); g.lineTo(58, 74); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(50, 40, 8, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; },
  eye: (g) => { g.beginPath(); g.moveTo(6, 50); g.quadraticCurveTo(50, 4, 94, 50); g.quadraticCurveTo(50, 96, 6, 50); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(50, 50, 18, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; g.beginPath(); g.arc(50, 50, 9, 0, 7); g.fill(); },
  star: (g) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - H, r = i % 2 ? 18 : 43; g.lineTo(50 + Math.cos(a) * r, 53 + Math.sin(a) * r); } g.fill(); },
  bolt: (g) => { g.beginPath(); [[58, 4], [20, 56], [46, 56], [36, 96], [80, 40], [54, 40]].forEach((p) => g.lineTo(...p)); g.fill(); },
  cactus: (g) => { g.lineWidth = 17; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(50, 90); g.lineTo(50, 16); g.moveTo(50, 64); g.lineTo(22, 64); g.lineTo(22, 40); g.moveTo(50, 52); g.lineTo(78, 52); g.lineTo(78, 28); g.stroke(); },
  ghost: (g) => { g.beginPath(); g.moveTo(18, 90); g.lineTo(18, 44); g.arc(50, 44, 32, Math.PI, 0); g.lineTo(82, 90); g.lineTo(66, 78); g.lineTo(50, 90); g.lineTo(34, 78); g.fill(); g.globalCompositeOperation = 'destination-out'; for (const x of [38, 62]) { g.beginPath(); g.ellipse(x, 44, 6, 9, 0, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over'; },
  fish: (g) => { g.beginPath(); g.ellipse(42, 50, 34, 23, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(66, 50); g.lineTo(96, 24); g.lineTo(96, 76); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(26, 44, 5, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; },
  crown: (g) => { g.beginPath(); [[10, 82], [10, 26], [32, 50], [50, 14], [68, 50], [90, 26], [90, 82]].forEach((p) => g.lineTo(...p)); g.fill(); },
  // planet faces
  stripes: (g) => { g.beginPath(); g.arc(50, 50, 42, 0, 7); g.clip(); g.fillStyle = '#ff9f43'; g.fillRect(0, 0, 100, 100); g.fillStyle = '#c2452d'; for (let i = 0; i < 4; i++) g.fillRect(0, 14 + i * 22, 100, 10); },
  rings: (g) => { g.fillStyle = '#4dd0ff'; g.beginPath(); g.arc(50, 50, 26, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.ellipse(50, 50, 45, 13, -0.4, -0.2, Math.PI + 0.2); g.stroke(); },
  craters: (g) => { g.fillStyle = '#cfd3e6'; g.beginPath(); g.arc(50, 50, 42, 0, 7); g.fill(); g.fillStyle = '#8b90b3'; for (const [x, y, r] of [[34, 36, 11], [64, 30, 7], [62, 62, 14], [30, 66, 7], [78, 48, 6]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } },
  spiral: (g) => { g.fillStyle = '#7a4cf0'; g.beginPath(); g.arc(50, 50, 42, 0, 7); g.fill(); g.strokeStyle = '#ffe14d'; g.lineWidth = 7; g.beginPath(); for (let a = 0; a < 17; a += 0.3) g.lineTo(50 + Math.cos(a) * a * 2.1, 50 + Math.sin(a) * a * 2.1); g.stroke(); },
};
export function drawPic(g, name, x, y, s, col = INK) { g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.fillStyle = g.strokeStyle = col; P[name](g); g.restore(); }
// Punched-out details need their own canvas so they don't eat whatever is underneath.
const pics = new Map();
export function pic(name, col = INK) { const k = name + col; if (!pics.has(k)) pics.set(k, canvasTex(128, 128, (g) => drawPic(g, name, 0, 0, 128, col))); return pics.get(k); }

// ---------- building blocks ----------
const hot = new T.MeshBasicMaterial({ visible: false });
class Mod {
  constructor(m) { this.g = group(); this.parts = new Map(); this.type = m.type; this.t = 0; this.shake = 0; this.hits = m.hits || 0; this.plate = at(mesh(box(0.48, 0.48, 0.09, 0.05), PLATE[m.type], 0.009), 0, 0, 0.02); this.g.add(this.plate); for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.g.add(at(mesh(cyl(0.013, 0.013, 0.012, 10), '#ffffff', 0.004), x * 0.212, y * 0.212, 0.067, H, 0, 0)); }
  // `move` is what wiggles when touched; the invisible box makes it easy to hit.
  part(id, obj, w, h, d = 0.1, z = 0.05) { const p = live(group(obj)), b = new T.Mesh(box(w, h, d, 0.005), hot); b.position.z = z; b.userData.part = id; p.add(b); p.userData.home = null; this.parts.set(id, p); this.g.add(p); return p; }
  bulb(col, x, y, r = 0.034) { const mat = freshToon(col, { emissive: col, emissiveIntensity: 0.8 }), b = live(group(at(mesh(cyl(r * 1.25, r * 1.3, 0.02, 18), '#4a4166', 0.006), 0, 0, 0.005, H, 0, 0), at(mesh(ball(r, 1, 1, 0.9, 18), mat, 0.006), 0, 0, 0.02))), h = halo(col, r * 7); h.position.z = 0.05; b.add(h); at(b, x, y, 0.066); this.g.add(b); b.set = (on, c) => { if (c) { mat.color.set(c); mat.emissive.set(c); h.material.color.set(c); } mat.emissiveIntensity = on ? 0.9 : 0; mat.color.multiplyScalar(1); h.visible = on; if (!on) mat.color.set('#544a70'); else if (!c) mat.color.set(col); }; return b; }
}
const pushy = (p, down, dt, depth = 0.025) => { p.position.z = damp(p.position.z, (p.userData.z ??= p.position.z) - (down ? depth : 0), 30, dt); };

const BUILD = {
  wires(k, m) {
    k.lamp = k.bulb(HEX[m.light], 0, 0.175, 0.036);
    k.g.add(at(mesh(box(0.42, 0.045, 0.05, 0.015), '#4a4166', 0.007), 0, 0.105, 0.075), at(mesh(box(0.42, 0.065, 0.05, 0.015), '#4a4166', 0.007), 0, -0.175, 0.075));
    const n = m.wires.length, gap = Math.min(0.088, 0.36 / n);
    m.wires.forEach((c, i) => {
      const x = (i - (n - 1) / 2) * gap, w = ((i * 37) % 5 - 2) * 0.006, g = group(), whole = mesh(tube([[0, 0.1, 0.08], [w, 0.05, 0.115], [-w, -0.05, 0.12], [w, -0.11, 0.115], [0, -0.15, 0.08]], 0.0135, 20, 8), HEX[c], 0.0055);
      const bits = group(mesh(tube([[0, 0.1, 0.08], [0.004, 0.06, 0.11], [-0.02, 0.025, 0.15]], 0.0135, 10, 8), HEX[c], 0.0055), mesh(tube([[0, -0.15, 0.08], [0.004, -0.1, 0.115], [0.022, -0.055, 0.155]], 0.0135, 10, 8), HEX[c], 0.0055), at(mesh(ball(0.012, 1, 1, 1, 8), '#ffb03b', 0), -0.02, 0.025, 0.152), at(mesh(ball(0.012, 1, 1, 1, 8), '#ffb03b', 0), 0.022, -0.055, 0.157));
      g.add(whole, bits); const p = k.part(i + 1, g, gap * 0.96, 0.27, 0.09, 0.1); p.position.x = x; p.whole = whole; p.bits = bits; k.g.add(at(num(i + 1, 0.056, '#fff'), x, -0.177, 0.103));
    });
    k.up = (s) => k.parts.forEach((p, id) => { const cut = s.cut.includes(id); p.whole.visible = !cut; p.bits.visible = cut; });
  },
  button(k, m) {
    k.g.add(at(mesh(cyl(0.19, 0.2, 0.04, 36), '#4a4166', 0.009), 0, 0, 0.075, H, 0, 0));
    for (let i = 0; i < 12; i++) k.g.add(at(mesh(box(0.05, 0.02, 0.012, 0.004), i % 2 ? '#ffd21f' : INK, 0), Math.cos(i * Math.PI / 6) * 0.215, Math.sin(i * Math.PI / 6) * 0.215, 0.067, 0, 0, i * Math.PI / 6 + H));
    const cap = group(at(mesh(cyl(0.145, 0.16, 0.075, 36), HEX[m.color], 0.009), 0, 0, 0, H, 0, 0), at(mesh(ball(0.145, 1, 1, 0.28, 30), HEX[m.color], 0), 0, 0, 0.036), at(label(m.word, 0.25, 0.1, { fill: m.color === 'yellow' ? INK : '#fff' }), 0, 0, 0.083));
    const p = k.part(1, cap, 0.32, 0.32, 0.12, 0.02); p.position.z = 0.12; k.ring = halo(HEX[m.color], 0.62); k.ring.position.z = 0.1; k.g.add(k.ring);
    k.up = (s, dt) => { pushy(p, s.held, dt, 0.045); k.ring.visible = s.held; };
  },
  switches(k, m) {
    k.g.add(at(mesh(box(0.31, 0.24, 0.02, 0.02), HEX[m.color], 0.006), -0.06, -0.04, 0.07));
    k.lamps = [1, 2, 3, 4].map((i) => { const b = k.bulb('#ffe14d', -0.165 + (i - 1) * 0.07, 0.16, 0.021); b.set(m.lamps.includes(i)); return b; });
    for (let i = 1; i <= 4; i++) {
      const x = -0.165 + (i - 1) * 0.07, stick = group(at(mesh(cyl(0.011, 0.014, 0.08, 12), '#e9ecff', 0.005), 0, 0, 0.04, H, 0, 0), at(mesh(ball(0.021, 1, 1, 1, 14), '#ffffff', 0.006), 0, 0, 0.085));
      k.g.add(at(mesh(cyl(0.026, 0.028, 0.02, 16), '#4a4166', 0.005), x, -0.03, 0.085, H, 0, 0)); const p = k.part(i, stick, 0.066, 0.2, 0.12, 0.04); p.position.set(x, -0.03, 0.09); k.g.add(at(num(i, 0.052, m.color === 'yellow' || m.color === 'green' ? INK : '#fff'), x, -0.13, 0.082));
    }
    k.g.add(at(mesh(box(0.045, 0.3, 0.03, 0.02), '#4a4166', 0.007), 0.172, -0.01, 0.075));
    const lev = k.part(5, group(at(mesh(cyl(0.012, 0.012, 0.11, 12), '#e9ecff', 0.005), 0, 0, 0.055, H, 0, 0), at(mesh(ball(0.035, 1, 1, 1, 18), '#ff3b52', 0.007), 0, 0, 0.12)), 0.09, 0.34, 0.14, 0.06); lev.position.set(0.172, 0.08, 0.08);
    k.up = (s, dt, grab) => { k.parts.forEach((p, id) => { if (id < 5) { const a = p.children[0]; a.rotation.x = damp(a.rotation.x, s.up.includes(id) ? -0.65 : 0.65, 22, dt); } }); lev.position.y = damp(lev.position.y, grab === 5 || s.solved ? -0.12 : 0.1, 16, dt); };
  },
  symbols(k, m) {
    m.keys.forEach((name, i) => {
      const x = i % 2 ? 0.105 : -0.105, y = i < 2 ? 0.1 : -0.11, p = k.part(i + 1, group(mesh(box(0.185, 0.185, 0.06, 0.03), '#fff3d6', 0.008), at(sticker(0.13, 0.13, pic(name)), 0.008, 0.004, 0.032), at(num(i + 1, 0.045, '#d4267c'), -0.068, 0.066, 0.033)), 0.19, 0.19, 0.09, 0.01); p.position.set(x, y, 0.09);
      p.led = at(new T.Mesh(ball(0.011, 1, 1, 1, 8), freshToon('#544a70', { emissive: '#35ff6a', emissiveIntensity: 0 })), 0.07, 0.068, 0.034); p.add(p.led);
    });
    k.up = (s, dt, grab) => k.parts.forEach((p, id) => { const d = s.done.includes(id); pushy(p, grab === id || d, dt); p.led.material.emissiveIntensity = d ? 1 : 0; });
  },
  dial(k, m) {
    k.g.add(at(mesh(cyl(0.085, 0.09, 0.02, 28), '#1d1548', 0.007), -0.115, 0.115, 0.072, H, 0, 0), at(sticker(0.145, 0.145, pic(m.planet)), -0.115, 0.115, 0.084));
    const face = canvasTex(192, 128, (g) => { g.fillStyle = '#fff3d6'; g.beginPath(); g.roundRect(2, 2, 188, 124, 20); g.fill(); g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.arc(96, 104, 66, Math.PI, 0); g.stroke(); g.fillStyle = INK; g.font = '26px Lilita'; g.textAlign = 'center'; g.fillText('LOW', 34, 122); g.fillText('MID', 96, 26); g.fillText('HIGH', 154, 122); });
    k.g.add(at(mesh(box(0.2, 0.14, 0.02, 0.02), '#4a4166', 0.007), 0.115, 0.115, 0.07), at(sticker(0.18, 0.12, face), 0.115, 0.115, 0.082));
    k.needle = live(group(at(new T.Mesh(box(0.008, 0.062, 0.006, 0.002), glow('#ff3b52')), 0, 0.031, 0))); at(k.needle, 0.115, 0.074, 0.088); k.g.add(k.needle); k.na = { low: 1.1, middle: 0, high: -1.1 }[m.zone];
    for (let i = 1; i <= 9; i++) { const a = H - (i - 1) * Math.PI * 2 / 9; k.g.add(at(num(i, 0.042), -0.075 + Math.cos(a) * 0.112, -0.1 + Math.sin(a) * 0.112, 0.068)); }
    const knob = group(at(mesh(cyl(0.07, 0.08, 0.06, 26), '#ff3b52', 0.008), 0, 0, 0, H, 0, 0), at(mesh(box(0.018, 0.075, 0.02, 0.006), '#ffffff', 0.004), 0, 0.03, 0.034)), kp = k.part(1, knob, 0.19, 0.19, 0.12, 0.02); kp.position.set(-0.075, -0.1, 0.09);
    const set = k.part(2, group(mesh(box(0.13, 0.085, 0.05, 0.025), '#35d45f', 0.008), at(label('SET', 0.1, 0.055, { px: 96 }), 0, 0, 0.027)), 0.14, 0.1, 0.1, 0.01); set.position.set(0.145, -0.1, 0.09); let ang = null;
    k.up = (s, dt, grab, t) => { k.needle.rotation.z = k.na + Math.sin(t * 5) * 0.05; const goal = -(s.pos - 1) * Math.PI * 2 / 9; if (ang === null) ang = goal; while (ang < goal - 0.1) ang += Math.PI * 2; ang = damp(ang, goal, 18, dt); knob.rotation.z = ang; pushy(set, grab === 2, dt); };
  },
  disco(k, m) {
    k.bulb('#ffffff', 0, 0.2, 0.017).set(m.lamp === 'on');
    m.pads.forEach((c, i) => { const p = k.part(i + 1, group(mesh(box(0.185, 0.17, 0.05, 0.03), freshToon(HEX[c], { emissive: HEX[c], emissiveIntensity: 0 }), 0.008), at(num(i + 1, 0.075), 0, 0, 0.028)), 0.19, 0.175, 0.09, 0.01); p.position.set(i % 2 ? 0.103 : -0.103, i < 2 ? 0.085 : -0.105, 0.09); p.c = c; p.mat = p.children[0].children[0].material; p.halo = halo(HEX[c], 0.42); p.halo.position.z = 0.05; p.add(p.halo); });
    k.up = (s, dt, grab, t) => { const beat = 0.62, cyc = s.seq.length * beat + 1.5, u = t % cyc, i = Math.floor(u / beat), lit = !s.solved && i < s.seq.length && u % beat < 0.42 ? s.seq[i] : null; k.parts.forEach((p, id) => { const on = p.c === lit || (s.solved && Math.floor(t * 4) % 4 + 1 === id); p.mat.emissiveIntensity = on ? 1 : 0; p.mat.color.set(HEX[p.c]).multiplyScalar(on ? 1 : 0.55); p.halo.visible = on; pushy(p, grab === id, dt); }); };
  },
  maze(k, m) {
    k.lamp = k.bulb(HEX[m.beacon], 0.19, 0.185, 0.027); const tex = canvasTex(256, 256, () => {}); k.g.add(at(mesh(box(0.28, 0.28, 0.025, 0.02), '#1d1548', 0.007), 0, -0.005, 0.07), at(sticker(0.262, 0.262, tex), 0, -0.005, 0.084));
    DIRS.forEach((d, i) => { const s = new T.Shape(); s.moveTo(0, 0.026); s.lineTo(0.05, -0.022); s.lineTo(-0.05, -0.022); const tri = mesh(new T.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }), '#ff7a2f', 0.005), p = k.part(i + 1, tri, i % 2 ? 0.075 : 0.17, i % 2 ? 0.17 : 0.075, 0.09, 0.02); tri.rotation.z = -i * H; p.position.set([0, 0.193, 0, -0.193][i], [0.192, -0.005, -0.2, -0.005][i], 0.075); });
    let sig = '';
    k.up = (s, dt, grab, t) => { k.parts.forEach((p, id) => pushy(p, grab === id, dt, 0.018)); const q = s.ship + '' + (Math.floor(t * 3) % 2) + s.solved; if (q === sig) return; sig = q; tex.redraw((g) => { g.fillStyle = '#120c3a'; g.beginPath(); g.roundRect(0, 0, 256, 256, 18); g.fill(); for (let i = 0; i < 16; i++) { const x = (i % 4) * 62 + 6, y = (i >> 2) * 62 + 6; g.fillStyle = '#2f2580'; g.beginPath(); g.roundRect(x + 2, y + 2, 54, 54, 12); g.fill(); if (i === s.goal) { g.fillStyle = Math.floor(t * 3) % 2 ? '#35d45f' : '#1e8a3e'; g.beginPath(); g.roundRect(x + 2, y + 2, 54, 54, 12); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 29, y + 10); g.lineTo(x + 50, y + 28); g.lineTo(x + 44, y + 28); g.lineTo(x + 44, y + 47); g.lineTo(x + 14, y + 47); g.lineTo(x + 14, y + 28); g.lineTo(x + 8, y + 28); g.fill(); } if (i === s.ship) { g.drawImage(pic('rocket', '#ffd21f').image, x + 4, y + 2, 52, 52); } } }); };
  },
  radio(k, m) {
    k.g.add(at(mesh(cyl(0.006, 0.009, 0.2, 8), '#e9ecff', 0.005), 0.16, 0.2, 0.07, 0, 0, -0.25)); k.lamp = k.bulb(HEX[m.antenna], 0.184, 0.3, 0.03);
    const cone = group(at(mesh(cyl(0.125, 0.13, 0.035, 30), '#4a4166', 0.008), 0, 0, 0, H, 0, 0), at(mesh(cyl(0.1, 0.06, 0.02, 28), '#8b7bd8', 0), 0, 0, 0.012, H, 0, 0), at(mesh(ball(0.045, 1, 1, 0.5, 18), '#ff78b4', 0.006), 0, 0, 0.025)), sp = k.part(5, cone, 0.26, 0.24, 0.1, 0.02); sp.position.set(-0.05, 0.075, 0.08);
    for (let i = 1; i <= 4; i++) { const p = k.part(i, group(mesh(box(0.09, 0.085, 0.05, 0.022), '#ff5fa2', 0.007), at(num(i, 0.06, '#fff'), 0, 0, 0.027)), 0.1, 0.1, 0.09, 0.01); p.position.set(-0.157 + (i - 1) * 0.105, -0.135, 0.09); }
    k.up = (s, dt, grab, t) => { k.parts.forEach((p, id) => pushy(p, grab === id, dt)); k.buzz = Math.max(0, (k.buzz || 0) - dt); cone.scale.setScalar(1 + (k.buzz > 0 ? Math.max(0, Math.sin(t * 22)) * 0.14 : 0)); };
  },
};

// ---------- the case ----------
export class Bomb {
  constructor() {
    const r = this.root = group(), b = this.board = group(); r.add(b); this.mods = []; this.up = 0; this.goal = 0; this.t = 0; this.fuse = 1;
    const c = group(); b.add(c); b.position.y = 0; c.position.y = 0.62;
    const hz = canvasTex(256, 64, (g) => { g.fillStyle = '#ffd21f'; g.fillRect(0, 0, 256, 64); g.fillStyle = INK; for (let i = -1; i < 5; i++) { g.beginPath(); g.moveTo(i * 64, 64); g.lineTo(i * 64 + 32, 64); g.lineTo(i * 64 + 64, 0); g.lineTo(i * 64 + 32, 0); g.fill(); } }); hz.wrapS = T.RepeatWrapping; hz.repeat.set(3, 1);
    c.add(at(mesh(box(1.78, 1.16, 0.16, 0.07), '#ffd21f', 0.015), 0, 0, -0.05), at(mesh(box(1.68, 1.08, 0.12, 0.05), '#2b2147', 0.01), 0, 0, 0));
    c.add(at(sticker(1.5, 0.05, hz), 0, -0.553, 0.034)); 
    // dynamite strapped to the back and sides
    for (let i = 0; i < 7; i++) c.add(at(mesh(cyl(0.085, 0.085, 0.92, 18), i % 2 ? '#ff3b52' : '#ff5468', 0.012), -0.6 + i * 0.2, 0.02, -0.2), at(mesh(cyl(0.06, 0.06, 0.02, 14), '#fff3d6', 0.006), -0.6 + i * 0.2, 0.49, -0.2));
    for (const y of [-0.24, 0.24]) c.add(at(mesh(box(1.5, 0.1, 0.03, 0.01), INK, 0), 0, y, -0.29));
    c.add(at(label('BOOM', 0.62, 0.24, { bg: '#fff3d6', fill: '#ff3b52' }), 0, 0, -0.312, 0, Math.PI, 0.06), at(label('do not lick', 0.34, 0.08, { bg: '#ffd21f' }), 0.42, -0.36, -0.315, 0, Math.PI, -0.08));
    c.add(mesh(tube([[-0.6, 0.5, -0.2], [-0.3, 0.66, -0.24], [0.1, 0.58, -0.22], [0.35, 0.63, -0.12]], 0.018), '#35d45f', 0.006), mesh(tube([[0.6, 0.5, -0.2], [0.5, 0.7, -0.22], [0.3, 0.68, -0.16], [0.2, 0.64, -0.1]], 0.018), '#3b8dff', 0.006));
    for (const s of [-1, 1]) c.add(at(mesh(ring(0.12, 0.028, Math.PI), '#ff7a2f', 0.01), s * 0.9, 0, -0.05, 0, 0, s * -H));
    // clock
    this.clock = canvasTex(320, 128, () => {}); c.add(at(mesh(box(0.56, 0.22, 0.14, 0.05), '#ff7a2f', 0.012), 0, 0.69, -0.03), at(sticker(0.48, 0.17, this.clock), 0, 0.69, 0.043));
    bake(c); this.c = c;
    this.spark = halo('#ffd21f', 0.3); c.add(this.spark); this.root.traverse((o) => { o.userData.click ||= 'bomb'; });
    this.showClock('BOOM');
  }
  load(mods) {
    for (const k of this.mods) { this.c.remove(k.g); k.g.traverse((o) => o.geometry?.dispose()); } this.mods = [];
    const L = layout(mods.length);
    mods.forEach((m, i) => {
      const k = new Mod(m); BUILD[m.type](k, m); k.status = k.bulb('#ff3b52', -0.205, 0.2, 0.017);
      k.pips = m.steps > 1 ? Array.from({ length: m.steps }, (_, j) => { const p = at(new T.Mesh(ball(0.0105, 1, 1, 1, 8), freshToon('#544a70', { emissive: '#35ff6a', emissiveIntensity: 0 })), 0.21 - j * 0.032, -0.224 + (m.type === 'radio' || m.type === 'symbols' || m.type === 'disco' ? 0 : 0), 0.07); live(p); k.g.add(p); return p; }) : [];
      k.L = L[i]; k.g.scale.setScalar(L[i].s); k.g.position.set(L[i].x, L[i].y, -0.12); k.delay = 0.5 + i * 0.22; k.pop = 0; k.vel = 0; k.solved = m.solved; live(k.g); bake(k.g); this.c.add(k.g); this.mods.push(k);
      k.g.traverse((o) => { o.userData.mod = i; delete o.userData.click; });
    });
  }
  // World position of a part, or of a module when id is missing.
  spot(mi, id, v = new T.Vector3()) { const k = this.mods[mi]; if (!k) return this.c.getWorldPosition(v); const p = k.parts.get(id); if (!p) return k.g.localToWorld(v.set(0, 0, 0.1)); const hb = p.children.find((o) => o.userData.part); return hb.getWorldPosition(v); }
  normal(v = new T.Vector3()) { return v.set(0, 0, 1).transformDirection(this.c.matrixWorld); }
  toWorld(x, y, z, v = new T.Vector3()) { return this.c.localToWorld(v.set(x, y, z)); }
  showClock(txt, col = '#ff3b52') { if (this.txt === txt + col) return; this.txt = txt + col; this.clock.redraw((g, W, Hh) => { g.fillStyle = '#1a0a1e'; g.beginPath(); g.roundRect(0, 0, W, Hh, 22); g.fill(); g.fillStyle = col; g.font = '96px Lilita'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, W / 2, Hh * 0.55); }); }
  event(ev) { const k = this.mods[ev.mi]; if (!k) return; if (ev.e === 'strike') k.shake = 1; if (ev.e === 'radio') k.buzz = 1.3; if (ev.e === 'solved') k.vel = 3; }
  // On the menu the bomb lies on its back, turned towards the camera, as a toy.
  tick(dt, s) {
    this.t += dt; if (this.yaw === undefined) this.yaw = this.root.rotation.y; this.root.rotation.y = 0.1 + (this.yaw - 0.1) * Math.min(1, this.up * 1.15); const t = this.t; this.up = damp(this.up, this.goal, 5, dt);
    this.board.rotation.x = -1.34 * (1 - this.up) - 0.1 * this.up + Math.sin(this.up * Math.PI) * 0.06; this.board.position.y = 0.13 * (1 - this.up);
    if (s && !s.toy) { const c = Math.ceil(s.time); this.showClock(s.phase === 'won' ? 'PHEW' : `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`, s.phase === 'won' ? '#35ff6a' : c <= 30 && c % 2 ? '#ffd21f' : '#ff3b52'); }
    this.spark.position.set(0.35 + Math.sin(t * 30) * 0.006, 0.8, -0.1); this.spark.scale.setScalar(0.2 + Math.random() * 0.18); this.spark.visible = !!s && s.phase === 'play';
    this.mods.forEach((k, i) => {
      const m = s?.mods[i]; if (!m) return;
      if (this.up > 0.6 || this.goal === 0) k.delay -= dt;
      if (k.delay <= 0) { k.vel += (1 - k.pop) * 190 * dt; k.vel *= Math.exp(-11 * dt); k.pop += k.vel * dt; }
      k.shake = Math.max(0, k.shake - dt * 1.6);
      k.g.position.set(k.L.x + Math.sin(t * 60) * k.shake * 0.02, k.L.y, -0.12 + k.pop * 0.175); k.g.rotation.z = Math.sin(t * 47) * k.shake * 0.06;
      if (k.solved !== m.solved || !k.init) { k.solved = m.solved; k.status.set(true, m.solved ? '#35ff6a' : '#ff3b52'); k.init = true; }
      k.pips.forEach((p, j) => { p.material.emissiveIntensity = j < m.step || m.solved ? 1 : 0; });
      k.up(m, dt, s.grab?.mi === i ? s.grab.id : 0, t);
    });
  }
}

// Bump's eyes are covered, so the world is rebuilt from touch: pale shapes near the paw, black everywhere else.
export function feelMaterial() {
  return new T.ShaderMaterial({
    uniforms: { hand: { value: new T.Vector3() }, press: { value: 0 }, ping: { value: 9 }, t: { value: 0 }, base: { value: 0.0 } },
    vertexShader: `varying vec3 w,n,v;
#include <common>
#include <skinning_pars_vertex>
void main(){ vec3 objectNormal=normal;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 p=modelMatrix*vec4(transformed,1.); w=p.xyz; n=normalize(mat3(modelMatrix)*objectNormal); v=normalize(cameraPosition-w); gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `uniform vec3 hand; uniform float press,ping,t,base; varying vec3 w,n,v;
      void main(){ vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.); float d=distance(w,hand), near=exp(-d*d*(13.-press*5.)), rim=pow(1.-abs(dot(N,normalize(v))),1.6), lam=.35+.65*max(0.,dot(N,normalize(vec3(-.35,.8,-.6))));
      float wave=smoothstep(.07,0.,abs(d-ping*2.2))*exp(-ping*2.4);
      vec3 c=mix(vec3(.36,.22,.85),vec3(1.,.86,1.),lam)*lam+rim*vec3(.55,.95,1.)*.7;
      gl_FragColor=vec4(vec3(.018,.01,.045)+c*(near+wave*.55+base),1.);
#include <colorspace_fragment>
}`,
  });
}
