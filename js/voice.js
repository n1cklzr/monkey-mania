// Voice chat for friends' rooms: a direct audio call between each pair of players.
//
// The monkeys' limits are applied by whoever is speaking: each listener gets their own feed, which is
// the real mic, a muffled copy, or silence. What can't un-muffle Bump, because clear audio never arrives.
import { context } from './audio.js';

export const hears = (from, to, playing, whatTalks) => {
  if (!playing) return 'clear';                       // between bombs everybody can shout at each other
  if (from === 'hush') return 'none';
  if (to === 'what') return 'muffled';
  return from === 'what' && !whatTalks ? 'none' : 'clear';
};

export class Voice {
  constructor(onChange) {
    this.onChange = onChange; this.calls = new Map(); this.muted = new Set(); this.on = false; this.busy = false;
    this.allowed = true; this.silenced = false; this.peer = null; this.rule = null;
    this.timer = setInterval(() => this.poll(), 100);
    // Browsers may hold back sound until the first tap, e.g. for someone arriving by link.
    addEventListener('pointerdown', () => { for (const c of this.calls.values()) if (c.audio?.paused) c.audio.play().catch(() => {}); }, true);
  }

  // Called with every snapshot. others: [{ id, role }] using real peer ids.
  sync({ peer, me, others, playing, whatTalks }) {
    if (peer !== this.peer) {
      this.hangUp(); this.peer = peer;
      peer?.on('call', (call) => this.answer(peer, call));
    }
    this.others = others; this.rule = { me, playing, whatTalks };
    if (!peer || !this.allowed) return;
    for (const id of this.calls.keys()) if (!others.some((o) => o.id === id)) this.drop(id);
    const now = Date.now();
    for (const o of others) {
      const c = this.calls.get(o.id);
      if (c && !c.audio && now - c.since > 9000) this.drop(o.id); // never connected: try again
      // Exactly one side of each pair does the calling.
      if (!this.calls.has(o.id) && peer.id < o.id && peer.open) this.track(o.id, peer.call(o.id, this.silence()));
    }
    this.route();
  }

  answer(peer, call) {
    // Only people seated in this room get through.
    if (peer !== this.peer || !this.allowed || !this.others?.some((o) => o.id === call.peer)) return call.close();
    this.drop(call.peer); call.answer(this.silence()); this.track(call.peer, call);
  }

  track(id, call) {
    if (!call) return;
    const c = { call, since: Date.now(), feed: 'none', level: 0, audio: null };
    this.calls.set(id, c);
    call.on('stream', (s) => {
      if (c.audio) return;
      c.audio = new Audio(); c.audio.srcObject = s; c.audio.muted = this.silenced || this.muted.has(id);
      c.audio.play().catch(() => {}); this.route(); this.onChange();
    });
    const gone = () => { if (this.calls.get(id) === c) this.drop(id); };
    call.on('close', gone); call.on('error', gone);
  }

  drop(id) {
    const c = this.calls.get(id);
    if (!c) return;
    this.calls.delete(id); if (c.audio) { c.audio.pause(); c.audio.srcObject = null; } c.call.close(); this.onChange();
  }
  hangUp() { for (const id of [...this.calls.keys()]) this.drop(id); }

  // A call needs a track from the start, so it opens with silence and the mic is swapped in later.
  silence() { return (this.quiet ||= context().createMediaStreamDestination().stream); }

  async setMic(on) {
    if (this.busy || on === this.on) return '';
    if (!on) { this.on = false; this.stopMic(); this.route(); this.onChange(); return ''; }
    if (!navigator.mediaDevices?.getUserMedia) return 'This page is not allowed to use a microphone.';
    this.busy = true;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      if (!this.peer || !this.allowed) { s.getTracks().forEach((t) => t.stop()); return ''; }
      const ctx = context(), src = ctx.createMediaStreamSource(s);
      ctx.resume().catch(() => {});
      // Two steep low-pass filters: you can tell someone is yelling, not what they are yelling.
      const a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter(), g = ctx.createGain(), out = ctx.createMediaStreamDestination(), meter = ctx.createAnalyser();
      a.type = b.type = 'lowpass'; a.frequency.value = b.frequency.value = 190; g.gain.value = 1.6; meter.fftSize = 512;
      src.connect(a).connect(b).connect(g).connect(out); src.connect(meter);
      this.mic = { s, src, meter, clear: s.getAudioTracks()[0], muffled: out.stream.getAudioTracks()[0], buf: new Float32Array(512) };
      this.mic.clear.onended = () => this.setMic(false);
      this.on = true; this.route();
      return '';
    } catch (e) {
      return e.name === 'NotFoundError' ? 'No microphone found.' : e.name === 'NotAllowedError' ? 'Microphone blocked. Allow it in your browser\'s address bar.' : 'Could not start the microphone.';
    } finally { this.busy = false; this.onChange(); }
  }
  stopMic() { if (!this.mic) return; this.mic.clear.onended = null; this.mic.s.getTracks().forEach((t) => t.stop()); this.mic.src.disconnect(); this.mic = null; }

  // Point each listener at the feed they are entitled to right now.
  route() {
    if (!this.rule) return;
    for (const o of this.others) {
      const c = this.calls.get(o.id), snd = c?.call.peerConnection?.getSenders().find((x) => x.track?.kind === 'audio' || x === c.sender);
      if (!snd) continue;
      c.sender = snd;
      const want = this.mic ? hears(this.rule.me, o.role, this.rule.playing, this.rule.whatTalks) : 'none';
      const track = want === 'clear' ? this.mic.clear : want === 'muffled' ? this.mic.muffled : this.silence().getAudioTracks()[0];
      if (snd.track !== track) snd.replaceTrack(track).catch(() => {});
      c.feed = want;
    }
  }

  // Can anybody hear me at the moment? Used for the mic button.
  heard() { return !!this.rule && this.others.some((o) => hears(this.rule.me, o.role, this.rule.playing, this.rule.whatTalks) !== 'none'); }

  poll() {
    for (const c of this.calls.values()) {
      const r = c.call.peerConnection?.getReceivers().find((x) => x.track?.kind === 'audio');
      const s = r?.getSynchronizationSources?.()[0];
      c.level = s && performance.timeOrigin + performance.now() - s.timestamp < 1000 || s && performance.now() - s.timestamp < 1000 ? s.audioLevel || 0 : 0;
    }
    this.level = 0;
    if (this.mic) { this.mic.meter.getFloatTimeDomainData(this.mic.buf); this.level = Math.sqrt(this.mic.buf.reduce((a, x) => a + x * x, 0) / 512); }
  }
  talking(id) { return (this.calls.get(id)?.level || 0) > 0.012; }

  mutePerson(id, on) { if (on) this.muted.add(id); else this.muted.delete(id); this.volumes(); }
  silenceAll(on) { this.silenced = on; this.volumes(); }
  volumes() { for (const [id, c] of this.calls) if (c.audio) c.audio.muted = this.silenced || this.muted.has(id); this.onChange(); }
  forbid() { this.allowed = false; this.leave(); }
  leave() { this.on = false; this.stopMic(); this.hangUp(); this.peer = null; this.rule = null; this.others = []; this.muted.clear(); this.onChange(); }
}
