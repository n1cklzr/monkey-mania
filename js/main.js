import { Stage } from './stage.js';
import { Room, ROLES, NAMES, cleanCode, cleanName } from './room.js';
import { Sim, LEVELS, levelDef, MAX_STRIKES } from './sim.js';
import { SLOTS, WORK, SILLY, COUNT, describe, orderText, feel } from './rules.js';
import { GESTURES, loadMonkeys } from './monkey.js';
import { pageHtml } from './book.js';
import { NAMES as MODS, makeManual } from './rules.js';
import { Voice } from './voice.js';
import * as audio from './audio.js';
import * as portal from './portal.js';
import { save, keep } from './save.js';

const { sfx } = audio, $ = (s, r = document) => r.querySelector(s);
const app = $('#app'), ui = $('#ui'), canvas = $('#view');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const coarse = matchMedia('(pointer: coarse)').matches;
ui.innerHTML = '<div class="layer" id="base"></div><div class="layer" id="float"></div><div class="layer" id="dlg"></div><div class="layer" id="top"></div>';
const base = $('#base'), float = $('#float'), dlg = $('#dlg'), top_ = $('#top');
await Promise.all([document.fonts.load('20px Lilita'), document.fonts.load('700 20px Fredoka')]).catch(() => {});

let stage, faces;
try { await loadMonkeys((e) => { const b = $('#load i'); if (b && e.total) b.style.width = Math.round(e.loaded / e.total * 100) + '%'; }); stage = new Stage(canvas); faces = stage.portraits(); } catch (e) { console.error(e); $('#load p').textContent = 'This game needs 3D graphics (WebGL). Try another browser, or turn on hardware acceleration.'; throw e; }
const face = (n) => `background-image:url(${faces.url});background-size:${faces.size};${faces.map[n]}`;

let room = null, state = null, screen = '', dialog = '', shown = null, inPortal = false, W = 1, H = 1, bombs = 0;
const me = () => room?.roleOf(room.id);
const live = () => screen === 'play' && state?.phase === 'play';
const friends = () => room && room.code && !room.pub;
const stars = (n) => `<span class="stars">${[1, 2, 3].map((i) => (i <= n ? '<b>★</b>' : '<i>★</i>')).join('')}</span>`;
const icon = {
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="#1b1033" stroke-width="3" stroke-linecap="round"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="#fff"/><circle cx="15" cy="17" r="3" fill="#fff"/></svg>',
  mic: '<svg viewBox="0 0 24 24" fill="none" stroke="#1b1033" stroke-width="2.6" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="#fff"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
  micoff: '<svg viewBox="0 0 24 24" fill="none" stroke="#1b1033" stroke-width="2.6" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="#fff"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 3l16 18"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M6 4.6v14.8c0 1.2 1.3 1.9 2.3 1.3l12-7.4c1-.6 1-2 0-2.6l-12-7.4C7.3 2.7 6 3.4 6 4.600z" fill="#ff5fa2" stroke="#2a1650" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  pals: '<svg viewBox="0 0 24 24" fill="#fff" stroke="#2a1650" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 20.500c0-3 1-5 3-5s4 2 4 5z"/><circle cx="17.5" cy="10.5" r="2.9"/><path d="M2 20.500c0-4.2 2.3-6.5 6-6.500s6 2.3 6 6.500z"/><circle cx="8" cy="8" r="4"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13.5 2 4.5 13.500h6L9.5 22l9.5-12h-6.200z" fill="#ffd021" stroke="#2a1650" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  help: '<svg viewBox="0 0 24 24" fill="none" stroke="#2a1650" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 8.200a4.5 4.5 0 1 1 6.6 4c-1.4.8-2.1 1.5-2.1 3"/><path d="M12 20v.1" stroke-width="3.6"/></svg>',
  bomb: '<svg viewBox="0 0 24 24" fill="none" stroke="#2a1650" stroke-width="2.6" stroke-linecap="round"><path d="M14 8c.5-3.5 2.5-5 5-4.5"/><circle cx="10.5" cy="14" r="7" fill="#2a1650"/><path d="M7.5 12.500c.5-1.2 1.3-1.9 2.5-2.2" stroke="#fff" stroke-width="2"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="#2a1650" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5 7.5 12l7 7"/></svg>',
  fwd: '<svg viewBox="0 0 24 24" fill="none" stroke="#2a1650" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 5l7 7-7 7"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="#2a1650" stroke-width="3.6" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  full: '<svg viewBox="0 0 24 24" fill="none" stroke="#1b1033" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
};

// ---------- layout: landscape only. Held upright, a "rotate me" page covers everything (see #rotate). ----------
const upright = matchMedia('(orientation: portrait)');
function layout() { W = app.clientWidth; H = app.clientHeight; document.documentElement.style.fontSize = Math.min(W / 80, H / 45) + 'px'; stage.resize(); pipBox(); hold(); }
// A bomb only waits for you when you play alone; the room ignores this while friends are connected.
function hold() { if (room) room.paused = upright.matches || (!!dialog && screen === 'play'); }
const at = (e) => [e.clientX, e.clientY];
addEventListener('resize', layout); upright.addEventListener('change', () => { closeWheel(); if (holding) release(); layout(); });
async function landscape() { try { await document.documentElement.requestFullscreen(); await window.screen.orientation.lock('landscape'); } catch { /* then it's up to the player */ } }
if (coarse && document.fullscreenEnabled && window.screen.orientation?.lock) { $('#turn').hidden = false; $('#turn').addEventListener('click', landscape); }
function pipBox() { const p = $('.pip'); stage.pipBox = p && { x: p.offsetLeft + p.clientLeft, y: p.offsetTop + p.clientTop, w: p.clientWidth, h: p.clientHeight }; }

// ---------- settings ----------
function apply() {
  audio.setVolumes({ master: save.master / 100, music: save.music / 100, sfx: save.sfx / 100 }); voice.volume = save.voice / 100 * save.master / 100; voice.volumes();
  stage.calm = save.calm; const q = save.quality === 'auto' ? auto : save.quality; if (stage.quality !== q) stage.setQuality(q);
}
let auto = 'medium';
const voice = new Voice(() => { const b = $('#mic'); if (b) b.outerHTML = micBtn(); });
const micBtn = () => (friends() && voice.allowed ? `<button class="btn round ${voice.on ? 'green' : 'white'}" id="mic" data-do="mic" aria-label="${voice.on ? 'Turn microphone off' : 'Turn microphone on'}" title="Microphone">${voice.on ? icon.mic : icon.micoff}</button>` : '<span id="mic" hidden></span>');
const fullBtn = () => (document.fullscreenEnabled && !inPortal ? `<button class="btn round white" data-do="full" aria-label="Full screen" title="Full screen">${icon.full}</button>` : '');
const tools = () => micBtn() + fullBtn() + `<button class="btn round vio" data-do="settings" aria-label="Settings" title="Settings">${icon.gear}</button>`;

