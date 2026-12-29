import { LEVELS, levelDef, MAX_STRIKES } from './sim.js';
import { makeManual, COLORS, TEXTURES, POSES, BEATS, NAMES, TYPES, hit, neighbour, PW, PH } from './modules.js';
import { icon, glyph, Monkey, CAST, COVER, readPose, poseArms, crate, moduleSVG, feelSVG, pawSVG, INK } from './art.js';
import { Room, ROLES, SAY, cleanCode, cleanName } from './room.js';
import * as audio from './audio.js';
import * as portal from './portal.js';
import { Voice } from './voice.js';

const { sfx } = audio;
const stage = document.getElementById('stage');
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('mm-' + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('mm-' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
let myName = store.get('name') || `${pick(['Soggy', 'Turbo', 'Sneaky', 'Wobbly', 'Grumpy', 'Cosmic', 'Sleepy', 'Fancy', 'Salty', 'Jolly'])} ${pick(['Mango', 'Coconut', 'Papaya', 'Peanut', 'Noodle', 'Biscuit', 'Pickle', 'Waffle', 'Melon', 'Turnip'])}`;
store.set('name', myName);
let best = Math.max(0, store.get('best', 0) | 0);

let room = null, role = null, state = null, seats = null, view = null, monkeys = [], overlay = null, manual = null, lastPhase = null;

function fit() {
  const s = Math.min(innerWidth / 1280, innerHeight / 720);
  stage.style.setProperty('--s', `scale(${s})`); stage.style.transform = `scale(${s})`;
}
addEventListener('resize', fit); fit();

let toastT;
function toast(text, ms = 2600) {
  document.getElementById('toast')?.remove(); clearTimeout(toastT);
  if (!text) return;
  const t = h('<div id="toast" role="status"></div>'); t.textContent = text; stage.append(t);
  toastT = setTimeout(() => t.remove(), ms);
}
const addMonkey = (r, opt) => { const m = new Monkey(r, opt); monkeys.push(m); return m; };
const btn = (label, cls, fn) => { const b = h(`<button class="btn ${cls}"></button>`); b.textContent = label; b.onclick = () => { audio.wake(); sfx.ui(); fn(b); }; return b; };
const SOUND = { on: '<path d="M12 38h18l24-20v64L30 62H12z" fill="currentColor"/><path d="M66 34q14 16 0 32M78 22q26 28 0 56" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>', off: '<path d="M12 38h18l24-20v64L30 62H12z" fill="currentColor"/><path d="M66 38l24 24M90 38L66 62" stroke="currentColor" stroke-width="9" stroke-linecap="round"/>' };
const MIC = '<rect x="35" y="8" width="30" height="50" rx="15" fill="currentColor"/><path d="M20 44q0 30 30 30t30-30M50 74v18M34 92h32" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>', SLASH = '<path d="M14 14l72 72" stroke="#ff4d4d" stroke-width="12" stroke-linecap="round"/>';
const sign = (inner) => `<svg viewBox="0 0 100 100" aria-hidden="true">${inner}</svg>`;
const muteBtn = () => {
  const draw = () => { const off = audio.isMuted(); b.innerHTML = sign(off ? SOUND.off : SOUND.on); b.ariaLabel = b.title = off ? 'Turn game sound on' : 'Turn game sound off'; };
  const b = btn('', 'small alt sq', () => { audio.toggleMute(); draw(); }); draw(); return b;
};

// ---------- voice ----------
const voice = new Voice(() => drawVoice());
const voiceUI = new Set();
const canTalk = () => voice.allowed && room && !room.pub && room.code && room.peer;
async function toggleMic() {
  if (!canTalk()) return;
  audio.wake(); const err = await voice.setMic(!voice.on);
  if (err) toast(err, 5000); else if (voice.on && !voice.heard() && state?.phase === 'play' && room.mode === 'game' && voice.others.length) toast(`Mic is on, but ${CAST[role].name} stays quiet until the bomb is done.`, 4000);
}
// Mic button plus one tag per friend: it lights up when they talk, and tapping it mutes them for you.
function voiceBox(big) {
  const el = h('<div class="voice"></div>'), mic = btn('', `small sq mic${big ? ' big' : ''}`, toggleMic), tags = new Map();
  el.append(mic); let sig = '';
  const draw = () => {
    el.hidden = !canTalk(); if (el.hidden) return;
    const gagged = voice.on && !voice.heard() && voice.others?.length, s = `${voice.on}${gagged}${voice.busy}`;
    if (s !== sig) {
      sig = s; mic.innerHTML = sign(MIC + (voice.on ? '' : SLASH)) + (big ? `<span>${voice.on ? 'Mic is on' : 'Turn on mic'}</span>` : '');
      mic.classList.toggle('on', voice.on && !gagged); mic.classList.toggle('gag', !!gagged);
      mic.ariaLabel = mic.title = voice.on ? 'Turn mic off (V)' : 'Turn mic on (V)';
    }
    mic.classList.toggle('loud', voice.on && !gagged && voice.level > 0.015);
    const now = room.others();
    for (const [id, t] of tags) if (!now.some((o) => o.id === id)) { t.remove(); tags.delete(id); }
    for (const o of now) {
      let t = tags.get(o.id);
      if (!t) { t = h('<button class="tag-p"></button>'); t.onclick = () => voice.mutePerson(o.id, !voice.muted.has(o.id)); tags.set(o.id, t); el.append(t); }
      const off = voice.muted.has(o.id), text = big ? o.name : CAST[o.role].name;
      if (t.textContent !== text) t.textContent = text;
      t.classList.toggle('off', off); t.classList.toggle('loud', !off && voice.talking(o.id));
      t.title = `${o.name}: tap to ${off ? 'unmute' : 'mute'}`; t.ariaLabel = t.title; t.ariaPressed = String(off);
    }
  };
  draw(); voiceUI.add({ el, draw }); return el;
}
function drawVoice() {
  for (const v of voiceUI) if (v.el.isConnected) v.draw(); else if (v.seen) voiceUI.delete(v);
  for (const v of voiceUI) if (v.el.isConnected) v.seen = true;
}
function syncVoice() {
  if (!canTalk() || !role) return;
  voice.sync({ peer: room.peer, me: role, others: room.others(), playing: room.mode === 'game' && state?.phase === 'play', whatTalks: room.talk });
}
setInterval(() => {
  drawVoice();
  if (canTalk()) for (const o of room.others()) if (voice.talking(o.id) && !voice.muted.has(o.id)) view?.voice?.(o.role);
}, 120);

// ---------- title ----------
const BLURB = {
  what: ['is deaf', 'Sees the bomb. Mimes it. Pokes Bump.'],
  hush: ['is mute', 'Has the manual. Answers with paws only.'],
  bump: ['is blind', 'Feels it, hears it, cuts it.'],
};
function clear() { stage.replaceChildren(h('<div id="flash"></div>')); monkeys = []; view = null; overlay = null; }

function title(msg) {
  voice.leave(); room?.close(); room = null; role = null; state = null; lastPhase = null; portal.gameplay(false); portal.leftRoom(); audio.deafen(false);
  clear();
  const leaf = (x, y, r, s, c) => `<path transform="translate(${x} ${y}) rotate(${r}) scale(${s})" d="M0 0q60-70 190-50q-20 34-52 38q20 10 24 30q-40 6-62-8q0 22-14 34q-26-8-34-28q-18 10-52-16z" fill="${c}"/>`;
  const el = h(`<div id="title"><svg class="bg" viewBox="0 0 1280 720" aria-hidden="true"><rect width="1280" height="720" fill="#45306b"/><circle cx="640" cy="330" r="330" fill="#f7a072"/><circle cx="640" cy="330" r="262" fill="#ffd08a"/>
    <path d="M0 560q160-90 330-40t340-10t300 10t310-30v230H0z" fill="#2c5a4f"/><path d="M0 622q320-46 640-22t640-14v134H0z" fill="${INK}"/>
    ${leaf(-20, 60, 10, 1.5, '#2c5a4f')}${leaf(-30, 190, -14, 1.3, '#3d7a5f')}${leaf(-20, 350, 6, 1.1, '#2c5a4f')}<g transform="translate(1280 0) scale(-1 1)">${leaf(-20, 60, 10, 1.5, '#2c5a4f')}${leaf(-30, 190, -14, 1.3, '#3d7a5f')}${leaf(-20, 350, 6, 1.1, '#2c5a4f')}</g></svg>
    <h1>Monkey Mania</h1><p class="tag" style="color:${INK}">Three monkeys. One bomb. Pick who you are to play.</p></div>`);
  ['what', 'hush', 'bump'].forEach((r, i) => {
    const b = h(`<button class="pick" style="left:${115 + i * 360}px" data-role="${r}"><span class="card"><b>${CAST[r].name} ${BLURB[r][0]}</b>${BLURB[r][1]}</span></button>`);
    const m = addMonkey(r); m.setArms(COVER[r], true); b.prepend(m.el);
    b.onmouseenter = () => m.setArms(r === 'what' ? [60, 74, 312, 74] : r === 'hush' ? [100, 338, 330, 90] : [40, 230, 332, 230]);
    b.onmouseleave = () => m.setArms(COVER[r]);
    b.onclick = () => { audio.wake(); sfx.ui(); quickPlay(r); };
    el.append(b);
  });
  const row = h('<div class="row"></div>');
  const code = h('<input class="code" maxlength="5" placeholder="Room code" aria-label="Room code" autocomplete="off" spellcheck="false">');
  const go = () => { if (cleanCode(code.value).length === 5) joinRoom(cleanCode(code.value)); else { code.focus(); toast('Room codes are 5 letters'); } };
  code.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') go(); };
  row.append(btn('Play with friends', '', makeRoom), code, btn('Join', 'alt', go), muteBtn());
  el.append(row); stage.append(el);
  if (msg) toast(msg, 4000);
}

function wait(text) {
  clear();
  const o = h('<div class="over"><h2></h2><p>Empty seats get a bot, so nobody waits around.</p></div>');
  o.querySelector('h2').textContent = text; o.append(btn('Cancel', 'alt', () => title())); stage.append(o);
}
function newRoom() {
  voice.leave(); room?.close(); role = null; state = null; lastPhase = null;
  const r = new Room(myName, { msg: (m) => { if (r === room) onMsg(m); }, status: (t) => toast(t, 9000) });
  room = r; return r;
}
async function quickPlay(want) { wait('Finding monkeys'); await newRoom().quick(want, best); announce(); }
async function makeRoom() {
  wait('Making a room'); const r = newRoom();
  if (!await r.create(best) && r === room) return title('Could not reach the room service. Pick a monkey to play with bots.');
  announce();
}
async function joinRoom(code) {
  wait('Joining ' + code); const r = newRoom();
  try { await r.join(code); announce(); } catch (e) { if (r === room) title(e.message === 'full' ? 'That room is full.' : `Couldn't find room ${code}.`); }
}
let announced = '';
function announce(force) {
  if (!room?.code || !room.peer) return;
  const open = ROLES.some((r) => !room.seats[r]), key = room.code + open;
  if (key === announced && !force) return;
  announced = key; portal.room(room.code, open);
}

// ---------- messages ----------
function onMsg(m) {
  if (m.t === 'snap') {
    const was = role, wasSeed = state?.seed;
    seats = m.seats; state = m.state; role = room.roleOf(room.id) || role;
    syncVoice();
    if (m.mode === 'lobby') { portal.gameplay(false); return lobby(); }
    if (!state) return;
    if (!view || was !== role || wasSeed !== state.seed || view.seed !== state.seed) startView();
    if (state.phase !== lastPhase) { lastPhase = state.phase; if (state.phase !== 'play') setTimeout(result, 1300, state.seed); }
    if (overlay?.sync) overlay.sync();
    view.sync(); announce();
  } else if (m.t === 'tok') view?.tok(m.role, m.v);
  else if (m.t === 'arms') view?.arms(m.role, m.a);
  else if (m.t === 'ev') event(m);
  else if (m.t === 'note') toast(m.x);
}

function event(m) {
  if (m.e === 'beep') { if (role !== 'what') sfx.beep(m.t); return; }
  if (m.e === 'horn') sfx.horn(m.beat); else sfx[m.e]?.();
  if (m.e === 'strike' || m.e === 'boom') {
    stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake');
    const f = document.getElementById('flash'); if (f) { f.className = ''; void f.offsetWidth; f.className = m.e === 'boom' ? 'boom' : 'go'; }
    if (m.e === 'strike') toast(`Strike ${state?.strikes || ''}! The fuse burns faster.`);
  }
  if (m.e === 'solved') toast(`${NAMES[state?.mods[m.mi]?.type] || 'Module'} done!`, 1500);
  view?.event(m);
}

// ---------- lobby, intro, result ----------
function showOver(el, sync) { overlay?.el.remove(); el.classList.add('over'); stage.append(el); overlay = { el, sync }; }
function closeOver() { overlay?.el.remove(); overlay = null; }

function seatRow() {
  const wrap = h('<div class="seats"></div>'), parts = {};
  for (const r of ROLES) {
    const b = h('<button class="seat"><div><b></b><span></span></div></button>'), m = addMonkey(r);
    m.setArms(COVER[r], true); b.prepend(m.el); b.onclick = () => { audio.wake(); if (!seats[r]) { sfx.ui(); room.send({ t: 'seat', r }); } };
    parts[r] = b; wrap.append(b);
  }
  return { wrap, sync() {
    for (const r of ROLES) {
      const s = seats[r], mine = s?.id === room.id, b = parts[r];
      b.className = 'seat' + (mine ? ' me' : s ? '' : ' free');
      b.querySelector('b').textContent = `${CAST[r].name} (${CAST[r].sense})`;
      b.querySelector('span').textContent = mine ? 'You' : s ? s.name : 'Bot. Tap to switch';
    }
  } };
}

function lobby() {
  if (overlay?.lobby) return overlay.sync();
  clear();
  const el = h('<div><p>Friends can join with this code, even mid-game</p><div class="bigcode"></div></div>');
  el.querySelector('.bigcode').textContent = room.code || '';
  const row = seatRow(), lv = h('<div class="lv"></div>');
  const step = (d) => room.send({ t: 'level', i: Math.max(0, Math.min(best, room.level + d)) });
  const prev = btn('<', 'small alt', () => step(-1)), next = btn('>', 'small alt', () => step(1)), a1 = h('<div class="acts"></div>'), a2 = h('<div class="acts"></div>');
  prev.ariaLabel = 'Previous level'; next.ariaLabel = 'Next level';
  a1.append(prev, lv, next);
  a2.append(btn('Copy invite link', 'alt', async () => {
    const link = portal.inviteLink(room.code);
    try { await navigator.clipboard.writeText(link); toast('Link copied. Send it to your friends.'); } catch { toast(link, 9000); }
  }));
  const start = btn('Start', '', () => room.send({ t: 'start' })), note = h('<p>Waiting for the host to start</p>');
  a2.append(start, note, btn('Leave', 'alt', () => title()));
  const a3 = h('<div class="acts"></div>'), rule = h('<p class="rule"></p>');
  const flip = btn('', 'small alt', () => room.send({ t: 'talk' }));
  a3.append(voiceBox(true), flip);
  el.append(row.wrap, a3, rule, a1, a2);
  showOver(el, () => {
    row.sync(); announce(); drawVoice();
    flip.hidden = !room.isHost || !canTalk(); flip.textContent = `What's voice: ${room.talk ? 'on' : 'off'}`;
    rule.hidden = !canTalk();
    rule.textContent = `During a bomb: Hush can't talk. What only hears mumbling${room.talk ? '' : ', and can only mime and poke'}. After it, everyone can.`;
    lv.textContent = `Level ${room.level + 1}: ${levelDef(room.level, 1).name}`;
    start.hidden = prev.hidden = next.hidden = !room.isHost; note.hidden = room.isHost;
    prev.disabled = room.level <= 0; next.disabled = room.level >= best;
  });
  overlay.lobby = true; overlay.sync();
}

const INTRO = {
  what: ['<b>You see the bomb.</b> Mime it to Hush: colours, poses.', '<b>Hush mimes the answer back.</b> Watch those paws.', '<b>Push Bump\'s arm</b> to the right spot, then tell them to hit it.'],
  hush: ['<b>You have the manual.</b> You cannot see the bomb.', '<b>What mimes</b> what is on it. <b>Bump says</b> what they feel.', '<b>Look it up and mime the answer</b> to What. No talking!'],
  bump: ['<b>You touch the bomb.</b> Move your paw to feel around.', '<b>What pokes you</b> left, right, up, down. Follow it.', '<b>Say what you feel.</b> Hush hears you, What does not.'],
};
function intro() {
  const first = !store.get('met-' + role, false), solo = room.isHost && !room.conns.size;
  if (!first && state.level > 0) { toast(`Level ${state.level + 1}: ${state.name}`); return; }
  const el = h(`<div class="intro"><div><p></p><h2>You are ${CAST[role].name}</h2><ul>${INTRO[role].map((x) => `<li>${x}</li>`).join('')}</ul></div></div>`);
  el.querySelector('p').textContent = `Level ${state.level + 1}: ${state.name}`;
  const m = addMonkey(role); m.setArms(COVER[role], true); el.prepend(m.el);
  room.paused = solo; // on your own, the fuse waits until you have read this
  el.lastElementChild.append(btn('Let\'s go', '', () => { room.paused = false; store.set('met-' + role, true); closeOver(); }));
  showOver(el);
}

let sinceAd = 0;
function result(seed) {
  if (!room || !state || state.seed !== seed || state.phase === 'play') return;
  portal.gameplay(false);
  const won = state.phase === 'won', cleared = state.level + 1;
  if (won) {
    if (cleared > best) { best = cleared; store.set('best', best); }
    portal.progress(Math.min(100, Math.round(best / LEVELS.length * 100)));
    if (cleared === LEVELS.length) portal.happy();
  }
  const el = h(`<div><h2 class="${won ? '' : 'bad'}">${won ? 'Defused!' : 'Boom!'}</h2><p></p></div>`);
  el.querySelector('p').textContent = won
    ? (cleared === LEVELS.length ? 'You beat every level! Mania mode goes on forever.' : `${Math.floor(state.time)} seconds to spare, ${state.strikes ? state.strikes + ' strike' + (state.strikes > 1 ? 's' : '') : 'no strikes'}.`)
    : state.why === 'time' ? 'The fuse ran out. Everyone is fine, just very sooty.' : 'Three strikes. Everyone blames Bump.';
  const row = seatRow(), acts = h('<div class="acts"></div>');
  acts.append(btn(won ? 'Next bomb' : 'Try again', '', async (b) => {
    b.disabled = true;
    if (++sinceAd >= 3) { sinceAd = 0; await portal.adBreak(() => { audio.forceMute(true); voice.silenceAll(true); }, () => { audio.forceMute(false); voice.silenceAll(false); }); }
    room?.send({ t: 'next' });
  }));
  if (room.isHost) acts.append(btn('Rotate monkeys', 'alt', () => room.send({ t: 'shuffle' })));
  acts.append(btn('Leave', 'alt', () => title()));
  el.append(row.wrap, voiceBox(true), h('<p>Tap a bot to swap places with it</p>'), acts);
  showOver(el, row.sync); row.sync();
  monkeys.slice(-3).forEach((m) => { if (won) m.setArms(poseArms('22')); });
}

// ---------- playing ----------
const HINT = {
  what: {
    vines: 'Mime each vine\'s fruit, <b>left to right</b>. Hush answers with a number: push Bump to that vine.',
    button: 'Mime the button\'s fruit. If Hush says <b>hold</b>, watch the strip and make Bump <b>let go</b> on that fruit.',
    idols: '<b>Copy the statue:</b> drag your own paws, bottom right. Hush answers with a tile number.',
    drums: 'You can\'t hear the horn. Get Bump to <b>hit the horn</b>, then watch Hush for a drum number.',
    plates: 'The plates look the same to you. Walk Bump <b>over all four</b>, then press them in the order Hush shows.',
    flies: 'Mime the <b>blinking fruit</b>. Hush answers with a different fruit: push Bump to that jar.',
  },
  hush: {
    vines: 'Count the fruits What mimes, find the <b>first true line</b>, then hold up that many fingers.',
    button: 'What mimes a fruit. Answer <b>tap</b> and a number, or <b>hold</b> and a fruit.',
    idols: 'What copies a statue. Find the <b>same arms</b> in the book and hold up the number.',
    drums: 'Listen for the horn when Bump hits it. Find the <b>beat</b>, hold up the number.',
    plates: 'Bump says what plates 1, 2, 3, 4 feel like. Hold up <b>which number to press</b>, one at a time.',
    flies: 'What mimes a fruit. Mime back the fruit <b>next to it</b> in the book.',
  },
  bump: {
    vines: 'Ropes! <b>Follow the pokes</b> to the right one, then grab when told.',
    button: 'One big button. <b>Tap or hold</b>, exactly as you are poked. Let go the moment you are told.',
    idols: 'Four stone tiles. <b>Follow the pokes</b>, then grab.',
    drums: 'Hit the <b>horn</b> on the left so Hush can hear it. Then follow the pokes to a drum.',
    plates: 'Feel plates 1 to 4 and <b>say what each one is</b>. Only you can feel them!',
    flies: 'Little jars in a row. <b>Follow the pokes</b>, then grab.',
  },
};
const TOUCH = { left: 'Left', right: 'Right', up: 'Up', down: 'Down', go: 'Hit it', hold: 'Hold', stop: 'Let go' };
const FRUITS = { red: 'Cherry', yellow: 'Banana', green: 'Pear', blue: 'Berry', white: 'Coco' };

function key(tok, label, cls = '') {
  const b = h(`<button class="key ${cls}" data-tok="${tok}" aria-label="${label}">${icon(tok)}${label}</button>`);
  b.onclick = () => say(tok);
  return b;
}
function say(tok) { audio.wake(); if (state?.phase === 'play' && overlay === null) room.send({ t: 'tok', v: tok }); }
const emotes = () => [key('a:yes', 'Yes'), key('a:no', 'No'), key('a:again', 'Again?'), key('a:panic', 'Aaah!')];
const gap = () => h('<span class="gap"></span>');
const cap = (t) => h(`<span class="cap">${t}</span>`);

function startView() {
  clear(); lastPhase = state.phase; manual = makeManual(state.seed); audio.deafen(role === 'what');
  view = { what: whatView, hush: hushView, bump: bumpView }[role]();
  view.seed = state.seed;
  const hud = h(`<div id="hud"><span class="lvl"></span><span class="strikes">${'<i>X</i>'.repeat(MAX_STRIKES)}</span><span class="sp"></span><span id="clock"></span><span class="sp"></span></div>`);
  if (canTalk()) { const c = h('<span></span>'); c.textContent = room.code; c.title = 'Room code'; hud.append(c, voiceBox()); }
  hud.append(muteBtn(), btn('Leave', 'small alt', () => title()));
  hud.querySelector('.lvl').textContent = `${state.level + 1}. ${state.name}`;
  const hint = h('<div id="hint"></div>');
  stage.append(hud, hint);
  const clock = hud.querySelector('#clock'), marks = [...hud.querySelectorAll('.strikes i')], inner = view.sync;
  let hinted = '';
  if (role !== 'what') { clock.className = 'hid'; clock.textContent = role === 'hush' ? 'Hear it tick' : 'Tick tock'; }
  view.sync = () => {
    marks.forEach((x, i) => x.classList.toggle('on', i < state.strikes));
    if (role === 'what') { const t = Math.ceil(state.time); clock.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; clock.classList.toggle('hot', t <= 20); }
    inner();
    const k = view.about();
    if (k !== hinted) { hinted = k; hint.innerHTML = HINT[role][k]; }
  };
  view.sync(); portal.gameplay(true);
  if (state.phase === 'play') intro();
}

// The panel with the monkey you are watching, plus your own draggable one.
function sidePanel(other) {
  const s = seats[other];
  const el = h(`<div id="side"><div class="pal"><span class="who"></span></div><div class="chips"><em>${CAST[other].name}'s signs show up here</em></div><div class="self"><p>Drag your paws!</p><p>${CAST[other].name} sees this</p></div></div>`);
  const pal = addMonkey(other), me = addMonkey(role, { crop: '0 0 372 400' }), chips = el.querySelector('.chips'), who = el.querySelector('.who');
  el.querySelector('.pal').prepend(pal.el); el.querySelector('.self').append(me.el);
  // Drag either paw; letting go turns the arms into a pose the other monkey can name.
  let side = null, sent = 0;
  const at = (e) => { const r = me.el.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 372, (e.clientY - r.top) / r.height * 400]; };
  me.el.onpointerdown = (e) => { audio.wake(); const [x, y] = at(e); side = x < 186 ? 0 : 2; me.fx = null; me.propG.innerHTML = ''; me.el.setPointerCapture(e.pointerId); me.el.onpointermove(e); };
  me.el.onpointermove = (e) => {
    if (side === null) return;
    const [x, y] = at(e); me.goal[side] = Math.max(-30, Math.min(402, x)); me.goal[side + 1] = Math.max(20, Math.min(370, y));
    if (performance.now() - sent > 60) { sent = performance.now(); room.send({ t: 'arms', a: me.goal.map(Math.round) }); }
  };
  me.el.onpointerup = me.el.onpointercancel = () => { if (side === null) return; side = null; say('p:' + readPose(me.goal)); };
  const sync = () => { const n = seats[other]; who.textContent = `${CAST[other].name}: ${n ? n.name : 'bot'}`; };
  sync();
  return { el, pal, me, sync, chip: (tok, text) => {
    chips.querySelector('em')?.remove();
    const c = h(`<span class="${text ? 'txt' : ''}">${text ? '' : icon(tok)}</span>`); if (text) c.textContent = text;
    chips.append(c); while (chips.children.length > 7) chips.firstChild.remove();
  } };
}
const bubble = (host, text, ms = 2600) => { host.querySelector('.bubble')?.remove(); const b = h('<div class="bubble"></div>'); b.textContent = text; host.append(b); setTimeout(() => b.remove(), ms); };
const setBar = (...els) => { stage.querySelector('#bar')?.remove(); const b = h('<div id="bar"></div>'); b.append(...els); stage.append(b); };

function whatView() {
  const main = h(`<div id="main"><svg viewBox="0 0 ${PW} ${PH}">${crate}<g class="mods"></g><g id="pawg"></g></svg></div>`), side = sidePanel('hush');
  stage.append(main, side.el);
  const G = main.querySelector('.mods'), paw = main.querySelector('#pawg'), sigs = [], cur = { ...state.paw };
  let bar = null, pop = 0, popTok = '', drawn = '';
  G.onclick = (e) => { const g = e.target.closest('[data-mod]'); if (g && !overlay) { audio.wake(); room.send({ t: 'focus', i: +g.dataset.mod }); } };
  const about = () => state.mods[state.focus].type;
  return {
    about, sync() {
      side.sync();
      state.mods.forEach((m, i) => {
        const grab = state.grab?.mi === i ? state.grab.id : null, { heldFor, idle, stripAge, ...vis } = m;
        const sig = JSON.stringify(vis) + (state.focus === i) + grab;
        if (sigs[i] === sig) return;
        sigs[i] = sig;
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = moduleSVG(m, i, state.mods.length, state.focus === i, grab);
        if (G.children[i]) G.replaceChild(g, G.children[i]); else G.append(g);
      });
      const t = about();
      if (bar !== t) {
        bar = t;
        const mid = ['vines', 'button', 'flies'].includes(t) ? COLORS.map((c) => key('c:' + c, FRUITS[c])) : [cap({ idols: 'Drag your paws to copy the statue', drums: 'Only Bump and Hush can hear the horn', plates: 'Only Bump can feel these plates' }[t])];
        setBar(...Object.keys(TOUCH).map((k) => key('t:' + k, TOUCH[k], 'touch')), gap(), ...mid, gap(), ...emotes());
      }
    },
    frame(dt) {
      const f = 1 - Math.exp(-dt * 18); cur.x += (state.paw.x - cur.x) * f; cur.y += (state.paw.y - cur.y) * f; pop = Math.max(0, pop - dt);
      const sig = `${cur.x.toFixed(1)} ${cur.y.toFixed(1)} ${!!state.grab} ${popTok} ${pop > 0}`;
      if (sig === drawn) return;
      drawn = sig;
      paw.innerHTML = `<g transform="translate(${cur.x} ${cur.y + 12})" opacity=".93">${pawSVG(state.grab)}</g>${pop > 0 ? `<g transform="translate(${Math.min(cur.x + 46, 750)} ${Math.max(cur.y - 74, 0)}) scale(.8)">${popTok === '?' ? `<rect x="-10" y="16" width="118" height="62" rx="20" fill="#fff" stroke="${INK}" stroke-width="6"/><path d="M8 48h12M30 48h22M62 48h14M86 48h6" stroke="#9a8fb0" stroke-width="13" stroke-linecap="round"/>` : glyph(popTok)}</g>` : ''}`;
    },
    tok(r, v) {
      if (r === 'hush') { sfx.gesture(); side.pal.act(v); side.chip(v); }
      if (r === 'what') { if (v[0] === 't') { sfx.touch(); popTok = v; pop = 0.8; } else side.me.act(v); }
      if (r === 'bump') { popTok = '?'; pop = 1.3; } // What only sees that Bump is talking
    },
    arms(r, a) { if (r === 'hush') { side.pal.fx = null; side.pal.propG.innerHTML = ''; side.pal.setArms(a); } },
    event() {}, voice(r) { if (r === 'bump' && pop < 0.3) { popTok = '?'; pop = 0.6; } },
    key(e) {
      const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', ' ': 'go', h: 'hold', x: 'stop' }[e.key];
      if (k && !e.repeat) { say('t:' + k); return true; }
    },
  };
}

// ---------- the manual ----------
const VINE_TEXT = {
  none: (r) => `There is no ${icon('c:' + r.c)}`, two: (r) => `Two or more ${icon('c:' + r.c)}`, first: (r) => `The first vine is ${icon('c:' + r.c)}`,
  last: (r) => `The last vine is ${icon('c:' + r.c)}`, ends: () => 'First and last vine match', else: () => 'None of those',
};
const beatHTML = (b) => `<span class="beat">${[...b].map((x) => `<i class="${x === 't' ? 't' : ''}"></i>`).join('')}</span>`;
const PAGE = {
  vines: (m) => ['Count from the left. Stop at the first line that is true and cut that vine.', `<ul class="rules">${m.vines.map((r) => `<li>${VINE_TEXT[r.k](r)}<span class="r">Cut number ${r.cut} ${icon('n:' + r.cut)}</span></li>`).join('')}</ul>`],
  button: (m) => ['Find the fruit on the button.', `<ul class="rules">${COLORS.map((c) => { const a = m.button[c]; return `<li>${icon('c:' + c)}${FRUITS[c]}<span class="r">${a.act === 'tap' ? `${icon('a:tap')}Tap ${a.n} time${a.n > 1 ? 's' : ''}` : `${icon('a:hold')}Hold, let go on ${icon('c:' + a.c)}`}</span></li>`; }).join('')}</ul>`],
  idols: (m) => ['Which way do the statue\'s arms go? Press that tile. Tiles: 1 2 on top, 3 4 below.', `<div class="cells">${POSES.map((p) => `<div><span class="pair">${icon('p:' + p)}<b>${m.idols[p]}</b></span></div>`).join('')}</div>`],
  drums: (m) => ['The horn plays three notes. Big is BOOM, small is tik. Hit that drum.', `<div class="cells">${BEATS.map((b) => `<div>${beatHTML(b)}<b>${m.drums[b]}</b></div>`).join('')}</div>`],
  plates: (m) => ['Press the plates in this order. Skip any that are not on the bomb.<br>Plates are numbered 1 2 on top, 3 4 below.', `<div class="order">${m.plates.map((t, i) => `<div><span>${i + 1}</span>${t.toUpperCase()}</div>`).join('')}</div>`],
  flies: (m) => ['Find the fruit that is blinking. Hit the jar with the other one.', `<ul class="rules">${COLORS.map((c) => `<li>${icon('c:' + c)}${FRUITS[c]} is blinking<span class="r">Hit ${FRUITS[m.flies[c]]} ${icon('c:' + m.flies[c])}</span></li>`).join('')}</ul>`],
};
const BEAT_TEXT = (b) => [...b].map((x) => (x === 'B' ? 'BOOM' : 'tik')).join(' ');

function hushView() {
  const main = h('<div id="main"><div class="book"><div class="tabs"></div><div class="page"></div></div></div>'), side = sidePanel('what');
  stage.append(main, side.el);
  const tabs = main.querySelector('.tabs'), page = main.querySelector('.page'), pal = side.el.querySelector('.pal');
  // Pages show up as levels introduce them.
  const known = TYPES.filter((t) => state.level >= LEVELS.findIndex((l) => l.mods.includes(t)));
  let open = null;
  const show = (t) => {
    open = t; const [sub, body] = PAGE[t](manual);
    page.innerHTML = `<h2>${NAMES[t]}</h2><p class="sub">${sub}</p>${body}`;
    for (const b of tabs.children) { b.classList.toggle('on', b.dataset.t === t); if (b.dataset.t === t) b.classList.remove('ping'); }
    const nums = (n) => Array.from({ length: n }, (_, i) => key('n:' + (i + 1), String(i + 1))), cols = COLORS.map((c) => key('c:' + c, FRUITS[c]));
    const ans = { vines: nums(3), button: [key('a:tap', 'Tap'), key('a:hold', 'Hold'), ...nums(3), ...cols], flies: cols }[t] || nums(4);
    setBar(cap(t === 'button' ? 'Mime:' : 'Mime the answer to What:'), ...ans, gap(), ...emotes());
  };
  for (const t of known) { const b = h(`<button data-t="${t}" aria-label="${NAMES[t]}">${icon('m:' + t)}</button>`); b.onclick = () => { audio.wake(); sfx.ui(); show(t); }; tabs.append(b); }
  const about = () => open;
  show(state.mods[state.focus].type);
  return {
    voice(r) { if (r === 'what') side.pal.talkT = 0.25; },
    about, sync: side.sync, frame() {},
    tok(r, v) {
      if (r === 'what' && v[0] !== 't') {
        sfx.gesture(); side.pal.act(v); side.chip(v);
        // Early on the book opens itself; later it only gives you a nudge.
        if (v[0] === 'm' && v.slice(2) !== open) { if (state.level < 6) show(v.slice(2)); else tabs.querySelector(`[data-t="${v.slice(2)}"]`)?.classList.add('ping'); }
      }
      if (r === 'hush') side.me.act(v);
      if (r === 'bump') { sfx.say(); const t = SAY[v.slice(2)] || v.slice(2).toUpperCase(); bubble(pal, `Bump: ${t}`); side.chip(v, t); }
    },
    arms(r, a) { if (r === 'what') { side.pal.fx = null; side.pal.propG.innerHTML = ''; side.pal.setArms(a); } },
    event(m) { if (m.e === 'horn') { bubble(pal, BEAT_TEXT(m.beat), 5000); side.chip('', [...m.beat].map((x) => (x === 'B' ? 'B' : 't')).join('')); } },
    key(e) { if (/^[1-4]$/.test(e.key) && !e.repeat) { say('n:' + e.key); return true; } },
  };
}

// ---------- the dark ----------
function bumpView() {
  const main = h(`<div id="main"><div class="dark"><svg viewBox="0 0 ${PW} ${PH}"><defs><radialGradient id="g"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="k"><circle id="spot" r="135" fill="url(#g)"/></mask></defs>
    <g mask="url(#k)" class="felt"></g><circle class="ring" fill="none" stroke="#b9a8ff" stroke-width="3" r="0"/><g class="paw"></g></svg><span class="feel" hidden></span></div></div>`);
  const side = h('<div id="side"><div class="poke"><div class="big"></div><h3>Waiting for a poke</h3><p>What will grab your arm to steer you.</p><div class="chips"><em>Pokes show up here</em></div></div></div>');
  stage.append(main, side);
  const dark = main.querySelector('.dark'), felt = main.querySelector('.felt'), spot = main.querySelector('#spot'), paw = main.querySelector('.paw'), ring = main.querySelector('.ring'), label = main.querySelector('.feel');
  const big = side.querySelector('.big'), word = side.querySelector('h3'), note = side.querySelector('p'), chips = side.querySelector('.chips');
  const me = { ...state.paw }; let sent = 0, dirty = false, touching = null, down = false, sig = '', bar = null, ringR = 0, kick = [0, 0], module = state.mods[0].type;
  const move = (x, y) => { me.x = Math.max(0, Math.min(PW, x)); me.y = Math.max(0, Math.min(PH, y)); dirty = true; };
  const flush = () => { if (dirty) { dirty = false; sent = performance.now(); room.send({ t: 'paw', x: Math.round(me.x), y: Math.round(me.y) }); } };
  const press = () => { if (down || overlay) return; audio.wake(); down = true; ringR = 1; flush(); room.send({ t: 'press' }); grab.classList.add('dn'); };
  const release = () => { if (!down) return; down = false; flush(); room.send({ t: 'release' }); grab.classList.remove('dn'); };
  const at = (e) => { const r = dark.getBoundingClientRect(); move((e.clientX - r.left) / r.width * PW, (e.clientY - r.top) / r.height * PH); };
  dark.onpointermove = at;
  // A mouse click grabs. A finger only feels, so touch players grab with the big red button.
  dark.onpointerdown = (e) => { audio.wake(); at(e); if (e.pointerType === 'mouse') { dark.setPointerCapture(e.pointerId); press(); } };
  dark.onpointerup = dark.onpointercancel = (e) => { if (e.pointerType === 'mouse') release(); };
  const grab = h('<button class="key grab">GRAB</button>');
  grab.onpointerdown = (e) => { grab.setPointerCapture(e.pointerId); press(); }; grab.onpointerup = grab.onpointercancel = release; grab.oncontextmenu = (e) => e.preventDefault();
  const words = (list) => list.map(([v, t]) => { const b = h('<button class="key word"></button>'); b.dataset.tok = 's:' + v; b.textContent = t; b.onclick = () => say('s:' + v); return b; });
  const chip = (inner, text) => { chips.querySelector('em')?.remove(); const c = h(`<span class="${text ? 'txt' : ''}">${inner}</span>`); if (text) c.textContent = text; chips.append(c); while (chips.children.length > 7) chips.firstChild.remove(); };
  return {
    about: () => module,
    sync() {
      const s = JSON.stringify(state.mods.map((m) => [m.type, m.cut]));
      if (s !== sig) { sig = s; felt.innerHTML = feelSVG(state.mods); }
      const t = hit(state.mods, me.x, me.y);
      if (t && state.mods[t.mi].type !== module) module = state.mods[t.mi].type;
      const want = module === 'plates' ? 'plates' : 'talk';
      if (bar !== want) {
        bar = want;
        setBar(grab, cap('Say to Hush:'), ...words(want === 'plates' ? TEXTURES.map((x) => [x, x.toUpperCase()]) : Object.entries(SAY)), gap());
      }
    },
    frame(dt) {
      if (dirty && performance.now() - sent > 45) flush();
      const t = hit(state.mods, me.x, me.y), id = t && `${t.mi}:${t.id}`;
      if (id !== touching) { touching = id; if (t) sfx.feel(); }
      label.hidden = !t;
      if (t) {
        const text = state.mods[t.mi].solved ? 'done already' : t.kind === 'plate' ? `Plate ${t.id}: ${t.feel}` : t.feel;
        if (label.textContent !== text) label.textContent = text;
        label.style.left = Math.max(110, Math.min(PW - 110, me.x)) + 'px'; label.style.top = (me.y > 80 ? me.y - 66 : me.y + 70) + 'px';
      }
      kick = kick.map((k) => k * Math.exp(-dt * 9));
      spot.setAttribute('cx', me.x); spot.setAttribute('cy', me.y);
      paw.setAttribute('transform', `translate(${me.x + kick[0]} ${me.y + 12 + kick[1]})`);
      if (paw.dataset.d !== String(down)) { paw.dataset.d = String(down); paw.innerHTML = pawSVG(down); }
      if (ringR) { ringR += dt * 420; ring.setAttribute('cx', me.x); ring.setAttribute('cy', me.y); ring.setAttribute('r', ringR); ring.setAttribute('opacity', Math.max(0, 1 - ringR / 170)); if (ringR > 170) ringR = 0; }
    },
    tok(r, v) {
      if (r === 'what' && v[0] === 't') {
        const k = v.slice(2), d = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[k];
        sfx.touch(); big.innerHTML = icon(v); word.textContent = { go: 'Hit it!', hold: 'Hold it down!', stop: 'Let go!' }[k] || TOUCH[k];
        note.textContent = { go: 'Grab once, quickly.', hold: 'Grab and keep holding.', stop: 'Stop. Release right now.' }[k] || 'Move your paw that way.';
        kick = d ? d.map((x) => x * 46) : [0, 24]; big.style.setProperty('--px', (d ? d[0] : 0) * 60 + 'px'); big.style.setProperty('--py', (d ? d[1] : 0) * 60 + 'px');
        big.classList.remove('go'); void big.offsetWidth; big.classList.add('go'); chip(icon(v));
        try { navigator.vibrate?.(k === 'stop' ? [40, 30, 40] : 35); } catch { /* not allowed */ }
      }
      if (r === 'bump') { sfx.say(); bubble(side, `"${SAY[v.slice(2)] || v.slice(2).toUpperCase()}"`, 1300); }
    },
    arms() {}, event(m) { if (m.e === 'horn') bubble(side, BEAT_TEXT(m.beat), 2600); },
    key(e) {
      const d = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
      if (d) { const t = neighbour(state.mods, me.x, me.y, d); if (t) move(t.x, t.y); return true; }
      if (e.key === ' ') { if (!e.repeat) press(); return true; }
    },
    keyup(e) { if (e.key === ' ') release(); },
    // Losing focus mid-hold must not leave the paw stuck down.
    blur: release,
  };
}

addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'v' && !e.repeat && !e.ctrlKey && !e.metaKey && e.target.tagName !== 'INPUT') toggleMic(); });
addEventListener('keydown', (e) => { if (view && !overlay && !e.ctrlKey && !e.metaKey && view.key?.(e)) e.preventDefault(); });
addEventListener('keyup', (e) => view?.keyup?.(e));
addEventListener('blur', () => view?.blur?.());
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pagehide', () => room?.close());
addEventListener('pointerdown', () => audio.wake(), true);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  for (const m of monkeys) if (m.el.isConnected) m.tick(dt);
  if (view && state) view.frame(dt);
  requestAnimationFrame(frame);
}

title();
requestAnimationFrame(frame);
const asked = cleanCode(new URLSearchParams(location.search).get('room'));
if (asked.length === 5) joinRoom(asked);
portal.initPortal({ onMute: (m) => { audio.forceMute(m); voice.silenceAll(m); }, onNoChat: () => voice.forbid(), onJoin: (c) => joinRoom(cleanCode(c)) }).then((p) => {
  if (p.name) myName = cleanName(p.name);
  if (room) return;
  if (p.room) joinRoom(cleanCode(p.room)); else if (p.instant) makeRoom();
});
window.__mm = { voice, get room() { return room; }, get state() { return state; }, get role() { return role; } };
