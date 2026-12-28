// Bomb modules: how each one is generated, what the manual says about it, and what solves it.
// Pure logic, no DOM. The manual is reshuffled from the bomb's seed, so nobody can memorise it.

export const COLORS = ['red', 'yellow', 'green', 'blue', 'white'];
export const TEXTURES = ['fuzzy', 'spiky', 'slimy', 'bumpy', 'smooth', 'rough'];
export const TYPES = ['vines', 'button', 'idols', 'drums', 'plates', 'flies'];
export const NAMES = {
  vines: 'Vines', button: 'Big Button', idols: 'Idol', drums: 'Drums', plates: 'Paw Plates', flies: 'Fireflies',
};

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.int = (n) => Math.floor(f() * n);
  f.pick = (arr) => arr[f.int(arr.length)];
  f.shuffle = (arr) => {
    const a2 = [...arr];
    for (let i = a2.length - 1; i > 0; i--) { const j = f.int(i + 1); [a2[i], a2[j]] = [a2[j], a2[i]]; }
    return a2;
  };
  return f;
}

// ---------- manual ----------
const count = (v, c) => v.filter((x) => x === c).length;
const VINE_RULES = {
  none: (v, r) => count(v, r.c) === 0,
  two: (v, r) => count(v, r.c) >= 2,
  last: (v, r) => v[v.length - 1] === r.c,
  first: (v, r) => v[0] === r.c,
  ends: (v) => v[0] === v[v.length - 1],
};

export function makeManual(seed) {
  const r = rng(seed ^ 0x5eed);
  const cs = r.shuffle(COLORS);
  const kinds = r.shuffle(['none', 'two', 'last', 'first', 'ends']).slice(0, 4);
  const cuts = r.shuffle([1, 2, 3, 1, 2]);
  const vines = kinds.map((k, i) => ({ k, c: k === 'ends' ? null : cs[i], cut: cuts[i] }));
  // The rule after the list, when nothing matched.
  vines.push({ k: 'else', c: null, cut: cuts[4] });

  const button = {};
  const acts = r.shuffle(['tap', 'tap', 'hold', 'hold', 'hold']);
  COLORS.forEach((c, i) => {
    button[c] = acts[i] === 'tap' ? { act: 'tap', n: 1 + r.int(3) } : { act: 'hold', c: r.pick(COLORS) };
  });

  const idols = {};
  POSES.forEach((p) => { idols[p] = 1 + r.int(4); });
  const drums = {};
  BEATS.forEach((b) => { drums[b] = 1 + r.int(4); });
  const plates = r.shuffle(TEXTURES);
  const from = r.shuffle(COLORS), flies = {};
  from.forEach((c, i) => { flies[c] = from[(i + 1) % from.length]; });
  return { vines, button, idols, drums, plates, flies };
}

// Arm poses: left then right as seen on screen, 0 = down, 1 = out, 2 = up. '00' is just standing there.
export const POSES = ['01', '02', '10', '11', '12', '20', '21', '22'];
export const BEATS = ['BBB', 'BBt', 'BtB', 'Btt', 'tBB', 'tBt', 'ttB', 'ttt'];

export function vineAnswer(manual, vines) {
  for (const rule of manual.vines) if (rule.k === 'else' || VINE_RULES[rule.k](vines, rule)) return rule.cut;
}
export const plateOrder = (manual, tex) =>
  tex.map((t, i) => [manual.plates.indexOf(t), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1] + 1);

// ---------- generation ----------
export function makeModule(type, r, diff) {
  const m = { type, solved: false, step: 0, steps: 1 };
  const stages = diff < 5 ? 1 : diff < 9 ? 2 : 3;
  if (type === 'vines') {
    const n = diff < 1 ? 3 : diff < 5 ? 4 : 5;
    // Few colours per bomb means repeats, so counting rules matter.
    const pool = r.shuffle(COLORS).slice(0, 4);
    m.vines = Array.from({ length: n }, () => r.pick(pool));
  } else if (type === 'button') {
    m.color = r.pick(COLORS);
    m.held = false; m.heldFor = 0; m.taps = 0; m.idle = 0; m.strip = null; m.prevStrip = null; m.cycle = r.shuffle(COLORS);
  } else if (type === 'idols') {
    m.steps = Math.max(2, stages); m.poses = r.shuffle(POSES).slice(0, m.steps);
  } else if (type === 'drums') {
    m.steps = Math.max(1, stages); m.beats = r.shuffle(BEATS).slice(0, m.steps);
  } else if (type === 'plates') {
    m.steps = 4; m.tex = r.shuffle(TEXTURES).slice(0, 4); m.pressed = [];
  } else if (type === 'flies') {
    m.steps = Math.min(4, stages + 1); m.seq = Array.from({ length: m.steps }, () => r.pick(COLORS)); m.jars = r.shuffle(COLORS);
  }
  return m;
}