let toastT;
function toast(x, ms = 3200) { top_.innerHTML = `<div class="toast" role="status">${esc(x)}</div>`; clearTimeout(toastT); toastT = setTimeout(() => { top_.innerHTML = ''; }, ms); }
const SECRETS = { duck: 'Quack squad', ufo: 'Banana from outer space', disco: 'Disco fever', angry: 'Poked once too often', logo: 'Logo go boom', rain: 'Cloudy with a chance of bananas' };
function secret(k) { if (save.secrets.includes(k)) return; save.secrets.push(k); keep(); sfx.secret(); toast(`Secret ${save.secrets.length} of ${Object.keys(SECRETS).length}: ${SECRETS[k]}!`, 4200); const s = $('.secrets'); if (s) s.outerHTML = secretTag(); }
const secretTag = () => `<div class="pill secrets">Secrets ${save.secrets.length} / ${Object.keys(SECRETS).length}</div>`;

// ---------- screens ----------
function logo() {
  const w = (t, d) => [...t].map((c, i) => (c === '*' ? `<button class="bombo" data-do="logo" aria-label="Definitely not a bomb" style="${jitter(i + d)}"><svg viewBox="0 0 100 110"><path d="M62 30Q64 8 78 8" fill="none" stroke="#1b1033" stroke-width="15" stroke-linecap="round"/><path d="M62 30Q64 8 78 8" fill="none" stroke="#fff3d6" stroke-width="6" stroke-linecap="round"/><circle cx="50" cy="66" r="42" fill="#1b1033"/><circle cx="50" cy="66" r="33" fill="#3b2f73"/><circle cx="39" cy="54" r="8" fill="#fff"/><g class="spark"><circle cx="79" cy="7" r="11" fill="#ff7a2f"/><circle cx="79" cy="7" r="5" fill="#ffe14d"/></g></svg></button>` : `<span style="${jitter(i + d)}">${c}</span>`)).join('');
  return `<h1 class="logo" aria-label="Monkey Mania"><div>${w('M*NKEY', 0)}</div><div>${w('MANIA', 6)}</div></h1>`;
}
const jitter = (i) => `--r:${[-6, 5, -3, 7, -5, 4, -4, 6, -7, 3, -5][i]}deg;--d:${-i * 0.21}s;--x:${(i % 6 - 1) * 4}rem;--y:${(i * 7 % 9 - 2) * 3}rem;--z:${(i * 97) % 700 - 350}deg`;

function show(s) {
  const from = screen; screen = s; if (from === 'queue') document.title = 'Monkey Mania'; float.innerHTML = ''; lines.clear(); closeWheel();
  portal.gameplay(s === 'play'); audio.deafen(s === 'play' && me() === 'deaf');
  if (s === 'menu') {
    stage.setMode('menu'); if (!stage.state?.toy) newToy(); audio.music('menu');
    const got = Object.values(save.best).filter(Boolean), won = got.length, sum = got.reduce((a, b) => a + b, 0);
    base.innerHTML = `<div class="menu">${logo()}<nav class="side"><button class="btn hero" data-do="play"><span class="disc">${icon.play}</span><span>Play<small>${won ? `Next up: ${esc(levelDef(Math.min(save.level, save.open)).name)}` : 'with bots or friends'}</small></span></button><button class="btn tile pink" data-do="friends">${icon.pals}<span>Friends<small>Play by code</small></span></button><button class="btn tile teal" data-do="quick">${icon.bolt}<span>Quick match<small>Find players</small></span></button><div class="tools"><button class="btn s white" data-do="how">${icon.help}How to</button><button class="btn s white" data-do="levels">${icon.bomb}Bombs</button><button class="btn s white" data-do="settings">${icon.gear}Settings</button></div></nav><div class="corner-r">${fullBtn()}</div><div class="foot">${won ? `<div class="pill"><b class="st">★</b> ${sum} / ${LEVELS.length * 3 + 3}</div>` : ''}${secretTag()}</div></div>`;
  } else if (s === 'crew') { stage.setMode('crew'); if (!stage.state?.toy) newToy(); audio.music('menu'); crew(); }
  else if (s === 'queue') { stage.setMode('crew'); if (!stage.state?.toy) newToy(); audio.music('menu'); queue(); }
  else if (s === 'play') { stage.setMode(me()); hud(); audio.music('play'); }
  else if (s === 'end') { stage.setMode('end'); base.innerHTML = ''; }
  pipBox(); hold();
}

let toy;
function newToy() { toy = Sim.toy((ev) => { stage.event(ev); if (ev.e === 'radio') sfx.radio(ev.n); else if (ev.e === 'note') sfx.note(ev.id); else if (ev.e === 'won') { sfx.won(); clearTimeout(newToy.t); newToy.t = setTimeout(() => stage.state?.toy && newToy(), 3500); } else if (ev.e !== 'beep') sfx[ev.e]?.(); }); stage.unload(toy.state); }

