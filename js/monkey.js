// A seated monkey: two jointed arms, ten real fingers, a face with moods. Faces +z, floor at y = 0.
// Its own left is +x, so someone looking at it sees its right hand on the left.
import { T, mesh, group, at, box, ball, cyl, pill, ring, tube, toon, freshToon, INK, damp, bake, live } from './kit.js';

export const CAST = {
  blind: { name: 'Bump', sense: 'blind', fur: '#a45a34', suit: '#ff7a2f', trim: '#ffd23f' },
  deaf: { name: 'Echo', sense: 'deaf', fur: '#e8912f', suit: '#17b8b0', trim: '#fff3d6' },
  mute: { name: 'Zip', sense: 'mute', fur: '#7f93d6', suit: '#ff5fa2', trim: '#ffe86b' },
};
const SKIN = '#ffd9ad', H = Math.PI / 2;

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
  shrug: { name: 'No idea', f: (t) => ({ ...both(hand([-0.62, 1.36 + Math.sin(t * 5) * 0.03, 0.2], [-H, 0, H], OPEN)), tilt: Math.sin(t * 2.5) * 0.18, mood: 'worry' }) },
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
function makeHand(s) {
  // s = +1 for the left hand. Fingers bend towards +z (the palm side).
  const g = group(), palm = mesh(box(0.19, 0.17, 0.085, 0.04), SKIN, 0.01); palm.position.y = 0.09; g.add(palm);
  const cuff = mesh(cyl(0.075, 0.085, 0.07, 16), '#ffffff', 0.01); cuff.position.y = -0.01; g.add(cuff); g.cuff = cuff;
  const fingers = [];
  for (let i = 0; i < 5; i++) {
    const thumb = i === 0, root = group(), mid = group(), len = thumb ? 0.062 : [0, 0.075, 0.088, 0.08, 0.062][i], r = thumb ? 0.028 : 0.0235;
    const a = mesh(pill(r, len), SKIN, 0.009), b = mesh(pill(r * 0.96, len * 0.8), SKIN, 0.009);
    a.position.y = len / 2; mid.position.y = len + r * 0.4; b.position.y = len * 0.4 + r * 0.3; mid.add(b); root.add(a, mid);
    // Index sits next to the thumb, on the side of the hand nearest the body when the palm faces forward.
    if (thumb) root.position.set(-s * 0.092, 0.05, 0.02); else root.position.set(-s * (0.072 - (i - 1) * 0.048), 0.165, 0);
    g.add(root); fingers.push({ root, mid, curl: 0.3, i });
  }
  g.fingers = fingers; g.s = s; g.spread = 0; g.scale.setScalar(1.22);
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

const V = (a) => new T.Vector3(...a), UP = new T.Vector3(0, 1, 0), tmp = new T.Vector3(), eul = new T.Euler(), q = new T.Quaternion();
const ARM = 0.36;

export class Monkey {
  constructor(role) {
    const c = CAST[role]; this.role = role; this.root = group(); this.t = Math.random() * 10; this.mood = 'ok'; this.act = null; this.actT = 0; this.look = [0, 0]; this.talkT = 0; this.wob = 0; this.reach = null; this.idle = null; this.squash = 0;
    const body = this.body = group(), head = this.head = group();
    // stool
    this.root.add(at(mesh(cyl(0.34, 0.3, 0.12), c.trim, 0.014), 0, 0.5, 0), at(mesh(cyl(0.07, 0.07, 0.4, 14), '#8f86c9', 0.012), 0, 0.25, 0), at(mesh(cyl(0.28, 0.33, 0.08), '#5b4fb3', 0.014), 0, 0.05, 0));
    // body in a space suit
    body.position.y = 0.56;
    body.add(at(mesh(ball(0.32, 1, 1.12, 0.9), c.suit, 0.016), 0, 0.3, 0), at(mesh(ring(0.2, 0.055), c.trim, 0.012), 0, 0.62, 0, H, 0, 0),
      at(mesh(box(0.24, 0.16, 0.05, 0.03), c.trim, 0.01), 0, 0.32, 0.275, -0.1, 0, 0));
    this.lights = ['#ff4d6d', '#4dd06a', '#4aa8ff'].map((col, i) => { const l = new T.Mesh(ball(0.022, 1, 1, 1, 10), freshToon(col, { emissive: col, emissiveIntensity: 0.7 })); at(l, -0.065 + i * 0.065, 0.32, 0.31); body.add(l); return l; });
    for (const s of [-1, 1]) body.add(at(mesh(pill(0.105, 0.24), c.suit, 0.014), s * 0.2, 0.05, 0.22, H, 0, s * -0.25), at(mesh(ball(0.12, 1, 0.8, 1.35), c.trim, 0.014), s * 0.26, -0.1, 0.42));
    body.add(mesh(tube([[0, 0.1, -0.26], [0.2, 0.02, -0.5], [0.44, 0.25, -0.52], [0.4, 0.55, -0.45], [0.26, 0.5, -0.46]], 0.045), c.fur, 0.013));
    // head
    head.position.y = 1.36;
    const F = toon(c.fur), skin = toon(SKIN); this.tint = freshToon('#ffffff', { vertexColors: true });
    head.add(at(mesh(ball(0.37, 1.1, 0.96, 0.98, 30), F, 0.017), 0, 0.27, 0));
    for (const s of [-1, 1]) head.add(at(mesh(ball(0.145, 1, 1.05, 0.5), F, 0.014), s * 0.42, 0.25, -0.03, 0, s * -0.35, 0), at(mesh(ball(0.09, 1, 1.05, 0.4), skin, 0), s * 0.435, 0.25, 0.03, 0, s * -0.35, 0));
    head.add(at(mesh(ball(0.19, 1.05, 1.15, 0.6), skin, 0), -0.125, 0.33, 0.235, -0.15, -0.28, 0), at(mesh(ball(0.19, 1.05, 1.15, 0.6), skin, 0), 0.125, 0.33, 0.235, -0.15, 0.28, 0), at(mesh(ball(0.235, 1.16, 0.74, 0.8), skin, 0.012), 0, 0.115, 0.235));
    for (const s of [-1, 1]) head.add(at(mesh(ball(0.018, 1, 0.7, 0.6, 10), INK, 0), s * 0.035, 0.195, 0.418), at(mesh(ball(0.05, 1, 0.6, 0.3, 12), '#ff9d8a', 0), s * 0.2, 0.13, 0.365, 0, s * 0.6, 0));
    // a tuft of hair each
    const tuft = { blind: [[-0.08, 0.4], [0, 0], [0.09, -0.4]], deaf: [[-0.05, 0.25], [0.04, -0.3]], mute: [[0, 0.75], [0.05, 0.35]] }[role];
    for (const [x, r] of tuft) head.add(at(mesh(new T.ConeGeometry(0.06, 0.2, 10), F, 0.012), x, 0.68, 0, -0.2, 0, r));
    // eyes, brows, mouth
    this.eyes = []; this.brows = [];
    for (const s of [-1, 1]) {
      const e = group(), white = mesh(ball(0.098, 1, 1.22, 0.62), '#ffffff', 0.011), pu = group(at(new T.Mesh(ball(0.052, 1, 1.15, 0.5, 16), toon(INK)), 0, 0, 0), at(new T.Mesh(ball(0.018, 1, 1, 0.6, 10), toon('#ffffff', { emissive: '#ffffff' })), 0.016, 0.024, 0.026));
      live(e); e.add(white, pu); e.pu = pu; at(e, s * 0.112, 0.36, 0.315); this.eyes.push(e);
      const b = mesh(pill(0.02, 0.1), toon(INK), 0); at(b, s * 0.12, 0.53, 0.33, 0, 0, H); b.s = s; live(b); this.brows.push(b); head.add(b);
      if (role !== 'blind') head.add(e);
    }
    this.mouth = new T.Mesh(ball(0.1, 1, 1, 0.35, 18), toon('#7a1f3d')); at(this.mouth, 0, 0.055, 0.405, 0.25, 0, 0);
    const tongue = new T.Mesh(ball(0.055, 1, 0.6, 0.5, 14), toon('#ff7a8f')); at(tongue, 0, -0.045, 0.02); this.mouth.add(tongue); live(this.mouth);
    if (role !== 'mute') head.add(this.mouth);
    if (role === 'blind') {
      const band = new T.CylinderGeometry(0.405, 0.4, 0.17, 36, 1, true);
      head.add(at(mesh(band, freshToon('#5b3fd6', { side: T.DoubleSide }), 0.014), 0, 0.36, 0.012), at(mesh(ball(0.06), '#5b3fd6', 0.012), 0.1, 0.36, -0.4), at(mesh(box(0.1, 0.24, 0.03, 0.015), '#5b3fd6', 0.011), 0.18, 0.26, -0.42, 0.2, 0, 0.5), at(mesh(box(0.1, 0.24, 0.03, 0.015), '#5b3fd6', 0.011), 0.06, 0.24, -0.43, 0.2, 0, -0.2));
      for (const s of [-1, 1]) head.add(at(mesh(ring(0.055, 0.012, Math.PI, 14), '#ffd23f', 0), s * 0.13, 0.35, 0.405, -0.05, s * 0.3, Math.PI)); // sewn-on sleepy eyes
    }
    if (role === 'deaf') {
      head.add(at(mesh(ring(0.42, 0.035, Math.PI), '#ff3d5a', 0.013), 0, 0.29, 0));
      for (const s of [-1, 1]) head.add(at(mesh(cyl(0.15, 0.17, 0.12), '#ff3d5a', 0.014), s * 0.44, 0.27, 0, 0, 0, H), at(mesh(cyl(0.09, 0.09, 0.14), '#ffd23f', 0.011), s * 0.455, 0.27, 0, 0, 0, H));
    }
    if (role === 'mute') for (const r of [0.45, -0.45]) head.add(at(mesh(box(0.3, 0.075, 0.03, 0.01), '#f4f1ff', 0.011), 0, 0.075, 0.43 + (r > 0 ? 0.012 : 0), 0.2, 0, r));
    bake(head, this.tint); bake(body, this.tint);
    // arms
    this.arms = [-1, 1].map((s) => {
      const up = mesh(pill(0.078, ARM - 0.06), c.suit, 0.013), low = mesh(pill(0.07, ARM - 0.08), c.suit, 0.013), h = makeHand(s); h.cuff.material = toon(c.trim); this.bakeHand(h);
      this.root.add(up, low, h);
      const r = s > 0 ? mir(REST) : REST;
      return { s, up, low, hand: h, pos: V(r.p), rot: new T.Quaternion().setFromEuler(eul.set(...r.r)), f: r.f, spread: 0 };
    });
    this.root.add(body, head);
    this.root.traverse((o) => { o.userData.monkey = role; });
    this.tick(0.016);
  }
  bakeHand(h) { for (const f of h.fingers) { live(f.root); bake(f.mid); live(f.mid); bake(f.root); } bake(h); }
  gesture(name) { this.act = GESTURES[name] ? name : null; this.actT = 0; this.squash = 0.6; }
  // Put the right index fingertip on a world position. `push` stretches it a little further.
  reachTo(v, push = 0) {
    const p = this.root.worldToLocal(v.clone()), rot = [H * 0.72, 0, 0.12], d = tmp.set(0, 1, 0).applyEuler(eul.set(...rot)), off = new T.Vector3(0.135, 0, 0).applyEuler(eul);
    p.addScaledVector(d, -0.42 + push).sub(off); this.reach = { p: p.toArray(), r: rot, f: POINT, s: 0 };
  }
  lookAt(v, k = 1) { const p = this.root.worldToLocal(v.clone()); p.y -= 1.65; this.look = [Math.max(-1.1, Math.min(1.1, Math.atan2(p.x, p.z))) * k, Math.max(-0.5, Math.min(0.5, -Math.atan2(p.y, Math.hypot(p.x, p.z)))) * k]; }
  poke() { this.wob = 1; this.squash = 1; }
  // Make it a first-person body: keep only the arms.
  own(on) { this.head.visible = this.body.visible = !on; }

  tick(dt) {
    this.t += dt; this.actT += dt; this.talkT = Math.max(0, this.talkT - dt); this.wob = damp(this.wob, 0, 3, dt); this.squash = damp(this.squash, 0, 7, dt);
    const t = this.t, name = this.act || this.idle;
    if (this.act && this.actT > (this.hold || 3.2)) this.act = null;
    const p = name ? GESTURES[name].f(this.act ? this.actT : t) : {}, mood = p.mood || this.mood;
    const sq = Math.sin(this.squash * 12) * this.squash * 0.06, br = Math.sin(t * 2.4) * 0.012;
    const hop = (p.hop || 0) + (mood === 'dizzy' ? 0 : 0);
    this.body.scale.set(1 - br * 0.5 - sq, 1 + br + sq, 1 - br * 0.5 - sq);
    this.head.position.y = damp(this.head.position.y, 1.36 + hop, 14, dt) ; this.head.scale.set(1 - sq, 1 + sq, 1 - sq);
    const wy = Math.sin(t * 22) * this.wob * 0.35, dz = mood === 'dizzy' ? Math.sin(t * 3) * 0.2 : 0;
    this.head.rotation.x = damp(this.head.rotation.x, (p.nod || 0) + this.look[1] + Math.sin(t * 1.3) * 0.02, 12, dt);
    this.head.rotation.y = damp(this.head.rotation.y, (p.shake || 0) + this.look[0] + wy, 12, dt);
    this.head.rotation.z = damp(this.head.rotation.z, (p.tilt || 0) + dz + Math.sin(t * 0.9) * 0.025, 10, dt);
    // face
    const blink = (t * 0.31) % 1 > 0.965 ? 0.08 : 1, M = { ok: [1, 0, 0.02], happy: [1, 0.05, 0.1], worry: [1.08, -0.45, 0.02], plead: [1.2, -0.5, 0], stern: [0.72, 0.42, 0], smug: [0.55, 0.12, 0.01], strain: [0.5, 0.5, 0.03], panic: [1.3, -0.35, 0.12], dizzy: [0.9, -0.2, 0.06] }[mood] || [1, 0, 0.02];
    this.eyes.forEach((e, i) => {
      e.scale.y = damp(e.scale.y, M[0] * blink, 30, dt); e.scale.x = damp(e.scale.x, mood === 'panic' || mood === 'plead' ? 1.12 : 1, 12, dt);
      const px = mood === 'dizzy' ? Math.cos(t * 9 + i * 2) * 0.035 : Math.sin(t * 0.6) * 0.012 + this.look[0] * 0.05, py = mood === 'dizzy' ? Math.sin(t * 9 + i * 2) * 0.045 : -this.look[1] * 0.05;
      const k = mood === 'plead' ? 1.3 : mood === 'panic' ? 0.6 : 1; e.pu.position.set(px, py, 0.045); e.pu.scale.setScalar(damp(e.pu.scale.x, k, 12, dt));
    });
    for (const b of this.brows) { b.rotation.z = damp(b.rotation.z, H + b.s * M[1], 14, dt); b.position.y = damp(b.position.y, this.role === 'blind' ? 0.52 : 0.52 + (mood === 'stern' || mood === 'strain' ? -0.03 : mood === 'panic' ? 0.05 : 0), 14, dt); }
    const talk = this.talkT > 0 ? 0.25 + Math.abs(Math.sin(t * 17)) * 0.75 : 0, w = mood === 'happy' ? 1.25 : 0.85;
    this.mouth.scale.set(damp(this.mouth.scale.x, w - talk * 0.2, 20, dt), damp(this.mouth.scale.y, Math.max(0.13, talk * 0.75, M[2] * 5), 24, dt), 1);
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
  // Two-bone reach from shoulder to wrist, elbow hanging down and out.
  pose(a) {
    const S = new T.Vector3(a.s * 0.27, 1.1, 0.02), W = a.pos, d = new T.Vector3().subVectors(W, S), len = Math.min(d.length(), ARM * 2 - 0.004) || 0.01, stretch = Math.max(1, d.length() / (ARM * 2 - 0.004));
    d.normalize();
    const L = ARM * stretch, pole = new T.Vector3(a.s * 0.7, -1, -0.25); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const half = (len * stretch) / 2, E = S.clone().addScaledVector(d, half).addScaledVector(pole, Math.sqrt(Math.max(0, L * L - half * half)));
    for (const [m, A, B] of [[a.up, S, E], [a.low, E, W]]) { const v = new T.Vector3().subVectors(B, A), l = v.length(); m.position.copy(A).addScaledVector(v, 0.5); m.quaternion.setFromUnitVectors(UP, v.normalize()); m.scale.y = l / (ARM + 0.06); }
  }
  soot(on) { this.tint.color.set(on ? '#8f98b8' : '#ffffff'); }
}
