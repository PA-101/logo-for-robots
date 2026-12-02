'use strict';
// Evidence that the golden-run fixture is sensitive (final GUI run, Part 2): replaying a recorded case
// with a change of 0.0001 makes the compatibility comparison fail. sim.js is not edited: the battery
// capacity is a level field, and the cruise duty is read from the exported constants object C on every
// step, so the test changes it and puts it back.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../lang.js');
const sim = require('../sim.js');
const { getLevel } = require('../levels.js');
const golden = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'golden-runs.json'), 'utf8'));

function makeLevel(spec) {
  const level = getLevel(spec.id);
  if (spec.capacity !== undefined) level.capacity = spec.capacity;
  if (spec.mu !== undefined) level.mu = spec.mu;
  return level;
}
// The same comparison as tests/compat.test.js: result, events, and the recorded state keys, as JSON.
function matchesFixture(run, level) {
  const out = sim.runToEnd(level, parse(run.text).program);
  const state = {};
  for (const k of Object.keys(run.state)) state[k] = out.state[k];
  return {
    result: JSON.stringify(out.result) === JSON.stringify(run.result),
    events: JSON.stringify(out.events) === JSON.stringify(run.events),
    state: JSON.stringify(state) === JSON.stringify(run.state)
  };
}
// The first recorded run that reaches the goal: a full drive, with turns, that uses the battery.
const CASE = golden.runs.find((r) => r.result.status === 'pass' && /right|left/.test(r.text));

test('the chosen golden case replays exactly as recorded (the control)', () => {
  assert.ok(CASE, 'the fixture has a passing run with a turn');
  assert.deepStrictEqual(matchesFixture(CASE, makeLevel(CASE.level)), { result: true, events: true, state: true });
});

test('battery capacity changed by 0.0001 C: the replay no longer matches the fixture', () => {
  const level = makeLevel(CASE.level);
  const before = level.capacity;
  level.capacity = before + 0.0001;
  const m = matchesFixture(CASE, level);
  assert.ok(!(m.result && m.events && m.state), 'a 0.0001 C change must be caught: ' + JSON.stringify(m));
});

test('cruise duty changed by 0.0001 (via the exported constants, sim.js unchanged): the replay no longer matches', () => {
  const C = sim.C;
  const before = C.CRUISE_DUTY;
  assert.strictEqual(typeof before, 'number');
  try {
    C.CRUISE_DUTY = before + 0.0001;
    const m = matchesFixture(CASE, makeLevel(CASE.level));
    assert.ok(!(m.result && m.events && m.state), 'a 0.0001 duty change must be caught: ' + JSON.stringify(m));
  } finally {
    C.CRUISE_DUTY = before;
  }
  assert.deepStrictEqual(matchesFixture(CASE, makeLevel(CASE.level)), { result: true, events: true, state: true }, 'restored: matches again');
});
