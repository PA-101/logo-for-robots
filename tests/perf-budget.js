'use strict';
// Machine-speed scaling for the wall-clock budget tests (close-out item 2). Not a test file itself
// (node --test only runs *.test.js here); the three budget tests require it.
//
// Each budget test times a fixed, deterministic CPU workload, compares it with BASELINE_MS (the same
// workload measured on the development machine), and scales its budget by that ratio. The budget is
// never below the original absolute budget, so on a machine at least as fast as the baseline the
// test is exactly as strict as before; only a measurably slower machine gets proportionally more time.
const { runToEnd } = require('../sim.js');
const { getLevel } = require('../levels.js');
const { parse } = require('../lang.js');

// Baseline: the fastest of three measurements of measureWorkload() (each itself the fastest of 3
// rounds), taken in fresh Node processes on 2026-11-30, laptop on AC power (Intel Core Ultra 7 255H,
// Node v26.13.1). Measured values: 274.7, 274.6 and 214.4 ms.
const BASELINE_MS = 214.4;
const BASELINE_NOTE = 'fastest of 3 runs, 2026-11-30, on AC power';

// The workload: 200 full runs of level 4's reference program (about 9000 simulation steps each).
// The simulation is deterministic, so the work is the same on every machine.
const LEVEL = getLevel(4);
const PROGRAM = parse(LEVEL.reference).program;
function workloadOnce() {
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < 200; i++) runToEnd(LEVEL, PROGRAM);
  return Number(process.hrtime.bigint() - t0) / 1e6;
}
// Fastest of three rounds (the first round also warms up the JIT).
function measureWorkload() { return Math.min(workloadOnce(), workloadOnce(), workloadOnce()); }

// The scaled budget for an original absolute budget in ms. ratio = measured / baseline.
function scaledBudget(originalMs, measuredMs, baselineMs) {
  const base = baselineMs || BASELINE_MS;
  const ratio = measuredMs > 0 && isFinite(measuredMs) ? measuredMs / base : 1;
  return { ratio, budgetMs: Math.round(originalMs * Math.max(1, ratio)) };
}

// For a test: measure now, and return the budget plus a line for the test output.
function budgetFor(originalMs) {
  const measuredMs = measureWorkload();
  const s = scaledBudget(originalMs, measuredMs);
  const line = 'machine-speed ratio ' + s.ratio.toFixed(2) + ' (workload ' + measuredMs.toFixed(1) + ' ms vs baseline ' +
    BASELINE_MS + ' ms, ' + BASELINE_NOTE + '); budget ' + s.budgetMs + ' ms (original ' + originalMs + ' ms)';
  return { measuredMs, ratio: s.ratio, budgetMs: s.budgetMs, line };
}

module.exports = { BASELINE_MS, BASELINE_NOTE, measureWorkload, scaledBudget, budgetFor };