const JOB = { deaf: ['Can\'t hear', 'Sees the bomb and gives the orders.'], mute: ['Can\'t speak', 'Has the manual and a wheel of gestures.'], blind: ['Can\'t see', 'Cuts and presses whatever Echo says.'] };
const seatCard = (r, q, free) => { const mine = q && (q.id === room.id || q.id === 'me'); return `<button class="card ${mine ? 'me' : q ? '' : 'free'}" data-do="seat" data-a="${r}" ${q && !mine ? 'aria-disabled="true"' : ''}><div class="face ${r}" style="${face(r)}"></div><h3>${NAMES[r]}</h3><p><b>${JOB[r][0]}.</b> ${JOB[r][1]}</p><span class="who">${mine ? 'You' : q ? esc(q.name) : free}</span></button>`; };
// Entrance animations play once, not every time a seat changes.
const fresh = (cls) => (base.firstElementChild?.classList.contains(cls) ? 'still' : '');
function crew() {
  const host = room.isHost, L = levelDef(room.level), st = save.best[room.level] || 0;
  base.innerHTML = `<div class="crew ${fresh('crew')}"><div class="top"><button class="btn s white ico" data-do="leave">${icon.back}Back</button>${friends() ? `<div class="tag">Room code <b class="code">${room.code}</b><button class="btn s teal" data-do="copy">Copy link</button></div>` : host && !room.pub ? `<button class="btn s pink ico" data-do="invite" id="inv">${icon.pals}Invite friends</button>` : ''}<div class="corner-r" style="position:static">${tools()}</div></div>
  <div class="cards">${ROLES.map((r) => seatCard(r, room.seats[r], 'Bot (switch?)')).join('')}</div>
  <div class="dock">${host ? `<button class="btn round" data-do="lv" data-a="-1" aria-label="Previous bomb" ${room.level <= 0 ? 'disabled' : ''}>${icon.back}</button><button class="lvl" data-do="levels" title="Pick a bomb"><b>${room.level < LEVELS.length ? room.level + 1 + '. ' : ''}${esc(L.name)}</b>${stars(st)} <small>${L.mods.length} module${L.mods.length > 1 ? 's' : ''}</small></button><button class="btn round" data-do="lv" data-a="1" aria-label="Next bomb" ${room.level >= save.open ? 'disabled' : ''}>${icon.fwd}</button><button class="btn green big" data-do="start">Start!</button>` : `<div class="lvl"><b>${esc(L.name)}</b><small>Waiting for the host to start<span class="dots"></span></small></div>`}</div></div>`;
}

// ---------- quick match: a waiting room, not a game ----------
let queueAt = 0, queueN = 0, queueTick = null;
function queue() {
  const inside = !!room.peer, seats = inside ? room.seats : { ...room.seats, [save.seat]: { id: 'me' } }, n = ROLES.filter((r) => seats[r]).length;
  if (n > queueN && queueN) { sfx.secret(); buzz(30); } queueN = n; document.title = n > 1 ? `(${n}/3) Player found! Monkey Mania` : 'Waiting for players... Monkey Mania';
  base.innerHTML = `<div class="crew queue ${fresh('queue')}"><div class="top"><span></span><div class="corner-r" style="position:static">${tools()}</div></div>
  <div class="panelette" ><div class="clock" id="qc"></div><h2 id="qh" role="status"></h2><p id="qp"></p></div>
  <div class="cards">${ROLES.map((r) => seatCard(r, seats[r], 'Waiting<span class="dots"></span>')).join('')}</div>
  <div class="dock"><button class="btn org ico" data-do="leave">${icon.x}Cancel</button><button class="btn white" data-do="bots">Play with bots</button>${n === 2 ? '<button class="btn green" data-do="go">Start now</button>' : ''}</div></div>`;
  clock();
}
function clock() {
  const c = $('#qc'); if (!c || !room) return;
  const go = queueN > 1 && room.startIn != null ? Math.max(1, Math.ceil(room.startIn)) : 0, t = Math.floor((performance.now() - queueAt) / 1000);
  const put = (el, x) => { if (el.textContent !== x) el.textContent = x; };
  put($('#qh'), go ? (queueN > 2 ? 'Full crew! Starting in' : 'Player found! Starting in') : 'Waiting for players'); put(c, go ? String(go) : `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`); c.classList.toggle('go', !!go);
  put($('#qp'), go ? (queueN > 2 ? 'Get ready!' : 'One more monkey can still hop in.') : !room.peer ? 'Looking for a room...' : t < 25 ? 'The game starts when somebody joins you.' : 'It\'s quiet out there. You can play with bots meanwhile.');
  if (go !== queueTick) { queueTick = go; if (go && go <= 3) sfx.click(); }
}
function offline() { if (screen === 'queue') { leave(); open('offline'); } }

const HOWTO = {
  deaf: ['Click a module to look closer.', 'Tell Zip what you see, or press <b>Describe it</b>.', 'Watch Zip\'s hands, then click the part Bump should touch.'],
  mute: ['Listen to what Echo describes and find that page.', 'Hold <b>E</b> for the emote wheel. Keys <b>1-9</b> hold up fingers.', 'Every bomb has a new manual, so don\'t learn it by heart!'],
  blind: [coarse ? 'Drag to feel around the board.' : 'Move the mouse to feel around the board.', coarse ? 'Use the big PRESS button to press, or keep it down to hold.' : 'Click to press or cut. Keep the button down to hold.', 'You see no colours, so wait for Echo\'s orders.'],
};
const howCard = (r) => `<div><div class="face" style="${face(r)}"></div><h3>${NAMES[r]}</h3><span class="chip">${JOB[r][0]}</span><ul>${HOWTO[r].map((x) => `<li>${x}</li>`).join('')}</ul></div>`;
const slider = (k, t) => `<label>${t}<span class="rng"><input type="range" min="0" max="100" value="${save[k]}" data-set="${k}" style="--v:${save[k]}%"><output>${save[k]}</output></span></label>`;
const check = (k, t, s) => `<label><span>${t}<small>${s}</small></span><input type="checkbox" class="sw-in" data-set="${k}" ${save[k] ? 'checked' : ''}></label>`;
const X = '<button class="btn round pink x" data-do="close" aria-label="Close">' + icon.x + '</button>';
const DIALOGS = {
  settings: () => `<div class="panel">${X}<h2>Settings</h2><div class="set">${slider('master', 'Everything')}${check('calm', 'Calm camera', 'Less swaying and no shaking')}${slider('music', 'Music')}${check('cheeky', 'Cheeky gestures', 'Off hides the middle finger')}${slider('sfx', 'Sounds')}${check('words', 'Written clues', 'Echo gets colours and pictures as text')}${slider('voice', 'Friends\' voices')}<label>Graphics<span class="seg">${['auto', 'low', 'medium', 'high'].map((q) => `<button data-do="gfx" data-a="${q}" class="${save.quality === q ? 'on' : ''}">${cap1(q)}</button>`).join('')}</span></label></div>${screen === 'play' ? '<div class="acts"><button class="btn green" data-do="close">Keep playing</button><button class="btn s white" data-do="howme">How do I play this monkey?</button><button class="btn s org" data-do="leave">Leave</button></div>' : ''}</div>`,
  how: () => `<div class="panel">${X}<h2>Three monkeys, one bomb</h2><div class="how">${['mute', 'deaf', 'blind'].map(howCard).join('')}</div></div>`,
  howme: () => `<div class="panel" style="width:40rem"><h2>You are ${NAMES[me()]}!</h2><div class="how" style="display:block">${howCard(me())}</div><div style="text-align:center;margin-top:1.3rem"><button class="btn green" data-do="close">Got it!</button></div></div>`,
  friends: () => `<div class="panel">${X}<h2>Play with friends</h2><label class="nm"><b>Your name</b><input class="field" id="nm" maxlength="18" value="${esc(save.name)}" autocomplete="off"></label><div class="two"><div><b>Have a code?</b><input class="field code-in" id="cd" maxlength="5" placeholder="ABCDE" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn pink" data-do="join">Join</button></div><div><b>Start a room</b><p>You get a code and a link to send to two friends. Bots fill any empty seat.</p><button class="btn teal" data-do="create">Make a room</button></div></div><p class="err" role="alert" id="er"></p></div>`,
  levels: () => `<div class="panel">${X}<h2>Pick a bomb</h2><div class="lv">${Array.from({ length: LEVELS.length + 1 }, (_, i) => `<button class="btn ${(room ? room.level : save.level) === i ? 'on' : ''}" data-do="pick" data-a="${i}" ${i > save.open ? 'disabled' : ''} title="${esc(i < LEVELS.length ? LEVELS[i].name : 'Endless')}">${i < LEVELS.length ? i + 1 : '∞'}${stars(save.best[i] || 0)}</button>`).join('')}</div><p style="margin-top:1.2rem">Win a bomb to unlock the next one. Win all ${LEVELS.length} for endless mode.</p></div>`,
  offline: () => `<div class="panel" style="text-align:center;width:38rem"><h2 style="margin-right:0">Can't reach other players</h2><p>The matchmaking service isn't answering. Check your internet, or play with bots for now.</p><div class="acts"><button class="btn teal" data-do="quick">Try again</button><button class="btn white" data-do="bots">Play with bots</button><button class="btn s org" data-do="close">Menu</button></div></div>`,
  wait: () => '<div class="panel"><h2 id="wt">Finding monkeys...</h2><button class="btn s white" data-do="leave">Cancel</button></div>',
};
function open(d) {
  const again = dialog === d; dialog = d; dlg.innerHTML = `<div class="shade ${again ? 'still' : ''}" role="dialog" aria-modal="true">${DIALOGS[d]()}</div>`; hold();
  if (!coarse) (dlg.querySelector('input:not([type=range]):not([type=checkbox])') || dlg.querySelector('button'))?.focus({ preventScroll: true });
}
function close() { dialog = ''; dlg.innerHTML = ''; hold(); if (screen === 'end' && state) result(); }
dlg.addEventListener('click', (e) => { if (dialog && dialog !== 'wait' && e.target.classList.contains('shade')) close(); });

