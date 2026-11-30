'use strict';
// Final run item 2: the Watch demo tour script, as data, and the read-only store it uses.
const test = require('node:test');
const assert = require('node:assert');
const ux = require('../ui.js');
const { parse } = require('../lang.js');
const { runToEnd } = require('../sim.js');
const levels = require('../levels.js');
const { coach } = require('../coach.js');

const S = ux.TOUR_STEPS;

test('the tour follows the requested order of existing UI actions', () => {
  assert.deepStrictEqual(S.map((s) => s.action),
    ['load', 'run', 'diagnosis', 'cause', 'suggest', 'apply', 'run', 'pass', 'end']);
  for (const s of S) assert.ok(ux.TOUR_ACTIONS.includes(s.action), s.action);
  assert.deepStrictEqual(S.filter((s) => s.wait).map((s) => [s.action, s.wait]), [['run', 'run'], ['suggest', 'coach'], ['run', 'run']]);
  assert.strictEqual(ux.TOUR_SPEED, 4, 'the tour plays at 4x');
});

test('captions: the first and last are the requested texts, each is one short line', () => {
  assert.strictEqual(S[0].caption, 'A program with a small bug');
  assert.strictEqual(S[S.length - 1].caption, 'Fixed. Now try the ice levels.');
  for (const s of S) {
    assert.ok(typeof s.caption === 'string' && s.caption.length > 0 && s.caption.length <= 60, s.caption);
    assert.ok(!/\n/.test(s.caption));
    assert.ok(Number.isFinite(s.hold) && s.hold >= 500 && s.hold <= 4000, s.action + ' hold');
  }
  assert.strictEqual(new Set(S.map((s) => s.caption)).size, S.length, 'every step says something new');
});

test('the tour script is runnable: the level 1 starter fails, the coach fixes it, and the fix passes', () => {
  const level = levels.getLevel(1);
  const starter = ux.starterProgram(level);
  const first = runToEnd(level, parse(starter).program);
  assert.strictEqual(first.result.status, 'fail');
  const fix = coach(level, starter);
  assert.strictEqual(fix.found, true);
  const second = runToEnd(level, parse(fix.program).program);
  assert.strictEqual(second.result.status, 'pass');
  // Under 35 s with both runs at 4x and a 3 s budget for the coach search (it tries 28 changes).
  const ms = ux.tourEstimate(S, [first.state.t, second.state.t], 3000);
  assert.ok(ms < 35000, 'estimated ' + ms + ' ms');
  assert.ok(ms > 15000, 'long enough to read: ' + ms + ' ms');
  assert.ok(ux.TOUR_WAIT_LIMIT_MS >= 10000 && ux.TOUR_WAIT_LIMIT_MS < 35000);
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
