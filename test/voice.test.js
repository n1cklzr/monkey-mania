import test from 'node:test';
import assert from 'node:assert/strict';

test('who hears whom', async () => {
  globalThis.window = globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  const { hears } = await import('../js/voice.js');
  const R = ['what', 'hush', 'bump'];
  for (const a of R) for (const b of R) assert.equal(hears(a, b, false, false), 'clear');
  for (const b of ['what', 'bump']) assert.equal(hears('hush', b, true, true), 'none');
  assert.equal(hears('bump', 'what', true, true), 'muffled');
  assert.equal(hears('bump', 'hush', true, true), 'clear');
  for (const b of ['hush', 'bump']) { assert.equal(hears('what', b, true, true), 'clear'); assert.equal(hears('what', b, true, false), 'none'); }
});
