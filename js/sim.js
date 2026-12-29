// The bomb. The host runs it; everyone else gets snapshots of `state`.
import { rng, makeManual, makeModule, partIds, wireAnswer, symbolOrder, discoOrder, stepTo, DIRS, TYPES } from './rules.js';

export const LEVELS = [
  { name: 'Baby\'s First Bomb', mods: ['wires'], time: 150 },
  { name: 'Big Red Mistake', mods: ['button', 'wires'], time: 190 },
  { name: 'Flip Out', mods: ['switches', 'wires'], time: 200 },
  { name: 'Lost in Translation', mods: ['symbols', 'button'], time: 220 },
  { name: 'Planet of the Dials', mods: ['dial', 'switches', 'wires'], time: 250 },
  { name: 'Space Disco', mods: ['disco', 'button', 'wires'], time: 260 },
  { name: 'Watch for Rocks', mods: ['maze', 'dial', 'symbols'], time: 290 },
  { name: 'Phone Home', mods: ['radio', 'switches', 'button'], time: 290 },
  { name: 'Monkey See, Monkey Oops', mods: ['disco', 'symbols', 'wires', 'dial'], time: 340 },
  { name: 'Houston, We Have Four', mods: ['maze', 'radio', 'button', 'switches'], time: 350 },
  { name: 'Ground Control to Major Bomb', mods: ['radio', 'disco', 'wires', 'symbols'], time: 350 },
  { name: 'Five Alarm Banana', mods: ['button', 'maze', 'dial', 'switches', 'wires'], time: 400 },
  { name: 'Going Bananas', mods: ['disco', 'radio', 'symbols', 'maze', 'button'], time: 410 },
  { name: 'One Small Snip', mods: ['wires', 'button', 'switches', 'symbols', 'dial', 'disco'], time: 440 },
  { name: 'Total Monkey Mania', mods: ['maze', 'radio', 'disco', 'symbols', 'button', 'wires'], time: 450 },
];
export const MAX_STRIKES = 3;
export function levelDef(i, seed = 1) {
  if (i < LEVELS.length) return LEVELS[i];
  const deep = i - LEVELS.length;
  return { name: `Endless ${deep + 1}`, mods: rng(seed ^ 0xabc).shuffle(TYPES).slice(0, 6), time: Math.max(230, 440 - deep * 15) };
}

const TAP = 0.45, WAIT = 2.6;
export const digit = (t) => Math.ceil(t) % 10;

export class Sim {
  constructor(level, seed, emit = () => {}) {
    const def = levelDef(level, seed), r = rng(seed);
    this.emit = emit; this.manual = makeManual(seed, level); this.down = null;
    this.state = { level, seed, name: def.name, time: def.time, total: def.time, strikes: 0, phase: 'play', wait: 3.5, focus: 0, aim: null, paw: [0.1, -0.68], grab: null, mods: def.mods.map((t) => makeModule(t, r, level, this.manual)) };
  }
  static resume(state, emit) { const s = new Sim(state.level, state.seed, emit); s.state = state; s.release(); return s; }

  tick(dt) {
    const s = this.state;
    if (s.phase !== 'play') return;
    if (s.wait > 0) { s.wait -= dt; return; }
    const was = Math.ceil(s.time);
    s.time = Math.max(0, s.time - dt * (1 + s.strikes * 0.12)); // every strike makes the clock run faster
    if (Math.ceil(s.time) !== was) this.emit({ e: 'beep', t: Math.ceil(s.time) });
    if (s.time <= 0) return this.lose('time');
    s.mods.forEach((m, i) => {
      if (m.type !== 'button' || m.solved) return;
      if (m.held) m.heldFor += dt;
      else if (m.taps && (m.idle += dt) > WAIT) { const a = this.manual.button[m.color][m.word], n = m.taps; m.taps = 0; m.idle = 0; if (a.act === 'press' && a.n === n) this.solve(i); else this.strike(i); }
    });
  }

