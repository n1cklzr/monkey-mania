// All drawings are inline SVG. glyph(token) draws any signal in a 100x100 box, so a gesture looks
// the same in a paw, on a button, in the manual and in the history strip.
import { targets, layout, MW, MH } from './modules.js';

export const INK = '#1d1428';
export const HEX = { red: '#ff4d4d', yellow: '#ffd02e', green: '#52c45a', blue: '#4b8bff', white: '#fff6e3' };
const S = `stroke="${INK}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;
const SKIN = '#f6cfa0';

// Colours are always a colour AND a fruit, so nobody has to tell red from green.
const FRUIT = {
  red: `<path d="M34 62Q40 30 66 16Q62 40 68 58" fill="none" ${S}/><path d="M66 16q18-6 24 8q-16 6-24-8z" fill="#52c45a" ${S}/><circle cx="32" cy="70" r="19" fill="#ff4d4d" ${S}/><circle cx="68" cy="68" r="19" fill="#ff4d4d" ${S}/><path d="M24 64q3-6 8-6M60 62q3-6 8-6" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`,
  yellow: `<path d="M22 20q-4 44 24 60q22 10 40-4q4-6-2-10q-38 2-46-46q-6-8-16 0z" fill="#ffd02e" ${S}/><path d="M32 36q4 28 26 38" fill="none" stroke="#e09a12" stroke-width="5" stroke-linecap="round"/>`,
  green: `<path d="M52 24q2-10 12-14" fill="none" ${S}/><path d="M50 24q14 0 16 18q20 14 14 32q-8 16-30 16t-30-16q-6-18 14-32q2-18 16-18z" fill="#52c45a" ${S}/><path d="M32 60q-2 10 6 16" fill="none" stroke="#c8f5b4" stroke-width="6" stroke-linecap="round"/>`,
  blue: `<circle cx="50" cy="54" r="34" fill="#4b8bff" ${S}/><path d="M50 22l6 12l13-2l-6 12l8 10l-14-1l-7 11l-7-11l-14 1l8-10l-6-12l13 2z" fill="#2856b8" stroke-width="4" ${S}/><path d="M26 66q4 10 14 13" fill="none" stroke="#c4dbff" stroke-width="6" stroke-linecap="round"/>`,
  white: `<circle cx="50" cy="52" r="37" fill="#7a4a2c" ${S}/><circle cx="50" cy="52" r="25" fill="#fff6e3" stroke-width="4" ${S}/><path d="M38 48q4-10 14-10" fill="none" stroke="#e5d3b0" stroke-width="5" stroke-linecap="round"/>`,
};

function hand(n) {
  // Four fingers and a thumb; the first n are up.
  const f = [[27, 20], [43, 12], [59, 14], [74, 24]];
  let up = '', down = '';
  f.forEach(([x, y], i) => {
    if (i < Math.min(n, 4)) up += `<rect x="${x - 8}" y="${y}" width="16" height="50" rx="8" fill="${SKIN}" stroke-width="5" ${S}/>`;
    else down += `<rect x="${x - 8}" y="50" width="16" height="16" rx="8" fill="${SKIN}" stroke-width="5" ${S}/>`;
  });
  const thumb = n >= 5 ? `<rect x="-9" y="-34" width="18" height="42" rx="9" transform="translate(20 74) rotate(-52)" fill="${SKIN}" stroke-width="5" ${S}/>` : '';
  return `${thumb}${up}<rect x="18" y="52" width="65" height="42" rx="18" fill="${SKIN}" stroke-width="5" ${S}/>${down}`;
}
const finger = `<rect x="42" y="14" width="20" height="50" rx="10" fill="${SKIN}" stroke-width="5" ${S}/><rect x="34" y="4" width="46" height="34" rx="14" fill="${SKIN}" stroke-width="5" ${S}/>`;
const arrow = (r, col = '#ffb52e') => `<path transform="rotate(${r} 50 50)" d="M10 38h38V16l42 34l-42 34V62H10z" fill="${col}" ${S}/>`;

const ARM = { 0: [15, 26], 1: [28, 0], 2: [16, -27] };
export function poseIcon(p, body = '#c98a52') {
  const [lx, ly] = ARM[p[0]], [rx, ry] = ARM[p[1]];
  return `<path d="M50 44v26M50 68l-13 22M50 68l13 22" fill="none" stroke-width="17" ${S}/><path d="M42 50l${-lx} ${ly}M58 50l${rx} ${ry}" fill="none" stroke-width="17" ${S}/>
    <path d="M50 44v26M50 68l-13 22M50 68l13 22M42 50l${-lx} ${ly}M58 50l${rx} ${ry}" fill="none" stroke="${body}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="36" cy="24" r="6" fill="${body}" stroke-width="4" ${S}/><circle cx="64" cy="24" r="6" fill="${body}" stroke-width="4" ${S}/><circle cx="50" cy="25" r="15" fill="${body}" stroke-width="4" ${S}/><ellipse cx="50" cy="29" rx="9" ry="8" fill="${SKIN}"/>`;
}