// ---------- what a player sees while playing ----------
let tab = 0, wheel = null, cat = 'sign';
function hud() {
  const r = me(), man = r === 'mute' && room && manual();
  base.innerHTML = `<div class="hud"><div class="tl"><div class="strikes" id="st"></div>${r === 'deaf' ? '<div class="pill ck" id="ck"></div>' : ''}<div class="pill">${esc(state.name)}</div></div><div class="corner-r">${tools()}</div>${r === 'blind' ? '<div class="glow"></div>' : ''}<div id="act"></div>${man ? `<div class="book" id="book"><div class="tabs">${types().map((t, i) => `<button data-do="tab" data-a="${i}">${MODS[t]}</button>`).join('')}</div><div class="page" id="page"></div></div><div class="note" id="note" hidden></div><div class="zipbar"><button class="btn pink" data-do="wheel" data-a="sign">Gestures${coarse ? '' : '<kbd>E</kbd>'}</button><button class="btn teal" data-do="wheel" data-a="num">Numbers${coarse ? '' : '<kbd>Q</kbd>'}</button></div>` : ''}</div>`;
  if (man) page(Math.min(tab, types().length - 1)); strikes(); actions();
}
let manKey, man;

function manual() { const k = state.seed + ':' + state.level; if (k !== manKey) { manKey = k; man = makeManual(state.seed, state.level); tab = 0; } return man; }
const types = () => state.mods.map((m) => m.type);
function page(i) { tab = i; $('#page').innerHTML = pageHtml(types()[i], manual()); $('#page').scrollTop = 0; document.querySelectorAll('.tabs button').forEach((b, j) => b.classList.toggle('on', j === i)); }
function strikes() { const s = $('#st'); if (s && s.dataset.n !== String(state.strikes)) { s.dataset.n = state.strikes; s.innerHTML = Array.from({ length: MAX_STRIKES }, (_, i) => `<i class="${i < state.strikes ? 'on' : ''}">✕</i>`).join(''); s.setAttribute('aria-label', `${state.strikes} of ${MAX_STRIKES} strikes`); } }

let actKey = '';
function actions(force) {
  const a = $('#act'), r = me(); if (!a) return;
  if (r === 'deaf') {
    const z = stage.zoom, m = state.mods[z], key = z + ':' + (m ? m.solved + ':' + (m.type === 'dial' ? m.pos : '') + (m.type === 'button' ? m.held && m.heldFor > 0.6 : '') : '') + save.words; if (key === actKey && !force && a.innerHTML) return; actKey = key;
    const x = (n, t) => `<button class="btn s" data-do="ord" data-a="1:x${n}">${t}</button>`;
    a.innerHTML = m ? `<div class="pip"><span>Zip</span></div><button class="btn s white" data-do="out" style="position:absolute;left:1.4rem;top:5.6rem">Back</button>${save.words && !m.solved ? `<div class="cap" style="bottom:7rem;font-size:1.4rem">${esc(describe(m))}</div>` : ''}<div class="row">${m.solved ? '<div class="pill">Solved!</div>' : `<button class="btn s pink" data-do="tell">Describe it</button><button class="btn s vio" data-do="tok" data-a="q:again">Again, Zip?</button>${m.type === 'button' ? (m.held && m.heldFor > 0.6 ? '<button class="btn org" data-do="ord" data-a="1:let">LET GO!</button>' : x(1, 'Tap once') + x(2, 'Tap ×2') + x(3, 'Tap ×3') + x(4, 'Tap ×4') + '<button class="btn s org" data-do="ord" data-a="1:hold">Hold it</button>') : m.type === 'dial' ? [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => n !== m.pos).map((n) => `<button class="btn s" data-do="ord" data-a="1:x${(n - m.pos + 9) % 9}">${n}</button>`).join('') + '<button class="btn s green" data-do="ord" data-a="2:press">SET</button>' : '<div class="pill">Click a part to order Bump to use it</div>'}`}</div>` : '<div class="row"><div class="pill">Click a module to look closer</div><button class="btn s vio" data-do="tok" data-a="q:nice">Nice one!</button><button class="btn s org" data-do="tok" data-a="q:stop">STOP!</button></div>';
    pipBox();
  } else if (r === 'blind' && (force || !a.innerHTML)) a.innerHTML = `<div class="touch" id="touch" hidden></div><div class="row" ${coarse ? 'style="right:12rem"' : ''}><button class="btn s vio" data-do="at">I'm touching...</button><button class="btn s" data-do="tok" data-a="b:what">What now?</button><button class="btn s green" data-do="tok" data-a="b:done">Done!</button><button class="btn s org" data-do="tok" data-a="b:help">HELP!</button></div>${coarse ? '<button class="btn pink pressb" id="press">PRESS</button>' : ''}`;
}

