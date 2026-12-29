// Stand-ins for empty seats. They only know what a player in that seat would know from the signals:
//   f:<module>            Echo describes a module out loud
//   o:<module>:<part>:<press|hold|let>   Echo tells Bump to do something
//   q:<again|hurry|nice>  Echo's quick lines       b:<line>  Bump's quick lines
//   g:<gesture>           Zip's emote wheel (up, cut, n7, ...)
import { wireAnswer, symbolOrder, discoOrder, route, DIRS } from './rules.js';
import { digit } from './sim.js';

export class Bots {
  constructor(io) { this.io = io; this.reset(); }
  reset() { this.sig = null; this.echo = { mode: 'pick', t: 2, heard: [], waited: 0 }; this.zip = { out: [], t: 0, mi: -1, due: false, beep: {}, idle: 0 }; this.bump = { q: [], t: 0 }; }

  on(role, tok) {
    const [k, a, b, c] = tok.split(':');
    if (role === 'mute') {
      if (a === 'no') this.echo.heard = [];
      else if (a === 'shrug' || a === 'beg') { this.echo.mode = 'describe'; this.echo.t = 1; }
      else this.echo.heard.push(a);
      this.echo.waited = 0; this.echo.t = Math.max(this.echo.t, 0.9);
    } else if (role === 'deaf') {
      if (k === 'f') Object.assign(this.zip, { mi: +a, due: true, t: 2.2, out: [] });
      if (tok === 'q:again') Object.assign(this.zip, { due: true, t: 0.8, out: [] });
      if (k === 'o' && this.io.isBot('blind')) for (let i = 0, n = c[0] === 'x' ? +c.slice(1) : 1; i < n; i++) this.bump.q.push({ mi: +a, id: +b, act: c[0] === 'x' ? 'press' : c, wait: c === 'let' ? 0.1 : i ? 0.35 : 0.7 });
    }
  }
  event(ev) { if (ev.e === 'radio') { this.zip.beep[ev.mi] = ev.n; if (ev.mi === this.zip.mi) { this.zip.due = true; this.zip.t = 1.6; } if (this.echo.mode === 'speaker') this.echo.mode = 'wait'; } }

  tick(dt) {
    const sim = this.io.sim(), s = sim.state;
    if (s.phase !== 'play') return;
    const m = s.mods[s.focus], sig = `${s.focus}:${m.type === 'maze' ? m.ship : m.step}:${m.solved}:${m.hits || 0}`;
    if (sig !== this.sig) {
      const same = this.sig?.split(':')[0] === String(s.focus); this.sig = sig;
      const e = this.echo; e.heard = []; e.waited = 0; e.t = 1.1; if (m.solved) e.mode = 'pick'; else if (same) e.mode = m.type === 'radio' ? 'speaker' : 'wait';
      if (same && this.zip.mi === s.focus) { this.zip.due = m.type !== 'radio'; this.zip.t = 1.3; this.zip.out = []; if (m.type === 'radio') this.zip.beep[s.focus] = 0; }
    }
    if (this.io.isBot('deaf')) this.tickEcho(dt, sim);
    if (this.io.isBot('mute')) this.tickZip(dt, sim);
    if (this.io.isBot('blind')) this.tickBump(dt, sim);
  }

