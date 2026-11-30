'use strict';
// Close-out item 2: the scaling rule used by the three wall-clock budget tests.
const test = require('node:test');
const assert = require('node:assert');
const pb = require('./perf-budget.js');

test('scaledBudget: never below the original budget, and proportional on a slower machine', () => {
  assert.deepStrictEqual(pb.scaledBudget(10000, 200, 200), { ratio: 1, budgetMs: 10000 });
  assert.deepStrictEqual(pb.scaledBudget(10000, 100, 200), { ratio: 0.5, budgetMs: 10000 }, 'a faster machine keeps the original budget');
  assert.deepStrictEqual(pb.scaledBudget(15000, 300, 200), { ratio: 1.5, budgetMs: 22500 });
  assert.strictEqual(pb.scaledBudget(10000, NaN, 200).budgetMs, 10000, 'a bad measurement keeps the original');
  assert.strictEqual(pb.scaledBudget(10000, 0, 200).budgetMs, 10000);
  assert.strictEqual(pb.scaledBudget(10000, 428.8).budgetMs, 20000, 'defaults to the recorded baseline');
});

test('the baseline is recorded with its date and power state, and the workload is measurable', (t) => {
  assert.ok(pb.BASELINE_MS > 0);
  assert.ok(/2026-11-30/.test(pb.BASELINE_NOTE) && /AC power/.test(pb.BASELINE_NOTE) && /fastest of 3/.test(pb.BASELINE_NOTE));
  const b = pb.budgetFor(10000);
  t.diagnostic(b.line);
  assert.ok(b.measuredMs > 0 && b.budgetMs >= 10000);
  assert.ok(/^machine-speed ratio \d+\.\d\d \(workload [\d.]+ ms vs baseline 214\.4 ms/.test(b.line), b.line);
});
