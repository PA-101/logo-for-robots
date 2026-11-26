'use strict';
// UX redesign (R15): pure helpers.
const test = require('node:test');
const assert = require('node:assert');
const ux = require('../ui.js');
const { parse } = require('../lang.js');
const { createSim, runToEnd, C } = require('../sim.js');
const levels = require('../levels.js');
const gen = require('../gen.js');

// ---- task 39: status line ----------------------------------------------------------

test('statusStrip: one line with time, one state word and slips so far', () => {
  const s = ux.statusStrip({ t: 4.25 }, [], null, 'ready');
  assert.deepStrictEqual(s, { word: 'READY', slips: 0, text: 't 4.3 s  |  READY  |  slips so far: 0' });
  assert.strictEqual(ux.statusStrip({ t: 1 }, [], null, 'running').word, 'RUNNING');
  assert.strictEqual(ux.statusStrip({ t: 1, slipL: true }, [{ type: 'slip' }], null, 'running').word, 'SLIPPING');
  assert.strictEqual(ux.statusStrip({ t: 1, stallTime: 0.6, slipR: true }, [], null, 'running', C.STALL_TIME).word, 'STALLED', 'stall wins over slip');
  const end = (reason, status, evs) => ux.statusStrip({ t: 9 }, evs || [], { status: status || 'fail', reason }, 'ended').word;
  assert.strictEqual(end('goal', 'pass'), 'GOAL');
  assert.strictEqual(end('battery_flat'), 'OUT OF BATTERY');
  assert.strictEqual(end('timeout'), 'TIMEOUT');
  assert.strictEqual(end('program_ended', 'fail', [{ type: 'stall' }]), 'STALLED');
  assert.strictEqual(end('program_ended'), 'STOPPED');
  assert.doesNotThrow(() => ux.statusStrip(null, null, null, 'ended'));
});

test('statusStrip counts slip events so far, so a slippy run never reads "no slip" at the end', () => {
  // Level 3's reference slips on the slick corner (6 slip events), then reaches the goal.
  const level = levels.getLevel(3);
  const sim = createSim(level, parse(level.reference).program);
  let maxSeen = 0, sawSlipping = false;
  while (sim.result.status === 'running') {
    sim.step();
    const s = ux.statusStrip(sim.state, sim.events, sim.result, 'running', C.STALL_TIME);
    assert.ok(s.slips >= maxSeen, 'the count never goes down');
    maxSeen = s.slips;
    if (s.word === 'SLIPPING') sawSlipping = true;
  }
  const done = ux.statusStrip(sim.state, sim.events, sim.result, 'ended');
  assert.strictEqual(done.slips, sim.events.filter((e) => e.type === 'slip').length);
  assert.ok(done.slips >= 1 && sawSlipping);
  assert.ok(done.text.endsWith('|  GOAL  |  slips so far: ' + done.slips), done.text);
});

test('statusStrip on real failures names the ending', () => {
  const words = [[1, 'forward 400'], [1, 'wait 30'], [1, 'forward 50']].map(([id, text]) => {
    const sim = runToEnd(levels.getLevel(id), parse(text).program);
    return ux.statusStrip(sim.state, sim.events, sim.result, 'ended').word;
  });
  assert.deepStrictEqual(words, ['OUT OF BATTERY', 'TIMEOUT', 'STOPPED']);
});

// ---- task 40: level text matches the level ---------------------------------------

// Independent of gen.js: walk the map from S to G and read cells, patches and turns off it.
function walkMap(map) {
  let s = null;
  map.forEach((row, y) => { const x = row.indexOf('S'); if (x >= 0) s = [x, y]; });
  const cells = [s], seen = new Set([s.join(',')]);
  for (;;) {
    const [x, y] = cells[cells.length - 1];
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy])
      .find(([nx, ny]) => map[ny] && map[ny][nx] && map[ny][nx] !== '#' && !seen.has(nx + ',' + ny));
    if (!next) break;
    seen.add(next.join(','));
    cells.push(next);
  }
  const chars = cells.map(([x, y]) => map[y][x]);
  let patches = 0, turns = 0;
  chars.forEach((c, i) => { if (c === 'o' && chars[i - 1] !== 'o') patches++; });
  for (let i = 2; i < cells.length; i++) {
    const a = [cells[i - 1][0] - cells[i - 2][0], cells[i - 1][1] - cells[i - 2][1]];
    const b = [cells[i][0] - cells[i - 1][0], cells[i][1] - cells[i - 1][1]];
    if (a[0] !== b[0] || a[1] !== b[1]) turns++;
  }
  const open = map.join('').replace(/#/g, '').length;
  return { last: chars[chars.length - 1], patches, turns, metres: (cells.length - 1) * 0.5, open, steps: cells.length };
}
const numbers = (s) => (s.match(/\d+(?:\.\d+)?/g) || []).map(Number);