// ---------- the emote wheel ----------
function openWheel(c = cat, held = false) {
  if (!live() || me() !== 'mute') return; cat = c;
  const items = cat === 'num' ? COUNT.map((g, i) => [g, i, 9, 39]) : [...WORK.map((g, i) => [g, i, 8, 24]), ...SILLY.filter((g) => save.cheeky || g !== 'rude').map((g, i, a) => [g, i + 0.5, a.length, 40.5])];
  wheel = { held, pick: null }; float.querySelector('.wheel')?.remove();
  float.insertAdjacentHTML('beforeend', `<div class="wheel ${cat === 'num' ? 'nums' : ''}">${items.map(([g, i, n, r]) => { const a = i / n * Math.PI * 2 - Math.PI / 2; return `<button class="em ${SILLY.includes(g) ? 'silly' : ''}" data-em="${g}" style="left:${50 + Math.cos(a) * r}%;top:${50 + Math.sin(a) * r}%;${face(g)}"><span>${GESTURES[g].name}</span></button>`; }).join('')}<div class="mid"><button class="btn s ${cat === 'sign' ? 'on' : ''}" data-do="cat" data-a="sign">Gestures</button><button class="btn s ${cat === 'num' ? 'on' : ''}" data-do="cat" data-a="num">Numbers</button></div></div>`);
}
function closeWheel(send) { if (!wheel) return; const g = wheel.pick; wheel = null; float.querySelector('.wheel')?.remove(); if (send && g) emote(g); }
function emote(g) { if (live() && me() === 'mute') tok('g:' + g); }
float.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-em]'); if (!wheel) return; float.querySelectorAll('.em.on').forEach((x) => x.classList.remove('on')); wheel.pick = b?.dataset.em || null; if (b) { b.classList.add('on'); sfx.hover(); } });
float.addEventListener('click', (e) => { const b = e.target.closest('[data-em]'); if (b) { wheel.pick = b.dataset.em; closeWheel(true); } });

// ---------- speech ----------
const lines = new Map();
const MUMBLE = ['mmf mrrgh mm?', 'wub wub mmf', 'mrrf! mrrf!', 'hmmbl wmmbl', 'mm-mmf mrrp'];
function say(who, text, ms = 3500, pin = false) {
  if (pin && $('#note')) { $('#note').innerHTML = `<b>Echo said:</b> ${esc(text)}`; $('#note').hidden = false; }
  const r = me(), l = lines.get(who) || { html: '', until: 0 };
  if (r === 'deaf' && who === 'blind') text = MUMBLE[Math.floor(Math.random() * MUMBLE.length)];
  if (r === 'deaf' && who === 'bomb') return;
  l.text = text;
  l.until = performance.now() + ms; l.fresh = true; lines.set(who, l);
  if (stage.cast[who]) stage.cast[who].talkT = Math.min(2.4, text.length * 0.045); if (who !== 'bomb') sfx.say(who, text.length / 5); stage.ping = 0;
}
function drawLines(now) {
  const r = me();
  for (const [who, l] of lines) {
    const txt = now < l.until ? l.text : '';
    if (!txt) { l.el?.remove(); lines.delete(who); continue; }
    const cap = r === 'blind' || who === r, html = (cap ? `<small>${who === r ? 'You' : who === 'bomb' ? 'Speaker' : NAMES[who]}</small>` : '') + esc(txt);
    if (!l.el || l.html !== html) { l.el?.remove(); l.el = document.createElement('div'); l.el.className = (cap ? `cap ${who === r && r === 'deaf' ? 'you' : txt.length > 44 ? 'long' : ''}` : `say pop ${r === 'deaf' ? 'mum' : ''}`); l.el.innerHTML = html; l.html = html; if (cap) float.querySelectorAll('.cap').forEach((x) => x !== l.el && x.remove()); float.append(l.el); }
    if (cap) continue;
    const q = stage.project(who === 'bomb' ? stage.bomb.toWorld(0, 0.5, 0) : stage.headOf(who)), w = l.el.offsetWidth, h = l.el.offsetHeight, right = r === 'mute' ? W * 0.49 : W;
    l.el.style.transform = `translate(${Math.max(8, Math.min(right - w - 8, q.x - w / 2))}px, ${Math.max(H * 0.12, Math.min(H * 0.8, q.y - h - 14))}px)`;
  }
}
const SAYS = { 'q:again': 'Zip, show me again?', 'q:hurry': 'Hurry up!', 'q:nice': 'Nice one!', 'q:stop': 'STOP! Don\'t touch anything!', 'b:what': 'What do I do now?', 'b:done': 'Done!', 'b:help': 'HEEELP!', 'b:ok': 'Okay!' };
const cap1 = (s) => s[0].toUpperCase() + s.slice(1);
function heard(role, v) {
  const [k, a, b, c] = v.split(':');
  if (k === 'g') { stage.cast.mute.gesture(a === 'rude' && !save.cheeky ? 'no' : a); sfx.gesture(); if (me() === 'mute') mine(a); return; }
  if (!state) return;
  if (k === 'f') say('deaf', (state.mods.length > 1 ? cap1(SLOTS[state.mods.length][+a]) + '. ' : '') + describe(state.mods[+a]), 9000, true);
  else if (k === 'o') { if (state.mods[+a]) say('deaf', orderText(state.mods, +a, +b, c), 4200); }
  else if (v.startsWith('b:at')) { const m = state.mods[+b]; if (m) say('blind', `I'm touching ${feel(m, +c)}${state.mods.length > 1 ? ', ' + SLOTS[state.mods.length][+b] : ''}!`, 4500); }
  else say(role, SAYS[v] || '...', 2600);
}
// Zip can't see its own face, so show what the others just saw.
function mine(g) { const z = $('.zipbar'); if (!z || !GESTURES[g]) return; $('.mine')?.remove(); z.insertAdjacentHTML('beforebegin', `<div class="mine" style="${face(g)}"><span>${GESTURES[g].name}</span></div>`); clearTimeout(mine.t); mine.t = setTimeout(() => $('.mine')?.remove(), 2800); }
const tok = (v) => room?.send({ t: 'tok', v });

