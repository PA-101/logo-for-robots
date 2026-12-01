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

test('statusStrip with the root cause: the word agrees with DIAGNOSIS (ux-reviewer finding 1)', () => {
  const exp = require('../explain.js');
  const cases = [[1, 'forward 400', 'STALLED'], [1, 'wait 30', 'TIMEOUT'], [1, 'forward 50', 'STOPPED'],
    [4, 'forward 450\nright 90\nforward 100\nright 90\nforward 450', 'SLIPPING'], [1, 'forward 200\nright 90\nforward 100', 'GOAL']];
  for (const [id, text, want] of cases) {
    const level = levels.getLevel(id);
    const sim = runToEnd(level, parse(text).program);
    const e = exp.explain({ result: sim.result, events: sim.events, state: sim.state, level });
    const root = e.causes[0] ? e.causes[0].type : null;
    assert.strictEqual(ux.statusStrip(sim.state, sim.events, sim.result, 'ended', C.STALL_TIME, root).word, want, text);
  }
  // forward 400 stalls first and only later drains the battery: without the root cause the
  // word would be OUT OF BATTERY while DIAGNOSIS names the stall.
  const sim = runToEnd(levels.getLevel(1), parse('forward 400').program);
  assert.strictEqual(sim.result.reason, 'battery_flat');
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
    // Final polish item 1: the length is given in cm (was the metre value).
    assert.deepStrictEqual(numbers(d.objective), [Math.round(w.metres * 100)], label + ': objective length: ' + d.objective);
    assert.ok(/ cm (to the goal|corridor)/.test(d.objective), label + ': ' + d.objective);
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
  // Final polish item 5: the title and goal are wrapped into comment lines of at most 36 characters
  // (was: one line each). Joined back, the words are exactly the title and the goal.
  const comments = lines.slice(1, lines.findIndex((l, k) => k > 0 && !l.startsWith(';')));
  for (const c of lines.filter((l) => l.startsWith(';'))) assert.ok(c.length <= 36, 'comment too long: ' + c);
  assert.strictEqual(comments.map((c) => c.slice(2)).join(' '), v.title + ' Goal: ' + v.objective);
  assert.ok(comments.some((c) => c.startsWith('; Goal: ')), 'the goal starts its own line');
  // The code is the reference with exactly one number made smaller.
  const code = lines.filter((l) => l.trim() && !l.startsWith(';')).join('\n');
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

// ---- tasks 42-45: three zones, tabs, guide line ----------------------------------

const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('guideText: the four guide lines, and the ready text for anything else', () => {
  assert.strictEqual(ux.guideText('ready'), 'Write a program, then press RUN');
  assert.strictEqual(ux.guideText('running'), 'Running...');
  assert.strictEqual(ux.guideText('fail'), 'It failed. See DIAGNOSIS, or try SUGGEST A FIX');
  assert.strictEqual(ux.guideText('pass'), 'Passed. Try the next level or export the code');
  assert.strictEqual(ux.guideText(undefined), 'Write a program, then press RUN');
  // Final polish item 4: a suggested fix on screen, and a fix applied but not yet run.
  assert.strictEqual(ux.guideText('fix'), 'Check the dashed path, then press APPLY FIX.');
  assert.strictEqual(ux.guideText('applied'), 'Fix applied. Press RUN.');
});

test('tabForState: TELEMETRY while running and on pass, DIAGNOSIS on fail, unchanged before a run', () => {
  assert.strictEqual(ux.tabForState('running', 'diagnosis'), 'telemetry');
  // Final polish B2: on a pass the RESULT banner (with Next level) is shown, so DIAGNOSIS (was TELEMETRY).
  assert.strictEqual(ux.tabForState('pass', 'diagnosis'), 'diagnosis');
  assert.strictEqual(ux.tabForState('pass', 'telemetry'), 'diagnosis');
  assert.strictEqual(ux.tabForState('fail', 'telemetry'), 'diagnosis');
  assert.strictEqual(ux.tabForState('ready', 'telemetry'), 'telemetry');
  assert.strictEqual(ux.tabForState('ready', 'diagnosis'), 'diagnosis');
  assert.strictEqual(ux.tabForState('ready'), 'diagnosis', 'DIAGNOSIS at first');
});

test('the page has three zones in order, with the right controls in each', () => {
  const at = (s) => { const i = html.indexOf(s); assert.ok(i > 0, 'missing ' + s); return i; };
  const left = at('id="editor-panel"'), center = at('id="arena-panel"'), right = at('id="info-panel"');
  assert.ok(left < center && center < right);
  for (const id of ['guide', 'code', 'run', 'reset', 'commands-btn', 'commands-pop', 'export']) {
    const i = at('id="' + id + '"');
    assert.ok(i > left && i < center, id + ' is in the left zone');
  }
  for (const s of ['data-speed="0.5"', 'data-speed="4"']) assert.ok(at(s) > left && at(s) < center, s);
  // Center: one header bar holding the level picker and the seed controls, then text, arena, status.
  const headStart = at('class="arena-head"'), headEnd = at('class="objective-box"');
  for (const id of ['level', 'seed', 'seed-prev', 'seed-next']) {
    const i = at('id="' + id + '"');
    assert.ok(i > headStart && i < headEnd, id + ' is in the header bar');
  }
  assert.ok(headEnd < at('id="arena"') && at('id="arena"') < at('id="status"') && at('id="status"') < right);
  assert.strictEqual((html.match(/<h2>ARENA<\/h2>/g) || []).length, 0, 'no second heading row');
  // Right: two tabs and one visible panel.
  assert.ok(/<button id="tab-diagnosis"[^>]*role="tab" aria-selected="true" aria-controls="panel-diagnosis">DIAGNOSIS<\/button>/.test(html));
  assert.ok(/<button id="tab-telemetry"[^>]*role="tab" aria-selected="false" aria-controls="panel-telemetry"/.test(html));
  assert.ok(/<div id="panel-telemetry" class="tabpanel" role="tabpanel"[^>]*hidden>/.test(html), 'TELEMETRY hidden at first');
  assert.ok(!/<div id="panel-diagnosis"[^>]*hidden/.test(html));
  // Final polish item 3: before the first run DIAGNOSIS says only "No run yet." (was a 3-step list),
  // so the guide line is the only instruction on screen.
  assert.ok(html.includes('<p id="first-steps" class="first-steps">No run yet.</p>'));
  const diag = html.slice(at('id="panel-diagnosis"'), at('id="panel-telemetry"'));
  assert.ok(!/<li>|Write a program|Press RUN/.test(diag), 'no instruction text in DIAGNOSIS');
  for (const id of ['graph', 'battery-fill', 'telemetry-detail']) assert.ok(at('id="' + id + '"') > at('id="panel-telemetry"'), id + ' in TELEMETRY');
  // Task 39: the detailed numbers (speed, current, sensor, power) moved from under the arena into TELEMETRY.
  for (const id of ['result-panel', 'why']) {
    const i = at('id="' + id + '"');
    assert.ok(i > at('id="panel-diagnosis"') && i < at('id="panel-telemetry"'), id + ' in DIAGNOSIS');
  }
});

test('ui.js keeps Export enabled while running and re-checks it on every edit', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'ui.js'), 'utf8');
  const lock = src.slice(src.indexOf('function lockEditor'), src.indexOf('}', src.indexOf('function lockEditor')));
  assert.ok(!/export/i.test(lock), 'running does not lock Export');
  const upd = src.slice(src.indexOf('function updateExportButton'), src.indexOf('function setStatus'));
  // Final run item 3 (spec audit D3): the parse check moved into the pure helper exportState, which
  // tests/spec-audit.test.js checks against the parser (was: the inline `L.lang.parse(...).ok` here).
  assert.ok(/var s = exportState\(el\.code\.value, L\.lang\);/.test(upd) && /el\.exportBtn\.disabled = !s\.enabled;/.test(upd), upd);
  const input = src.slice(src.indexOf("el.code.addEventListener('input'"), src.indexOf("el.code.addEventListener('scroll'"));
  assert.ok(input.includes('updateExportButton()'), 're-checked on input');
});

