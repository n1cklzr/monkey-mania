// Stand-in monkeys for empty seats. They react only to signals a human in that seat would get,
// so if you mime the wrong colour, the bot faithfully passes your mistake along.
//
// Signals are short strings:  c:red  n:3  a:tap|hold|yes|no|again|panic  p:21 (arm pose)
//                             m:vines (which module)  t:left|right|up|down|go|hold|stop (touch)
//                             s:<something Bump says out loud>
import { vineAnswer, plateOrder, hit, neighbour, allTargets } from './modules.js';

const split = (tok) => [tok.slice(0, 1), tok.slice(2)];

export class Bots {
  // io: { sim(), isBot(role), send(role, token), setFocus(i) }
  constructor(io) { this.io = io; this.reset(); }
  reset() {
    this.what = { mode: 'pick', t: 1.5, heard: [], goal: null };
    this.hush = { heard: [], tex: {}, beat: null, sig: '', out: [], t: 0, idle: 0, answered: false };
    this.bump = { q: [], t: 0, told: new Set() };
  }

  on(role, tok) {
    const [k, v] = split(tok);
    if (role === 'hush') {
      if (tok === 'a:again') { this.what.mode = 'describe'; this.what.t = 0.8; this.what.goal = null; this.what.heard = []; }
      else if (tok === 'a:no') { this.what.heard = []; this.what.goal = null; }
      else if (k !== 'p') this.what.heard.push(tok);
    } else if (role === 'what') {
      const h = this.hush;
      h.idle = 0;
      if (k === 't') return this.feelTouch(v);
      if (tok === 'a:again') { h.answered = false; h.t = 0.8; return; }
      if (tok === 'a:no') { h.heard = []; h.answered = false; return; }
      if (k === 'm') { h.heard = []; h.answered = false; return; }
      if (k === 'c' || k === 'p') { if (h.answered) h.heard = []; h.answered = false; h.heard.push(tok); h.t = 1.3; }
    } else if (role === 'bump') this.hearBump(v);
  }

  hearBump(v) {
    const sim = this.io.sim(), t = hit(sim.state.mods, sim.state.paw.x, sim.state.paw.y), h = this.hush;
    if (!t || t.kind !== 'plate') return;
    if (sim.manual.plates.includes(v)) { h.tex[t.id] = v; h.answered = false; h.t = 1.2; h.texMod = t.mi; }
  }

  event(ev) {
    if (ev.e === 'horn') { this.hush.beat = ev.beat; this.hush.answered = false; this.hush.t = 1.4; if (this.what.mode === 'horn') this.what.mode = 'wait'; }
    if (ev.e === 'strike') this.bump.told.delete(ev.mi);
  }

  feelTouch(v) {
    if (!this.io.isBot('bump')) return;
    const b = this.bump;
    if (b.q.some((x) => x.say)) { b.told.delete(b.telling); b.q = b.q.filter((x) => !x.say); } // grabbed mid-sentence: start over later
    b.q.push({ do: v, wait: 0.35 });
  }

  tick(dt) {
    const sim = this.io.sim();
    if (sim.state.phase !== 'play') return;
    const m = sim.state.mods[sim.state.focus];
    const sig = `${sim.state.focus}:${m.step}:${m.solved}:${m.hits || 0}`;
    if (sig !== this.sig) {
      // Something happened on the bomb: everybody starts the current question afresh.
      const sameMod = this.sig?.split(':')[0] === String(sim.state.focus);
      this.sig = sig;
      this.hush.heard = []; this.hush.answered = false; this.hush.beat = null; this.hush.out = []; this.hush.t = 1.2;
      if (!sameMod) this.hush.tex = {};
      Object.assign(this.what, { mode: m.solved ? 'pick' : sameMod && m.type === 'plates' ? 'wait' : 'describe', t: 1.2, heard: [], goal: null, waited: 0, repeat: false });
    }
    if (this.io.isBot('what')) this.tickWhat(dt, sim);
    if (this.io.isBot('hush')) this.tickHush(dt, sim);
    if (this.io.isBot('bump')) this.tickBump(dt, sim);
  }