const MOD = {
  vines: `<path d="M24 8q12 20 0 42t0 42M50 8q-12 20 0 42t0 42M76 8q12 20 0 42t0 42" fill="none" stroke-width="16" ${S}/><path d="M24 8q12 20 0 42t0 42M50 8q-12 20 0 42t0 42M76 8q12 20 0 42t0 42" fill="none" stroke="#52c45a" stroke-width="7"/>`,
  button: `<ellipse cx="50" cy="66" rx="42" ry="24" fill="#6d6580" ${S}/><path d="M20 58v-12a30 17 0 0 1 60 0v12a30 17 0 0 1-60 0z" fill="#ff4d4d" ${S}/><ellipse cx="50" cy="45" rx="30" ry="16" fill="#ff8077" stroke-width="4" ${S}/>`,
  idols: `<path d="M22 92V34q0-26 28-26t28 26v58z" fill="#9b93a8" ${S}/><circle cx="38" cy="42" r="7" fill="${INK}"/><circle cx="62" cy="42" r="7" fill="${INK}"/><path d="M36 68h28M50 50v8" fill="none" ${S}/>`,
  drums: `<path d="M14 36v36q0 18 36 18t36-18V36" fill="#d9482f" ${S}/><path d="M16 44l14 38l20-32l20 32l14-38" fill="none" stroke="#fff3d6" stroke-width="5"/><ellipse cx="50" cy="34" rx="36" ry="17" fill="#fff3d6" ${S}/>`,
  plates: `<rect x="8" y="8" width="84" height="84" rx="18" fill="#6d6580" ${S}/><ellipse cx="50" cy="62" rx="17" ry="14" fill="#fff3d6"/><circle cx="26" cy="46" r="8" fill="#fff3d6"/><circle cx="42" cy="32" r="8" fill="#fff3d6"/><circle cx="60" cy="32" r="8" fill="#fff3d6"/><circle cx="75" cy="46" r="8" fill="#fff3d6"/>`,
  flies: `<path d="M24 30h52v50q0 12-12 12H36q-12 0-12-12z" fill="#2f6470" ${S}/><rect x="20" y="10" width="60" height="18" rx="6" fill="#c98a52" ${S}/><circle cx="40" cy="52" r="7" fill="#ffe97a"/><circle cx="60" cy="68" r="7" fill="#ffe97a"/><circle cx="60" cy="44" r="4" fill="#ffe97a"/>`,
};