// ---------- the room talks to us ----------
let endT;
function message(m) {
  if (m.t === 'snap') {
    const was = state, r = room.roleOf(room.id); state = m.state;
    if (m.mode === 'lobby') { const k = JSON.stringify([m.seats, m.level, room.code]); if (screen !== 'crew' || shown !== k) { shown = k; if (screen !== 'crew') { state = null; if (dialog === 'wait') close(); show('crew'); } else crew(); } }
    else if (m.mode === 'queue') { state = null; const k = JSON.stringify([m.seats, !!room.peer]); if (screen !== 'queue') { shown = k; show('queue'); } else if (shown !== k) { shown = k; queue(); } }
    else if (state) {
      const sig = state.seed + ':' + state.level, fresh = stage.sig !== sig;
      if (fresh) { clearTimeout(endT); stage.load(state); sfx.rise(); dialog && close(); }
      stage.state = state;
      if (state.phase === 'play' && (fresh || screen !== 'play' || shown !== r)) { shown = r; show('play'); if (!save.seen[r]) { save.seen[r] = 1; keep(); open('howme'); } else toast(`${NAMES[r]}: ${JOB[r][1]}`); }
      else if (state.phase !== 'play' && screen !== 'end' && (!was || fresh)) finish();
      if (screen === 'play') { strikes(); actions(); }
      if (r !== 'blind') stage.paw = state.paw;
    }
    if (friends()) voice.sync({ peer: room.peer, me: r, others: room.others(), playing: state?.phase === 'play' });
    portalRoom();
  } else if (m.t === 'ev') event(m);
  else if (m.t === 'tok') heard(m.role, m.v);
  else if (m.t === 'paw') { if (me() !== 'blind') stage.paw = [m.x, m.y]; }
  else if (m.t === 'note' && screen !== 'queue') toast(m.x);
}
function event(ev) {
  if (!state || stage.sig !== state.seed + ':' + state.level) return;
  stage.state = state; stage.event(ev); const r = me();
  if (ev.e === 'beep') { sfx.beep(ev.t); audio.music('play', ev.t < 30 ? 1.45 : ev.t < 70 ? 1.2 : 1); }
  else if (ev.e === 'radio') { if (r !== 'deaf') { sfx.radio(ev.n); say('bomb', Array(ev.n).fill('beep').join(' '), 6000); } }
  else if (ev.e === 'note') sfx.note(ev.id);
  else if (ev.e === 'boom') { sfx.boom(); finish(); }
  else if (ev.e === 'won') { sfx.won(); finish(); }
  else { sfx[ev.e]?.(); if (ev.e === 'strike') { stage.oops = 1.6; toast(`Strike ${state.strikes}!`, 1500); } }
}
function finish() {
  if (screen === 'end') return; const won = state.phase === 'won'; bombs++;
  if (won) { const n = 1 + (state.strikes === 0) + (state.time / state.total > 0.35), l = Math.min(state.level, LEVELS.length); state.stars = n; save.best[l] = Math.max(save.best[l] || 0, n); save.open = Math.max(save.open, Math.min(LEVELS.length, l + 1)); save.wins++; portal.happy(); portal.progress(Math.round(save.open / LEVELS.length * 100)); } else save.booms++;
  save.level = Math.min(LEVELS.length, state.level + (won ? 1 : 0)); keep();
  closeWheel(); if (dialog) { dialog = ''; dlg.innerHTML = ''; hold(); }
  show('end'); audio.music(null); for (const k in stage.cast) { const c = stage.cast[k]; c.mood = won ? 'happy' : 'dizzy'; c.act = null; c.idle = won ? 'dance' : k === 'mute' ? 'facepalm' : 'shrug'; }
  clearTimeout(endT); endT = setTimeout(() => { audio.music('menu'); result(); }, 2300);
}
function result() {
  if (screen !== 'end' || !state) return;
  const won = state.phase === 'won', t = Math.ceil(state.time);
  dlg.innerHTML = `<div class="shade" style="background:none"><div class="panel res end"><h2>${won ? 'Phew!' : 'KABOOM!'}</h2>${won ? `${stars(state.stars ?? 1)}<p>${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} left, ${state.strikes ? state.strikes + ' strike' + (state.strikes > 1 ? 's' : '') : 'no strikes'}</p>` : `<p style="font-size:1.6rem">${state.why === 'time' ? 'The clock ran out.' : 'Three strikes.'} The next one has a brand new manual.</p>`}<div class="acts"><button class="btn green" data-do="next">${won ? 'Next bomb' : 'Try again'}</button>${room.isHost && !room.pub ? '<button class="btn s white" data-do="lobby">Change crew</button>' : ''}<button class="btn s org" data-do="leave">Quit</button></div></div></div>`;
}
let lastRoom = '';
function portalRoom() { const k = friends() ? room.code + ROLES.some((r) => !room.seats[r]) : ''; if (k !== lastRoom) { lastRoom = k; if (k) portal.room(room.code, ROLES.some((r) => !room.seats[r])); else portal.leftRoom(); } }

function newRoom() { room?.close(); voice.leave(); state = null; shown = null; room = new Room(save.name, { msg: message, lost: () => leave(), status: (x) => x && toast(x, 6000), offline }); return room; }
function leave() { room?.close(); room = null; voice.leave(); state = null; shown = null; dialog = ''; dlg.innerHTML = ''; clearTimeout(endT); for (const k in stage.cast) { stage.cast[k].idle = null; stage.cast[k].mood = 'ok'; stage.cast[k].soot(false); } show('menu'); portalRoom(); }
async function join(code) {
  const r = newRoom(); open('wait'); $('#wt').textContent = 'Joining ' + code + '...';
  try { await r.join(code, save.seat); } catch (e) { if (room !== r) return; leave(); open('friends'); $('#er').textContent = { full: 'That room is full.', 'peer-unavailable': 'No room with that code. Check the letters?' }[e.message] || 'Could not connect. Check the code and your internet.'; }
}