  // ---------- What: sees the bomb, mimes it, steers Bump ----------
  tickWhat(dt, sim) {
    const w = this.what, s = sim.state, send = (t) => this.io.send('what', t);
    w.t -= dt;
    let m = s.mods[s.focus];
    // Letting go is urgent, so it skips the queue.
    if (w.goal?.hold && m.held) {
      if (m.strip === w.goal.hold && w.t <= 0) { send('t:stop'); w.t = 0.8; }
      return;
    }
    if (w.t > 0) return;
    if (w.mode === 'pick') {
      const i = s.mods.findIndex((x) => !x.solved);
      this.io.setFocus(i); send('m:' + s.mods[i].type);
      w.mode = 'describe'; w.t = 1.4; return;
    }
    if (w.mode === 'describe') {
      w.out = m.type === 'vines' ? m.vines.map((c) => 'c:' + c) : m.type === 'button' ? ['c:' + m.color]
        : m.type === 'idols' ? ['p:' + m.poses[m.step]] : m.type === 'flies' ? ['c:' + m.seq[m.step]] : [];
      w.mode = m.type === 'drums' ? 'horn' : m.type === 'plates' ? 'feel' : 'talk'; w.plate = 1; w.waited = 0; w.heard = []; w.goal = null;
      // Miming it a second time: wave the first attempt away so Hush starts counting afresh.
      if (w.out.length && w.repeat) { send('a:no'); w.t = 1; }
      w.repeat = true;
      return;
    }
    if (w.mode === 'talk') {
      if (w.out.length) { send(w.out.shift()); w.t = 1.35; } else w.mode = 'wait';
      return;
    }
    if (w.mode === 'horn') return this.steer(sim, s.focus, 0, 't:go', 2.6);
    if (w.mode === 'feel') {
      // Walk Bump's paw over all four plates so they can be described.
      if (w.plate > 4) { w.mode = 'wait'; return; }
      const here = hit(s.mods, s.paw.x, s.paw.y);
      if (here && here.mi === s.focus && here.id === w.plate) {
        // A bot Bump feels its own way round; a human one gets walked.
        if (this.io.isBot('bump')) w.mode = 'wait'; else w.plate++;
        w.t = 3; return;
      }
      return this.steer(sim, s.focus, w.plate, null, 1);
    }
    w.goal ||= this.readHush(m, w.heard);
    if (!w.goal) {
      w.waited += dt;
      if (w.waited > 16) { w.waited = 0; if (m.type === 'plates' || m.type === 'drums') send('a:again'); w.mode = 'describe'; }
      return;
    }
    const g = w.goal;
    if (g.taps) {
      if (m.taps >= g.taps) return;
      return this.steer(sim, s.focus, 1, 't:go', 1.15);
    }
    this.steer(sim, s.focus, g.id, g.hold ? 't:hold' : 't:go', 2.2);
  }

  readHush(m, heard) {
    const last = (k) => heard.filter((x) => x[0] === k).map((x) => x.slice(2)).pop();
    const n = +last('n') || 0, c = last('c');
    if (m.type === 'button') {
      const act = last('a');
      if (act === 'hold' && c) return { id: 1, hold: c };
      if (act === 'tap' && n) return { taps: n };
      return null;
    }
    if (m.type === 'flies') return c ? { id: m.jars.indexOf(c) + 1 } : null;
    if (m.type === 'vines') return n && n <= m.vines.length ? { id: n } : c && m.vines.includes(c) ? { id: m.vines.indexOf(c) + 1 } : null;
    return n >= 1 && n <= 4 ? { id: n } : null;
  }

