// A seated monkey: sculpted in Blender (art/monkeys.py), animated here. Rubber-hose arms, ten real fingers, a face
// with moods. Faces +z, floor at y = 0. Its own left is +x, so someone looking at it sees its right hand on the left.
import { T, mesh, group, at, ball, cyl, pill, freshToon, toon, vinyl, tintInk, INK, LAYER_DECOR, damp } from './kit.js';

export const CAST = {
  blind: { name: 'Bump', suit: '#ff7a1f', trim: '#ffe14d', stool: '#ffd23f', brow: '#6b3018', lid: '#e9a878', iris: '#b86bff' },
  deaf: { name: 'Echo', suit: '#12c4ba', trim: '#fff6e0', stool: '#ff8a4d', brow: '#a8540f', lid: '#f2b97e', iris: '#22b573' },
  mute: { name: 'Zip', suit: '#ff4f9e', trim: '#ffe95c', stool: '#ffd23f', brow: '#3b4fc4', lid: '#eab3b4', iris: '#3f7bff' },
};
const H = Math.PI / 2;

// ---------- gestures ----------
// Each returns hand targets { p: [x,y,z], r: [x,y,z], f: [thumb, index, middle, ring, pinky] curl 0..1 }.
// Identity rotation = fingers up, palm forward. Written for the right hand (x < 0); mir() makes the left.
const OPEN = [0, 0, 0, 0, 0], FIST = [1, 1, 1, 1, 1], POINT = [1, 0, 1, 1, 1];
const hand = (p, r, f, s = 0) => ({ p, r, f, s });
const mir = (h) => ({ p: [-h.p[0], h.p[1], h.p[2]], r: [h.r[0], -h.r[1], -h.r[2]], f: h.f, s: h.s });
export const REST = hand([-0.3, 0.99, 0.5], [H, 0, 0.12], [0.3, 0.25, 0.25, 0.25, 0.25]);
const both = (h) => ({ R: h, L: mir(h) });
const fingersFor = (n) => [n >= 5 ? 0 : 1, n >= 1 ? 0 : 1, n >= 2 ? 0 : 1, n >= 3 ? 0 : 1, n >= 4 ? 0 : 1];

