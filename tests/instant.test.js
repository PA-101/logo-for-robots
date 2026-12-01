'use strict';
// Close-out item 3: Run instantly gives exactly the result of a live run. Both go through the same
// recordStep; the live run does a few steps per animation frame (framePlan), Run instantly does
// them all at once. Compared: status, reason, time, charge used, the full event list, and how much
// was recorded for drawing (trail, track, skid marks, telemetry samples, steps).
const test = require('node:test');
const assert = require('node:assert');
const ux = require('../ui.js');
const { parse } = require('../lang.js');
const { C } = require('../sim.js');
const levels = require('../levels.js');
const gen = require('../gen.js');
const { makeRng } = require('./helpers');

// A live run: frames of about 1/60 s with jitter, at the given speed, through framePlan.
function liveFrames(seed, speed) {
  const rng = makeRng(seed);
  let acc = 0;
  return () => {
    const plan = ux.framePlan(acc, (1 / 60) * (0.5 + rng.next()), speed, C.DT);
    acc = plan.acc;
    return plan.steps;
  };
}
function compare(label, level, text, k) {
  const program = parse(text).program;
  const instant = ux.runSummary(ux.recordRun(level, program));
  const speed = [0.5, 1, 2, 4][k % 4];
  const live = ux.runSummary(ux.recordRun(level, program, liveFrames(1000 + k, speed)));
  assert.deepStrictEqual(instant, live, label + ' at ' + speed + 'x');
  assert.notStrictEqual(instant.status, 'running', label + ' ends');
  return instant;
}

test('Run instantly equals a live run on all 9 reference programs (every layout)', () => {
  let k = 0;
  for (let id = 1; id <= 9; id++) {
    for (const layout of levels.getLayouts(id)) {
      const r = compare('level ' + id + ' ' + (layout.layout || ''), layout, levels.getLevel(id).reference, k++);
      assert.strictEqual(r.status, 'pass', 'level ' + id + ' reference passes');
    }
  }
});

test('Run instantly equals a live run on all 9 starters (every layout)', () => {
  let k = 0;
  for (let id = 1; id <= 9; id++) {
    const text = ux.starterProgram(levels.getLevel(id));
    const results = levels.getLayouts(id).map((layout) => compare('starter ' + id, layout, text, k++).status);
    assert.ok(results.includes('fail'), 'starter ' + id + ' fails somewhere');
  }
});

test('Run instantly equals a live run on 20 generated seeds, including until-bump and timeout endings', () => {
  const seeds = [1, 8, 15, 22, 31, 40, 52, 60, 75, 88, 91, 97, 107, 112, 120, 128, 132, 140, 144, 150];
  seeds.forEach((seed, k) => {
    const level = levels.buildLevel(gen.generate(seed));
    const r = compare('seed ' + seed, level, gen.generate(seed).reference, k);
    assert.strictEqual(r.status, 'pass', 'seed ' + seed);
  });
  // The run's own limits stop both ways the same: a timeout, and the 17 s until-bump limit.
  const l1 = levels.getLevel(1);
  assert.strictEqual(compare('timeout', l1, 'wait 30', 1).reason, 'timeout');
  // On an open floor the bumper never touches a wall, so until-bump gives up: 15 s of driving plus at most
  // 2 s of braking, the 17 s hard limit (R10.3a).
  const open = { walls: [], slick: [], goal: { x: 100, y: 100, w: 1, h: 1 }, start: { x: 0, y: 0, theta: 0 }, capacity: 10, timeLimit: 40, mu: 0.6, slickMu: 0.25 };
  const bump = compare('until-bump on an open floor', open, 'until-bump\nwait 1', 2);
  const ev = JSON.parse(bump.events);
  const bt = ev.find((e) => e.type === 'bump_timeout');
  assert.ok(bt && Math.abs(bt.elapsed - C.UNTIL_BUMP_TIMEOUT) < 0.05, JSON.stringify(bt));
  assert.strictEqual(bump.reason, 'program_ended');
  assert.ok(bump.t <= C.UNTIL_BUMP_TIMEOUT + C.UNTIL_BUMP_SETTLE_MAX + 1 + 1e-9, 'until-bump within 17 s, then wait 1: ' + bump.t);
});
