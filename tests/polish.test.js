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