test('all 150 seeds: turns, icy/slick patches and path length in the text equal the map and reference', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const d = gen.generate(seed);
    const label = 'seed ' + seed;
    const w = walkMap(d.map);
    assert.strictEqual(w.last, 'G', label + ': the walk ends at the goal');
    assert.strictEqual(w.steps, w.open, label + ': the path is one simple corridor');
    const refTurns = (d.reference.match(/^(left|right) 90$/gm) || []).length;
    const refMetres = (d.reference.match(/^forward \d+$/gm) || []).reduce((a, l) => a + Number(l.split(' ')[1]) / 100, 0);
    assert.strictEqual(w.turns, refTurns, label + ': map turns equal reference turns');
    assert.strictEqual(w.metres, refMetres, label + ': map length equals reference length');
    // Title: "Challenge N: T turn(s)[, P slick/icy patch(es)]"
    const nums = numbers(d.title.replace(/^Challenge \d+: /, ''));
    assert.strictEqual(nums[0], w.turns, label + ': title turns: ' + d.title);
    const ice = d.slickMu < 0.2;
    if (w.patches) {
      assert.strictEqual(nums[1], w.patches, label + ': title patches: ' + d.title);
      assert.ok(d.title.includes(ice ? 'icy patch' : 'slick patch'), label + ': ' + d.title);
    } else {
      assert.strictEqual(nums.length, 1, label + ': no patch count without slick cells: ' + d.title);
      assert.ok(!/patch/.test(d.title + d.hint), label);
    }
    assert.deepStrictEqual(numbers(d.objective), [w.metres], label + ': objective length: ' + d.objective);
    if (w.turns > 0) {
      assert.ok(/winding path/.test(d.objective) && !/corridor/.test(d.objective), label + ': ' + d.objective);
    } else {
      assert.ok(/straight .* corridor/.test(d.objective), label + ': ' + d.objective);
    }
    assert.deepStrictEqual(d.facts, Object.assign({}, d.facts, {
      turns: w.turns, metres: w.metres, icePatches: ice ? w.patches : 0, slickPatches: ice ? 0 : w.patches
    }), label + ': facts');
  }
});

test('an icy patch is one contiguous stretch: adjacent icy segments count once (seed 58)', () => {
  const d = gen.generate(58);
  assert.strictEqual(walkMap(d.map).patches, 1);
  assert.ok(/1 (icy|slick) patch\b/.test(d.title), d.title);
});

test('floorLegend: the legend names the floor the arena draws', () => {
  assert.strictEqual(ux.floorLegend(levels.getLevel(1)), null, 'level 1 has no slick floor');
  assert.strictEqual(ux.floorLegend(levels.getLevel(3)), 'slick floor');
  assert.strictEqual(ux.floorLegend(levels.getLevel(4)), 'ice');
  assert.strictEqual(ux.floorLegend(null), null);
  for (const seed of [1, 58, 97, 150]) {
    const lvl = levels.buildLevel(gen.generate(seed));
    const want = lvl.slick.length === 0 ? null : lvl.slickMu < 0.2 ? 'ice' : 'slick floor';
    assert.strictEqual(ux.floorLegend(lvl), want, 'seed ' + seed);
  }
});

// ---- task 41: runnable starters with a small bug ----------------------------------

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

test('levels 1 to 9: the starter has a small bug, fails on the first Run, and the coach fixes it', () => {
  for (let id = 1; id <= 9; id++) {
    const level = levels.getLevel(id);
    const d = starterCase(level, levels.getLayouts(id));
    // The last numeric command of the reference is the one that changed.
    const nums = level.reference.match(/\d+(?:\.\d+)?/g);
    assert.strictEqual(d[0], nums[nums.length - 1], 'level ' + id + ' changes its last number');
  }
});

test('every one of the 150 seeds gets a failing starter', () => {
  for (let seed = 1; seed <= 150; seed++) {
    const level = Object.assign(levels.buildLevel(gen.generate(seed)), { seed, chapter: 'challenge' });
    const body = ux.buggyStarter(level);
    assert.ok(body, 'seed ' + seed);
    assert.strictEqual(runToEnd(level, parse(body).program).result.status, 'fail', 'seed ' + seed);
  }
});

test('buggyStarter never throws and returns empty text when there is nothing to reduce', () => {
  assert.strictEqual(ux.buggyStarter(null), '');
  assert.strictEqual(ux.buggyStarter({ reference: 'until-bump' }), '');
  assert.strictEqual(ux.buggyStarter({ reference: 42 }), '');
});
