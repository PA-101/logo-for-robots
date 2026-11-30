'use strict';
// Compatibility: every program recorded before the power/bumper change must behave exactly
// as it did (design.md section 12). The fixture is never regenerated.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../lang.js');
const { runToEnd } = require('../sim.js');
const { getLevel } = require('../levels.js');
const { coach } = require('../coach.js');
const { fmt } = require('../explain.js');

const golden = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'golden-runs.json'), 'utf8'));

function makeLevel(spec) {
  const level = getLevel(spec.id);
  if (spec.capacity !== undefined) level.capacity = spec.capacity;
  if (spec.mu !== undefined) level.mu = spec.mu;
  return level;
}

// Only the keys that existed when the fixture was recorded are compared; new keys are ignored.
function recordedKeys(state, keys) {
  const out = {};
  for (const k of keys) {
    assert.ok(Object.prototype.hasOwnProperty.call(state, k), 'state key "' + k + '" is missing');
    out[k] = state[k];
  }
  return out;
}

test('the golden fixture covers references, careless programs, random programs and the coach', () => {
  assert.ok(golden.runs.length >= 160, String(golden.runs.length));
  assert.strictEqual(golden.coach.length, 20);
  const types = new Set(golden.runs.flatMap((r) => r.events.map((e) => e.type)));
  for (const t of ['goal', 'collision', 'stall', 'slip', 'battery_flat', 'timeout', 'program_ended']) {
    assert.ok(types.has(t), 'fixture has no ' + t + ' event');
  }
});

test('every recorded program runs exactly as before (state, events and result)', () => {
  for (const [i, run] of golden.runs.entries()) {
    const label = 'run ' + i + ' level ' + JSON.stringify(run.level) + ' ' + JSON.stringify(run.text);
    const p = parse(run.text);
    assert.strictEqual(p.ok, true, label + ' no longer parses');
    const sim = runToEnd(makeLevel(run.level), p.program);
    assert.deepStrictEqual(sim.result, run.result, label + ': result');
    assert.strictEqual(JSON.stringify(sim.events), JSON.stringify(run.events), label + ': events');
    assert.strictEqual(JSON.stringify(recordedKeys(sim.state, Object.keys(run.state))), JSON.stringify(run.state), label + ': state');
  }
});

// Final polish item 1 changed the explanation's units on request (cm and battery percent instead of
// m and C). The fixture is not regenerated. Instead every field except the explanation must still be
// byte-identical, and the explanation must equal the recorded one after exactly this conversion:
//   " after using X C."                    -> " after using P% of the battery." (P from a fresh run of the
//                                             same program, whose X must still equal the recorded X)
//   " using X C of Y C (P% of the battery)." -> " using P% of the battery."
//   " ended D.DD m from the goal"            -> " ended DDD cm from the goal"
function newWording(old, level, text) {
  return old
    .replace(/ after using (\d+\.\d\d) C\./, (m, x) => {
      const sim = runToEnd(level, parse(text).program);
      const used = sim.capacity - sim.state.charge;
      assert.strictEqual(fmt(used, 2), x, 'the recorded charge still matches a fresh run');
      return ' after using ' + fmt(used / sim.capacity * 100, 0) + '% of the battery.';
    })
    .replace(/ using \d+\.\d\d C of \d+\.\d\d C \((\d+)% of the battery\)\./, ' using $1% of the battery.')
    .replace(/ ended (\d+)\.(\d\d) m from the goal/, (m, a, b) => ' ended ' + String(Number(a + b)) + ' cm from the goal');
}
test('the coach gives byte-identical results on the recorded chapter 1 programs', () => {
  for (const [i, c] of golden.coach.entries()) {
    const level = makeLevel(c.level);
    const r = coach(level, c.text);
    const label = 'coach case ' + i + ' ' + JSON.stringify(c.text);
    const { explanation, ...rest } = r;
    const { explanation: oldExp, ...oldRest } = c.result;
    assert.strictEqual(JSON.stringify(rest), JSON.stringify(oldRest), label);
    assert.strictEqual(explanation, newWording(oldExp, makeLevel(c.level), c.text), label);
    assert.ok(!/\d C\b|\d m\b/.test(explanation), label + ': no C or m units left');
  }
});
