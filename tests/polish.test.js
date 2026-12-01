'use strict';
// Final polish run: pure helpers for the Part B enhancements.
const test = require('node:test');
const assert = require('node:assert');
const ux = require('../ui.js');
const levels = require('../levels.js');
const gen = require('../gen.js');
const ch = (seed) => Object.assign(levels.buildLevel(gen.generate(seed)), { seed, chapter: 'challenge' });

test('B2 nextLevelKey: levels 1 to 9 in order, then Challenge 1, then the next seed; none after 150', () => {
  for (let id = 1; id <= 8; id++) assert.deepStrictEqual(ux.nextLevelKey(levels.getLevel(id)), { kind: 'level', id: id + 1 });
  assert.deepStrictEqual(ux.nextLevelKey(levels.getLevel(9)), { kind: 'challenge', seed: 1 });
  assert.deepStrictEqual(ux.nextLevelKey(ch(1)), { kind: 'challenge', seed: 2 });
  assert.deepStrictEqual(ux.nextLevelKey(ch(149)), { kind: 'challenge', seed: 150 });
  assert.strictEqual(ux.nextLevelKey(ch(150)), null, 'the last level has no next level');
  assert.strictEqual(ux.nextLevelKey(null), null);
  // Every layout of a bumper level has the same next level as the level.
  for (const l of levels.getLayouts(7)) assert.deepStrictEqual(ux.nextLevelKey(l), { kind: 'level', id: 8 });
});

test('B2 nextLevelLabel names the next level', () => {
  assert.strictEqual(ux.nextLevelLabel({ kind: 'level', id: 2 }), 'Next level: Level 2: ' + levels.getLevel(2).name);
  assert.strictEqual(ux.nextLevelLabel({ kind: 'challenge', seed: 1 }), 'Next level: Challenge 1');
  assert.strictEqual(ux.nextLevelLabel(null), '');
});

test('B3 progress marks: stored as a list of level keys, corrupt or hostile values are ignored', () => {
  const mem = {};
  const fake = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
  const st = ux.createStore(() => fake);
  assert.deepStrictEqual(st.getPassed(), []);
  assert.strictEqual(st.addPassed('1'), true);
  assert.strictEqual(st.addPassed('c75'), true);
  assert.strictEqual(st.addPassed('1'), true, 'adding twice is fine');
  assert.deepStrictEqual(st.getPassed(), ['1', 'c75']);
  assert.strictEqual(mem['lfr.passed'], '["1","c75"]');
  for (const bad of ['{not json', '"1"', '{"a":1}', 'null', 'x'.repeat(5000)]) {
    mem['lfr.passed'] = bad;
    assert.deepStrictEqual(st.getPassed(), [], JSON.stringify(bad).slice(0, 30));
  }
  mem['lfr.passed'] = JSON.stringify(['9', 'c150', 'c151', '0', 'c0', 5, null, '9', '<img>']);
  assert.deepStrictEqual(st.getPassed(), ['9', 'c150'], 'only well-formed keys, once each');
  // Storage that throws on every access: no marks, no throw, adding reports failure.
  const broken = ux.createStore(() => { throw new Error('blocked'); });
  assert.deepStrictEqual(broken.getPassed(), []);
  assert.strictEqual(broken.addPassed('1'), false);
  const throwing = ux.createStore(() => ({ getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('full'); } }));
  assert.deepStrictEqual(throwing.getPassed(), []);
  assert.strictEqual(throwing.addPassed('2'), false);
  // Watch demo's read-only store reads marks but never writes them.
  mem['lfr.passed'] = '["3"]';
  const ro = ux.readOnlyStore(st);
  assert.deepStrictEqual(ro.getPassed(), ['3']);
  assert.strictEqual(ro.addPassed('4'), false);
  assert.strictEqual(mem['lfr.passed'], '["3"]');
});

test('B3 progressLabel adds a visible text mark, not colour alone', () => {
  assert.strictEqual(ux.progressLabel('1. First Steps', true), '1. First Steps \u2713 passed');
  assert.strictEqual(ux.progressLabel('1. First Steps', false), '1. First Steps');
});
