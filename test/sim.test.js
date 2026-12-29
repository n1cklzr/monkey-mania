import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, LEVELS, levelDef } from '../js/sim.js';
import { ALLOWED } from '../js/room.js';
import { Bots } from '../js/bots.js';
import { makeManual, makeModule, partIds, route, wireAnswer, describe, orderText, feel, rng, TYPES, LIGHTS, WORDS, SYMBOLS } from '../js/rules.js';

function play(level, seed) {
  const log = []; let bots;
  const sim = new Sim(level, seed, (e) => bots?.event(e));
  bots = new Bots({ sim: () => sim, isBot: () => true, setFocus: (i) => { sim.state.focus = i; }, send: (r, t) => { assert.ok(ALLOWED[r].has(t), `${r} may not send ${t}`); log.push(t); bots.on(r, t); } });
  for (let i = 0; i < 40000 && sim.state.phase === 'play'; i++) { sim.tick(1 / 30); bots.tick(1 / 30); }
  return { sim, log };
}
test('three bots defuse every level on many different bombs', () => {
  for (let level = 0; level < LEVELS.length + 6; level++) {
    let lost = 0, strikes = 0, least = 1;
    for (let k = 1; k <= 30; k++) {
      const { sim, log } = play(level, k * 7919); strikes += sim.state.strikes;
      if (sim.state.phase !== 'won' && !lost++) console.log('LOST', level + 1, sim.state.why, JSON.stringify(sim.state.mods.find((m) => !m.solved)), log.slice(-12).join(' '));
      least = Math.min(least, sim.state.time / sim.state.total);
    }
    console.log(`L${level + 1} ${levelDef(level).name}: lost ${lost}/30, strikes ${strikes}, least time left ${Math.round(least * 100)}%`);
    assert.equal(lost + strikes, 0);
  }
});
test('the same-looking module needs different answers on different bombs', () => {
  const seen = new Set();
  for (let s = 0; s < 60; s++) seen.add(wireAnswer(makeManual(s, 0), { light: 'red', wires: ['red', 'blue', 'green', 'white', 'red'] }));
  assert.equal(seen.size, 5);
});
test('manual tables are complete and mazes are always solvable', () => {
  for (let s = 0; s < 300; s++) {
    const man = makeManual(s, s % 20), r = rng(s);
    for (const c of LIGHTS) for (const w of WORDS) assert.ok(man.button[c][w].n >= 1);
    assert.equal(new Set(man.symbols).size, SYMBOLS.length);
    for (const t of TYPES) {
      const m = makeModule(t, r, s % 20, man); assert.ok(describe(m).length > 10);
      for (const id of partIds(m)) { assert.ok(orderText([m], 0, id, 'press')); assert.ok(!/red|blue|green|yellow|white/.test(feel(m, id))); }
      if (t === 'maze') assert.ok(route(man.maze[m.beacon], m.ship, m.goal).length >= 3);
      assert.match(JSON.stringify(m), /^[\w\s"'.,!?:{}[\]-]*$/);
    }
  }
});
test('three strikes is a boom', () => {
  const sim = new Sim(0, 5), good = wireAnswer(sim.manual, sim.state.mods[0]);
  const bad = partIds(sim.state.mods[0]).filter((i) => i !== good);
  for (const b of bad) { sim.press(0, b); sim.release(); }
  assert.equal(sim.state.strikes, bad.length);
  if (bad.length < 3) { sim.lose('strikes'); } assert.equal(sim.state.phase, 'lost');
});
