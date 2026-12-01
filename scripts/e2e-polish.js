'use strict';
// Developer tool (final polish run): browser checks for the Part B enhancements.
// Usage: node scripts/e2e-polish.js [screenshot-folder]
const path = require('node:path');
const os = require('node:os');
const { launch } = require('./cdp');
const OUT = process.argv[2] || path.join(os.tmpdir(), 'lfr-e2e-polish');
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || !detail ? '' : '  -> ' + detail)); };
const pick = (v) => `(() => { const s = document.getElementById('level'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event('change')); })()`;
const type = (text) => `(() => { const c = document.getElementById('code'); c.value = ${JSON.stringify(text)}; c.dispatchEvent(new Event('input')); })()`;
const seedTo = (s) => `(() => { const f = document.getElementById('seed'); f.value = '${s}'; f.dispatchEvent(new Event('change')); })()`;
const refInstant = (expr) => `(() => { const c = document.getElementById('code'); c.value = ${expr}; c.dispatchEvent(new Event('input')); document.getElementById('run-instant').click(); })()`;
async function key(p, k, mods) {
  const codes = { Enter: 13, Tab: 9 };
  const base = { key: k, code: k, windowsVirtualKeyCode: codes[k] || 0, modifiers: mods || 0 };
  await p.send('Input.dispatchKeyEvent', Object.assign({ type: 'keyDown' }, base, k === 'Enter' ? { text: '\r' } : {}));
  await p.send('Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, base));
}

async function main() {
  const p = await launch({ width: 1366, height: 768, hash: 'skipboot' });
  const shot = (n) => p.shot(path.join(OUT, n + '.png'));
  try {
    // ---- B2: Next level ---------------------------------------------------------------
    await p.js(pick('1'));
    await p.js(refInstant('LFR.levels.getLevel(1).reference'));
    const b = await p.js("(() => { const n = document.getElementById('next-level'); return n ? { text: n.textContent, tag: n.tagName, inPanel: !!n.closest('#result-panel') } : null; })()");
    check('B2: after a pass the RESULT panel has a Next level button', b && b.text === 'Next level: Level 2: Staircase' && b.tag === 'BUTTON' && b.inPanel, JSON.stringify(b));
    await shot('next-level');
    await p.js("document.getElementById('next-level').focus()");
    await key(p, 'Enter');
    await p.sleep(150);
    const after = await p.js("({ title: document.getElementById('level-title').textContent, focus: document.activeElement.id, next: !!document.getElementById('next-level') })");
    check('B2: Enter on it loads the next level and moves focus to the editor', after.title === 'Level 2: Staircase' && after.focus === 'code' && !after.next, JSON.stringify(after));
    await p.js(pick('9'));
    await p.js(refInstant('LFR.levels.getLevel(9).reference'));
    const n9 = await p.js("(document.getElementById('next-level') || {}).textContent");
    await p.js("document.getElementById('next-level').click()");
    const c1 = await p.js("document.getElementById('level-title').textContent");
    check('B2: after level 9 the next level is Challenge 1', n9 === 'Next level: Challenge 1' && /^Challenge 1 \(seed 1\)/.test(c1), n9 + ' / ' + c1);
    await p.js(refInstant('LFR.gen.generate(1).reference'));
    await p.js("document.getElementById('next-level').click()");
    const c2 = await p.js("document.getElementById('level-title').textContent");
    check('B2: on a challenge seed the next level is the next seed', /^Challenge 2 \(seed 2\)/.test(c2), c2);
    await p.js(seedTo(150));
    await p.js(refInstant('LFR.gen.generate(150).reference'));
    const last = await p.js("({ v: document.getElementById('status').dataset.verdict, next: !!document.getElementById('next-level') })");
    check('B2: on the last level (seed 150) there is no Next level button', /^PASS/.test(last.v) && !last.next, JSON.stringify(last));
    await p.js(pick('1'));
    await p.js(type('forward 50'));
    await p.js("document.getElementById('run-instant').click()");
    check('B2: after a failure there is no Next level button', !(await p.js("!!document.getElementById('next-level')")));

    // ---- B3: progress marks -------------------------------------------------------------
    await p.js("localStorage.clear()");
    await p.open('skipboot');
    const opt = (v) => `[...document.getElementById('level').options].find((o) => o.value === '${v}').textContent`;
    const before = await p.js(opt('1'));
    await p.js(pick('1'));
    await p.js(refInstant('LFR.levels.getLevel(1).reference'));
    const marked = await p.js(opt('1'));
    await p.open('skipboot');
    const kept = await p.js(`({ one: ${opt('1')}, two: ${opt('2')} })`);
    check('B3: passing level 1 marks it in the picker, and the mark survives a reload', before === '1. First Steps' && marked === '1. First Steps \u2713 passed' && kept.one === marked && kept.two === '2. Staircase', JSON.stringify([before, marked, kept]));
    await p.js(pick('challenge'));
    await p.js(seedTo(3));
    await p.js(refInstant('LFR.gen.generate(3).reference'));
    const sp = await p.js("({ here: document.getElementById('seed-passed').textContent })");
    await p.js(seedTo(4));
    const sp4 = await p.js("document.getElementById('seed-passed').textContent");
    check('B3: a passed challenge seed shows a mark next to the seed field, other seeds do not', sp.here === '\u2713 passed' && sp4 === '', JSON.stringify([sp, sp4]));
    await p.js("localStorage.setItem('lfr.passed', '{corrupt')");
    await p.open('skipboot');
    const corrupt = await p.js(`({ ready: document.body.getAttribute('data-ready'), one: ${opt('1')} })`);
    check('B3: corrupt stored marks are ignored, and the page works', corrupt.ready === '1' && corrupt.one === '1. First Steps', JSON.stringify(corrupt));
    // A failed run, and Watch demo (read-only storage), never add a mark.
    await p.js("localStorage.clear()");
    await p.open('skipboot');
    await p.js(pick('2'));
    await p.js(type('forward 10'));
    await p.js("document.getElementById('run-instant').click()");
    check('B3: a failed run adds no mark', (await p.js("localStorage.getItem('lfr.passed')")) === null);

    check('no page errors', p.errors.length === 0, p.errors.join(' | '));
  } finally { p.close(); }
  const failed = results.filter((r) => !r.ok).length;
  console.log(results.length - failed + ' of ' + results.length + ' checks passed');
  process.exitCode = failed ? 1 : 0;
}
main().catch((e) => { console.error(e); process.exit(1); });
