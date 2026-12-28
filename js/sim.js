// The bomb itself. The host runs this; everyone else gets snapshots of `state`.
import { rng, makeManual, makeModule, vineAnswer, plateOrder, hit, COLORS } from './modules.js';

export const LEVELS = [
  { name: 'Baby\'s First Bomb', mods: ['vines'], time: 150 },
  { name: 'Do Not Press', mods: ['button'], time: 130 },
  { name: 'Strike a Pose', mods: ['idols', 'vines'], time: 190 },
  { name: 'Drum Solo', mods: ['drums', 'button'], time: 190 },
  { name: 'Feely Business', mods: ['plates', 'vines'], time: 220 },
  { name: 'Lights Out', mods: ['flies', 'idols', 'button'], time: 260 },
  { name: 'Jungle Band', mods: ['plates', 'drums', 'vines'], time: 270 },
  { name: 'Monkey See, Monkey Oops', mods: ['flies', 'button', 'idols', 'drums'], time: 330 },
  { name: 'All Thumbs', mods: ['plates', 'flies', 'vines', 'button'], time: 320 },
  { name: 'Five Alarm', mods: ['idols', 'drums', 'plates', 'button', 'vines'], time: 390 },
  { name: 'Monkey Business', mods: ['flies', 'plates', 'idols', 'drums', 'vines'], time: 400 },
  { name: 'The Whole Bunch', mods: ['vines', 'button', 'idols', 'drums', 'plates', 'flies'], time: 440 },
];
export const MAX_STRIKES = 3;

// Past the last hand-made level it goes on forever, losing time as it goes.
export function levelDef(i, seed) {
  if (i < LEVELS.length) return LEVELS[i];
  const deep = i - LEVELS.length, r = rng(seed ^ 0xabc);
  const all = ['vines', 'button', 'idols', 'drums', 'plates', 'flies'];
  return { name: `Mania ${deep + 1}`, mods: r.shuffle([...all, ...all]).slice(0, 6), time: Math.max(220, 430 - deep * 15), mania: true };
}

const TAP_MAX = 0.45, TAP_WAIT = 2.4, STRIP_EVERY = 2.4, STRIP_GRACE = 0.7;

export class Sim {
  constructor(level, seed, emit = () => {}) {
    const def = levelDef(level, seed), r = rng(seed);
    this.emit = emit;
    this.manual = makeManual(seed);
    this.state = {
      level, seed, name: def.name, time: def.time, total: def.time, strikes: 0, phase: 'play', focus: 0,
      paw: { x: 420, y: 470 }, mods: def.mods.map((t) => makeModule(t, r, level)),
    };
    this.down = null;
  }
  static resume(state, emit) {
    const s = new Sim(state.level, state.seed, emit);
    s.state = state;
    return s;
  }

  tick(dt) {
    const s = this.state;
    if (s.phase !== 'play') return;
    // Each strike makes the fuse burn a bit faster.
    const before = Math.ceil(s.time);
    s.time = Math.max(0, s.time - dt * (1 + s.strikes * 0.15));
    if (Math.ceil(s.time) !== before) this.emit({ e: 'beep', t: Math.ceil(s.time) });
    if (s.time <= 0) return this.lose('time');
    s.mods.forEach((m, i) => { if (m.type === 'button' && !m.solved) this.tickButton(m, i, dt); });
  }

  tickButton(m, i, dt) {
    if (m.held) {
      const was = m.heldFor;
      m.heldFor += dt;
      if (m.heldFor > TAP_MAX) {
        const k = Math.floor((m.heldFor - TAP_MAX) / STRIP_EVERY);
        const c = m.cycle[k % COLORS.length];
        if (c !== m.strip) { m.prevStrip = was > TAP_MAX ? m.strip : null; m.strip = c; m.stripAge = 0; this.emit({ e: 'hum' }); }
        m.stripAge += dt;
      }
    } else if (m.taps) {
      m.idle += dt;
      if (m.idle > TAP_WAIT) {
        const a = this.manual.button[m.color], n = m.taps;
        m.taps = 0; m.idle = 0;
        if (a.act === 'tap' && a.n === n) this.solve(i); else this.strike(i);
      }
    }
  }

