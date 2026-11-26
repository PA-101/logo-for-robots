'use strict';
// UX redesign task 41: challenge starters are fixable by the coach. In its own file because the
// coach searches on long ice levels take tens of seconds, and node --test runs files in parallel.
const test = require('node:test');
const assert = require('node:assert');
const ux = require('../ui.js');
const { parse } = require('../lang.js');
const { runToEnd } = require('../sim.js');
const levels = require('../levels.js');
const gen = require('../gen.js');

const coachMod = require('../coach.js');
function starterCase(level, layouts) {
  const s = ux.starterProgram(level);
  const lines = s.split('\n');
  assert.strictEqual(lines[0], '; starter: has a small bug');
  const v = ux.objectiveView(level);
  assert.strictEqual(lines[1], '; ' + v.title);
  assert.strictEqual(lines[2], '; Goal: ' + v.objective);
  // The code is the reference with exactly one number made smaller.
  const code = lines.slice(3).filter((l) => l.trim()).join('\n');
  const a = level.reference.split(/(\d+(?:\.\d+)?)/), b = code.split(/(\d+(?:\.\d+)?)/);
  assert.strictEqual(a.length, b.length, 'same shape as the reference');
  const diffs = a.map((x, i) => [x, b[i]]).filter(([x, y]) => x !== y);
  assert.strictEqual(diffs.length, 1, 'one number changed: ' + code);
  assert.ok(Number(diffs[0][1]) < Number(diffs[0][0]) && Number(diffs[0][1]) >= 1, 'reduced: ' + diffs[0]);
  const p = parse(s);
  assert.ok(p.ok, 'parses');
  const results = layouts.map((l) => runToEnd(l, p.program).result.status);
  assert.ok(results.includes('fail'), 'the first Run fails: ' + results);
  const fix = coachMod.coach(layouts.length > 1 ? layouts : layouts[0], s);
  assert.ok(fix.found, 'the coach fixes it: ' + fix.explanation);
  const fixed = parse(fix.program).program;
  assert.ok(layouts.every((l) => runToEnd(l, fixed).result.status === 'pass'), 'the fix passes every layout');
  return diffs[0];
}

test('challenge seeds: the starter parses, fails and is fixable (sample plus the two goal-before-last seeds)', () => {
  for (const seed of [1, 15, 30, 45, 60, 75, 90, 91, 105, 107, 120, 132, 135, 150]) {
    const d = gen.generate(seed);
    const level = Object.assign(levels.buildLevel(d), { seed, chapter: 'challenge' });
    starterCase(level, [level]);
  }
});

