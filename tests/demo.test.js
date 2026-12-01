'use strict';
// Final run item 2 and final polish B1: the Watch demo tour script, as data, and the read-only store it uses.
const test = require('node:test');
const assert = require('node:assert');
const ux = require('../ui.js');
const { parse } = require('../lang.js');
const { runToEnd } = require('../sim.js');
const levels = require('../levels.js');
const { coach } = require('../coach.js');

const gen = require('../gen.js');

// Final polish B1: the tour is built for the current level. The cases: all 9 levels and 10 seeds.
const SEEDS = [1, 15, 30, 45, 60, 75, 91, 97, 120, 150];
const CASES = [];
for (let id = 1; id <= 9; id++) CASES.push({ label: 'level ' + id, level: levels.getLevel(id), layouts: levels.getLayouts(id) });
for (const seed of SEEDS) {
  const l = Object.assign(levels.buildLevel(gen.generate(seed)), { seed, chapter: 'challenge' });
  CASES.push({ label: 'seed ' + seed, level: l, layouts: [l] });
}
const ORDER = ['load', 'run', 'diagnosis', 'cause', 'suggest', 'apply', 'run', 'pass', 'end'];

test('tour script as data for 9 levels and 10 seeds: the requested order, on the level itself', () => {
  assert.strictEqual(ux.TOUR_SPEED, 4, 'the tour plays at 4x');
  for (const c of CASES) {
    const s = ux.tourScript(c.level, c.layouts);
    assert.strictEqual(s.mode, 'fix', c.label + ': the starter fails, so the tour fixes it');
    assert.deepStrictEqual(s.steps.map((x) => x.action), ORDER, c.label);
    assert.deepStrictEqual(s.steps.filter((x) => x.wait).map((x) => [x.action, x.wait]), [['run', 'run'], ['suggest', 'coach'], ['run', 'run']], c.label);
    assert.strictEqual(s.steps[0].text, ux.starterProgram(c.level), c.label + ': it loads that level\'s buggy starter');
    for (const x of s.steps) assert.ok(ux.TOUR_ACTIONS.includes(x.action) && Number.isFinite(x.hold) && x.hold >= 400 && x.hold <= 4000, c.label + ' ' + x.action);
    assert.ok(s.estimateMs <= ux.TOUR_TARGET_MS, c.label + ': estimated ' + Math.round(s.estimateMs) + ' ms');
    assert.ok(s.estimateMs > 15000, c.label + ': long enough to read');
    // The fallback, used only if the coach finds no fix, runs the level's own reference program.
    assert.deepStrictEqual(s.fallback.map((x) => x.action), ['load', 'run', 'pass', 'end']);
    assert.strictEqual(s.fallback[0].text, c.level.reference);
    assert.strictEqual(s.fallback[0].caption, ux.TOUR_CAPTIONS.noFix);
  }
});

test('captions: what the program tries to do first, "Fixed. Try the next level." last, each one honest', () => {
  for (const c of CASES) {
    const s = ux.tourScript(c.level, c.layouts);
    assert.strictEqual(s.steps[0].caption, 'Starter with a small bug. Goal: ' + ux.objectiveView(c.level).objective, c.label);
    assert.strictEqual(s.steps[s.steps.length - 1].caption, 'Fixed. Try the next level.', c.label);
    for (const x of s.steps) assert.ok(typeof x.caption === 'string' && x.caption.length > 0 && !/\n/.test(x.caption), c.label);
    assert.strictEqual(new Set(s.steps.map((x) => x.caption)).size, s.steps.length, c.label + ': every step says something new');
    // A first run shown at once says so in its caption.
    if (s.steps[1].instant) assert.strictEqual(s.steps[1].caption, ux.TOUR_CAPTIONS.runInstant, c.label);
    else assert.strictEqual(s.steps[1].caption, ux.TOUR_CAPTIONS.run, c.label);
  }
});

test('the tour path is real on every case: the starter fails, the coach fixes it, the fix passes every layout', () => {
  for (const c of CASES) {
    const starter = ux.starterProgram(c.level);
    assert.ok(c.layouts.some((l) => runToEnd(l, parse(starter).program).result.status !== 'pass'), c.label + ': the starter fails');
    const fix = coach(c.layouts.length > 1 ? c.layouts : c.layouts[0], starter);
    assert.strictEqual(fix.found, true, c.label + ': ' + fix.explanation);
    for (const l of c.layouts) assert.strictEqual(runToEnd(l, parse(fix.program).program).result.status, 'pass', c.label);
    for (const l of c.layouts) assert.strictEqual(runToEnd(l, parse(c.level.reference).program).result.status, 'pass', c.label + ': the fallback reference passes');
  }
});

test('when the starter does not fail, the tour runs the reference instead and says why', () => {
  const level = levels.getLevel(3);
  // A stand-in simulator in which every run passes, so the starter "does not fail".
  const mods = { lang: require('../lang.js'), levels, sim: { runToEnd: () => ({ result: { status: 'pass' }, state: { t: 8 } }) } };
  const s = ux.tourScript(level, [level], mods);
  assert.strictEqual(s.mode, 'reference');
  assert.deepStrictEqual(s.steps.map((x) => x.action), ['load', 'run', 'pass', 'end']);
  assert.strictEqual(s.steps[0].text, level.reference);
  assert.strictEqual(s.steps[0].caption, ux.TOUR_CAPTIONS.starterPasses);
  assert.strictEqual(s.fallback, null);
  assert.ok(ux.TOUR_WAIT_LIMIT_MS >= 10000);
});
test('tourEstimate adds the holds, the runs at 4x and the coach budget, and never throws', () => {
  const steps = [{ hold: 1000 }, { hold: 500, wait: 'run' }, { hold: 200, wait: 'coach' }];
  assert.strictEqual(ux.tourEstimate(steps, [8], 700), 1000 + 500 + 2000 + 300 + 200 + 700);
  assert.strictEqual(ux.tourEstimate(null), 0);
  assert.strictEqual(ux.tourEstimate([{ hold: -5 }, null]), 0);
});

test('readOnlyStore: reads go through, writes do nothing', () => {
  const mem = { 'lfr.program.4': 'forward 10', 'lfr.lastLevel': '4' };
  const fake = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
  const ro = ux.readOnlyStore(ux.createStore(() => fake));
  assert.strictEqual(ro.getProgram('4'), 'forward 10');
  assert.strictEqual(ro.getLastLevel(), '4');
  assert.strictEqual(ro.setProgram('1', 'x'), false);
  assert.strictEqual(ro.setLastLevel('1'), false);
  assert.deepStrictEqual(mem, { 'lfr.program.4': 'forward 10', 'lfr.lastLevel': '4' });
  assert.doesNotThrow(() => ux.readOnlyStore(null).getProgram('1'));
});

test('the page has a Watch demo button in the left zone, next to the editor buttons', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
  const at = (s) => html.indexOf(s);
  assert.ok(/<button id="demo" type="button" class="btn secondary demo-btn" aria-pressed="false"[^>]*>Watch demo<\/button>/.test(html));
  assert.ok(at('id="demo"') > at('id="export"') && at('id="demo"') < at('id="arena-panel"'), 'next to COMMANDS and Export code');
  assert.ok(/role="status" aria-live="polite">Write a program, then press RUN</.test(html), 'captions go to the existing aria-live guide line');
});