export function glyph(tok) {
  const k = tok[0], v = tok.slice(2);
  if (k === 'c') return FRUIT[v];
  if (k === 'n') return hand(+v);
  if (k === 'p') return poseIcon(v);
  if (k === 'm') return MOD[v];
  if (k === 'a') return {
    tap: `<g>${finger}</g><path d="M22 78q30 16 58 0M32 90q20 8 38 0" fill="none" stroke="#ffb52e" stroke-width="7" stroke-linecap="round"/>`,
    hold: `<g>${finger}</g><rect x="10" y="74" width="80" height="18" rx="9" fill="#fff3d6" stroke-width="5" ${S}/><rect x="14" y="78" width="52" height="10" rx="5" fill="#ff4d4d"/>`,
    yes: `<circle cx="50" cy="50" r="42" fill="#52c45a" ${S}/><path d="M28 52l16 16l30-34" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`,
    no: `<circle cx="50" cy="50" r="42" fill="#ff4d4d" ${S}/><path d="M33 33l34 34M67 33l-34 34" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/>`,
    again: `<circle cx="50" cy="50" r="42" fill="#9a6bff" ${S}/><path d="M36 38q2-16 16-14t12 16q0 8-14 14v6" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="77" r="6.5" fill="#fff"/>`,
    panic: `<path d="M50 4l12 18l22-6l-4 22l18 12l-18 12l4 22l-22-6L50 96L38 78l-22 6l4-22L2 50l18-12l-4-22l22 6z" fill="#ffb52e" stroke-width="5" ${S}/><path d="M50 28v26" stroke="${INK}" stroke-width="12" stroke-linecap="round"/><circle cx="50" cy="72" r="7" fill="${INK}"/>`,
  }[v];
  if (k === 't') return {
    left: arrow(180), right: arrow(0), up: arrow(-90), down: arrow(90),
    go: `<path d="M50 2v14M14 16l10 10M86 16L76 26" stroke="#ffb52e" stroke-width="8" stroke-linecap="round"/><rect x="20" y="30" width="62" height="56" rx="22" fill="${SKIN}" ${S}/><path d="M36 32v20M51 30v22M66 32v20" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M22 62h34q10 0 10 9t-10 8H40" fill="${SKIN}" stroke-width="5" ${S}/>`,
    hold: `<rect x="20" y="8" width="62" height="54" rx="22" fill="${SKIN}" ${S}/><path d="M36 10v20M51 8v22M66 10v20" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><rect x="10" y="74" width="80" height="18" rx="9" fill="#fff3d6" stroke-width="5" ${S}/><rect x="14" y="78" width="52" height="10" rx="5" fill="#ff4d4d"/>`,
    stop: hand(5),
  }[v];
  return '';
}
export const icon = (tok, cls = '') => `<svg class="ic ${cls}" viewBox="-3 -3 106 106" aria-hidden="true">${glyph(tok)}</svg>`;

// ---------- monkeys ----------
export const CAST = {
  what: { name: 'What', fur: '#e0813a', dark: '#b85f22', sense: 'deaf' },
  hush: { name: 'Hush', fur: '#7d8fb8', dark: '#5c6c94', sense: 'mute' },
  bump: { name: 'Bump', fur: '#9a5a3c', dark: '#74402a', sense: 'blind' },
};
export const REST = [100, 338, 272, 338];
export const COVER = { what: [112, 128, 260, 128], hush: [166, 174, 206, 174], bump: [152, 116, 220, 116] };
const POSE_XY = { L: [[92, 338], [30, 236], [52, 84]], R: [[280, 338], [342, 236], [320, 84]] };
export const poseArms = (p) => [...POSE_XY.L[p[0]], ...POSE_XY.R[p[1]]];
export function readPose(a) {
  const q = (x, y, side) => POSE_XY[side].map(([px, py], i) => [Math.hypot(x - px, y - py), i]).sort((m, n) => m[0] - n[0])[0][1];
  return `${q(a[0], a[1], 'L')}${q(a[2], a[3], 'R')}`;
}