export const GESTURES = {
  up: { name: 'Up', f: (t) => ({ R: hand([-0.46, 1.66 + Math.sin(t * 9) * 0.05, 0.34], [0, 0, 0], POINT) }) },
  down: { name: 'Down', f: (t) => ({ R: hand([-0.5, 1.42 - Math.sin(t * 9) * 0.05, 0.42], [0, 0, Math.PI], POINT) }) },
  // Named for what the monkey watching sees: "left" points to the viewer's left.
  left: { name: 'Left', f: (t) => ({ R: hand([-0.5 - Math.sin(t * 9) * 0.05, 1.42, 0.42], [0, 0, H], POINT) }) },
  right: { name: 'Right', f: (t) => ({ L: mir(hand([-0.5 - Math.sin(t * 9) * 0.05, 1.42, 0.42], [0, 0, H], POINT)) }) },
  cut: { name: 'Cut', f: (t) => ({ R: hand([-0.45, 1.5, 0.42], [0, 0, 0.1], [1, 0, 0, 1, 1], 0.1 + Math.abs(Math.sin(t * 7)) * 0.5) }) },
  press: { name: 'Press', f: (t) => ({ R: hand([-0.34, 1.34, 0.42 + Math.max(0, Math.sin(t * 8)) * 0.16], [H, 0, 0], POINT) }) },
  hold: { name: 'Hold', f: (t) => ({ ...both(hand([-0.17, 1.2 + Math.sin(t * 24) * 0.006, 0.52], [H, 0, -0.2], OPEN)), mood: 'strain' }) },
  stop: { name: 'Stop', f: (t) => ({ R: hand([-0.42, 1.5, 0.52 + Math.sin(t * 6) * 0.03], [-0.1, 0, 0], OPEN), mood: 'stern' }) },
  yes: { name: 'Yes', f: (t) => ({ R: hand([-0.44, 1.42, 0.42], [0, 0, H], [0, 1, 1, 1, 1]), nod: Math.sin(t * 9) * 0.18, mood: 'happy' }) },
  no: { name: 'No', f: (t) => ({ R: hand([-0.44, 1.46, 0.42], [0, 0, -H], [0, 1, 1, 1, 1]), shake: Math.sin(t * 9) * 0.35, mood: 'stern' }) },
  shrug: { name: 'No idea', f: (t) => ({ ...both(hand([-0.62, 1.36 + Math.sin(t * 5) * 0.03, 0.2], [-1.0, 0, H], OPEN)), tilt: Math.sin(t * 2.5) * 0.18, mood: 'worry' }) },
  beg: { name: 'Begging', f: (t) => ({ ...both(hand([-0.055, 1.18 + Math.sin(t * 11) * 0.03, 0.5], [0.25, H, 0], [0.2, 0, 0, 0, 0])), tilt: 0.12, mood: 'plead' }) },
  rude: { name: 'Rude', f: (t) => ({ R: hand([-0.42, 1.52 + Math.sin(t * 5) * 0.03, 0.44], [0, Math.PI, 0], [1, 1, 0, 1, 1]), mood: 'smug' }) },
  facepalm: { name: 'Facepalm', f: (t) => ({ R: hand([-0.1, 1.42, 0.52], [0.1, Math.PI, -0.35], OPEN), nod: 0.22, shake: Math.sin(t * 5) * 0.12, mood: 'stern' }) },
  clap: { name: 'Clap', f: (t) => ({ ...both(hand([-0.06 - Math.abs(Math.sin(t * 10)) * 0.2, 1.24, 0.5], [0.3, H, 0], [0.2, 0, 0, 0, 0])), mood: 'happy' }) },
  dance: { name: 'Dance', f: (t) => ({ R: hand([-0.5, 1.45 + Math.sin(t * 8) * 0.25, 0.3], [0, 0, 0.3], POINT), L: mir(hand([-0.5, 1.45 - Math.sin(t * 8) * 0.25, 0.3], [0, 0, 0.3], POINT)), tilt: Math.sin(t * 8) * 0.2, hop: Math.abs(Math.sin(t * 8)) * 0.07, mood: 'happy' }) },
};
for (let n = 1; n <= 9; n++) {
  GESTURES['n' + n] = { name: String(n), f: (t) => {
    const y = 1.52 + Math.sin(t * 5) * 0.02, a = hand([-0.5, y, 0.36], [0, 0, 0.08], fingersFor(Math.min(n, 5)));
    return n > 5 ? { R: a, L: mir(hand([-0.5, y, 0.36], [0, 0, 0.08], fingersFor(n - 5))) } : { R: a };
  } };
}

// ---------- parts ----------
let art = null;
export async function loadMonkeys(onProgress) {
  const g = await new T.GLTFLoader().loadAsync(new URL('../models/monkeys.glb', import.meta.url).href, onProgress); art = {};
  g.scene.traverse((o) => { if (o.isMesh) art[o.name] = o; });
}
const skin = (geo, mat, w, own) => { const m = new T.Mesh(geo, mat), o = new T.Mesh(geo, tintInk(w)); o.layers.set(LAYER_DECOR); o.raycast = () => {}; m.castShadow = m.receiveShadow = true; m.add(o); return m; };

