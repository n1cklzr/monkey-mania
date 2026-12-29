// The spaceship: one bright room, two desks, space outside, and a few things worth clicking.
import { T, mesh, group, at, box, ball, cyl, pill, ring, tube, toon, freshToon, glow, halo, canvasTex, sticker, label, INK, LAYER_DECOR, bake, live } from './kit.js';

const H = Math.PI / 2;
// Where everyone sits. The bomb faces Bump and Echo; Zip only ever sees its back.
export const SEATS = {
  blind: { x: 0.02, z: -1.5, yaw: 0 },
  deaf: { x: 1.74, z: -0.84, yaw: -1.3 },
  mute: { x: -2.4, z: -0.16, yaw: 1.72 },
};
export const BOMB_AT = { x: 0, y: 0.98, z: 0.24, yaw: Math.PI - 0.42 };

export function makeShip() {
  const root = group(), ticks = [], egg = {};
  const add = (...o) => root.add(...o);
  // floor and ceiling
  const tiles = canvasTex(512, 512, (g) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      g.fillStyle = (i + j) % 2 ? '#2bc4bd' : '#24aeb8'; g.fillRect(i * 128, j * 128, 128, 128);
      g.strokeStyle = '#0f7f94'; g.lineWidth = 7; g.strokeRect(i * 128, j * 128, 128, 128);
      g.fillStyle = '#ffffff30'; g.beginPath(); g.roundRect(i * 128 + 14, j * 128 + 12, 60, 12, 6); g.fill();
      g.fillStyle = '#0f7f94'; for (const [a, b] of [[18, 110], [110, 110], [110, 18]]) { g.beginPath(); g.arc(i * 128 + a, j * 128 + b, 5, 0, 7); g.fill(); }
    }
  });
  tiles.wrapS = tiles.wrapT = T.RepeatWrapping; tiles.repeat.set(2.5, 2);
  const floor = new T.Mesh(new T.PlaneGeometry(10, 8), freshToon('#ffffff', { map: tiles })); at(floor, 0, 0, 0, -H, 0, 0); floor.receiveShadow = true; add(floor);
  const rug = new T.Mesh(new T.CircleGeometry(2.1, 48), freshToon('#ffffff', { map: canvasTex(512, 512, (g) => { ['#ff5fa2', '#ffd23f', '#7a4cf0', '#ff7a2f', '#ffd23f'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(256, 256, 256 - i * 46, 0, 7); g.fill(); }); }) }));
  at(rug, 0, 0.006, -0.35, -H, 0, 0); rug.receiveShadow = true; add(rug);
  add(at(new T.Mesh(new T.PlaneGeometry(10, 8), toon('#4a2fa8')), 0, 3.5, 0, H, 0, 0));

  // walls: chunky padded panels in stripes
  const wall = (len, x, z, ry, hole) => {
    const w = group(); at(w, x, 0, z, 0, ry, 0);
    const n = Math.round(len / 1.0), step = len / n;
    for (let i = 0; i < n; i++) {
      const px = -len / 2 + step * (i + 0.5), cols = i % 2 ? ['#7a4cf0', '#8d5bff'] : ['#6a3fe0', '#7f50f5'];
      if (!(hole && Math.abs(px) < hole)) w.add(at(mesh(box(step - 0.03, 1.36, 0.16, 0.07), cols[0], 0), px, 1.72, 0), at(mesh(box(step - 0.03, 0.82, 0.16, 0.07), cols[1], 0), px, 2.9, 0));
      w.add(at(mesh(box(step - 0.03, 0.78, 0.2, 0.07), i % 2 ? '#ff5fa2' : '#ff78b4', 0), px, 0.5, 0));
    }
    w.add(at(mesh(box(len, 0.1, 0.28, 0.04), '#ffd23f', 0.012), 0, 0.96, 0.03), at(mesh(box(len, 0.12, 0.3, 0.05), '#ffd23f', 0.012), 0, 3.4, 0.03), at(mesh(box(len, 0.12, 0.3, 0.05), '#3d2796', 0.012), 0, 0.06, 0.03));
    const strip = new T.Mesh(box(len, 0.045, 0.05, 0.02), glow('#7dfcff')); at(strip, 0, 1.06, 0.13); w.add(strip);
    add(w); return w;
  };
  const back = wall(10, 0, -3.6, 0, 2.9), front = wall(10, 0, 3.6, Math.PI, 2.9), left = wall(7.2, -4.7, 0, H), right = wall(7.2, 4.7, 0, -H);
  // big windows front and back
  for (const w of [back, front]) {
    const shape = new T.Shape(); const rr = (s, x, y, W, Hh, r) => { s.moveTo(x + r, y); s.lineTo(x + W - r, y); s.absarc(x + W - r, y + r, r, -H, 0); s.lineTo(x + W, y + Hh - r); s.absarc(x + W - r, y + Hh - r, r, 0, H); s.lineTo(x + r, y + Hh); s.absarc(x + r, y + Hh - r, r, H, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); };
    rr(shape, -3.05, 1.0, 6.1, 2.4, 0.1); const hole = new T.Path(); rr(hole, -2.7, 1.22, 5.4, 1.96, 0.75); shape.holes.push(hole);
    const frame = mesh(new T.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3, curveSegments: 14 }), '#ff7a2f', 0); at(frame, 0, 0, -0.06); w.add(frame);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; w.add(at(mesh(ball(0.05, 1, 1, 0.6, 12), '#ffd23f', 0.008), Math.sign(Math.cos(a)) * 2.86 * Math.min(1, Math.abs(Math.cos(a)) * 1.35), 2.2 + Math.sin(a) * 1.08, 0.14)); }
    const slab = new T.Shape(); slab.moveTo(-5, 0); slab.lineTo(5, 0); slab.lineTo(5, 3.6); slab.lineTo(-5, 3.6); slab.lineTo(-5, 0); slab.holes.push(hole);
    w.add(at(new T.Mesh(new T.ShapeGeometry(slab, 14), toon('#4a2fa8', { side: T.DoubleSide })), 0, 0, -0.05));
    w.add(at(mesh(box(0.12, 2.0, 0.1, 0.05), '#ff7a2f', 0.01), -0.95, 2.2, -0.02), at(mesh(box(0.12, 2.0, 0.1, 0.05), '#ff7a2f', 0.01), 0.95, 2.2, -0.02));
  }
  // ceiling lamps and pipes
  for (const x of [-2.4, 0, 2.4]) { add(at(mesh(box(0.5, 0.1, 5.4, 0.05), '#ffd23f', 0.012), x, 3.44, 0)); const l = new T.Mesh(box(0.34, 0.05, 5.1, 0.02), glow('#fff6d0')); add(at(l, x, 3.38, 0)); }
  add(mesh(tube([[-4.4, 3.1, -3.2], [-4.4, 3.15, 3.2]], 0.11), '#ff7a2f', 0.013), mesh(tube([[4.4, 3.1, -3.2], [4.4, 3.15, 3.2]], 0.11), '#2bd4a4', 0.013), mesh(tube([[-4.45, 2.85, -3.2], [-4.45, 2.85, 0.4], [-4.45, 2.3, 0.8], [-4.45, 1.1, 0.8]], 0.07), '#ffd23f', 0.012));

  // desks
  const desk = (w, d, h, x, z, ry, col, trim) => { const g = group(); at(g, x, 0, z, 0, ry, 0); g.add(at(mesh(box(w, 0.1, d, 0.05), col, 0.014), 0, h, 0), at(mesh(box(w - 0.1, 0.05, d - 0.08, 0.02), trim, 0.01), 0, h - 0.08, 0)); for (const s of [-1, 1]) g.add(at(mesh(box(0.14, h - 0.1, d - 0.2, 0.05), trim, 0.013), s * (w / 2 - 0.16), (h - 0.1) / 2, 0)); add(g); return g; };
  desk(2.3, 1.0, 0.93, 0, 0.06, 0, '#ff7a2f', '#ffd23f');
  desk(0.62, 1.0, 0.9, -1.78, -0.08, 0, '#2bd4a4', '#17907c');
  // desk clutter
  const mug = group(mesh(cyl(0.06, 0.055, 0.13, 18), '#ff5fa2', 0.01), at(mesh(ring(0.035, 0.012), '#ff5fa2', 0.008), 0.07, 0, 0)); add(at(mug, 0.98, 1.05, -0.2));
  const banana = (s = 1) => { const b = mesh(tube([[-0.13, 0.06, 0], [-0.06, 0, 0], [0.06, 0, 0], [0.14, 0.08, 0]], 0.032), '#ffd23f', 0.009); b.scale.setScalar(s); return b; };
  add(at(banana(), -0.98, 1.02, -0.22, H, 0, 0.5)); egg.banana = banana;

  // consoles along the side walls
  const blinkers = [];
  const consoleAt = (x, z, ry, col) => {
    const g = group(); at(g, x, 0, z, 0, ry, 0);
    g.add(at(mesh(box(1.5, 0.9, 0.5, 0.07), col, 0.015), 0, 0.45, 0), at(mesh(box(1.5, 0.08, 0.62, 0.03), '#ffffff', 0.012), 0, 0.95, 0.04, 0.28, 0, 0), at(mesh(box(1.3, 0.75, 0.14, 0.07), col, 0.015), 0, 1.5, -0.12));
    const scr = canvasTex(256, 128, () => {}); g.add(at(sticker(1.12, 0.56, scr, false), 0, 1.5, -0.04)); const seed = Math.random() * 9; let last = 0;
    ticks.push((t) => { if (t - last < 0.12) return; last = t; scr.redraw((c, W, Hh) => { c.fillStyle = '#10234f'; c.fillRect(0, 0, W, Hh); c.strokeStyle = '#59ffb0'; c.lineWidth = 6; c.beginPath(); for (let i = 0; i <= 32; i++) c.lineTo(i * 8, 62 + Math.sin(i * 0.5 + t * 4 + seed) * 22 * Math.sin(i * 0.17 + t)); c.stroke(); c.fillStyle = '#ffd23f'; for (let i = 0; i < 6; i++) { const h = 10 + Math.abs(Math.sin(t * 2 + i + seed)) * 26; c.fillRect(14 + i * 20, 122 - h, 13, h); } c.fillStyle = '#ff5fa2'; c.beginPath(); c.arc(214, 98, 16 + Math.sin(t * 5) * 4, 0, 7); c.fill(); }); });
    for (let i = 0; i < 14; i++) { const c = ['#ff4d6d', '#ffd23f', '#4dd06a', '#4aa8ff'][i % 4], b = mesh(i % 5 ? cyl(0.035, 0.035, 0.04, 12) : box(0.09, 0.05, 0.07, 0.015), freshToon(c, { emissive: c, emissiveIntensity: 0.2 }), 0.007); at(b, -0.62 + (i % 7) * 0.205, 1.0 + (i < 7 ? 0.045 : -0.02), 0.02 + (i < 7 ? 0 : 0.17), 0.28, 0, 0); g.add(b); blinkers.push(b.material); }
    add(g); return g;
  };
  consoleAt(-4.3, 1.9, H, '#17b8b0'); consoleAt(4.3, 0.4, -H, '#ff7a2f'); consoleAt(-1.9, 3.2, Math.PI, '#2bd4a4'); consoleAt(1.9, 3.2, Math.PI, '#17b8b0');
  ticks.push((t) => blinkers.forEach((m, i) => { m.emissiveIntensity = Math.sin(t * (1.5 + (i % 5) * 0.7) + i * 1.7) > 0.3 ? 1 : 0.08; }));

  // lockers, plant, lava lamp, posters
  for (let i = 0; i < 3; i++) add(at(group(mesh(box(0.62, 1.9, 0.5, 0.06), ['#ff4d6d', '#ffd23f', '#4aa8ff'][i], 0.015), at(mesh(box(0.36, 0.05, 0.03, 0.01), INK, 0), 0, 0.62, 0.25), at(mesh(box(0.36, 0.05, 0.03, 0.01), INK, 0), 0, 0.52, 0.25), at(mesh(ball(0.035, 1, 1, 1, 10), '#ffffff', 0.007), 0.2, 0, 0.27)), 4.35, 0.98, -2.7 + i * 0.68, 0, -H, 0));
  const plant = group(mesh(cyl(0.24, 0.17, 0.36), '#ff5fa2', 0.014)); for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 0.2 + (i % 3) * 0.08; plant.add(mesh(tube([[0, 0.15, 0], [Math.cos(a) * r * 0.4, 0.75 + (i % 3) * 0.12, Math.sin(a) * r * 0.4], [Math.cos(a) * r * 1.5, 0.62, Math.sin(a) * r * 1.5]], 0.045, 14, 6), i % 2 ? '#4dd06a' : '#2fae6b', 0.01)); }
  add(at(plant, -4.1, 0.18, -2.9));
  const lava = group(at(mesh(cyl(0.12, 0.17, 0.2), '#ffd23f', 0.012), 0, 0.1, 0), at(mesh(cyl(0.09, 0.12, 0.12), '#ffd23f', 0.012), 0, 0.88, 0), at(new T.Mesh(cyl(0.1, 0.15, 0.62), new T.MeshBasicMaterial({ color: '#9b4dff', transparent: true, opacity: 0.5 })), 0, 0.5, 0));
  const blobs = [0, 1, 2, 3].map((i) => { const b = new T.Mesh(ball(0.055, 1, 1.2, 1, 12), glow(i % 2 ? '#ff5fa2' : '#ffd23f')); lava.add(b); return b; });
  ticks.push((t) => blobs.forEach((b, i) => { b.position.set(Math.sin(t + i * 2) * 0.03, 0.5 + Math.sin(t * (0.5 + i * 0.13) + i * 1.9) * 0.22, 0); b.scale.setScalar(0.8 + Math.sin(t * 1.3 + i) * 0.25); }));
  add(at(lava, -1.5, 1.14, -3.22), at(mesh(box(0.5, 0.07, 0.4, 0.03), '#ff5fa2', 0.012), -1.5, 1.1, -3.24)); lava.userData.click = 'lava'; 
  const poster = (draw, x, y, z, ry, r = 0) => add(at(group(mesh(box(0.86, 1.1, 0.03, 0.01), '#fff3d6', 0.011), at(sticker(0.78, 1.02, canvasTex(256, 334, draw), false), 0, 0, 0.018)), x, y, z, 0, ry, r));
  poster((g) => { g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 256, 334); g.fillStyle = INK; g.font = '46px Lilita'; g.textAlign = 'center'; g.fillText('DO NOT', 128, 58); g.fillText('EAT THE', 128, 106); g.fillText('BOMB', 128, 154); g.fillStyle = '#ff4d6d'; g.beginPath(); g.arc(128, 246, 62, 0, 7); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(128, 246, 44, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(124, 254, 27, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.beginPath(); g.moveTo(140, 232); g.quadraticCurveTo(150, 206, 166, 216); g.stroke(); g.strokeStyle = '#ff4d6d'; g.lineWidth = 17; g.beginPath(); g.moveTo(84, 202); g.lineTo(172, 290); g.stroke(); }, -4.58, 1.95, -1.4, H, 0.04);
  poster((g) => { g.fillStyle = '#ff5fa2'; g.fillRect(0, 0, 256, 334); g.fillStyle = '#fff'; g.font = '40px Lilita'; g.textAlign = 'center'; g.fillText('EMPLOYEE', 128, 48); g.fillText('OF THE MONTH', 128, 92); g.fillStyle = '#fff3d6'; g.fillRect(48, 112, 160, 160); g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(128, 206, 48, 38, 0, 0, 7); g.fill(); g.beginPath(); g.arc(150, 164, 27, 0, 7); g.fill(); g.fillStyle = '#ff7a2f'; g.beginPath(); g.ellipse(182, 168, 15, 8, 0, 0, 7); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(156, 158, 5, 0, 7); g.fill(); g.font = '34px Lilita'; g.fillStyle = '#fff'; g.fillText('THE DUCK', 128, 312); }, 4.58, 2.0, -1.2, -H, -0.03);

  // the duck
  const duck = group(mesh(ball(0.12, 1.2, 0.85, 1), '#ffd23f', 0.011), at(mesh(ball(0.085), '#ffd23f', 0.011), 0.09, 0.14, 0), at(mesh(ball(0.045, 1.2, 0.5, 1, 12), '#ff7a2f', 0.008), 0.18, 0.13, 0), at(mesh(ball(0.014, 1, 1, 1, 8), INK, 0), 0.14, 0.17, 0.055), at(mesh(ball(0.014, 1, 1, 1, 8), INK, 0), 0.14, 0.17, -0.055));
  add(at(duck, -1.62, 1.04, 0.3, 0, 0.5, 0)); duck.traverse((o) => { o.userData.click = 'duck'; }); egg.duck = live(duck); live(lava);

  // disco ball, tucked up until someone finds it
  const disco = group(mesh(cyl(0.012, 0.012, 1.4, 6), '#ffffff', 0), at(new T.Mesh(new T.IcosahedronGeometry(0.27, 2), new T.MeshPhongMaterial({ color: '#dfe6ff', flatShading: true, shininess: 120, specular: '#ffffff' })), 0, -0.75, 0)); at(disco, 0, 4.9, -0.9); add(live(disco)); egg.disco = disco;
  const party = ['#ff3d9a', '#3dfcff', '#ffe83d', '#7a4cf0'].map((c, i) => { const l = new T.PointLight(c, 0, 7, 1.2); at(l, 0, 2.4, -0.4); add(l); return l; }); egg.party = 0;
  ticks.push((t, dt) => {
    disco.position.y += ((egg.party > 0 ? 3.9 : 4.9) - disco.position.y) * Math.min(1, dt * 3); disco.children[1].rotation.y = t * 1.5; egg.party = Math.max(0, egg.party - dt);
    party.forEach((l, i) => { l.intensity = egg.party > 0 ? 14 * (0.6 + 0.4 * Math.sin(t * 8 + i * 1.6)) : 0; l.position.set(Math.cos(t * 1.7 + i * H) * 2.4, 2.4, -0.4 + Math.sin(t * 1.7 + i * H) * 2.2); });
    duck.scale.y = 1 - Math.max(0, (egg.squeak || 0)) * 0.4; egg.squeak = Math.max(0, (egg.squeak || 0) - dt * 4);
  });

  // space
  const space = live(group()); add(space);
  const sky = new T.Mesh(new T.SphereGeometry(60, 24, 16), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, map: canvasTex(1024, 512, (g, W, Hh) => { const k = g.createLinearGradient(0, 0, 0, Hh); k.addColorStop(0, '#1a1060'); k.addColorStop(0.5, '#3b1d9e'); k.addColorStop(1, '#0f1c6b'); g.fillStyle = k; g.fillRect(0, 0, W, Hh); for (const [x, y, r, c] of [[200, 230, 170, '#ff4da633'], [330, 280, 140, '#4dd0ff2e'], [720, 240, 180, '#ff8a3d2b'], [850, 260, 130, '#b04dff40']]) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c.slice(0, 7) + '00'); g.fillStyle = q; g.fillRect(0, 0, W, Hh); } }) })); space.add(sky);
  const pts = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) { const v = new T.Vector3().randomDirection().multiplyScalar(45); pts.set([v.x, v.y, v.z], i * 3); } const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(pts, 3)); space.add(new T.Points(sg, new T.PointsMaterial({ color: '#ffffff', size: 0.32, fog: false })));
  const planet = (r, c, band, x, y, z, rg) => { const tex = canvasTex(128, 128, (g) => { g.fillStyle = c; g.fillRect(0, 0, 128, 128); g.fillStyle = band; for (let i = 0; i < 5; i++) g.fillRect(0, 12 + i * 25 + (i % 2) * 5, 128, 7 + (i % 3) * 5); }); const p = group(new T.Mesh(new T.SphereGeometry(r, 28, 20), freshToon('#ffffff', { map: tex }))); if (rg) { const q = new T.Mesh(new T.RingGeometry(r * 1.35, r * 2, 48), new T.MeshBasicMaterial({ color: rg, side: T.DoubleSide, transparent: true, opacity: 0.85 })); q.rotation.set(1.25, 0.3, 0); p.add(q); } at(p, x, y, z); space.add(p); ticks.push((t) => { p.rotation.y = t * 0.06; }); return p; };
  planet(4, '#ff7a5c', '#ffb08a', -11, 6, -24); planet(2.6, '#4dd0c8', '#9ff5dd', 8, 5.5, -20, '#ffd23f'); planet(1.1, '#ffd23f', '#ffb52e', 1, 8, -26); planet(3.4, '#b04dff', '#d59bff', 9, 4, 24, '#ff78b4'); planet(5, '#4aa8ff', '#9fd4ff', -10, 3, 26); 
  // a banana-powered saucer that drifts past now and then
  const ufo = group(mesh(ball(0.9, 1, 0.3, 1), '#c9d3ff', 0.03), at(new T.Mesh(ball(0.45), new T.MeshBasicMaterial({ color: '#8dfcff', transparent: true, opacity: 0.45 })), 0, 0.2, 0), at(banana(2.6), 0, 0.28, 0, 0, 0, 1.2)); for (let i = 0; i < 7; i++) ufo.add(at(new T.Mesh(ball(0.09, 1, 1, 1, 8), glow(i % 2 ? '#ffd23f' : '#ff5fa2')), Math.cos(i * 0.9) * 0.75, -0.1, Math.sin(i * 0.9) * 0.75)); ufo.traverse((o) => { o.userData.click = 'ufo'; }); add(live(ufo)); egg.ufo = ufo; egg.ufoSpin = 0;
  ticks.push((t, dt) => { const k = (t * 0.045) % 1; ufo.position.set(-13 + k * 26, 3.4 + Math.sin(t * 1.4) * 0.5, -11); egg.ufoSpin = Math.max(0, egg.ufoSpin - dt); ufo.rotation.set(Math.sin(t) * 0.15, t * (1 + egg.ufoSpin * 14), Math.sin(t * 1.4) * 0.2); });

  // light
  add(new T.HemisphereLight('#ffffff', '#8a5bff', 1.9));
  const sun = new T.DirectionalLight('#fff2d8', 2.1); sun.position.set(2.2, 5.2, -2.6); sun.target.position.set(0, 0.8, 0); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -3.6, right: 3.6, top: 3, bottom: -3, near: 1, far: 9 }); sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.02; add(sun, sun.target);
  // The ceiling would block the sun, and shadows from walls would swallow the room.
  root.traverse((o) => { if (o.isMesh && (o.position.y > 3.3 || Math.abs(o.parent?.position.x) > 4 || Math.abs(o.parent?.position.z) > 3)) o.castShadow = false; });
  const alarm = new T.PointLight('#ff2040', 0, 9, 1); at(alarm, 0, 2.9, 0.8); add(alarm);
  bake(root);
  return { root, egg, alarm, sun, tick: (t, dt) => ticks.forEach((f) => f(t, dt)) };
}
