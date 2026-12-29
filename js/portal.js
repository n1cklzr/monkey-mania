// CrazyGames SDK v3, wrapped so the game runs identically with no SDK at all.
let sdk = null;
const safe = (f) => { try { return f(); } catch { return undefined; } };

export async function initPortal({ onMute, onJoin, onNoChat }) {
  await new Promise((done) => {
    const s = document.createElement('script');
    s.src = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
    s.onload = done; s.onerror = done; setTimeout(done, 3000);
    document.head.append(s);
  });
  const S = window.CrazyGames?.SDK;
  if (!S) return {};
  try {
    await Promise.race([S.init(), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 4000))]);
    if (S.environment === 'disabled') return {};
    sdk = S;
  } catch { return {}; }
  safe(() => { onMute(!!sdk.game.settings.muteAudio); sdk.game.addSettingsChangeListener((x) => onMute(!!x.muteAudio)); });
  safe(() => { if (sdk.game.settings.disableChat) onNoChat(); sdk.game.addSettingsChangeListener((x) => x.disableChat && onNoChat()); });
  safe(() => sdk.game.addJoinRoomListener((p) => p?.room && onJoin(p.room)));
  const user = await Promise.resolve(safe(() => sdk.user.getUser())).catch(() => null);
  return { name: user?.username, room: safe(() => sdk.game.inviteParams?.room), instant: !!safe(() => sdk.game.isInstantMultiplayer) };
}

let playing = false;
export function gameplay(on) {
  if (on === playing) return;
  playing = on;
  safe(() => on ? sdk?.game.gameplayStart() : sdk?.game.gameplayStop());
}
export const happy = () => safe(() => sdk?.game.happytime());
export const progress = (pct) => safe(() => sdk?.game.reportGameCompletedPercentage(pct));
export const room = (code, open) => safe(() => sdk?.game.updateRoom({ roomId: code, isJoinable: open, inviteParams: { room: code } }));
export const leftRoom = () => safe(() => sdk?.game.leftRoom());
export const inviteLink = (code) => safe(() => sdk?.game.inviteLink({ room: code })) || `${location.origin}${location.pathname}?room=${code}`;

// Resolves when the ad is over, or straight away if there isn't one.
export function adBreak(onStart, onEnd) {
  return new Promise((res) => {
    if (!sdk) return res();
    let over = false;
    const done = () => { if (!over) { over = true; onEnd(); res(); } };
    try { sdk.ad.requestAd('midgame', { adStarted: onStart, adFinished: done, adError: done }); } catch { done(); }
  });
}