// ---------- buttons ----------
const DO = {
  play() { newRoom().solo(save.seat, Math.min(save.level, save.open)); },
  friends: () => open('friends'), how: () => open('how'), settings: () => open('settings'), howme: () => open('howme'), close, levels: () => open('levels'), leave,
  async quick() { const r = newRoom(); if (dialog) close(); queueAt = performance.now(); queueN = 0; show('queue'); if (!await r.quick(save.seat, Math.min(save.level, save.open)) && room === r) offline(); },
  bots() { if (dialog) close(); newRoom().host(null, save.seat, Math.min(save.level, save.open), 'game'); }, go: () => room.send({ t: 'go' }),
  async create() { rename(); const r = newRoom(); r.solo(save.seat, Math.min(save.level, save.open)); close(); DO.invite(); },
  async invite() { const r = room, b = $('#inv'); if (b) { b.disabled = true; b.textContent = 'Making a code...'; } const ok = await r.invite(); if (room === r && !ok) { toast('Could not reach the room service. Try again in a moment.'); crew(); } },
  join() { rename(); const c = cleanCode($('#cd').value); if (c.length < 5) { $('#er').textContent = 'The code has 5 letters.'; return; } join(c); },
  async copy() { const l = portal.inviteLink(room.code); try { await navigator.clipboard.writeText(l); toast('Link copied. Send it to your friends!'); } catch { toast(l, 9000); } },
  seat(r) { if (room.seats[r] || (screen === 'queue' && !room.peer)) return; save.seat = r; keep(); room.send({ t: 'seat', r }); stage.cast[r].poke(); sfx.ook(1); },
  lv(d) { const n = Math.max(0, Math.min(save.open, room.level + +d)); room.send({ t: 'level', i: n }); save.level = n; keep(); },
  pick(i) { if (!room) { save.level = +i; keep(); close(); return DO.play(); } room.send({ t: 'level', i: +i }); save.level = +i; keep(); close(); },
  start() { room.send({ t: 'start' }); },
  async next() { if (!friends() && bombs % 3 === 0) await portal.adBreak(() => audio.forceMute(true), () => audio.forceMute(false)); resetCast(); dlg.innerHTML = ''; room?.send({ t: 'next' }); },
  lobby() { resetCast(); dlg.innerHTML = ''; room.send({ t: 'lobby', i: save.level }); },
  gfx(q) { save.quality = q; keep(); apply(); open('settings'); },
  full() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().then(() => window.screen.orientation?.lock?.('landscape')).catch(() => {}); },
  async mic() { const e = await voice.setMic(!voice.on); if (e) toast(e, 5000); },
  tab: (i) => { page(+i); sfx.hover(); }, wheel: (c) => openWheel(c), cat: (c) => openWheel(c, wheel?.held), tok,
  out() { stage.zoom = -1; actions(); }, tell: () => tok('f:' + stage.zoom), ord: (a) => tok(`o:${stage.zoom}:${a}`),
  at() { if (over?.id) tok(`b:at:${over.mi}:${over.id}`); else toast('You\'re touching nothing at all.', 1500); },
  logo() { const l = $('.logo'); l.classList.remove('kaboom'); void l.offsetWidth; l.classList.add('kaboom'); sfx.boom(); stage.shake = 1; secret('logo'); setTimeout(() => l.classList.remove('kaboom'), 1750); },
};
function resetCast() { for (const k in stage.cast) { stage.cast[k].idle = null; stage.cast[k].mood = 'ok'; stage.cast[k].soot(false); } }
function rename() { const n = $('#nm'); if (n) { save.name = cleanName(n.value); keep(); } }
const buzz = (ms) => { if (coarse) try { navigator.vibrate?.(ms); } catch { /* no buzz then */ } };
ui.addEventListener('pointerover', (e) => { const b = e.target.closest('.btn, .card, .lvl'); if (b && e.pointerType === 'mouse' && !b.contains(e.relatedTarget)) sfx.hover(); });
ui.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b) return; buzz(8); if (b.dataset.do !== 'logo') sfx.ui(); DO[b.dataset.do](b.dataset.a); if (screen === 'play') b.blur(); });
ui.addEventListener('input', (e) => { const k = e.target.dataset.set; if (!k) return; save[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; e.target.style.setProperty('--v', save[k] + '%'); if (e.target.nextElementSibling?.tagName === 'OUTPUT') e.target.nextElementSibling.value = save[k]; keep(); apply(); });
ui.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'cd') DO.join(); });