  tickEcho(dt, sim) {
    const e = this.echo, s = sim.state, send = (t) => this.io.send('deaf', t); e.t -= dt;
    let mi = s.focus, m = s.mods[mi];
    if (m.held && m.type === 'button') { // letting go is urgent
      const n = e.heard.filter((x) => /^n/.test(x)).pop();
      if (n && m.heldFor > 0.6 && digit(s.time) === +n[1] && e.t <= 0) { send(`o:${mi}:1:let`); e.t = 2; }
      return;
    }
    if (e.t > 0) return;
    if (e.mode === 'pick') { mi = s.mods.findIndex((x) => !x.solved); this.io.setFocus(mi); e.mode = 'describe'; e.t = 0.8; return; }
    if (e.mode === 'describe') { send('f:' + mi); e.heard = []; e.waited = 0; e.mode = m.type === 'radio' ? 'speaker' : 'wait'; e.t = 2.2; return; }
    if (e.mode === 'speaker') { send(`o:${mi}:5:press`); e.t = 4.5; return; }
    const next = this.plan(m, e.heard);
    if (next) { send(`o:${mi}:${next[0]}:${next[1]}`); e.t = (next[2] || 3) * (this.io.isBot('blind') ? 1 : 1.8); e.waited = 0; return; }
    if ((e.waited += dt) > 20 && !m.taps) { e.mode = 'describe'; e.t = 0; }
  }
  plan(m, heard) {
    const nums = heard.filter((x) => /^n\d/.test(x)).map((x) => +x[1]), n = nums.at(-1);
    switch (m.type) {
      case 'wires': return n && n <= m.wires.length ? [n, 'press'] : null;
      case 'button': { const act = heard.filter((x) => x === 'press' || x === 'hold').pop(); return !act || !n ? null : act === 'hold' ? [1, 'hold'] : m.taps || m.held ? null : [1, 'x' + Math.min(n, 9), 5.5]; }
      case 'switches': { if (!heard.includes('yes') || !nums.length) return null; const bad = [1, 2, 3, 4].find((i) => nums.includes(i) !== m.up.includes(i)); return [bad || 5, 'press', 1.6]; }
      case 'dial': { const k = n ? (n - m.pos + 9) % 9 : 0; return !n ? null : k ? [1, 'x' + k, 2 + k * 0.6] : [2, 'press']; }
      case 'maze': { const d = DIRS.indexOf(heard.filter((x) => DIRS.includes(x)).pop()); return d < 0 ? null : [d + 1, 'press']; }
      default: return n && n <= 4 ? [n, 'press'] : null;
    }
  }

  tickZip(dt, sim) {
    const z = this.zip, s = sim.state; z.t -= dt;
    if (z.t > 0) return;
    if (z.out.length) { this.io.send('mute', 'g:' + z.out.shift()); z.t = 1.7; return; }
    if (z.due && s.mods[z.mi] && !s.mods[z.mi].solved) { const a = this.answer(sim, z.mi); if (a) { z.out = a; z.due = false; } }
    else if ((z.idle += dt) > 25) { z.idle = 0; if (Math.random() < 0.5) this.io.send('mute', 'g:' + ['shrug', 'beg', 'facepalm', 'dance'][Math.floor(Math.random() * 4)]); }
  }
  answer(sim, mi) {
    const m = sim.state.mods[mi], man = sim.manual, N = (x) => 'n' + x;
    switch (m.type) {
      case 'wires': return ['cut', N(wireAnswer(man, m))];
      case 'button': { const a = man.button[m.color][m.word]; return [a.act, N(a.n)]; }
      case 'switches': return [...man.switches[m.color][m.lamps.length].map(N), 'yes'];
      case 'symbols': return [N(symbolOrder(man, m)[m.step])];
      case 'dial': return [N(man.dial[m.planet][m.zone])];
      case 'disco': return [N(discoOrder(man, m)[m.step])];
      case 'maze': return [route(man.maze[m.beacon], m.ship, m.goal)[0]];
      default: return this.zip.beep[mi] ? [N(man.radio[m.antenna][this.zip.beep[mi]])] : null;
    }
  }

  tickBump(dt, sim) {
    const b = this.bump;
    if (!b.q.length) return;
    b.t -= dt; const a = b.q[0];
    if (!a.moved) { a.moved = true; b.t = a.wait; if (a.id && a.act !== 'let') sim.state.aim = { mi: a.mi, id: a.id }; }
    if (b.t > 0) return;
    if (a.up) { sim.release(); b.q.shift(); return; }
    if (a.act === 'let') { sim.release(); b.q.shift(); return; }
    sim.release(); sim.press(a.mi, a.id); b.q.shift();
    if (a.act === 'press') b.q.unshift({ up: 1, moved: true }), b.t = 0.2;
  }
}