// ---------- geometry (each module is a 260 x 240 tile) ----------
export const MW = 260, MH = 240, PW = 840, PH = 520;
export function layout(n) {
  const [cols, scale] = n <= 1 ? [1, 1.75] : n === 2 ? [2, 1.45] : n <= 4 && n !== 3 ? [2, 1.02] : [3, 1.02];
  const rows = Math.ceil(n / cols), w = MW * scale, h = MH * scale;
  const gx = (PW - cols * w) / (cols + 1), gy = (PH - rows * h) / (rows + 1);
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols);
    const pad = (PW - inRow * w - (inRow - 1) * gx) / 2;
    return { x: pad + (i % cols) * (w + gx), y: gy + row * (h + gy), s: scale };
  });
}

const grid4 = (kind, x0, y0, dx, dy, w, h) =>
  [0, 1, 2, 3].map((i) => ({ id: i + 1, kind, x: x0 + (i % 2) * dx, y: y0 + Math.floor(i / 2) * dy, w, h }));

// Things a paw can touch. x/y are centres. `feel` is what Bump gets told; it must never leak a colour.
export function targets(m) {
  if (m.type === 'vines') {
    const n = m.vines.length, gap = Math.min(52, 208 / n);
    return m.vines.map((_, i) => ({ id: i + 1, kind: 'vine', feel: m.cut?.includes(i + 1) ? 'a cut vine' : 'a vine',
      x: 130 + (i - (n - 1) / 2) * gap, y: 130, w: gap - 6, h: 170 }));
  }
  if (m.type === 'button') return [{ id: 1, kind: 'button', feel: 'a big round button', x: 110, y: 138, w: 150, h: 150 }];
  if (m.type === 'idols') return grid4('tile', 166, 100, 54, 72, 50, 64).map((t) => ({ ...t, feel: 'a stone tile' }));
  if (m.type === 'drums') {
    return [{ id: 0, kind: 'horn', feel: 'a horn', x: 58, y: 138, w: 84, h: 120 },
      ...grid4('drum', 144, 102, 72, 74, 64, 64).map((t) => ({ ...t, feel: 'a drum' }))];
  }
  if (m.type === 'plates') return grid4('plate', 80, 92, 100, 88, 90, 78).map((t) => ({ ...t, feel: m.tex[t.id - 1].toUpperCase() }));
  return m.jars.map((c, i) => ({ id: i + 1, kind: 'jar', feel: 'a glass jar', x: 34 + i * 48, y: 176, w: 44, h: 76 }));
}

export function allTargets(mods) {
  const L = layout(mods.length), out = [];
  mods.forEach((m, mi) => {
    for (const t of targets(m)) {
      const { x, y, s } = L[mi];
      out.push({ ...t, mi, x: x + t.x * s, y: y + t.y * s, w: t.w * s, h: t.h * s });
    }
  });
  return out;
}
export const hit = (mods, px, py) =>
  allTargets(mods).find((t) => Math.abs(px - t.x) <= t.w / 2 && Math.abs(py - t.y) <= t.h / 2) || null;

// Next thing to feel in a direction: what a nudge from What means, for arrow keys and bots alike.
export function neighbour(mods, px, py, dir) {
  const [dx, dy] = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[dir];
  let best = null, bs = Infinity;
  const here = hit(mods, px, py);
  for (const t of allTargets(mods)) {
    if (here && t.mi === here.mi && t.id === here.id) continue;
    const vx = t.x - px, vy = t.y - py, along = vx * dx + vy * dy, across = Math.abs(vx * dy) + Math.abs(vy * dx);
    if (along < 8 || across > along * 2.2) continue;
    const s = along + across * 2.5;
    if (s < bs) { bs = s; best = t; }
  }
  return best;
}
