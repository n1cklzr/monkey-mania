// One room = one host running the Sim, up to two guests, bots in every empty seat.
// The host talks to itself through the same messages guests get, so the UI has a single code path.
import { Sim } from './sim.js';
import { Bots } from './bots.js';
import { WORK, SILLY, COUNT } from './rules.js';

const PREFIX = 'monkeymania-v2-';
const PUBLIC_ROOMS = 6;
export const ROLES = ['deaf', 'mute', 'blind'];
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const newCode = () => Array.from({ length: 5 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
export const cleanName = (s) => String(s || '').replace(/[^\w .-]/g, '').trim().slice(0, 18) || 'Monkey';

export const NAMES = { deaf: 'Echo', mute: 'Zip', blind: 'Bump' };

// Which signals each seat may send. Zip has no way to say words, on purpose.
const six = [0, 1, 2, 3, 4, 5], acts = ['press', 'hold', 'let', 'x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9'];
export const ALLOWED = {
  mute: new Set([...WORK, ...SILLY, ...COUNT].map((g) => 'g:' + g)),
  deaf: new Set(['q:again', 'q:hurry', 'q:nice', 'q:stop', ...six.map((i) => 'f:' + i), ...six.flatMap((i) => [1, 2, 3, 4, 5, 6].flatMap((p) => acts.map((x) => `o:${i}:${p}:${x}`)))]),
  blind: new Set(['b:what', 'b:done', 'b:help', 'b:ok', ...six.flatMap((i) => [1, 2, 3, 4, 5, 6].map((p) => `b:at:${i}:${p}`))]),
};

// Strangers send us these, and parts end up in markup: anything with odd characters is dropped whole.
function harmless(v, depth = 0) {
  if (v === null || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v === 'string') return v.length <= 60 && /^[\w '.,!?:-]*$/.test(v);
  if (typeof v !== 'object' || depth > 7) return false;
  const e = Object.entries(v);
  return e.length <= 80 && e.every(([k, x]) => /^\w+$/.test(k) && harmless(x, depth + 1));
}

const later = (ms) => new Promise((r) => setTimeout(r, ms));
function openPeer(id, ms = 4500) {
  return new Promise((res, rej) => {
    if (typeof Peer === 'undefined') return rej(new Error('offline'));
    const p = id ? new Peer(id) : new Peer();
    const t = setTimeout(() => { p.destroy(); rej(new Error('timeout')); }, ms);
    p.on('open', () => { clearTimeout(t); res(p); });
    p.on('error', (e) => { clearTimeout(t); if (!p.open) { p.destroy(); rej(new Error(e.type)); } });
  });
}

export class Room {
  // cb: { msg(m), lost(reason), status(text) }
  constructor(name, cb) {
    this.name = cleanName(name); this.cb = cb; this.conns = new Map(); this.closed = false; this.paused = false;
    this.seats = { deaf: null, mute: null, blind: null }; this.isHost = false; this.code = null; this.pub = false;
  }

  // ---------- getting into a room ----------
  // Join strangers if there are any; otherwise open a public room and wait in it.
  // Resolves to false when the matchmaking service can't be reached.
  async quick(want, level) {
    const until = Date.now() + 12000; this.want = [want, level];
    for (let i = 1; i <= PUBLIC_ROOMS && Date.now() < until; i++) {
      if (this.closed) return true;
      try {
        const p = await openPeer(PREFIX + 'pub' + i);
        if (this.closed) { p.destroy(); return true; }
        this.pub = true; this.code = 'pub' + i; this.host(p, want, level, 'queue');
        return true;
      } catch (e) {
        if (e.message !== 'unavailable-id') break;
        if (await this.join('pub' + i, want, 4000).catch(() => false)) return true;
      }
    }
    return this.closed;
  }
  // Waiting alone in a later room? Maybe somebody has turned up in an earlier one.
  async requeue() {
    clearInterval(this.loop); const p = this.peer; this.peer = null; this.code = null; p?.destroy();
    if (!await this.quick(...this.want)) this.cb.offline?.();
  }

  // How long until a public match starts: soon with two players, at once with three, never alone.
  queue(dt) {
    const n = this.conns.size + 1, was = this.startIn;
    if (n < 2) this.startIn = null;
    else if (n >= 3) this.startIn = Math.min(this.startIn ?? 4, 4);
    else this.startIn ??= 15;
    if (this.startIn !== null) { this.startIn -= dt; if (this.startIn <= 0) { this.startIn = null; this.startLevel(this.level); } }
    else { this.alone = was === null ? (this.alone || 0) + dt : 0; if (this.alone > 14 && this.code !== 'pub1' && this.want) { this.alone = Math.random() * -6; this.requeue(); } }
  }

  // Play alone with bots; invite() opens the same room to friends later.
  solo(seat, level) { this.host(null, seat, level, 'lobby'); }
  async invite() {
    if (this.code) return true;
    for (let i = 0; i < 3 && !this.closed; i++) {
      const code = newCode(), p = await openPeer(PREFIX + code).catch(() => null);
      if (!p) continue;
      if (this.closed || this.code) { p.destroy(); return !!this.code; }
      this.code = code; this.listen(p); this.snap(); return true;
    }
    return false;
  }

  async join(code, want, ms = 8000) {
    const p = await openPeer(null);
    return new Promise((res, rej) => {
      const c = p.connect(PREFIX + code, { reliable: true, metadata: { name: this.name, want } });
      let inside = false;
      const fail = (why) => { clearTimeout(t); if (!inside) { rej(new Error(why)); p.destroy(); } };
      const t = setTimeout(() => fail('timeout'), ms);
      p.on('error', (e) => fail(e.type));
      c.on('data', (m) => {
        this.lastHeard = Date.now();
        if (!m || !harmless(m)) return;
        if (m.t === 'full') return fail('full');
        if (!inside) {
          if (m.t !== 'snap') return;
          inside = true; clearTimeout(t);
          this.peer = p; this.up = c; this.code = code; this.pub = /^pub\d$/.test(code); this.isHost = false; this.id = p.id;
          clearInterval(this.beat);
          this.beat = setInterval(() => { this.send({ t: 'ping' }); if (Date.now() - this.lastHeard > 10000) this.hostGone(); }, 2500);
          res(true);
        }
        if (m.t === 'bye') return this.hostGone();
        this.receive(m);
      });
      c.on('close', () => { if (inside) this.hostGone(); else fail('closed'); });
    });
  }

  // ---------- host ----------
  host(peer, seat, level, mode, state) {
    this.isHost = true; this.peer = peer; this.id = 'host'; this.mode = mode; this.level = level; this.startIn = null; this.alone = 0;
    this.up = null; this.conns.clear();
    this.seats = { deaf: null, mute: null, blind: null };
    this.seats[seat] = { id: 'host', name: this.name };
    this.bots = new Bots({
      sim: () => this.sim, isBot: (r) => !this.seats[r],
      send: (r, tok) => this.signal(r, tok), setFocus: (i) => { this.sim.state.focus = i; },
    });
    if (state) { this.sim = Sim.resume(state, (e) => this.event(e)); this.level = state.level; this.mode = 'game'; }
    else if (mode === 'game') this.startLevel(level);
    if (peer) this.listen(peer);
    this.lastTick = performance.now(); this.sinceSnap = 1;
    clearInterval(this.loop);
    this.loop = setInterval(() => this.hostTick(), 33);
    this.snap();
  }

  listen(peer) {
    this.peer = peer; peer.on('connection', (c) => this.welcome(c));
    peer.on('disconnected', () => setTimeout(() => { if (!this.closed && !peer.destroyed) peer.reconnect(); }, 2500));
  }

  startLevel(level) {
    this.level = level; this.mode = 'game';
    this.sim = new Sim(level, (Math.random() * 2 ** 31) | 0, (e) => this.event(e));
    this.bots.reset();
    this.snap();
  }

  hostTick() {
    const now = performance.now();
    let dt = Math.min(2, (now - this.lastTick) / 1000); // a background tab only ticks once a second
    this.lastTick = now; this.sinceSnap += dt;
    if (this.mode === 'game' && this.sim && !(this.paused && !this.conns.size)) {
      while (dt > 0) { const d = Math.min(dt, 1 / 30); this.sim.tick(d); this.bots.tick(d); dt -= d; }
    }
    if (this.mode === 'queue') this.queue(dt);
    for (const [id, c] of this.conns) if (Date.now() - c.heard > 15000) this.drop(id);
    if (this.sinceSnap > 0.12) this.snap();
  }

  welcome(c) {
    c.on('open', () => {
      const free = ROLES.filter((r) => !this.seats[r]);
      if (!free.length || this.closed) { c.send({ t: 'full' }); return setTimeout(() => c.close(), 400); }
      const md = c.metadata && typeof c.metadata === 'object' ? c.metadata : {};
      const role = free.includes(md.want) ? md.want : free[0], name = cleanName(md.name);
      c.heard = Date.now(); this.conns.set(c.peer, c);
      this.seats[role] = { id: c.peer, name };
      if (role === 'blind') this.sim?.release();
      this.snap(); this.toAll({ t: 'note', x: `${name} is now ${NAMES[role]}!` });
    });
    c.on('data', (m) => { if (!this.conns.has(c.peer)) return; c.heard = Date.now(); if (m && harmless(m)) this.handle(c.peer, m); });
    c.on('close', () => this.drop(c.peer));
  }

  drop(id) {
    const c = this.conns.get(id);
    if (!c) return;
    this.conns.delete(id); c.close();
    const r = this.roleOf(id);
    if (r) {
      const n = this.seats[r].name; this.seats[r] = null;
      if (r === 'blind') this.sim?.release();
      this.toAll({ t: 'note', x: this.mode === 'queue' ? `${n} left.` : `${n} left. A bot took over.` });
    }
    this.snap();
  }

  // Everyone else in the room, by the id they can be called on.
  others() {
    return ROLES.filter((r) => this.seats[r] && this.seats[r].id !== this.id)
      .map((role) => ({ role, name: this.seats[role].name, id: this.seats[role].id === 'host' ? PREFIX + this.code : this.seats[role].id }));
  }
  roleOf(id) { return ROLES.find((r) => this.seats[r]?.id === id); }
  snap() {
    this.sinceSnap = 0;
    this.toAll({ t: 'snap', mode: this.mode, seats: this.seats, level: this.level, go: this.startIn, state: this.sim?.state || null });
  }
  toAll(m) {
    for (const c of this.conns.values()) if (c.open) c.send(m);
    this.receive(m);
  }
  event(e) { this.bots.event(e); this.toAll({ t: 'ev', ...e }); if (e.e !== 'beep') this.sinceSnap = 1; }
  signal(role, tok) {
    this.bots.on(role, tok);
    this.toAll({ t: 'tok', role, v: tok });
  }

  // A player did something. `id` is whoever sent it, so nobody can act from someone else's seat.
  handle(id, m) {
    const role = this.roleOf(id), sim = this.sim, live = this.mode === 'game' && sim?.state.phase === 'play';
    if (m.t === 'tok' && live && ALLOWED[role]?.has(m.v)) {
      const now = performance.now(), last = (this.lastTok ||= {});
      if (now - (last[role] || 0) < 90) return;
      last[role] = now; this.signal(role, m.v);
    } else if (role === 'blind' && live && m.t === 'paw' && Math.abs(m.x) <= 1.2 && Math.abs(m.y) <= 1) { sim.state.paw = [m.x, m.y]; sim.state.aim = null; this.toAll({ t: 'paw', x: m.x, y: m.y }); }
    else if (role === 'blind' && live && m.t === 'press') { sim.press(m.mi, m.id); this.sinceSnap = 1; }
    else if (role === 'blind' && m.t === 'release') { sim?.release(); this.sinceSnap = 1; }
    else if (role === 'deaf' && live && m.t === 'focus' && sim.state.mods[m.i]) { sim.state.focus = m.i; this.sinceSnap = 1; }
    else if (m.t === 'seat' && !live && ROLES.includes(m.r) && role && !this.seats[m.r]) { this.seats[m.r] = this.seats[role]; this.seats[role] = null; this.snap(); }
    else if (m.t === 'next' && this.mode === 'game' && sim && !live) this.startLevel(this.level + (sim.state.phase === 'won' ? 1 : 0));
    else if (m.t === 'go' && role && this.mode === 'queue' && this.conns.size) this.startIn = Math.min(this.startIn ?? 3, 3);
    else if (id === 'host' && m.t === 'level' && this.mode === 'lobby') { this.level = m.i; this.snap(); }
    else if (id === 'host' && m.t === 'lobby' && !live) { this.mode = 'lobby'; this.level = m.i ?? this.level; this.sim = null; this.snap(); }
    else if (id === 'host' && m.t === 'start' && this.mode === 'lobby') this.startLevel(this.level);
    else if (id === 'host' && m.t === 'shuffle' && !live) {
      const s = ROLES.map((r) => this.seats[r]); ROLES.forEach((r, i) => { this.seats[r] = s[(i + 1) % 3]; }); this.snap();
    }
  }

  // ---------- everyone ----------
  send(m) {
    if (this.isHost) this.handle('host', m);
    else if (this.up?.open) this.up.send(m);
  }
  receive(m) {
    if (this.closed) return;
    if (m.t === 'snap') { this.last = m; if (!this.isHost) { this.seats = m.seats; this.mode = m.mode; this.level = m.level; this.startIn = m.go; } }
    this.cb.msg(m);
  }

  // The host vanished: the first remaining player takes over the same bomb and the same room code.
  async hostGone() {
    if (this.closed || this.isHost || this.moving) return;
    this.moving = true; clearInterval(this.beat);
    const { last, id, code } = this, me = this.roleOf(id) || 'deaf';
    const left = ROLES.filter((r) => this.seats[r] && this.seats[r].id !== 'host');
    this.peer?.destroy();
    const state = last?.mode === 'game' ? last.state : null, mode = last?.mode || 'game';
    this.cb.status('Host left. Regrouping...');
    if (left[0] !== me) {
      for (let i = 0; i < 4 && !this.closed; i++) {
        await later(1800);
        if (await this.join(code, me, 4000).catch(() => false)) { this.moving = false; this.cb.status(''); return; }
      }
    }
    let p = null;
    for (let i = 0; i < 4 && !p && !this.closed; i++) { p = await openPeer(PREFIX + code).catch(() => null); if (!p) await later(900); }
    if (this.closed) return p?.destroy();
    this.moving = false; this.cb.status('');
    if (!p && mode === 'queue') return this.cb.offline?.();
    this.host(p, me, last?.level || 0, mode, state);
  }

  close() {
    this.closed = true;
    clearInterval(this.loop); clearInterval(this.beat);
    if (this.isHost) for (const c of this.conns.values()) if (c.open) c.send({ t: 'bye' });
    this.up?.close();
    const p = this.peer; setTimeout(() => p?.destroy(), 250);
  }
}