  // A harmless bomb to fiddle with on the menu.
  static toy(emit) { const s = new Sim(13, (Math.random() * 1e9) | 0, emit); Object.assign(s.state, { toy: true, time: 99999, wait: 0 }); s.lose = () => { s.state.strikes = 0; }; return s; }

  press(mi, id) {
    const s = this.state, m = s.mods[mi];
    if (s.phase !== 'play' || this.down) return;
    this.down = { mi, id }; s.grab = { mi, id };
    if (!m || m.solved || !partIds(m).includes(id)) return this.emit({ e: 'thud' });
    this.touch(m, mi, id);
  }
  step(m, i, ok) {
    if (!ok) return this.strike(i);
    if (++m.step >= m.steps) this.solve(i); else this.emit({ e: 'step', mi: i });
  }

  touch(m, i, id) {
    const man = this.manual, say = (e, x) => this.emit({ e, mi: i, id, ...x });
    if (m.type === 'wires') {
      if (m.cut.includes(id)) return say('thud');
      m.cut.push(id); say('snip'); this.step(m, i, wireAnswer(man, m) === id);
    } else if (m.type === 'button') { m.held = true; m.heldFor = 0; m.idle = 0; say('click'); }
    else if (m.type === 'switches') {
      if (id === 5) { say('lever'); return this.step(m, i, m.up.join() === man.switches[m.color][m.lamps.length].join()); }
      m.up = m.up.includes(id) ? m.up.filter((x) => x !== id) : [...m.up, id].sort(); say('flip');
    } else if (m.type === 'symbols') {
      if (m.done.includes(id)) return say('thud');
      say('click'); const ok = symbolOrder(man, m)[m.step] === id;
      if (ok) m.done.push(id); else { m.done = []; m.step = 0; }
      this.step(m, i, ok);
    } else if (m.type === 'dial') {
      if (id === 1) { m.pos = m.pos % 9 + 1; return say('tick'); }
      say('click'); this.step(m, i, m.pos === man.dial[m.planet][m.zone]);
    } else if (m.type === 'disco') {
      say('note'); const ok = discoOrder(man, m)[m.step] === id; if (!ok) m.step = 0; this.step(m, i, ok);
    } else if (m.type === 'maze') {
      const to = stepTo(m.ship, DIRS[id - 1]);
      if (to < 0) return say('thud');
      if (man.maze[m.beacon].includes(to)) return this.strike(i);
      m.ship = to; say('warp'); if (to === m.goal) this.solve(i);
    } else if (id === 5) say('radio', { n: m.beeps[m.step] });
    else { say('click'); this.step(m, i, man.radio[m.antenna][m.beeps[m.step]] === id); }
  }

  release() {
    const d = this.down, s = this.state; this.down = null; s.grab = null;
    const m = d && s.mods[d.mi];
    if (!m || m.type !== 'button' || !m.held) { for (const x of s.mods) if (x.held && !d) x.held = false; return; }
    m.held = false; this.emit({ e: 'clack', mi: d.mi });
    if (s.phase !== 'play' || m.solved) return;
    if (m.heldFor <= TAP) { m.taps++; m.idle = 0; return; }
    // Three monkeys take a moment to pass on "now!", so the digit that just went by still counts.
    const a = this.manual.button[m.color][m.word], ok = a.act === 'hold' && (digit(s.time) === a.n || digit(s.time + 0.8) === a.n);
    m.taps = 0; if (ok) this.solve(d.mi); else this.strike(d.mi);
  }

  solve(i) { const s = this.state; s.mods[i].solved = true; this.emit({ e: 'solved', mi: i }); if (s.mods.every((m) => m.solved)) { s.phase = 'won'; this.emit({ e: 'won' }); } }
  strike(i) { const s = this.state; if (s.toy) { this.emit({ e: 'strike', mi: i }); return; } s.strikes++; s.mods[i].hits = (s.mods[i].hits || 0) + 1; this.emit({ e: 'strike', mi: i }); if (s.strikes >= MAX_STRIKES) this.lose('strikes'); }
  lose(why) { this.state.phase = 'lost'; this.state.why = why; this.emit({ e: 'boom' }); }
}