// ---- tasks 46-47: cause markers, slip bar, suggested path --------------------------

test('positionAt: interpolates between trail points, clamps at the ends, null when empty', () => {
  const trail = [{ x: 0, y: 0, t: 0 }, { x: 1, y: 0, t: 1 }, { x: 1, y: 2, t: 3 }];
  assert.deepStrictEqual(ux.positionAt(trail, 0.5), { x: 0.5, y: 0, t: 0.5 });
  assert.deepStrictEqual(ux.positionAt(trail, 2), { x: 1, y: 1, t: 2 });
  assert.deepStrictEqual(ux.positionAt(trail, 1), { x: 1, y: 0, t: 1 });
  assert.deepStrictEqual(ux.positionAt(trail, -5), { x: 0, y: 0, t: 0 }, 'before the start');
  assert.deepStrictEqual(ux.positionAt(trail, 99), { x: 1, y: 2, t: 3 }, 'after the end');
  assert.strictEqual(ux.positionAt([], 1), null);
  assert.strictEqual(ux.positionAt(null, 1), null);
  assert.deepStrictEqual(ux.positionAt([{ x: 2, y: 3, t: 4 }], 1), { x: 2, y: 3, t: 4 });
  assert.deepStrictEqual(ux.positionAt([null, { x: 1, y: 1, t: NaN }, { x: 5, y: 5, t: 1 }], 0), { x: 5, y: 5, t: 1 }, 'bad points skipped');
  assert.doesNotThrow(() => ux.positionAt([{}], 'x'));
});