// Same numbers as FINGERS in art/monkeys.py.
const FINGERS = [[-0.098, 0.052, 0.018, 0.062, 0.0345], ...[[0.074, 0.0275], [0.086, 0.0285], [0.078, 0.0275], [0.06, 0.025]].map(([a, r], i) => [-(0.078 - i * 0.052), 0.168, 0, a, r])];
function makeHand(s, trim) {
  // s = +1 for the left hand. Fingers bend towards +z (the palm side).
  const src = art[s > 0 ? 'hand_l' : 'hand_r'], g = group(), bones = { palm: new T.Bone() };
  g.fingers = FINGERS.map(([x, y, z, a, r], i) => {
    const root = new T.Bone(), mid = new T.Bone(); root.position.set(s * x, y, z); mid.position.y = a + r * 0.4; root.add(mid); bones.palm.add(root); bones[`f${i}r`] = root; bones[`f${i}m`] = mid; return { root, mid, curl: 0, i };
  });
  g.s = s; g.spread = 0; g.add(bones.palm); bend(g); g.updateMatrixWorld(true);
  const sk = new T.Skeleton(src.skeleton.bones.map((b) => bones[b.name.replace(/_\d+$/, '')] || bones.palm));
  for (const [mat, line] of [[vinyl({ vertexColors: true }), false], [tintInk(0.009), true]]) { const m = new T.SkinnedMesh(src.geometry, mat); m.bind(sk, new T.Matrix4()); m.frustumCulled = false; m.raycast = () => {}; if (line) m.layers.set(LAYER_DECOR); else { m.castShadow = m.receiveShadow = true; g.mat = mat; } g.add(m); }
  g.add(at(mesh(new T.TorusGeometry(0.066, 0.031, 12, 28), vinyl({ color: trim }), 0.009), 0, -0.02, 0, H, 0, 0));
  g.scale.setScalar(1.2);
  return g;
}
function bend(h) {
  for (const f of h.fingers) {
    const c = f.curl;
    if (f.i === 0) { f.root.rotation.set(c * 0.9, 0, h.s * (0.85 - c * 1.75)); f.mid.rotation.x = c * 0.5; }
    else {
      const fan = (f.i - 2.5) * 0.17 * (1 - c), sp = f.i === 1 ? h.spread : f.i === 2 ? -h.spread : 0;
      f.root.rotation.set(c * 1.75, 0, -h.s * (fan - sp * 0.5)); f.mid.rotation.x = c * 1.65;
    }
  }
}