  steer(sim, mi, id, act, again) {
    const s = sim.state, w = this.what, here = hit(s.mods, s.paw.x, s.paw.y);
    if (here && here.mi === mi && here.id === id) { if (act) this.io.send('what', act); w.t = again; return; }
    const g = allTargets(s.mods).find((t) => t.mi === mi && t.id === id);
    const dist = (p) => Math.hypot(p.x - g.x, p.y - g.y);
    const dx = g.x - s.paw.x, dy = g.y - s.paw.y;
    let dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    if (this.io.isBot('bump')) {
      let best = Infinity;
      for (const d of ['left', 'right', 'up', 'down']) {
        const n = neighbour(s.mods, s.paw.x, s.paw.y, d);
        if (n && dist(n) < best) { best = dist(n); dir = d; }
      }
    }
    this.io.send('what', 't:' + dir); w.t = 0.95;
  }

  // ---------- Hush: has the manual, answers in mime ----------
  tickHush(dt, sim) {
    const h = this.hush, s = sim.state, m = s.mods[s.focus], man = sim.manual;
    h.t -= dt; h.idle += dt;
    if (h.t > 0) return;
    if (h.out.length) { this.io.send('hush', h.out.shift()); h.t = 1.35; return; }
    if (m.solved || h.answered) return;
    const cs = h.heard.filter((x) => x[0] === 'c').map((x) => x.slice(2));
    let a = null;
    if (m.type === 'vines' && cs.length >= m.vines.length) a = ['n:' + vineAnswer(man, cs.slice(-m.vines.length))];
    if (m.type === 'button' && cs.length) {
      const b = man.button[cs.at(-1)];
      a = b.act === 'tap' ? ['a:tap', 'n:' + b.n] : ['a:hold', 'c:' + b.c];
    }
    if (m.type === 'flies' && cs.length) a = ['c:' + man.flies[cs.at(-1)]];
    if (m.type === 'idols') { const p = h.heard.filter((x) => x[0] === 'p').pop(); if (p && man.idols[p.slice(2)]) a = ['n:' + man.idols[p.slice(2)]]; }
    if (m.type === 'drums' && h.beat) a = ['n:' + man.drums[h.beat]];
    if (m.type === 'plates' && h.texMod === s.focus && [1, 2, 3, 4].every((i) => h.tex[i])) {
      a = ['n:' + plateOrder(man, [1, 2, 3, 4].map((i) => h.tex[i]))[m.step]];
    }
    if (a) { h.out = a; h.answered = true; h.t = 0.6; h.idle = 0; }
    else if (h.idle > 14) { h.idle = 0; this.io.send('hush', 'a:again'); }
  }

  // ---------- Bump: feels, hears, presses what they are told to ----------
  tickBump(dt, sim) {
    const b = this.bump, s = sim.state;
    if (!b.q.length) {
      const t = hit(s.mods, s.paw.x, s.paw.y);
      if (t?.kind === 'plate' && !s.mods[t.mi].solved && !b.told.has(t.mi)) {
        b.told.add(t.mi); b.telling = t.mi;
        const back = t.id;
        for (const id of [1, 2, 3, 4]) b.q.push({ to: [t.mi, id], wait: 0.5, say: 1 }, { say: s.mods[t.mi].tex[id - 1], wait: 0.9 });
        b.q.push({ to: [t.mi, back], wait: 0.3, say: 1 });
        b.t = 0.6;
      }
      return;
    }
    b.t -= dt;
    if (b.t > 0) return;
    const a = b.q.shift();
    b.t = b.q[0]?.wait || 0;
    if (a.to) { const t = allTargets(s.mods).find((x) => x.mi === a.to[0] && x.id === a.to[1]); sim.movePaw(t.x, t.y); return; }
    if (a.say) { this.io.send('bump', 's:' + a.say); return; }
    if (a.up) return sim.release();
    if (a.do === 'go') { sim.release(); sim.press(); b.q.unshift({ up: 1, wait: 0.16 }); b.t = 0.16; }
    else if (a.do === 'hold') { sim.release(); sim.press(); }
    else if (a.do === 'stop') {
      if (sim.down) sim.release();
      else { const t = hit(s.mods, s.paw.x, s.paw.y); if (t) b.told.delete(t.mi); }
    } else {
      const t = neighbour(s.mods, s.paw.x, s.paw.y, a.do);
      if (t) sim.movePaw(t.x, t.y);
    }
  }
}
