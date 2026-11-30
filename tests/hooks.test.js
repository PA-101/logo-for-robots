'use strict';
// Task 38: both Kiro hook files are valid and the level hook matches the right files.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const DIR = path.join(__dirname, '..', '.kiro', 'hooks');
const load = (name) => JSON.parse(fs.readFileSync(path.join(DIR, name), 'utf8'));
// The fast subset: parser, physics, telemetry, explanations, UI helpers, level maps, structure
// checks, export, the coach's unit tests and the golden compatibility runs. Left out (they take
// most of the time): the 150-seed generator, objective and starter tests (gen.*, objectives,
// ux2, starters-coach), the coach property and power searches, MCP and level tuning.
const FAST = ['lang', 'lang.property', 'lang.bumper', 'sim', 'sim.property', 'sim.bumper', 'tuning', 'telemetry',
  'explain', 'ui', 'levels', 'levels.chapters', 'smoke', 'nodom', 'paths', 'hooks', 'export', 'coach', 'compat']
  .map((n) => 'tests/' + n + '.test.js');

test('both hook files parse and have the required fields', () => {
  for (const name of ['run-tests-on-save.json', 'run-level-tests-on-save.json']) {
    const h = load(name);
    assert.strictEqual(h.version, 'v1', name);
    assert.ok(Array.isArray(h.hooks) && h.hooks.length === 1, name);
    const hook = h.hooks[0];
    assert.strictEqual(typeof hook.name, 'string');
    assert.strictEqual(hook.trigger, 'PostFileSave');
    assert.strictEqual(hook.action.type, 'command');
    assert.ok(/^node --test /.test(hook.action.command));
    assert.strictEqual(hook.enabled, true);
    assert.doesNotThrow(() => new RegExp(hook.matcher));
  }
  // Final polish item 8: the save hook runs a fast subset (was the whole suite, about 45 s); the full
  // suite is for commits and the e2e scripts. The exact list is pinned here and documented in the README.
  assert.deepStrictEqual(load('run-tests-on-save.json'), {
    version: 'v1',
    hooks: [{ name: 'Run fast tests on save', trigger: 'PostFileSave', action: { type: 'command', command: 'node --test ' + FAST.join(' ') }, matcher: '\\.js$', enabled: true }]
  }, 'the save hook runs exactly the fast subset');
});



test('the fast subset exists, includes the physics, parser and UI helper tests, and leaves out the slow files', () => {
  for (const f of FAST) assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
  for (const must of ['tests/lang.test.js', 'tests/sim.test.js', 'tests/ui.test.js', 'tests/compat.test.js']) assert.ok(FAST.includes(must), must);
  for (const slow of ['tests/starters-coach.test.js', 'tests/ux2.test.js', 'tests/gen.property.test.js', 'tests/objectives.test.js']) {
    assert.ok(!FAST.includes(slow), slow + ' stays out of the save hook');
  }
  const all = fs.readdirSync(__dirname).filter((n) => n.endsWith('.test.js'));
  assert.ok(FAST.length < all.length, 'a real subset');
  const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
  for (const f of FAST) assert.ok(readme.includes(f.replace('tests/', '')), 'README documents ' + f);
});

test('the level hook matches levels.js and gen.js, not other files', () => {
  const re = new RegExp(load('run-level-tests-on-save.json').hooks[0].matcher);
  for (const yes of ['levels.js', 'gen.js', 'C:\\proj\\levels.js', '/home/u/proj/gen.js']) assert.ok(re.test(yes), yes);
  for (const no of ['sim.js', 'mylevels.js', 'gen.json', 'tests/gen.test.js', 'levels.js.bak', 'oxygen.js']) assert.ok(!re.test(no), no);
});

test('every test file the level hook runs exists', () => {
  const cmd = load('run-level-tests-on-save.json').hooks[0].action.command;
  const files = cmd.split(/\s+/).filter((p) => p.startsWith('tests/'));
  assert.ok(files.length >= 4);
  for (const f of files) assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
});