// ---------- pointer on the 3D view ----------
let over = null, ptr = [0, 0], moved = true, holding = false, lastPaw = 0, pokes = {};
addEventListener('pointerdown', () => audio.wake(), true); addEventListener('keydown', () => audio.wake(), true);
app.addEventListener('pointermove', (e) => { ptr = at(e); moved = true; stage.mouse = [ptr[0] / W - 0.5, ptr[1] / H - 0.5]; });
canvas.addEventListener('pointerdown', (e) => {
  ptr = at(e); stage.mouse = [ptr[0] / W - 0.5, ptr[1] / H - 0.5]; const r = live() && me();
  if (r === 'mute') { if (e.button === 2) openWheel(cat, true); else if (wheel) closeWheel(); return; }
  if (e.button) return;
  over = stage.pick(...ptr);
  if (r === 'blind') { feelNow(); if (e.pointerType !== 'touch') press(); return; }
  if (r === 'deaf') {
    if (over.mi === undefined) { if (stage.zoom >= 0) DO.out(); }
    else if (over.mi !== stage.zoom) { stage.zoom = over.mi; room.send({ t: 'focus', i: over.mi }); sfx.click(); actions(); }
    else if (over.id && !state.mods[over.mi].solved) { const t = state.mods[over.mi].type; tok(`o:${over.mi}:${over.id}:${(t === 'button' || t === 'dial') && over.id === 1 ? 'x1' : 'press'}`); }
    if (over.mi !== undefined) return;
  }
  if (over.toy) { toy.press(...over.toy); return; }
  if (over.monkey) { const k = over.monkey, m = stage.cast[k]; if (screen === 'crew' || screen === 'queue') DO.seat(k); m.poke(); sfx.ook({ blind: 0.8, deaf: 1, mute: 1.3 }[k]); pokes[k] = (pokes[k] || 0) + 1; if (pokes[k] % 7 === 0) { m.gesture(save.cheeky ? 'rude' : 'no'); secret('angry'); } else if (Math.random() < 0.6) m.gesture(['yes', 'shrug', 'clap', 'dance', 'facepalm', 'beg', 'n' + Math.ceil(Math.random() * 9)][Math.floor(Math.random() * 7)]); }
  const egg = stage.ship.egg;
  if (over.click === 'duck') { sfx.squeak(); egg.squeak = 1; secret('duck'); }
  if (over.click === 'ufo') { sfx.secret(); egg.ufoSpin = 3; secret('ufo'); }
  if (over.click === 'lava') disco();
  if (over.click === 'bomb' && !live()) { sfx.thud(); stage.shake = 0.3; }
});
addEventListener('pointerup', (e) => { toy.release(); if (holding && e.target.id !== 'press') release(); if (wheel?.held && e.button === 2) closeWheel(true); });
addEventListener('pointercancel', () => holding && release()); addEventListener('blur', () => holding && release());
addEventListener('contextmenu', (e) => e.preventDefault());
app.addEventListener('pointerdown', (e) => { if (e.target.id === 'press') { e.target.setPointerCapture?.(e.pointerId); press(); } });
app.addEventListener('pointerup', (e) => { if (e.target.id === 'press') release(); });
app.addEventListener('wheel', () => { if (wheel) openWheel(cat === 'num' ? 'sign' : 'num', wheel.held); }, { passive: true });
function disco() { stage.ship.egg.party = 14; audio.wake(); audio.music('disco'); for (const k in stage.cast) stage.cast[k].idle = 'dance'; secret('disco'); clearTimeout(disco.t); disco.t = setTimeout(() => { if (screen === 'menu' || screen === 'crew' || screen === 'queue') { resetCast(); audio.music('menu'); } }, 14000); }
function press() { if (holding || !live()) return; holding = true; stage.paw = over?.board || stage.paw; if (over?.id) room.send({ t: 'press', mi: over.mi, id: over.id }); else sfx.thud(); }
function release() { holding = false; room?.send({ t: 'release' }); }
function feelNow() {
  const o = stage.pick(...ptr), el = $('#touch'), was = over; over = o; if (!el) return;
  if (o.board) { stage.paw = o.board; if (state.aim) state.aim = null; const now = performance.now(); if (now - lastPaw > 70) { lastPaw = now; room.send({ t: 'paw', x: +o.board[0].toFixed(3), y: +o.board[1].toFixed(3) }); } }
  el.hidden = !o.id; if (o.id) { el.textContent = feel(state.mods[o.mi], o.id) + (state.mods.length > 1 ? ` (${SLOTS[state.mods.length][o.mi]})` : ''); el.style.transform = `translate(${Math.min(W - el.offsetWidth - 8, ptr[0] + 22)}px, ${Math.max(6, ptr[1] - el.offsetHeight - 18)}px)`; if (was?.id !== o.id || was?.mi !== o.mi) sfx.feel(); }
}

// ---------- keyboard ----------
const KONAMI = 'ArrowUpArrowUpArrowDownArrowDownArrowLeftArrowRightArrowLeftArrowRightba'; let typed = '';
addEventListener('keydown', (e) => {
  if (e.repeat || e.key !== 'Escape' && /INPUT/.test(e.target.tagName) && e.target.type !== 'checkbox') return;
  const k = e.key, r = live() && !dialog && me(); typed = (typed + k).slice(-90);
  if (typed.endsWith(KONAMI)) { typed = ''; disco(); } if (typed.toLowerCase().endsWith('banana')) { typed = ''; stage.bananaRain(); sfx.won(); secret('rain'); }
  if (k === 'Escape') { if (wheel) closeWheel(); else if (dialog && dialog !== 'wait') close(); else if (r === 'deaf' && stage.zoom >= 0) DO.out(); else if (screen === 'play') open('settings'); return; }
  if (r === 'mute') { if (/^[1-9]$/.test(k)) emote('n' + k); if (k.toLowerCase() === 'e') openWheel('sign', true); if (k.toLowerCase() === 'q') openWheel('num', true); if (k === 'Tab') { e.preventDefault(); page((tab + 1) % types().length); } }
  if (r === 'blind' && k === ' ') { e.preventDefault(); press(); }
  if (r === 'deaf' && k.toLowerCase() === 'd' && stage.zoom >= 0) DO.tell();
});
addEventListener('keyup', (e) => { if (wheel?.held && /^[eq]$/i.test(e.key)) { if (wheel.pick) closeWheel(true); else wheel.held = false; } if (e.key === ' ' && holding) release(); });

// ---------- go ----------
let last = performance.now(), slow = 0, frames = 0;
stage.r.setAnimationLoop((now) => {
  const dt = Math.min(0.05, (now - last) / 1000), real = now - last; last = now; if (screen === 'queue') clock();
  if (upright.matches) return;
  if (live() && me() === 'blind' && moved && !dialog) { feelNow(); moved = false; }
  if (friends()) for (const o of room.others()) if (voice.talking(o.id)) { stage.cast[o.role].talkT = 0.2; stage.ping = Math.min(stage.ping, 0.25); }
  const ck = $('#ck'); if (ck && state) { const c = Math.ceil(state.time), x = `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; if (ck.textContent !== x) ck.textContent = x; }
  const g = $('.glow'); if (g) g.style.opacity = stage.cast.deaf.talkT > 0 ? 0.8 : 0;
  if (voice.on && me() && voice.level > 0.03) stage.cast[me()].talkT = 0.15;
  if (stage.state?.toy) toy.tick(dt);
  stage.tick(dt); stage.render(dt); drawLines(now);
  if (save.quality === 'auto' && auto === 'medium' && real < 400 && ++frames > 60) { slow = slow * 0.97 + (real > 30 ? 0.03 : 0); if (slow > 0.6) { auto = 'low'; apply(); } }
});
addEventListener('beforeunload', () => room?.close());
window.game = { stage, voice, get room() { return room; }, get state() { return state; }, get screen() { return screen; } };
layout(); stage.setQuality('medium'); apply(); show('menu'); $('#load').classList.add('gone'); setTimeout(() => $('#load').remove(), 350);
const p = await portal.initPortal({ onMute: (v) => { audio.forceMute(v); voice.silenceAll(v); }, onJoin: (c) => join(cleanCode(c)), onNoChat: () => voice.forbid() });
if ('instant' in p) { inPortal = true; if (p.name) save.name = cleanName(p.name); if (screen === 'menu' && !room) show('menu'); }
const code = cleanCode(p.room || new URLSearchParams(location.search).get('room'));
if (code.length === 5) { history.replaceState(null, '', location.pathname); join(code); } else if (p.instant && !room) DO.create();