export class Monkey {
  constructor(role, { crop = '0 0 372 400', cls = '' } = {}) {
    const c = CAST[role];
    this.role = role; this.cur = [...REST]; this.goal = [...REST]; this.t = Math.random() * 9; this.fx = null; this.fxT = 0;
    this.el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.el.setAttribute('viewBox', crop); this.el.setAttribute('class', 'monkey ' + cls);
    const gear = {
      what: `<path d="M100 122C96 28 276 28 272 122" fill="none" stroke="${INK}" stroke-width="22"/><path d="M100 122C96 28 276 28 272 122" fill="none" stroke="#ff4d4d" stroke-width="11"/>
        <rect x="76" y="96" width="42" height="66" rx="19" fill="#ff4d4d" ${S}/><rect x="254" y="96" width="42" height="66" rx="19" fill="#ff4d4d" ${S}/><path d="M88 112v32M284 112v32" stroke="#ffa59c" stroke-width="6" stroke-linecap="round"/>`,
      hush: `<g transform="translate(186 172)"><rect x="-40" y="-11" width="80" height="22" rx="4" transform="rotate(24)" fill="#fff3d6" stroke-width="5" ${S}/><rect x="-40" y="-11" width="80" height="22" rx="4" transform="rotate(-24)" fill="#fff3d6" stroke-width="5" ${S}/></g>`,
      bump: `<path d="M106 102q80-22 160 0l2 32q-82 16-164 0z" fill="#4b3a8f" ${S}/><path d="M264 108l36-16l-6 24l16 14l-42 4z" fill="#4b3a8f" ${S}/><path d="M130 118q20-7 40-5M200 112q20 0 40 6" fill="none" stroke="#8d78e0" stroke-width="6" stroke-linecap="round"/>`,
    }[role];
    const eyes = role === 'bump' ? '' : `<g class="eyes"><ellipse cx="160" cy="118" rx="15" ry="19" fill="#fff"/><ellipse cx="212" cy="118" rx="15" ry="19" fill="#fff"/><g class="pup"><circle cx="162" cy="121" r="8" fill="${INK}"/><circle cx="210" cy="121" r="8" fill="${INK}"/><circle cx="165" cy="117" r="3" fill="#fff"/><circle cx="213" cy="117" r="3" fill="#fff"/></g></g>`;
    const mouth = role === 'hush' ? '' : `<path class="mouth" d="M158 168q28 24 56 0" fill="none" ${S}/>`;
    this.el.innerHTML = `<ellipse cx="186" cy="392" rx="120" ry="12" fill="#0005"/>
      <path d="M262 330q70 24 64-34q-4-22-22-16" fill="none" stroke="${INK}" stroke-width="22" stroke-linecap="round"/><path d="M262 330q70 24 64-34q-4-22-22-16" fill="none" stroke="${c.dark}" stroke-width="11" stroke-linecap="round"/>
      <ellipse cx="140" cy="378" rx="36" ry="17" fill="${SKIN}" ${S}/><ellipse cx="232" cy="378" rx="36" ry="17" fill="${SKIN}" ${S}/>
      <path d="M186 200c58 0 84 58 84 112c0 46-34 66-84 66s-84-20-84-66c0-54 26-112 84-112z" fill="${c.fur}" ${S}/><ellipse cx="186" cy="312" rx="50" ry="54" fill="${SKIN}"/>
      <g class="head"><circle cx="100" cy="126" r="27" fill="${c.fur}" ${S}/><circle cx="272" cy="126" r="27" fill="${c.fur}" ${S}/><circle cx="100" cy="126" r="13" fill="${SKIN}"/><circle cx="272" cy="126" r="13" fill="${SKIN}"/>
        <path d="M168 48q4-24 22-26q-6 12 2 14q10-10 20-4q-12 6-8 18z" fill="${c.dark}" ${S}/>
        <circle cx="186" cy="124" r="80" fill="${c.fur}" ${S}/>
        <path d="M186 88c14-18 62-14 60 28c0 12-6 18-6 26c2 34-24 50-54 50s-56-16-54-50c0-8-6-14-6-26c-2-42 46-46 60-28z" fill="${SKIN}"/>
        <path d="M178 146h2M192 146h2" stroke-width="7" ${S}/>${eyes}${mouth}${gear}</g>
      <g class="arms"></g><g class="prop"></g>`;
    this.head = this.el.querySelector('.head'); this.arms = this.el.querySelector('.arms'); this.propG = this.el.querySelector('.prop');
    this.pup = this.el.querySelector('.pup'); this.mouthP = this.el.querySelector('.mouth');
    this.draw();
  }
  setArms(a, snap) { this.goal = [...a]; if (snap) this.cur = [...a]; }

