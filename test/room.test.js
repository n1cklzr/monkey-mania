import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../js/room.js';

// A public room whose friends are fakes, driven by hand.
function waiting() {
  const r = new Room('Ann', { msg() {}, status() {} }); r.pub = true; r.code = 'pub1'; r.host(null, 'deaf', 0, 'queue'); clearInterval(r.loop);
  const come = (id, role) => { r.conns.set(id, { heard: Date.now(), open: false, close() {}, send() {} }); r.seats[role] = { id, name: id }; };
  return { r, come };
}
test('nobody else around: a quick match never starts by itself', () => {
  const { r } = waiting(); for (let i = 0; i < 600; i++) r.queue(1);
  assert.equal(r.mode, 'queue'); assert.equal(r.startIn, null); assert.equal(r.sim, undefined);
});
test('two players start after a countdown, a third makes it quick, leaving stops it', () => {
  const { r, come } = waiting(); come('bob', 'mute'); r.queue(1); assert.ok(r.startIn > 13);
  r.conns.delete('bob'); r.seats.mute = null; r.queue(1); assert.equal(r.startIn, null);
  come('bob', 'mute'); r.queue(1); come('cat', 'blind'); r.queue(1); assert.ok(r.startIn <= 4);
  for (let i = 0; i < 5; i++) r.mode === 'queue' && r.queue(1); assert.equal(r.mode, 'game'); assert.equal(r.sim.state.phase, 'play'); clearInterval(r.loop);
});
