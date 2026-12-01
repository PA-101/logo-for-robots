'use strict';
// Final run item 3: tests added for gaps found by the spec audit (.kiro/spec-audit.md).
const test = require('node:test');
const assert = require('node:assert');
const ux = require('../ui.js');
const { fmt } = require('../explain.js');
const { parse } = require('../lang.js');
const { createSim } = require('../sim.js');
const levels = require('../levels.js');

// D3: task 42 asked for a helper for the Export button's enabled state; the old test only read the source.
test('exportState: Export code is enabled exactly when the program parses', () => {
  for (const text of ['forward 50', 'repeat 4 [ forward 50 right 90 ]', 'power 60\nuntil-bump']) {
    assert.deepStrictEqual(ux.exportState(text), { enabled: true, title: 'Turn this program into microcontroller code' }, text);
  }
  for (const text of ['', 'jump 3', 'forward', 'repeat 2 [ forward 10', '; only a comment']) {
    const s = ux.exportState(text);
    assert.strictEqual(s.enabled, false, JSON.stringify(text));
    assert.strictEqual(s.title, 'Fix the program first: it must run before it can be exported');
  }
  for (const odd of [null, undefined, 42, {}]) assert.doesNotThrow(() => ux.exportState(odd));
  // Same answer as the parser on a spread of inputs.
  for (const text of ['left 90', 'wait 61', 'power 5', 'forward 1001', 'if bumped [ back 10 ]']) {
    assert.strictEqual(ux.exportState(text).enabled, parse(text).ok, text);
  }
});

// A1: R9.8 says the current power is shown; after R15.2 it lives in the TELEMETRY detail line.
test('telemetryDetail shows speed, current, sensor in cm, power and the bumper (R9.8)', () => {
  assert.strictEqual(ux.telemetryDetail({ v: -0.4321, current: 0.3, sensor: 0.355, power: 0.6, bumper: false }, fmt),
    'speed 0.43 m/s   current 0.30 A\nsensor 36 cm   power 60%');
  assert.strictEqual(ux.telemetryDetail({ v: 0, current: 0.72, sensor: 0.02, power: 1, bumper: true }, fmt),
    'speed 0.00 m/s   current 0.72 A\nsensor 2 cm   power 100%   BUMPER PRESSED');
  assert.strictEqual(ux.telemetryDetail(null, fmt), 'speed 0.00 m/s   current 0.00 A\nsensor 0 cm   power 100%');
  // On a real run after "power 60" the line says 60%.
  const sim = createSim(levels.getLevel(4), parse('power 60\nforward 100').program);
  for (let i = 0; i < 30; i++) sim.step();
  assert.ok(/ power 60%/.test(ux.telemetryDetail(sim.state, fmt)), ux.telemetryDetail(sim.state, fmt));
});

// Final polish run, defect D1 (.kiro/defect-log.md): the status line updates many times a second
// during a run, so it must not be a live region; the guide line is the one that announces.
test('D1: the status line is not an aria-live region; the guide line is', () => {
  const html = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'index.html'), 'utf8');
  const status = /<div id="status"[^>]*>/.exec(html)[0];
  assert.ok(!/role="(status|log|alert)"/.test(status) && !/aria-live="(polite|assertive)"/.test(status), status);
  assert.ok(/<p id="guide"[^>]*role="status" aria-live="polite"/.test(html));
});
