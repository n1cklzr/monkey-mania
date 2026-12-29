// Settings and progress, kept in this browser only.
const KEY = 'monkey-mania-3d';
export const save = {
  name: 'Monkey' + Math.floor(100 + Math.random() * 900), seat: 'deaf', level: 0, open: 0, best: {}, seen: {}, secrets: [], wins: 0, booms: 0,
  master: 80, music: 55, sfx: 90, voice: 100, quality: 'auto', calm: false, cheeky: true, words: false,
};
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* storage can be blocked inside an iframe */ }
export function keep() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* fine, it just won't be remembered */ } }
