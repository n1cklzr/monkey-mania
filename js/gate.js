// The lock screen. The game is only loaded after the admin password has been typed once on this device.
// This keeps visitors out; it can't hide the code, because the site and its repository are public.
import { LOCKED, SALT, ROUNDS, HASH } from './lock.js';

const KEY = 'monkey-mania-unlocked', load = document.querySelector('#load');
const bytes = (h) => Uint8Array.from(h.match(/../g), (x) => parseInt(x, 16));
const start = () => import('./main.js').catch((e) => { console.error(e); const p = load?.querySelector('p'); if (p && load.isConnected && p.textContent.startsWith('Peeling')) p.textContent = 'Could not load the game. Refresh to try again.'; });
const known = () => { try { return localStorage.getItem(KEY) === HASH; } catch { return false; } };

async function right(pw) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(SALT), iterations: ROUNDS }, k, 256);
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('') === HASH;
}

function ask() {
  let w = 0; const size = () => { if (innerWidth !== w) { w = innerWidth; document.documentElement.style.fontSize = Math.min(w / 80, innerHeight / 45) + 'px'; } }; // a phone keyboard only changes the height
  size(); addEventListener('resize', size); load.hidden = true;
  const g = document.createElement('div'); g.id = 'gate';
  g.innerHTML = `<form class="panel"><img src="icons/icon-192.png" alt=""><h2>Monkey Mania is locked</h2><label for="pw">Admin password</label><input class="field" id="pw" type="password" autocomplete="current-password" required><p class="err" role="alert"></p><button class="btn green">Unlock</button></form>`;
  document.querySelector('#app').append(g);
  const form = g.firstChild, input = form.querySelector('input'), err = form.querySelector('.err'), btn = form.querySelector('button'); input.focus();
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (btn.disabled) return;
    btn.disabled = true; btn.textContent = 'Checking...'; err.textContent = ''; let ok = false, bad = 'Wrong password.';
    try { ok = await right(input.value.trim()); } catch { bad = 'This browser can\'t check the password. Open the https:// address.'; }
    if (ok) { try { localStorage.setItem(KEY, HASH); } catch { /* it will ask again next time */ } removeEventListener('resize', size); input.blur(); g.remove(); load.hidden = false; start(); return; }
    btn.disabled = false; btn.textContent = 'Unlock'; err.textContent = bad; form.classList.remove('nope'); void form.offsetWidth; form.classList.add('nope'); input.select();
  });
}
if (!LOCKED || known()) start(); else ask();