// A rubber-hose sleeve, bent along a curve from shoulder to wrist every frame.
const RINGS = 14, SIDES = 12;
class Hose {
  constructor(color) {
    const n = (RINGS + 1) * (SIDES + 1), g = this.g = new T.BufferGeometry(), idx = [];
    g.setAttribute('position', new T.BufferAttribute(this.p = new Float32Array(n * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(this.n = new Float32Array(n * 3), 3));
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) { const a = i * (SIDES + 1) + j, b = a + SIDES + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setIndex(idx); this.mesh = mesh(g, vinyl({ color, side: T.DoubleSide }), 0.012); this.mesh.frustumCulled = this.mesh.children[0].frustumCulled = false; this.mesh.raycast = () => {};
  }
  set(A, B, C) {
    let u = HU.set(1, 0, 0), k = 0; const len = A.distanceTo(B) + B.distanceTo(C), thin = Math.max(0.72, Math.min(1.12, 0.78 / len));
    for (let i = 0; i <= RINGS; i++) {
      const t = i / RINGS, q = 1 - t; HP.set(0, 0, 0).addScaledVector(A, q * q).addScaledVector(B, 2 * q * t).addScaledVector(C, t * t); HT.set(0, 0, 0).addScaledVector(A, -2 * q).addScaledVector(B, 2 * q - 2 * t).addScaledVector(C, 2 * t).normalize();
      u.addScaledVector(HT, -u.dot(HT)).normalize(); HV.crossVectors(HT, u);
      const r = (0.092 - 0.022 * Math.sin(t * Math.PI * 0.62)) * thin * (i === 0 ? 0.85 : 1);
      for (let j = 0; j <= SIDES; j++, k += 3) { const a = j / SIDES * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (let x = 0; x < 3; x++) { const e = 'xyz'[x], N = u[e] * c + HV[e] * s; this.n[k + x] = N; this.p[k + x] = HP[e] + N * r; } }
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true;
  }
}
const HU = new T.Vector3(), HV = new T.Vector3(), HP = new T.Vector3(), HT = new T.Vector3();

// Eyes live in a squashed unit ball: caps that turn with the gaze, a shine that stays put, and lids.
const cap = (r, th, col) => { const g = new T.SphereGeometry(r, 28, 8, 0, Math.PI * 2, 0, th).rotateX(H), n = g.attributes.position.count, c = new Float32Array(n * 3), a = new T.Color(col[0]), b = new T.Color(col[1]), k = new T.Color(); for (let i = 0; i < n; i++) k.lerpColors(b, a, Math.max(0, Math.min(1, g.attributes.position.getY(i) / Math.sin(th) * 0.5 + 0.5))).toArray(c, i * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
const lidGeo = new T.SphereGeometry(1.08, 26, 12, 0, Math.PI * 2, 0, H);
const shineGeo = T.mergeGeometries([cap(1.06, 0.2, ['#fff', '#fff']).rotateY(-0.24).rotateX(-0.33), cap(1.06, 0.1, ['#fff', '#fff']).rotateY(0.26).rotateX(0.3)]);
function makeEye(s, c) {
  const e = group(), iris = new T.Color(c.iris), dark = '#' + iris.clone().multiplyScalar(0.22).getHexString(), lite = '#' + iris.clone().lerp(new T.Color('#ffffff'), 0.45).getHexString();
  const white = mesh(new T.SphereGeometry(1, 30, 20), vinyl({ color: '#ffffff' }), 0); const ln = new T.Mesh(new T.SphereGeometry(1.085, 30, 20), toon(INK, { side: T.BackSide })); ln.layers.set(LAYER_DECOR);
  const pu = e.pu = new T.Mesh(T.mergeGeometries([cap(1.02, 0.72, [dark, dark]), cap(1.03, 0.64, ['#' + iris.clone().multiplyScalar(0.55).getHexString(), lite]), cap(1.04, 0.42, [INK, INK])]), new T.MeshBasicMaterial({ vertexColors: true }));
  const shine = new T.Mesh(shineGeo, new T.MeshBasicMaterial({ color: '#ffffff' })), lm = vinyl({ color: c.lid });
  e.up = mesh(lidGeo, lm, 0); e.low = mesh(lidGeo, vinyl({ color: '#ffe0c0' }), 0); e.lid = 0; e.cheek = 0;
  e.add(white, ln, pu, shine, e.up, e.low); at(e, s * 0.15, 0.335, 0.343, 0, s * 0.16, 0); e.scale.copy(e.size = new T.Vector3(0.128, 0.158, 0.08)); return e;
}
function makeMouth() {
  const g = group(), sh = new T.Shape(); sh.moveTo(-0.085, 0.03); sh.quadraticCurveTo(0, 0.012, 0.085, 0.03); sh.bezierCurveTo(0.085, -0.075, -0.085, -0.075, -0.085, 0.03);
  const ex = { depth: 0.02, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 16 };
  const open = g.open = group(mesh(new T.ExtrudeGeometry(sh, ex), toon('#6d1236'), 0)); open.add(at(new T.Mesh(ball(0.042, 1.1, 0.62, 0.3, 16), vinyl({ color: '#ff6f91' })), 0, -0.026, 0.028), at(new T.Mesh(pill(0.0115, 0.085), toon('#ffffff')), 0, 0.0155, 0.027, 0, 0, H));
  const line = g.line = new T.Mesh(new T.TorusGeometry(0.052, 0.0085, 8, 20, 2.2).rotateZ(-H - 1.1).translate(0, 0.052, 0), toon('#7a2b3c')); line.position.z = 0.025;
  g.add(open, line); return at(g, 0, 0.082, 0.408, 0.16, 0, 0);
}

const V = (a) => new T.Vector3(...a), tmp = new T.Vector3(), eul = new T.Euler(), q = new T.Quaternion();
const ARM = 0.36;

export class Monkey {
  constructor(role) {
    const c = CAST[role]; this.role = role; this.root = group(); this.t = Math.random() * 10; this.mood = 'ok'; this.act = null; this.actT = 0; this.look = [0, 0]; this.talkT = 0; this.wob = 0; this.reach = null; this.idle = null; this.squash = 0; this.ear = 0;
    this.root.add(at(mesh(cyl(0.35, 0.31, 0.13, 32), vinyl({ color: c.stool }), 0.014), 0, 0.42, 0), at(mesh(cyl(0.07, 0.09, 0.36, 16), vinyl({ color: '#a99cf0' }), 0.012), 0, 0.22, 0), at(mesh(cyl(0.27, 0.34, 0.09, 32), vinyl({ color: '#6a5bd6' }), 0.014), 0, 0.05, 0));
    this.mat = vinyl({ vertexColors: true }); this.mats = [this.mat];
    const body = this.body = group(skin(art[role + '_body'].geometry, this.mat, 0.0135)), head = this.head = group(skin(art[role + '_head'].geometry, this.mat, 0.0145)); body.position.y = 0.56; head.position.y = 1.3;
    this.lights = ['#ff3d63', '#3fe07a', '#3fa9ff'].map((col, i) => { const l = new T.Mesh(ball(0.02, 1, 1, 0.7, 12), freshToon(col, { emissive: col, emissiveIntensity: 0.7 })); at(l, -0.055 + i * 0.055, 0.43, { blind: 0.284, deaf: 0.257, mute: 0.244 }[role]); body.add(l); return l; });
    this.eyes = []; this.brows = [];
    for (const s of [-1, 1]) {
      if (role !== 'blind') { const e = makeEye(s, c); this.eyes.push(e); head.add(e); }
      const b = mesh(pill(0.0215, 0.085), vinyl({ color: c.brow }), 0); at(b, s * 0.15, 0.53, role === 'blind' ? 0.35 : 0.375, -0.2, 0, H); b.s = s; this.brows.push(b); head.add(b);
    }
    this.mouth = makeMouth(); if (role !== 'mute') head.add(this.mouth);
    this.arms = [-1, 1].map((s) => {
      const hose = new Hose(c.suit), h = makeHand(s, c.trim); this.root.add(hose.mesh, h); this.mats.push(h.mat, hose.mesh.material);
      const r = s > 0 ? mir(REST) : REST; return { s, hose, hand: h, pos: V(r.p), rot: new T.Quaternion().setFromEuler(eul.set(...r.r)), wob: 0 };
    });
    this.colors = this.mats.map((m) => m.color.clone());
    this.root.add(body, head); this.root.traverse((o) => { o.userData.monkey = role; });
    this.tick(0.016);
  }
  gesture(name) { this.act = GESTURES[name] ? name : null; this.actT = 0; this.squash = 0.6; }
  // Put the right index fingertip on a world position. `push` stretches it a little further.
  reachTo(v, push = 0) {
    const p = this.root.worldToLocal(v.clone()), rot = [H * 0.72, 0, 0.12], d = tmp.set(0, 1, 0).applyEuler(eul.set(...rot)), off = new T.Vector3(0.135, 0, 0).applyEuler(eul);
    p.addScaledVector(d, -0.42 + push).sub(off); this.reach = { p: p.toArray(), r: rot, f: POINT, s: 0 };
  }
  lookAt(v, k = 1) { const p = this.root.worldToLocal(v.clone()); p.y -= 1.65; this.look = [Math.max(-1.1, Math.min(1.1, Math.atan2(p.x, p.z))) * k, Math.max(-0.5, Math.min(0.5, -Math.atan2(p.y, Math.hypot(p.x, p.z)))) * k]; }
  poke() { this.wob = 1; this.squash = 1; }
  // Make it a first-person body: keep only the arms.
  // Zip's would hold its hands right in front of the camera, so it gets none (the HUD shows the gesture).
  own(on) { this.head.visible = this.body.visible = !on; for (const a of this.arms) a.hand.visible = a.hose.mesh.visible = !on || this.role !== 'mute'; }

  tick(dt) {
    this.t += dt; this.actT += dt; this.talkT = Math.max(0, this.talkT - dt); this.wob = damp(this.wob, 0, 3, dt); this.squash = damp(this.squash, 0, 7, dt);
    const t = this.t, name = this.act || this.idle;
    if (this.act && this.actT > (this.hold || 3.2)) this.act = null;
    const p = name ? GESTURES[name].f(this.act ? this.actT : t) : {}, mood = p.mood || this.mood;
    const sq = Math.sin(this.squash * 12) * this.squash * 0.06, br = Math.sin(t * 2.4) * 0.012;
    const hop = (p.hop || 0) + (mood === 'dizzy' ? 0 : 0);
    this.body.scale.set(1 - br * 0.5 - sq, 1 + br + sq, 1 - br * 0.5 - sq);
    this.head.position.y = damp(this.head.position.y, 1.3 + hop + br * 0.8, 14, dt) ; this.head.scale.set(1 - sq, 1 + sq, 1 - sq);
    const wy = Math.sin(t * 22) * this.wob * 0.35, dz = mood === 'dizzy' ? Math.sin(t * 3) * 0.2 : 0;
    this.head.rotation.x = damp(this.head.rotation.x, (p.nod || 0) + this.look[1] + Math.sin(t * 1.3) * 0.02, 12, dt);
    this.head.rotation.y = damp(this.head.rotation.y, (p.shake || 0) + this.look[0] + wy, 12, dt);
    this.head.rotation.z = damp(this.head.rotation.z, (p.tilt || 0) + dz + Math.sin(t * 0.9) * 0.025, 10, dt);
    // face: [upper lid, lower lid, lid tilt, brow tilt, brow lift, mouth (-1 sad .. 1 grin), open, iris size]
    const blink = (t * 0.27) % 1 > 0.97 || (t * 0.27 + 0.93) % 3 > 2.975, M = { ok: [0.06, 0, 0, -0.06, 0, 0.8, 0, 1], happy: [0.02, 0.3, 0, -0.14, 0.03, 1, 0.75, 1.08], worry: [0.1, 0, -0.22, -0.42, 0.01, -0.7, 0, 0.92], plead: [0, 0.08, -0.12, -0.5, 0.02, -0.5, 0, 1.28], stern: [0.36, 0.1, 0.32, 0.42, -0.035, -0.6, 0, 0.92], smug: [0.44, 0.16, 0.06, 0.1, 0, 1, 0, 0.95], strain: [0.46, 0.4, 0.25, 0.5, -0.04, -0.4, 0.35, 0.8], panic: [-0.05, -0.05, -0.1, -0.34, 0.05, -0.6, 0.85, 0.62], dizzy: [0.3, 0.1, 0, -0.25, 0, -0.5, 0.3, 0.75] }[mood] || [0, 0, 0, 0, 0, 0.8, 0, 1];
    this.eyes.forEach((e, i) => {
      const s = i ? 1 : -1, dz = mood === 'dizzy' ? 0.45 : 0; e.lid = damp(e.lid, blink ? 1 : M[0], blink ? 45 : 22, dt); e.cheek = damp(e.cheek, blink ? 0.12 : M[1], 16, dt);
      e.up.rotation.set(-1.3 + e.lid * 2.75, 0, 0); e.up.rotation.order = 'ZXY'; e.up.rotation.z = damp(e.up.rotation.z, -s * M[2], 14, dt); e.up.visible = e.lid > 0.03; e.low.rotation.set(Math.PI + 1.3 - e.cheek * 2.3, 0, 0); e.low.visible = e.cheek > 0.03;
      const px = dz ? Math.cos(t * 9 + i * 2) * dz : Math.sin(t * 0.6) * 0.07 + Math.max(-0.42, Math.min(0.42, this.look[0] * 0.5)), py = dz ? Math.sin(t * 9 + i * 2) * dz : Math.max(-0.3, Math.min(0.3, this.look[1] * 0.6)) + 0.03;
      e.pu.rotation.y = damp(e.pu.rotation.y, px - s * 0.13, 16, dt); e.pu.rotation.x = damp(e.pu.rotation.x, py, 16, dt);
      const k = damp(e.k || 1, M[7], 12, dt); e.k = k; e.pu.scale.set(k, k, 1 + (1 - k) * 0.03);
      const big = mood === 'panic' || mood === 'plead' ? 1.1 : 1; e.scale.x = damp(e.scale.x, e.size.x * big, 12, dt); e.scale.y = damp(e.scale.y, e.size.y * big, 12, dt);
    });
    for (const b of this.brows) { b.rotation.z = damp(b.rotation.z, H + b.s * M[3], 14, dt); b.position.y = damp(b.position.y, (this.role === 'blind' ? 0.525 : 0.532) + M[4] + (this.talkT > 0 ? Math.sin(t * 9) * 0.008 : 0), 14, dt); }
    const talk = this.talkT > 0 ? 0.3 + Math.abs(Math.sin(t * 17)) * 0.7 : 0, op = this.op = damp(this.op || 0, Math.max(talk, M[6]), 26, dt), mo = this.mouth;
    mo.open.visible = op > 0.1; mo.line.visible = !mo.open.visible; mo.open.scale.set(0.8 + op * 0.25 - talk * 0.15, Math.max(0.12, op * 1.15), 1); mo.line.scale.y = damp(mo.line.scale.y, M[5], 14, dt); mo.line.position.y = damp(mo.line.position.y, M[5] < 0 ? -0.045 : 0, 14, dt); mo.line.scale.x = 0.9 + Math.abs(M[5]) * 0.25;
    this.lights.forEach((l, i) => { l.material.emissiveIntensity = (Math.sin(t * 3 + i * 2) > 0.2 ? 1.1 : 0.1); });
    // arms
    for (const a of this.arms) {
      let h = a.s > 0 ? p.L : p.R;
      if (!h && this.reach && a.s < 0) h = this.reach;
      h ||= a.s > 0 ? mir(REST) : REST;
      const k = 1 - Math.exp(-dt * (h === this.reach ? 26 : 13));
      a.pos.lerp(tmp.set(...h.p), k); a.rot.slerp(q.setFromEuler(eul.set(...h.r)), k);
      a.hand.position.copy(a.pos); a.hand.quaternion.copy(a.rot); a.hand.spread = damp(a.hand.spread, h.s || 0, 20, dt);
      for (const f of a.hand.fingers) f.curl = damp(f.curl, h.f[f.i], 16, dt);
      bend(a.hand); this.pose(a);
    }
  }
  // Shoulder to wrist with the elbow hanging down and out, then one smooth curve through it.
  pose(a) {
    const S = PS.set(a.s * 0.245, 1.03, 0.0), W = PW.set(0, -0.045, 0).applyQuaternion(a.rot).add(a.pos), d = PD.subVectors(W, S), len = Math.min(d.length(), ARM * 2 - 0.004) || 0.01, stretch = Math.max(1, d.length() / (ARM * 2 - 0.004));
    d.normalize(); const L = ARM * stretch, pole = PP.set(a.s * 0.7, -1, -0.25); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const half = (len * stretch) / 2, E = PE.copy(S).addScaledVector(d, half).addScaledVector(pole, Math.sqrt(Math.max(0, L * L - half * half)) * 1.5);
    a.hose.set(S, E, W);
  }
  soot(on) { this.mats.forEach((m, i) => m.color.copy(this.colors[i]).multiply(on ? SOOT : WHITE)); }
}
const PS = new T.Vector3(), PW = new T.Vector3(), PD = new T.Vector3(), PP = new T.Vector3(), PE = new T.Vector3(), SOOT = new T.Color('#8f98b8'), WHITE = new T.Color('#ffffff');