  // Act out a signal.
  act(tok) {
    const k = tok[0], v = tok.slice(2);
    this.fx = tok; this.fxT = 0; this.propG.innerHTML = '';
    if (k === 'p') { this.setArms(poseArms(v)); this.fx = null; return; }
    if (k === 'c' || k === 'n' || k === 'm' || v === 'tap' || v === 'hold') {
      this.setArms([...REST.slice(0, 2), 292, 118]);
      this.propG.innerHTML = `<g transform="translate(218 -4) scale(1.42)">${glyph(tok)}</g>`;
    } else if (v === 'again') { this.setArms([40, 226, 332, 226]); this.propG.innerHTML = `<g transform="translate(262 6) scale(.95)">${glyph(tok)}</g>`; }
    else if (v === 'panic') this.setArms([60, 70, 312, 70]);
    else this.setArms(REST);
  }
  talk() { this.talkT = 1.4; }
  tick(dt) {
    this.t += dt; this.fxT += dt; if (this.talkT > 0) this.talkT -= dt;
    const f = 1 - Math.exp(-dt * 16);
    for (let i = 0; i < 4; i++) this.cur[i] += (this.goal[i] - this.cur[i]) * f;
    if (this.fx && this.fxT > 2.6) { this.fx = null; this.propG.innerHTML = ''; this.setArms(REST); }
    this.draw();
  }
  draw() {
    const a = [...this.cur], v = this.fx?.slice(2), t = this.fxT;
    let hx = 0, hy = Math.sin(this.t * 2.2) * 2, rot = 0;
    if (v === 'yes') hy += Math.sin(t * 13) * 13;
    if (v === 'no') hx += Math.sin(t * 15) * 15;
    if (v === 'panic') { a[0] += Math.sin(t * 24) * 30; a[2] += Math.cos(t * 22) * 30; hx += Math.sin(t * 30) * 6; }
    if (v === 'again') rot = Math.sin(t * 4) * 8;
    const pop = this.fx ? Math.min(1, t * 6) : 1, bob = v === 'tap' ? Math.abs(Math.sin(t * 9)) * 16 : Math.sin(this.t * 3) * 2;
    this.head.setAttribute('transform', `translate(${hx.toFixed(1)} ${hy.toFixed(1)}) rotate(${rot.toFixed(1)} 186 190)`);
    this.propG.setAttribute('transform', `translate(292 118) scale(${(pop * (2 - pop)).toFixed(3)}) translate(-292 ${(-118 + bob).toFixed(1)})`);
    this.pup?.setAttribute('transform', `translate(${(Math.sin(this.t * 0.7) * 4).toFixed(1)} 0)`);
    if (this.mouthP) this.mouthP.setAttribute('d', this.talkT > 0 ? `M160 166q26 ${20 + Math.abs(Math.sin(this.t * 18)) * 26} 52 0q-26 6-52 0z` : 'M158 168q28 24 56 0');
    const c = CAST[this.role];
    const arm = (sx, sy, x, y, d) => {
      const mx = (sx + x) / 2 + d * 26, my = (sy + y) / 2 + 26, p = `M${sx} ${sy}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
      return `<path d="${p}" fill="none" stroke="${INK}" stroke-width="37" stroke-linecap="round"/><path d="${p}" fill="none" stroke="${c.fur}" stroke-width="25" stroke-linecap="round"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="23" fill="${SKIN}" ${S}/>`;
    };
    this.arms.innerHTML = arm(128, 240, a[0], a[1], -1) + arm(244, 240, a[2], a[3], 1);
  }
}

// ---------- the bomb, as What sees it ----------
const num = (n, x, y, s = 30, col = INK) => `<text x="${x}" y="${y}" class="num" font-size="${s}" fill="${col}">${n}</text>`;
const mini = (tok, x, y, s) => `<g transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / 100})">${glyph(tok)}</g>`;

function face(m, grab) {
  const T = targets(m), on = (id) => grab === id;
  if (m.type === 'vines') return `<rect x="16" y="26" width="228" height="20" rx="8" fill="#7a4a2c" ${S}/><rect x="16" y="208" width="228" height="20" rx="8" fill="#7a4a2c" ${S}/>` + T.map((t, i) => {
    const c = m.vines[i], cut = m.cut?.includes(t.id), sw = i % 2 ? 10 : -10;
    const path = cut ? `M${t.x} 46q${sw} 22 ${-sw / 2} 46M${t.x} 208q${-sw} -24 ${sw} -44` : `M${t.x} 46q${sw} 40 0 81t0 81`;
    return `<path d="${path}" fill="none" stroke="${INK}" stroke-width="22" stroke-linecap="round"/><path d="${path}" fill="none" stroke="${HEX[c]}" stroke-width="11" stroke-linecap="round"/>${cut ? '' : mini('c:' + c, t.x, 127, 42)}`;
  }).join('');
  if (m.type === 'button') {
    const d = m.held ? 12 : 0, c = HEX[m.color], strip = m.strip ? HEX[m.strip] : '#3b3148';
    return `<ellipse cx="110" cy="166" rx="86" ry="58" fill="#6d6580" ${S}/><path d="M44 ${126 + d}v32a66 44 0 0 0 132 0v${-32}z" fill="${c}" ${S}/><path d="M44 ${126 + d}v${32 - d}a66 44 0 0 0 132 0v${-32 + d}z" fill="#0003"/><ellipse cx="110" cy="${126 + d}" rx="66" ry="44" fill="${c}" ${S}/>${mini('c:' + m.color, 110, 124 + d, 60)}
      <rect x="206" y="52" width="38" height="172" rx="14" fill="${strip}" ${S}/>${m.strip ? mini('c:' + m.strip, 225, 138, 36) : ''}${m.taps ? num('×' + m.taps, 40, 76, 34) : ''}`;
  }
  if (m.type === 'idols') return `<path d="M18 222V84q0-54 58-54t58 54v138z" fill="#9b93a8" ${S}/><path d="M30 214V88q0-44 46-44t46 44v126z" fill="#c4bdd0"/>${mini('p:' + m.poses[Math.min(m.step, m.steps - 1)], 76, 134, 106)}` + T.map((t) =>
    `<rect x="${t.x - 23}" y="${t.y - 30}" width="46" height="60" rx="10" fill="${on(t.id) ? '#ffb52e' : '#d8c9a4'}" ${S}/>${num(t.id, t.x, t.y + 11)}`).join('');
  if (m.type === 'drums') return `<path d="M34 186V116L14 78h88L82 116v70z" fill="${on(0) ? '#fff0a0' : '#ffb52e'}" ${S}/><ellipse cx="58" cy="78" rx="44" ry="17" fill="#7a4a2c" ${S}/><rect x="26" y="182" width="64" height="22" rx="8" fill="#7a4a2c" ${S}/>` + T.slice(1).map((t) =>
    `<path d="M${t.x - 29} ${t.y - 14}v22q0 20 29 20t29-20v-22" fill="${on(t.id) ? '#ffb52e' : '#d9482f'}" ${S}/><ellipse cx="${t.x}" cy="${t.y - 14}" rx="29" ry="14" fill="#fff3d6" ${S}/>${num(t.id, t.x, t.y + 20, 28, '#fff3d6')}`).join('');
  if (m.type === 'plates') return T.map((t) => {
    const lit = m.pressed.includes(t.id);
    return `<rect x="${t.x - 43}" y="${t.y - 37}" width="86" height="74" rx="14" fill="${lit ? '#52c45a' : on(t.id) ? '#ffb52e' : '#6d6580'}" ${S}/><g opacity=".3">${mini('m:plates', t.x + 18, t.y, 0)}</g>${num(t.id, t.x, t.y + 13, 38, '#fff3d6')}`;
  }).join('');
  const c = m.seq[Math.min(m.step, m.steps - 1)];
  return `<rect x="70" y="24" width="120" height="96" rx="18" fill="#1b3a44" ${S}/><g class="${m.solved ? '' : 'blink'}"><circle cx="130" cy="72" r="42" fill="${HEX[c]}" opacity=".3"/>${mini('c:' + c, 130, 72, 74)}</g>` + T.map((t, i) => {
    const h = HEX[m.jars[i]];
    return `<path d="M${t.x - 19} 152h38v48q0 10-10 10h-18q-10 0-10-10z" fill="${on(t.id) ? '#fff' : h}" stroke-width="5" ${S}/><rect x="${t.x - 21}" y="138" width="42" height="14" rx="5" fill="#7a4a2c" stroke-width="4" ${S}/>${mini('c:' + m.jars[i], t.x, 181, 30)}`;
  }).join('');
}

const pips = (m) => m.steps < 2 ? '' : Array.from({ length: m.steps }, (_, i) =>
  `<circle cx="${18 + i * 17}" cy="17" r="6.5" fill="${i < m.step || m.solved ? '#52c45a' : '#fff3d6'}" stroke-width="3.5" ${S}/>`).join('');

export const crate = `<rect x="4" y="4" width="832" height="512" rx="34" fill="#a5623a" ${S}/><path d="M6 132h828M6 260h828M6 388h828" stroke="#7a4a2c" stroke-width="7"/><path d="M60 40h60M700 100h80M90 200h100M560 226h90M640 330h110M60 350h50M300 470h120M700 480h60" stroke="#8c5230" stroke-width="6" stroke-linecap="round"/>
  ${[[26, 26], [814, 26], [26, 494], [814, 494]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#d8c9a4" stroke-width="4" ${S}/>`).join('')}`;

export function moduleSVG(m, i, n, focused, grab) {
  const { x, y, s } = layout(n)[i];
  return `<g transform="translate(${x} ${y}) scale(${s})" class="mod ${m.solved ? 'done' : ''}" data-mod="${i}">
    ${focused ? `<rect x="-5" y="-5" width="${MW + 10}" height="${MH + 10}" rx="26" fill="#ffb52e" ${S}/>` : ''}
    <rect x="4" y="4" width="${MW - 8}" height="${MH - 8}" rx="20" fill="${m.solved ? '#a9d8a0' : '#eedcae'}" ${S}/>
    ${face(m, grab)}${pips(m)}<circle cx="${MW - 20}" cy="20" r="9" fill="${m.solved ? '#52c45a' : '#ff4d4d'}" stroke-width="4" ${S}/></g>`;
}

// What Bump "sees": outlines only, and only near the paw (masked in CSS/SVG by the caller).
export function feelSVG(mods) {
  const L = layout(mods.length);
  return mods.map((m, i) => `<g transform="translate(${L[i].x} ${L[i].y}) scale(${L[i].s})"><rect x="4" y="4" width="252" height="232" rx="20" fill="none" stroke="#6f62a8" stroke-width="3" stroke-dasharray="4 10" stroke-linecap="round"/>${targets(m).map((t) => {
    const a = `fill="#2c2250" stroke="#b9a8ff" stroke-width="4"`;
    if (t.kind === 'vine') return `<path d="M${t.x} 46v162" stroke="#b9a8ff" stroke-width="13" stroke-linecap="round" ${m.cut?.includes(t.id) ? 'stroke-dasharray="40 80"' : ''}/>`;
    if (t.kind === 'button' || t.kind === 'drum') return `<ellipse cx="${t.x}" cy="${t.y}" rx="${t.w / 2 - 3}" ry="${t.h / 2 - 5}" ${a}/>`;
    if (t.kind === 'horn') return `<path d="M34 196V116L14 78h88L82 116v80z" ${a}/>`;
    return `<rect x="${t.x - t.w / 2 + 3}" y="${t.y - t.h / 2 + 3}" width="${t.w - 6}" height="${t.h - 6}" rx="12" ${a}/>`;
  }).join('')}</g>`).join('');
}

export const pawSVG = (down) => `<g transform="scale(${down ? 0.86 : 1})"><path d="M-6 30q-8 300 10 620h50q8-320-14-620z" fill="#9a5a3c" ${S}/>
  <rect x="-34" y="-4" width="16" height="42" rx="8" transform="rotate(-24 -26 30)" fill="${SKIN}" stroke-width="5" ${S}/><rect x="-14" y="-6" width="17" height="44" rx="8" fill="${SKIN}" stroke-width="5" ${S}/><rect x="6" y="-14" width="17" height="50" rx="8" fill="${SKIN}" stroke-width="5" ${S}/><rect x="26" y="-6" width="17" height="44" rx="8" fill="${SKIN}" stroke-width="5" ${S}/><rect x="-16" y="22" width="62" height="42" rx="20" fill="${SKIN}" stroke-width="5" ${S}/></g>`;
