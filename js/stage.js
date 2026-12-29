// The 3D side: camera work, what each monkey can see, picking, and things flying about.
import { T, mesh, group, at, ball, tube, toon, damp } from './kit.js';
import { makeShip, SEATS, BOMB_AT } from './ship.js';
import { Monkey } from './monkey.js';
import { Bomb, feelMaterial } from './bomb.js';
import { WORK, SILLY, COUNT } from './rules.js';

const V = (x, y, z) => new T.Vector3(x, y, z);
const WIDE = 16 / 9;

// Lots of small things thrown around in one draw call.
class Bits {
  constructor(scene, geo, n, opts = {}) {
    this.n = n; this.i = 0; this.o = { g: 5, life: 3, grow: 0, ...opts }; this.p = Array.from({ length: n }, () => ({ t: 99, p: V(0, 0, 0), v: V(0, 0, 0), r: V(0, 0, 0), s: 1 }));
    this.mesh = new T.InstancedMesh(geo, toon('#ffffff', { side: T.DoubleSide }), n); this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh);
    const c = new T.Color(); for (let i = 0; i < n; i++) this.mesh.setColorAt(i, c.set(this.o.colors[i % this.o.colors.length]));
  }
  emit(count, f) { for (let k = 0; k < count; k++) { const q = this.p[this.i++ % this.n]; q.t = 0; q.s = 0.6 + Math.random() * 0.8; q.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); f(q); } }
  tick(dt) {
    const m = new T.Matrix4(), qu = new T.Quaternion(), e = new T.Euler(), s = V(1, 1, 1); let any = false;
    this.p.forEach((q, i) => {
      q.t += dt; const u = q.t / this.o.life;
      if (u < 1) { any = true; q.v.y -= this.o.g * dt; if (this.o.drag) q.v.multiplyScalar(Math.exp(-this.o.drag * dt)); q.p.addScaledVector(q.v, dt); if (this.o.floor && q.p.y < 0.03) { q.p.y = 0.03; q.v.set(0, 0, 0); } }
      const k = u >= 1 ? 0 : q.s * (this.o.grow ? Math.sin(Math.min(1, u * 1.1) * Math.PI) : Math.min(1, (1 - u) * 5)), sp = q.v.lengthSq() > 0.001 ? q.t : 0;
      m.compose(q.p, qu.setFromEuler(e.set(q.r.x + sp * 3, q.r.y + sp * 2, q.r.z)), s.setScalar(k)); this.mesh.setMatrixAt(i, m);
    });
    this.mesh.visible = any; this.mesh.instanceMatrix.needsUpdate = any;
  }
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.autoClear = false;
    const s = this.scene = new T.Scene(); this.ship = makeShip(); s.add(this.ship.root);
    this.cast = {}; for (const k in SEATS) { const m = this.cast[k] = new Monkey(k), q = SEATS[k]; m.root.position.set(q.x, 0, q.z); m.root.rotation.y = q.yaw; s.add(m.root); }
    this.bomb = new Bomb(); const b = this.bomb.root; b.position.set(BOMB_AT.x, BOMB_AT.y, BOMB_AT.z); b.rotation.y = BOMB_AT.yaw; s.add(b);
    this.cam = new T.PerspectiveCamera(50, 1, 0.05, 90); this.pip = new T.PerspectiveCamera(24, 1, 0.3, 60); this.pip.layers.enableAll();
    this.pos = V(0.3, 2.1, 3); this.look = V(0, 1.4, -1.3); this.fov = 50; this.shift = 0.14; this.mode = 'menu'; this.zoom = -1; this.mouse = [0, 0]; this.t = 0; this.shake = 0; this.calm = false; this.state = null; this.paw = [0, 0]; this.pushT = 0; this.kick = 0;
    this.feelMat = feelMaterial(); this.ping = 9; this.flash = 0; this.dark = new T.Color(0.018, 0.01, 0.045); this.cut = true; this.quality = 'medium';
    const conf = new T.PlaneGeometry(0.07, 0.045), ban = tube([[0, 0.12, 0], [0.05, 0.05, 0], [0.05, -0.05, 0], [0, -0.12, 0]], 0.03, 10, 8);
    this.confetti = new Bits(s, conf, 220, { colors: ['#ff3b52', '#ffd21f', '#35d45f', '#3b8dff', '#ff78b4', '#ffffff'], g: 1.6, drag: 1.1, life: 5, floor: true });
    this.bananas = new Bits(s, ban, 70, { colors: ['#ffd21f', '#ffe14d'], g: 6, life: 4, floor: true });
    this.smoke = new Bits(s, ball(0.24, 1, 1, 1, 12), 60, { colors: ['#ffb03b', '#ff7a2f', '#6d6488', '#fff3d6', '#4a4166'], g: -0.7, drag: 2.4, life: 2.2, grow: 1 });
    this.sparks = new Bits(s, ball(0.02, 1, 1, 1, 6), 60, { colors: ['#ffd21f', '#ffffff', '#ff7a2f'], g: 6, life: 0.7 });
    this.ray = new T.Raycaster(); this.ray.layers.enableAll();
  }

  // Little portraits for the emote wheel and the crew cards, drawn once on a separate canvas.
  portraits(size = 160) {
    const names = [...WORK, ...SILLY, ...COUNT, 'deaf', 'mute', 'blind'], cols = 7, rows = Math.ceil(names.length / cols), c = document.createElement('canvas');
    const r = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(cols * size, rows * size, false); r.setScissorTest(true); r.setClearColor(0, 0);
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.1, 20), sun = new T.DirectionalLight('#fff', 2.4), zip = new Monkey('mute'), all = { deaf: new Monkey('deaf'), blind: new Monkey('blind'), mute: zip }; sun.position.set(1, 3, 4); cam.layers.enableAll(); sc.add(sun, new T.AmbientLight('#cbbcff', 1.7), zip.root, all.deaf.root, all.blind.root);
    const map = {};
    names.forEach((n, i) => {
      const x = i % cols, y = Math.floor(i / cols), who = all[n]; for (const k in all) all[k].root.visible = who ? k === n : k === 'mute';
      if (who) { who.act = null; who.mood = n === 'mute' ? 'worry' : 'happy'; for (let k = 0; k < 20; k++) who.tick(0.05); cam.position.set(0, 1.62, 2.35); cam.lookAt(0, 1.6, 0); }
      else { zip.mood = 'ok'; zip.gesture(n); for (let k = 0; k < 22; k++) zip.tick(0.03); cam.position.set(0, 1.55, 3.1); cam.lookAt(0, 1.5, 0); }
      const Y = (rows - 1 - y) * size; r.setViewport(x * size, Y, size, size); r.setScissor(x * size, Y, size, size); r.render(sc, cam);
      map[n] = `background-position:${x / (cols - 1) * 100}% ${y / (rows - 1) * 100}%`;
    });
    const url = c.toDataURL('image/png'); r.dispose(); r.forceContextLoss();
    return { url, map, size: `${cols * 100}% ${rows * 100}%` };
  }

  setQuality(q) {
    this.quality = q; const s = q !== 'low', size = q === 'high' ? 2048 : 1024, sun = this.ship.sun;
    if (sun) { sun.castShadow = s; if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); sun.shadow.map?.dispose(); sun.shadow.map = null; } }
    this.resize();
  }
  resize() {
    const w = this.canvas.clientWidth || 2, h = this.canvas.clientHeight || 2; this.w = w; this.h = h;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, { low: 0.8, medium: 1.25, high: 2 }[this.quality])); this.r.setSize(w, h, false);
  }

  // ---------- camera ----------
  setMode(mode) { if (this.mode === mode) return; this.cut = mode === 'blind' || this.mode === 'blind' || mode === 'deaf' || mode === 'mute'; this.mode = mode; this.zoom = -1; for (const k in this.cast) this.cast[k].own(k === mode); }
  rig() {
    const b = this.bomb, [mx, my] = this.mouse, k = this.calm ? 0.25 : 1; let p, l, f = 50, s = 0;
    if (this.mode === 'deaf' && this.zoom >= 0 && b.mods[this.zoom]) { const q = b.mods[this.zoom].L.s, n = b.normal(); l = b.spot(this.zoom); p = l.clone().addScaledVector(n, 0.84 * q); p.y += 0.05; l.x += mx * 0.04 * k; f = 48; s = 0; }
    else if (this.mode === 'deaf') { p = V(1.86, 1.84, -0.9); l = V(-0.95 + mx * 0.5 * k, 1.3 - my * 0.3 * k, 0.12 - mx * 0.5 * k); f = 57; }
    else if (this.mode === 'mute') { p = V(-2.5, 1.86, -0.1); l = V(0.6 - mx * 0.1 * k, 1.36 - my * 0.2 * k, -0.35 + mx * 0.3 * k); f = 52; s = 0.24; }
    else if (this.mode === 'blind') { const n = b.normal(); l = b.toWorld(0, 0.04, 0); p = l.clone().addScaledVector(n, 1.62); f = 50; }
    else { const t = this.calm ? 0 : this.t; p = V(0.3 + mx * 0.9 * k + Math.sin(t * 0.3) * 0.15, 2.05 - my * 0.35 * k, 2.95); l = V(-0.18, 1.36, -1.3); f = 50; if (this.mode === 'menu') { s = -0.165; p.z = 3.7; p.y += 0.35; l.y = 1.22; } if (this.mode === 'crew') { p.y -= 0.1; l.y = 1.02; p.z += 0.35; } }
    return { p, l, f, s };
  }

  pick(x, y) {
    this.scene.updateMatrixWorld(); this.ray.setFromCamera(new T.Vector2(x / this.w * 2 - 1, 1 - y / this.h * 2), this.cam);
    const out = {}, near = (list) => this.ray.intersectObjects(list, true)[0];
    if (this.bomb.mods.length && this.mode !== 'mute') {
      const boxes = this.bomb.mods.flatMap((k) => [...k.parts.values()].map((p) => p.children.find((o) => o.userData.part))), h = near(boxes), m = this.mode === 'deaf' && near(this.bomb.mods.map((k) => k.g));
      if (h && this.mode !== 'deaf' && this.mode !== 'blind') { out.toy = [h.object.userData.mod, h.object.userData.part]; return out; }
      if (h && this.mode === 'blind' || h && this.zoom === h.object.userData.mod) Object.assign(out, { mi: h.object.userData.mod, id: h.object.userData.part, at: h.point }); else if (m) Object.assign(out, { mi: m.object.userData.mod, at: m.point });
      if (this.mode === 'blind') {
        const n = this.bomb.normal(), pl = new T.Plane().setFromNormalAndCoplanarPoint(n, this.bomb.toWorld(0, 0, 0.12)), q = this.ray.ray.intersectPlane(pl, V(0, 0, 0));
        if (q) { this.bomb.c.worldToLocal(q); out.board = [Math.max(-1, Math.min(1, q.x)), Math.max(-0.7, Math.min(0.75, q.y))]; }
        return out;
      }
      if (out.mi !== undefined) return out;
    }
    const h = near([...Object.values(this.cast).map((m) => m.root), this.ship.root, this.bomb.root].filter((o) => o.visible));
    if (h) { let o = h.object; while (o) { if (o.userData.monkey && this.cast[o.userData.monkey].body.visible) { out.monkey = o.userData.monkey; break; } if (o.userData.click) { out.click = o.userData.click; break; } o = o.parent; } out.point = h.point; }
    return out;
  }
  // Where a point in the room lands on the page.
  project(v) { const q = v.clone().project(this.cam); return { x: (q.x + 1) / 2 * this.w, y: (1 - q.y) / 2 * this.h, front: q.z < 1 }; }
  headOf(role) { const m = this.cast[role]; return m.root.localToWorld(V(0, 2.15, 0)); }

  // ---------- events ----------
  load(state) { this.state = state; this.sig = state && state.seed + ':' + state.level; this.bomb.root.visible = !!state; if (state) { this.bomb.load(state.mods); this.bomb.goal = 1; this.bomb.up = 0; for (const k in this.cast) this.cast[k].soot(false); } }
  unload(toy) { this.state = toy; this.sig = null; this.bomb.goal = 0; this.bomb.load(toy.mods); this.bomb.root.visible = true; this.bomb.showClock('BOOM'); }
  event(ev) {
    this.bomb.event(ev);
    if (ev.e === 'strike') { this.shake = this.state.toy ? 0.2 : 0.6; this.flash = 1; const p = this.bomb.spot(ev.mi); this.sparks.emit(24, (q) => { q.p.copy(p); q.v.randomDirection().multiplyScalar(1.8); q.v.addScaledVector(this.bomb.normal(), 1.2); }); this.smoke.emit(4, (q) => { q.p.copy(p); q.s = 0.4; q.v.randomDirection().multiplyScalar(0.5); }); }
    if (ev.e === 'snip' || ev.e === 'solved') { const p = this.bomb.spot(ev.mi, ev.e === 'snip' ? ev.id : undefined); this.sparks.emit(ev.e === 'snip' ? 8 : 20, (q) => { q.p.copy(p); q.v.randomDirection().multiplyScalar(1.3); }); }
    if (ev.e === 'boom') { this.shake = 2.2; this.flash = 2; const c = this.bomb.toWorld(0, 0, 0); this.bomb.root.visible = false; this.smoke.emit(46, (q) => { q.p.copy(c); q.v.randomDirection().multiplyScalar(3 + Math.random() * 3); q.s = 1 + Math.random() * 1.6; }); this.sparks.emit(50, (q) => { q.p.copy(c); q.v.randomDirection().multiplyScalar(5); }); for (const k in this.cast) { this.cast[k].soot(true); this.cast[k].wob = 2; } }
    if (ev.e === 'won') { this.party(); this.bomb.goal = 0; }
  }
  party() { this.confetti.emit(200, (q) => { q.p.set((Math.random() - 0.5) * 5, 3.2 + Math.random() * 1.2, (Math.random() - 0.5) * 4 - 0.4); q.v.set((Math.random() - 0.5) * 2, -Math.random(), (Math.random() - 0.5) * 2); }); }
  bananaRain() { this.bananas.emit(70, (q) => { q.p.set((Math.random() - 0.5) * 5, 3.5 + Math.random() * 5, (Math.random() - 0.5) * 3.5 - 0.3); q.v.set(0, -1, 0); }); }

  tick(dt) {
    this.t += dt; const { bomb, cast, ship, state } = this, playing = state?.phase === 'play' && !state.toy;
    if (playing) this.bomb.root.visible = true;
    bomb.tick(dt, state); ship.tick(this.t, dt);
    if (ship.alarm) ship.alarm.intensity = playing && state.time < 30 && state.time > 0 ? 9 * (0.5 + 0.5 * Math.sin(this.t * 7)) : 0;
    // Bump's paw follows either the bot's aim or the player's pointer.
    this.kick = damp(this.kick, 0, 9, dt);
    if (playing && bomb.up > 0.8) {
      const aim = state.aim, tgt = aim && bomb.mods[aim.mi] ? bomb.spot(aim.mi, aim.id) : bomb.toWorld(this.paw[0], this.paw[1], 0.13);
      this.tip = (this.tip || tgt.clone()).lerp(tgt, 1 - Math.exp(-dt * (this.mode === 'blind' ? 40 : 11))); cast.blind.reachTo(this.tip, state.grab ? 0.05 : this.mode === 'blind' ? -0.02 : -0.05);
    } else { cast.blind.reach = null; this.tip = null; }
    if (playing) {
      const c = bomb.toWorld(0, 0, 0); cast.blind.look = [Math.sin(this.t * 0.8) * 0.15, 0.05]; cast.deaf.lookAt(cast.mute.act ? this.headOf('mute') : c); cast.mute.lookAt(this.headOf('deaf').add(V(0, -0.4, 0)));
      const tense = state.time < 30 ? 'panic' : null; for (const k in cast) cast[k].mood = this.oops > 0 ? 'panic' : tense || 'ok'; this.oops = Math.max(0, (this.oops || 0) - dt);
    } else for (const k in cast) { const m = cast[k]; if (this.mode === 'menu' || this.mode === 'crew') { m.lookAt(this.cam.position); m.look[0] = m.look[0] * 0.55 + this.mouse[0] * (k === 'blind' ? 0 : 0.6); m.look[1] += this.mouse[1] * 0.4; } }
    for (const k in cast) cast[k].tick(dt);
    for (const b of [this.confetti, this.bananas, this.smoke, this.sparks]) b.tick(dt);
    this.shake = Math.max(0, this.shake - dt * 1.5); this.flash = Math.max(0, this.flash - dt * 2.2); this.ping += dt;
  }

  render(dt) {
    const g = this.rig(), k = this.cut ? 1 : 1 - Math.exp(-dt * 6), c = this.cam, asp = this.w / this.h; this.cut = false;
    this.pos.lerp(g.p, k); this.look.lerp(g.l, k); this.fov += (g.f - this.fov) * k; this.shift += (g.s - this.shift) * k;
    c.aspect = asp; c.fov = asp < WIDE ? 2 * Math.atan(Math.tan(this.fov * Math.PI / 360) * Math.min(1.5, WIDE / asp)) * 180 / Math.PI : this.fov;
    c.setViewOffset(this.w, this.h, this.shift * this.w, 0, this.w, this.h); c.updateProjectionMatrix();
    c.position.copy(this.pos); if (this.shake > 0 && !this.calm) c.position.add(V(Math.sin(this.t * 61), Math.sin(this.t * 53), Math.sin(this.t * 47)).multiplyScalar(this.shake * 0.035)); c.lookAt(this.look);
    const dark = this.mode === 'blind', r = this.r, w = this.w, h = this.h;
    r.setScissorTest(false); r.setViewport(0, 0, w, h);
    if (dark) {
      c.layers.set(0); const u = this.feelMat.uniforms; if (this.tip) u.hand.value.copy(this.tip); u.press.value = damp(u.press.value, this.state?.grab ? 1 : 0, 16, dt); u.ping.value = this.ping; u.base.value = this.flash * 0.1; r.setClearColor(this.dark, 1);
      this.scene.overrideMaterial = this.feelMat; r.shadowMap.autoUpdate = false; r.clear(); r.render(this.scene, c); this.scene.overrideMaterial = null; r.shadowMap.autoUpdate = true;
    } else { c.layers.enableAll(); r.setClearColor('#1b1033', 1); r.clear(); r.render(this.scene, c); }
    if (this.pipBox && this.mode === 'deaf' && this.zoom >= 0) {
      const b = this.pipBox, p = this.pip, head = this.cast.mute.root.localToWorld(V(0, 1.4, 0.1)); p.aspect = b.w / b.h; p.fov = 31; p.position.copy(this.cast.mute.root.localToWorld(V(0.1, 1.7, 2.4))); p.lookAt(head); p.updateProjectionMatrix(); this.bomb.root.visible = false;
      r.setScissorTest(true); r.setScissor(b.x, h - b.y - b.h, b.w, b.h); r.setViewport(b.x, h - b.y - b.h, b.w, b.h); r.shadowMap.autoUpdate = false; r.clear(); r.render(this.scene, p); r.shadowMap.autoUpdate = true; r.setScissorTest(false); this.bomb.root.visible = true;
    }
  }
}