test('positionAt on a real run: within 1 cm of the simulated position at a stall time', () => {
  // Record every 3rd step as the UI does, then compare with the sim state at the event time.
  const level = levels.getLevel(1);
  const program = parse('forward 400').program;
  const sim = createSim(level, program);
  const track = [{ x: sim.state.x, y: sim.state.y, t: 0 }];
  const states = [];
  for (let i = 1; sim.result.status === 'running' && i < 20000; i++) {
    sim.step();
    states.push({ x: sim.state.x, y: sim.state.y, t: sim.state.t });
    if (i % 3 === 0) track.push({ x: sim.state.x, y: sim.state.y, t: sim.state.t });
  }
  const stall = sim.events.find((e) => e.type === 'stall');
  assert.ok(stall, 'forward 400 stalls against the wall');
  const p = ux.positionAt(track, stall.t);
  const s = states.find((q) => Math.abs(q.t - stall.t) < 1e-9);
  assert.ok(Math.hypot(p.x - s.x, p.y - s.y) < 0.01, JSON.stringify([p, s]));
});

test('slipBar quotes the same peak force and grip limit as the explanation', () => {
  const level = levels.getLevel(4);
  const sim = runToEnd(level, parse('forward 450\nright 90\nforward 100\nright 90\nforward 450').program);
  const exp = require('../explain.js');
  const e = exp.explain({ result: sim.result, events: sim.events, state: sim.state, level });
  const slip = e.causes.find((c) => c.type === 'slip');
  assert.ok(slip, 'full power on ice slips');
  const bar = ux.slipBar(sim.events, exp.fmt);
  const m = /up to ([\d.]+) N, but the grip limit was ([\d.]+) N/.exec(slip.text);
  assert.strictEqual(bar.text, 'asked for ' + m[1] + ' N, grip limit ' + m[2] + ' N');
  assert.ok(bar.asked > bar.limit && bar.askedPct === 100 && bar.limitPct < 100);
  assert.strictEqual(ux.slipBar([], exp.fmt), null);
  assert.strictEqual(ux.slipBar(null), null);
});

test('page: legend entries for the suggested path and the cause marker start hidden', () => {
  assert.ok(/<span id="legend-ghost" hidden><i class="sw ghost"><\/i>suggested path<\/span>/.test(html));
  assert.ok(/<span id="legend-marker" hidden>/.test(html));
});

// ---- final polish item 1: units ---------------------------------------------------