  movePaw(x, y) {
    const p = this.state.paw;
    p.x = Math.max(0, Math.min(840, x)); p.y = Math.max(0, Math.min(520, y));
  }

  press() {
    const s = this.state;
    if (s.phase !== 'play' || this.down) return;
    const t = hit(s.mods, s.paw.x, s.paw.y);
    this.down = t || { kind: 'air' };
    s.grab = t ? { mi: t.mi, id: t.id } : { mi: -1 };
    if (!t) return this.emit({ e: 'thud' });
    const m = s.mods[t.mi];
    if (m.solved) return this.emit({ e: 'thud' });
    this.touch(m, t.mi, t);
  }

  touch(m, i, t) {
    const man = this.manual;
    const step = (ok) => {
      if (!ok) return this.strike(i);
      m.step++;
      if (m.step >= m.steps) this.solve(i); else this.emit({ e: 'step', mi: i });
    };
    if (m.type === 'vines') {
      if (m.cut?.includes(t.id)) return this.emit({ e: 'thud' });
      (m.cut ||= []).push(t.id);
      this.emit({ e: 'snip', mi: i });
      step(vineAnswer(man, m.vines) === t.id);
    } else if (m.type === 'button') {
      m.held = true; m.heldFor = 0; m.idle = 0; m.strip = null; m.prevStrip = null;
      this.emit({ e: 'click', mi: i });
    } else if (m.type === 'idols') {
      this.emit({ e: 'click', mi: i });
      step(man.idols[m.poses[m.step]] === t.id);
    } else if (m.type === 'drums') {
      if (t.id === 0) return this.emit({ e: 'horn', mi: i, beat: m.beats[m.step] });
      this.emit({ e: 'drum', mi: i });
      step(man.drums[m.beats[m.step]] === t.id);
    } else if (m.type === 'plates') {
      if (m.pressed.includes(t.id)) return this.emit({ e: 'thud' });
      this.emit({ e: 'click', mi: i });
      const ok = plateOrder(man, m.tex)[m.step] === t.id;
      if (ok) m.pressed.push(t.id); else { m.pressed = []; m.step = 0; }
      step(ok);
    } else {
      this.emit({ e: 'click', mi: i });
      step(man.flies[m.seq[m.step]] === m.jars[t.id - 1]);
    }
  }

  release() {
    const t = this.down, s = this.state;
    this.down = null; s.grab = null;
    if (!t || t.kind !== 'button' || s.phase !== 'play') return;
    const m = s.mods[t.mi];
    if (!m.held) return;
    m.held = false;
    if (m.heldFor <= TAP_MAX) { m.taps++; m.idle = 0; return; }
    m.taps = 0;
    const a = this.manual.button[m.color];
    // Word travels slowly through three monkeys, so the colour that just went out still counts.
    const ok = a.act === 'hold' && (m.strip === a.c || (m.prevStrip === a.c && m.stripAge < STRIP_GRACE));
    m.strip = null;
    if (ok) this.solve(t.mi); else this.strike(t.mi);
  }

  solve(i) {
    const s = this.state;
    s.mods[i].solved = true;
    this.emit({ e: 'solved', mi: i });
    if (s.mods.every((m) => m.solved)) { s.phase = 'won'; this.emit({ e: 'won' }); }
  }
  strike(i) {
    const s = this.state;
    s.strikes++;
    s.mods[i].hits = (s.mods[i].hits || 0) + 1;
    this.emit({ e: 'strike', mi: i });
    if (s.strikes >= MAX_STRIKES) this.lose('strikes');
  }
  lose(why) { this.state.phase = 'lost'; this.state.why = why; this.emit({ e: 'boom' }); }
}
