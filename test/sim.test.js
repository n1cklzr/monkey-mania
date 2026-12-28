import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, LEVELS, levelDef } from '../js/sim.js';
import { Bots } from '../js/bots.js';
import { makeManual, vineAnswer, plateOrder, allTargets, hit, TYPES, COLORS, POSES, BEATS } from '../js/modules.js';

function play(level, seed) {
  const tokens = [];
  let bots;
  const sim = new Sim(level, seed, (e) => bots?.event(e));
  bots = new Bots({
    sim: () => sim, isBot: () => true, setFocus: (i) => { sim.state.focus = i; },
    send: (r, t) => { tokens.push(r + ' ' + t); bots.on(r, t); },
  });
  for (let i = 0; i < 60 * 1000 && sim.state.phase === 'play'; i++) { sim.tick(1 / 30); bots.tick(1 / 30); }
  return { sim, tokens };
}

test('three bots can defuse every level, on many different bombs', () => {
  for (let level = 0; level < LEVELS.length + 8; level++) {
    let worst = 1, strikes = 0, lost = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const { sim, tokens } = play(level, seed * 7919);
      if (sim.state.phase !== 'won') { lost++; if (lost === 1) console.log('LOST', level, seed, sim.state.why, JSON.stringify(sim.state.mods.filter((m) => !m.solved)), tokens.slice(-14)); }
      strikes += sim.state.strikes; worst = Math.min(worst, sim.state.time / sim.state.total);
    }
    console.log(`L${level + 1} ${levelDef(level, 1).name}: lost ${lost}/40, strikes ${strikes}, least time left ${(worst * 100).toFixed(0)}%`);
    assert.equal(lost, 0);
    assert.equal(strikes, 0);
  }
});

test('manual covers everything a bomb can show', () => {
  for (let s = 0; s < 200; s++) {
    const m = makeManual(s);
    for (const c of COLORS) { assert.ok(m.button[c]); assert.ok(m.flies[c] && m.flies[c] !== c); }
    for (const p of POSES) assert.ok(m.idols[p] >= 1 && m.idols[p] <= 4);
    for (const b of BEATS) assert.ok(m.drums[b] >= 1 && m.drums[b] <= 4);
    const a = vineAnswer(m, ['red', 'red', 'blue']);
    assert.ok(a >= 1 && a <= 3);
    assert.equal(plateOrder(m, m.plates.slice(0, 4).reverse()).join(''), '4321');
  }
});

test('targets stay on the bomb and never overlap each other', () => {
  for (let l = 0; l < 20; l++) {
    const sim = new Sim(l, l + 1), ts = allTargets(sim.state.mods);
    for (const t of ts) {
      assert.ok(t.x - t.w / 2 >= 0 && t.x + t.w / 2 <= 840 && t.y - t.h / 2 >= 0 && t.y + t.h / 2 <= 520, `${t.kind} off the bomb`);
      const h = hit(sim.state.mods, t.x, t.y);
      assert.ok(h.mi === t.mi && h.id === t.id);
    }
    assert.equal(new Set(ts.map((t) => t.mi + ':' + t.id)).size, ts.length);
  }
  assert.equal(TYPES.length, 6);
});

test('three strikes ends it, and wrong plates start the order again', () => {
  const sim = new Sim(4, 5);
  const i = sim.state.mods.findIndex((m) => m.type === 'plates'), m = sim.state.mods[i];
  const order = plateOrder(sim.manual, m.tex);
  const press = (id) => { const t = allTargets(sim.state.mods).find((x) => x.mi === i && x.id === id); sim.movePaw(t.x, t.y); sim.press(); sim.release(); };
  press(order[0]); assert.equal(m.step, 1);
  press(order[3]); assert.equal(m.step, 0); assert.equal(sim.state.strikes, 1);
  press(order[2]); press(order[2]);
  assert.equal(sim.state.phase, 'lost');
});