test('user-facing text uses cm and battery percent: no metres and no coulombs', () => {
  const exp = require('../explain.js');
  const bad = /\d(\.\d+)? m\b|\d(\.\d+)? C\b|coulomb/i;
  const texts = [];
  const runs = [[1, 'forward 400'], [1, 'wait 30'], [1, 'forward 50'], [4, 'forward 450\nright 90\nforward 100\nright 90\nforward 450'], [7, 'forward 150\nright 90\nforward 50']];
  for (const [id, text] of runs) {
    for (const level of levels.getLayouts(id)) {
      const sim = runToEnd(level, parse(text).program);
      const e = exp.explain({ result: sim.result, events: sim.events, state: sim.state, level });
      texts.push(e.title, e.summary, ...e.causes.map((c) => c.text));
    }
    texts.push(coachMod.coach(levels.getLayouts(id).length > 1 ? levels.getLayouts(id) : levels.getLevel(id), text).explanation);
  }
  for (let id = 1; id <= 9; id++) { const l = levels.getLevel(id); texts.push(l.objective, l.hint, ux.starterProgram(l)); }
  for (const seed of [1, 75, 150]) { const d = gen.generate(seed); texts.push(d.title, d.objective, d.hint); }
  for (const t of texts) assert.ok(!bad.test(t), JSON.stringify(t));
  assert.ok(texts.some((t) => / cm short of the goal\./.test(t)) && texts.some((t) => /% of the battery/.test(t)));
});

// ---- final polish item 5: starter comments fit the editor ----------------------------

test('wrapComment: lines of at most 36 characters, split at spaces, words kept in order', () => {
  assert.deepStrictEqual(ux.wrapComment('Goal: Drive down the corridor, turn right and stop in the goal.'),
    ['; Goal: Drive down the corridor,', '; turn right and stop in the goal.']);
  assert.deepStrictEqual(ux.wrapComment('short'), ['; short']);
  assert.deepStrictEqual(ux.wrapComment(''), [';']);
  const long = ux.wrapComment('x'.repeat(80));
  assert.ok(long.every((l) => l.length <= 36) && long.map((l) => l.slice(2)).join('') === 'x'.repeat(80));
  assert.doesNotThrow(() => ux.wrapComment(null));
  assert.strictEqual(ux.COMMENT_MAX, 36);
});

test('every starter (levels 1-9, all 150 seeds, the JUMP TO starters) has comment lines of at most 36 characters', () => {
  const all = [ux.EXAMPLE_PROGRAM];
  for (let id = 1; id <= 9; id++) all.push(ux.starterProgram(levels.getLevel(id)));
  for (let seed = 1; seed <= 150; seed++) all.push(ux.starterProgram(Object.assign(levels.buildLevel(gen.generate(seed)), { seed, chapter: 'challenge' })));
  for (const s of ux.shortcutList(levels, gen)) all.push(s.starter);
  for (const s of all) {
    for (const line of s.split('\n')) if (line.startsWith(';')) assert.ok(line.length <= 36, JSON.stringify(line));
  }
  for (let id = 1; id <= 9; id++) assert.ok(all[id].startsWith('; starter: has a small bug\n'), 'level ' + id);
});

// ---- final polish item 7: slip numbers once -------------------------------------------

test('slip card: the cause text drops the force numbers, the bar caption gives them once', () => {
  const exp = require('../explain.js');
  const level = levels.getLevel(4);
  const sim = runToEnd(level, parse('forward 450\nright 90\nforward 100\nright 90\nforward 450').program);
  const slip = exp.explain({ result: sim.result, events: sim.events, state: sim.state, level }).causes.find((c) => c.type === 'slip');
  const bar = ux.slipBar(sim.events, exp.fmt);
  const shown = ux.slipCauseText(slip.text);
  const m = /up to ([\d.]+) N, but the grip limit was ([\d.]+) N \(friction ([\d.]+)\)/.exec(slip.text);
  assert.strictEqual(shown, slip.text.replace('They asked the floor for ' + m[0] + '.', 'They asked the floor for more force than its grip allows (friction ' + m[3] + ').'));
  assert.notStrictEqual(shown, slip.text);
  const card = shown + ' ' + bar.text;
  for (const n of [m[1] + ' N', m[2] + ' N']) assert.strictEqual(card.split(n).length - 1, 1, n + ' appears once in: ' + card);
  assert.strictEqual(ux.slipCauseText('The robot stalled.'), 'The robot stalled.', 'other causes unchanged');
  assert.strictEqual(ux.slipCauseText(null), '');
});
