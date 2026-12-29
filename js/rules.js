// What a bomb can show, what the manual says about it, and how to describe it in words. No graphics here.
// Every answer depends on more than one clue, and every table is redealt from the bomb's seed.
export const LIGHTS = ['red', 'yellow', 'green', 'blue'];
export const WIRES = ['red', 'yellow', 'green', 'blue', 'white'];
export const WORDS = ['NOPE', 'BOOP', 'SNACK', 'YES?'];
export const SYMBOLS = ['banana', 'moon', 'rocket', 'eye', 'star', 'bolt', 'cactus', 'ghost', 'fish', 'crown'];
export const PLANETS = ['stripes', 'rings', 'craters', 'spiral'];
export const ZONES = ['low', 'middle', 'high'];
export const DIRS = ['up', 'right', 'down', 'left'];
export const TYPES = ['wires', 'button', 'switches', 'symbols', 'dial', 'disco', 'maze', 'radio'];
export const NAMES = { wires: 'Wires', button: 'Big Button', switches: 'Switches', symbols: 'Weird Keys', dial: 'Planet Dial', disco: 'Disco Pads', maze: 'Asteroids', radio: 'Alien Radio' };

export const WORK = ['up', 'right', 'down', 'left', 'cut', 'press', 'hold', 'stop'];
export const SILLY = ['yes', 'no', 'shrug', 'beg', 'clap', 'dance', 'facepalm', 'rude'];
export const COUNT = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => 'n' + n);

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = (n) => Math.floor(f() * n);
  f.pick = (x) => x[f.int(x.length)];
  f.shuffle = (x) => { const b = [...x]; for (let i = b.length - 1; i > 0; i--) { const j = f.int(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  return f;
}

// ---------- the manual ----------
const table = (rows, cols, f) => Object.fromEntries(rows.map((r) => [r, Object.fromEntries(cols.map((c) => [c, f(r, c)]))]));
export const twisty = (level) => level >= 5;

function makeMap(r) {
  for (;;) {
    const rocks = new Set(r.shuffle([...Array(16).keys()]).slice(0, 5)), free = [...Array(16).keys()].filter((i) => !rocks.has(i));
    if (reach(rocks, free[0]).size === free.length) return [...rocks];
  }
}
export const stepTo = (i, d) => { const x = i % 4, y = i >> 2; return d === 'up' ? (y > 0 ? i - 4 : -1) : d === 'down' ? (y < 3 ? i + 4 : -1) : d === 'left' ? (x > 0 ? i - 1 : -1) : x < 3 ? i + 1 : -1; };
function reach(rocks, from) {
  const seen = new Map([[from, null]]), q = [from];
  while (q.length) { const i = q.shift(); for (const d of DIRS) { const j = stepTo(i, d); if (j >= 0 && !rocks.has(j) && !seen.has(j)) { seen.set(j, [i, d]); q.push(j); } } }
  return seen;
}
export function route(rocks, from, to) {
  const seen = reach(new Set(rocks), from), path = []; let i = to;
  if (!seen.has(to)) return null;
  while (i !== from) { const [p, d] = seen.get(i); path.unshift(d); i = p; }
  return path;
}

export function makeManual(seed, level = 0) {
  const r = rng(seed ^ 0x5eed1), acts = r.shuffle([...Array(8).fill('press'), ...Array(8).fill('hold')]); let a = 0;
  return {
    wires: { cut: table(LIGHTS, [3, 4, 5, 6], (_, n) => 1 + r.int(n)), twist: twisty(level) ? r.pick(WIRES) : null },
    button: table(LIGHTS, WORDS, () => { const act = acts[a++]; return { act, n: act === 'press' ? 1 + r.int(4) : 1 + r.int(9) }; }),
    switches: table(LIGHTS, [1, 2, 3, 4], () => r.shuffle([1, 2, 3, 4]).slice(0, 1 + r.int(3)).sort()),
    symbols: r.shuffle(SYMBOLS),
    dial: table(PLANETS, ZONES, () => 1 + r.int(9)),
    disco: { pad: Object.fromEntries(r.shuffle([1, 2, 3, 4]).map((n, i) => [LIGHTS[i], n])), backwards: r() < 0.5 ? 'on' : 'off' },
    maze: Object.fromEntries(LIGHTS.slice(0, 3).map((c) => [c, makeMap(r)])),
    radio: table(LIGHTS, [1, 2, 3, 4], () => 1 + r.int(4)),
  };
}

// ---------- modules ----------
export function makeModule(type, r, level, man) {
  const m = { type, solved: false, step: 0, steps: 1 }, tier = level < 5 ? 0 : level < 10 ? 1 : 2;
  if (type === 'wires') { m.light = r.pick(LIGHTS); m.wires = Array.from({ length: 3 + r.int(tier + 2) }, () => r.pick(WIRES)); m.cut = []; }
  if (type === 'button') Object.assign(m, { color: r.pick(LIGHTS), word: r.pick(WORDS), held: false, heldFor: 0, taps: 0, idle: 0 });
  if (type === 'switches') { m.color = r.pick(LIGHTS); m.lamps = r.shuffle([1, 2, 3, 4]).slice(0, 1 + r.int(4)).sort(); do m.up = [1, 2, 3, 4].filter(() => r() < 0.5); while (m.up.join() === man.switches[m.color][m.lamps.length].join()); }
  if (type === 'symbols') { m.keys = r.shuffle(SYMBOLS).slice(0, 4); m.done = []; m.steps = 4; }
  if (type === 'dial') { m.planet = r.pick(PLANETS); m.zone = r.pick(ZONES); do m.pos = 1 + r.int(9); while (m.pos === man.dial[m.planet][m.zone]); }
  if (type === 'disco') { m.pads = r.shuffle(LIGHTS); m.steps = 2 + tier; m.seq = Array.from({ length: m.steps }, () => r.pick(LIGHTS)); m.lamp = r.pick(['on', 'off']); }
  if (type === 'maze') {
    m.beacon = r.pick(LIGHTS.slice(0, 3)); const rocks = man.maze[m.beacon], free = [...Array(16).keys()].filter((i) => !rocks.includes(i)); let best = null;
    for (let i = 0; i < 40; i++) { const a = r.pick(free), b = r.pick(free), p = route(rocks, a, b); if (p.length >= 3 && p.length <= 4 + tier && (!best || p.length > best.p.length)) best = { a, b, p }; }
    m.ship = best.a; m.goal = best.b;
  }
  if (type === 'radio') { m.antenna = r.pick(LIGHTS); m.steps = 1 + tier; m.beeps = Array.from({ length: m.steps }, () => 1 + r.int(4)); }
  return m;
}

export function wireAnswer(man, m) {
  let n = man.wires.cut[m.light][m.wires.length];
  if (man.wires.twist && m.wires.includes(man.wires.twist)) n = n % m.wires.length + 1;
  return n;
}
export const symbolOrder = (man, m) => m.keys.map((k, i) => [man.symbols.indexOf(k), i + 1]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
export const discoOrder = (man, m) => { const s = m.seq.map((c) => man.disco.pad[c]); return m.lamp === man.disco.backwards ? s.reverse() : s; };

// Which parts of a module a paw can press.
export function partIds(m) {
  if (m.type === 'wires') return m.wires.map((_, i) => i + 1);
  return { button: [1], switches: [1, 2, 3, 4, 5], symbols: [1, 2, 3, 4], dial: [1, 2], disco: [1, 2, 3, 4], maze: [1, 2, 3, 4], radio: [1, 2, 3, 4, 5] }[m.type];
}

// ---------- words ----------
export const SLOTS = { 1: ['the module'], 2: ['left module', 'right module'], 3: ['left module', 'middle module', 'right module'], 4: ['top left', 'top right', 'bottom left', 'bottom right'], 5: ['top left', 'top middle', 'top right', 'bottom left', 'bottom right'], 6: ['top left', 'top middle', 'top right', 'bottom left', 'bottom middle', 'bottom right'] };
const cell = (i) => `column ${i % 4 + 1}, row ${(i >> 2) + 1}`;
export function describe(m) {
  switch (m.type) {
    case 'wires': return `Wires! The light is ${m.light}. ${m.wires.length} wires: ${m.wires.join(', ')}.`;
    case 'button': return `Big button! It is ${m.color} and says "${m.word}".`;
    case 'switches': return `Switches! The plate is ${m.color}, ${m.lamps.length} lamp${m.lamps.length > 1 ? 's' : ''} lit. ${m.up.length ? `Up right now: ${m.up.join(', ')}` : 'All of them are down'}.`;
    case 'symbols': return `Weird keys! ${m.keys.map((k, i) => `${i + 1} ${k}`).join(', ')}.`;
    case 'dial': return `Planet dial! The planet has ${m.planet}, the needle is ${m.zone}. It is set to ${m.pos}.`;
    case 'disco': return `Disco pads! It flashes ${m.seq.join(', ')}. The little lamp is ${m.lamp}.`;
    case 'maze': return `Asteroids! The beacon is ${m.beacon}. Ship at ${cell(m.ship)}. Home at ${cell(m.goal)}.`;
    default: return `Alien radio! The antenna is ${m.antenna}. I can't hear the beeps!`;
  }
}
export function orderText(mods, mi, id, act) {
  const m = mods[mi], where = SLOTS[mods.length][mi], At = where[0].toUpperCase() + where.slice(1) + ': ';
  const line = (x) => (mods.length === 1 ? x[0].toUpperCase() + x.slice(1) : At + x) + '!';
  if (act === 'hold') return line('hold the button down');
  if (act === 'let') return 'LET GO NOW!';
  const times = +act.slice(1);
  if (act[0] === 'x') return m.type === 'dial' ? line(`turn the dial ${times} click${times > 1 ? 's' : ''}`) : line(`tap the button ${['', 'once', 'twice', 'three times', 'four times'][times] || times + ' times'}`);
  const what = { wires: `cut wire ${id}`, button: 'tap the button once', switches: id === 5 ? 'pull the lever' : `flip switch ${id}`, symbols: `press key ${id}`, dial: id === 1 ? 'turn the dial one click' : 'press SET', disco: `hit pad ${id}`, maze: `press the ${DIRS[id - 1]} arrow`, radio: id === 5 ? 'press the speaker' : `press button ${id}` }[m.type];
  return line(what);
}
// What a blindfolded monkey feels. Never mentions colours, words or pictures.
export function feel(m, id) {
  return { wires: m.cut?.includes(id) ? 'a cut wire' : `wire ${id}`, button: 'a big button', switches: id === 5 ? 'a lever' : `switch ${id}, ${m.up?.includes(id) ? 'up' : 'down'}`, symbols: `key ${id}`, dial: id === 1 ? 'a dial' : 'a small button', disco: `pad ${id}`, maze: `${DIRS[id - 1]} arrow`, radio: id === 5 ? 'a speaker' : `button ${id}` }[m.type];
}
