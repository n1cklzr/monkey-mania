// Zip's manual, redrawn for every bomb.
import { LIGHTS, WORDS, PLANETS, ZONES, NAMES } from './rules.js';
import { HEX, pic } from './bomb.js';

const urls = new Map();
export const picUrl = (n) => { if (!urls.has(n)) urls.set(n, pic(n).image.toDataURL()); return urls.get(n); };
const img = (n) => `<img src="${picUrl(n)}" alt="${n}" draggable="false">`;
const dot = (c) => `<th scope="row"><i class="dot" style="background:${HEX[c]}"></i>${c}</th>`;
const grid = (heads, rows, corner = '') => `<table><tr><td class="corner">${corner}</td>${heads.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map(([h, cells]) => `<tr>${h}${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
const cols = [1, 2, 3, 4], big = (n) => `<b class="n">${n}</b>`;

const PAGES = {
  wires: (m) => ['Which light? How many wires?', grid([3, 4, 5, 6].map((n) => n + ' wires'), LIGHTS.map((c) => [dot(c), [3, 4, 5, 6].map((n) => big(m.wires.cut[c][n]))]), 'light')
    + (m.wires.twist ? `<p class="warn">Any <b>${m.wires.twist}</b> wire in there? Then cut the <b>next one along</b> instead. (After the last comes wire 1.)</p>` : '<p>That number is the wire to cut, counting from the left.</p>')],
  button: (m) => ['What colour? What does it say?', grid(WORDS, LIGHTS.map((c) => [dot(c), WORDS.map((w) => { const a = m.button[c][w]; return a.act === 'press' ? `<span class="tap">tap<b class="n">×${a.n}</b></span>` : `<span class="held">hold<b class="n">${a.n}</b></span>`; })]), 'colour')
    + '<p><b>Tap ×3</b>: three quick taps. <b>Hold 7</b>: hold it, and let go when the clock\'s last digit is 7.</p>'],
  switches: (m) => ['What colour is the plate? How many lamps are lit?', grid(cols.map((n) => n + (n > 1 ? ' lamps' : ' lamp')), LIGHTS.map((c) => [dot(c), cols.map((n) => `<span class="sw">${cols.map((i) => `<i class="${m.switches[c][n].includes(i) ? 'up' : ''}"></i>`).join('')}</span><small>${m.switches[c][n].join(' ')} up</small>`)]), 'plate')
    + '<p>Those switches up, all the others down. Then pull the lever.</p>'],
  symbols: (m) => ['Which four pictures?', `<ol class="syms">${m.symbols.map((s) => `<li>${img(s)}<span>${s}</span></li>`).join('')}</ol><p>Press the four keys in this order. Skip any picture they don't have.</p>`],
  dial: (m) => ['What is on the planet? Where is the needle?', grid(ZONES, PLANETS.map((p) => [`<th scope="row" class="pl">${img(p)}${p}</th>`, ZONES.map((z) => big(m.dial[p][z]))]), 'planet') + '<p>Turn the dial to that number, then press SET.</p>'],
  disco: (m) => ['Which colours flash, in order?', `<div class="pads">${LIGHTS.map((c) => `<div><i class="dot" style="background:${HEX[c]}"></i>${c}<b class="n">${m.disco.pad[c]}</b></div>`).join('')}</div><p class="warn">Little white lamp <b>${m.disco.backwards}</b>? Play the whole thing <b>backwards</b>.</p><p>Each flash means: hit the pad with that number.</p>`],
  maze: (m) => ['What colour is the beacon? Where are the ship and home?', `<div class="maps">${LIGHTS.slice(0, 3).map((c) => `<div><h4><i class="dot" style="background:${HEX[c]}"></i>${c}</h4><div class="map"><u></u>${cols.map((n) => `<u>${n}</u>`).join('')}${[0, 1, 2, 3].map((y) => `<u>${y + 1}</u>` + [0, 1, 2, 3].map((x) => `<i class="${m.maze[c].includes(y * 4 + x) ? 'rock' : ''}"></i>`).join('')).join('')}</div></div>`).join('')}</div><p>Columns count from the left, rows from the top. Steer around the rocks.</p>`],
  radio: (m) => ['What colour is the antenna? How many beeps do you hear?', grid(cols.map((n) => n + (n > 1 ? ' beeps' : ' beep')), LIGHTS.map((c) => [dot(c), cols.map((n) => big(m.radio[c][n]))]), 'antenna') + '<p>Press that button. You and Bump can hear the beeps, Echo can\'t! New beeps after each press.</p>'],
};
export const pageHtml = (type, man) => { const [q, body] = PAGES[type](man); return `<h3>${NAMES[type]}</h3><p class="ask">${q}</p>${body}`; };
