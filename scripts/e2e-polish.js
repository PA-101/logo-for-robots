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

    // ---- B4: coach progress and Cancel ----------------------------------------------------
    await p.js("localStorage.clear()");
    await p.open('skipboot');
    // Seed 150's search takes long enough to cancel in the middle.
    await p.js(pick('challenge'));
    await p.js(seedTo(150));
    await p.js("document.getElementById('run-instant').click()");
    const failed = await p.js(`({ v: document.getElementById('status').dataset.verdict, code: document.getElementById('code').value, status: document.getElementById('status').textContent, why: document.getElementById('why').textContent.replace(/SUGGEST A FIX[\\s\\S]*$/, '') })`);
    await p.js("document.querySelector('#coach button').click()");
    await p.sleep(250);
    const prog = await p.js("(() => { const b = document.querySelector('#coach progress'); return b ? { max: b.max, value: b.value, text: document.querySelector('.coach-progress').textContent, cancel: !!document.getElementById('coach-cancel'), locked: document.getElementById('code').readOnly } : null; })()");
    await p.sleep(100);
    const prog2 = await p.js("(() => { const b = document.querySelector('#coach progress'); return b ? b.value : null; })()");
    const cancelled0 = await p.js("(() => { const c = document.getElementById('coach-cancel'); if (!c) return false; c.click(); return true; })()");
    check('B4: while the coach searches there is a determinate progress bar and a Cancel button', prog && prog.max === 3000 && prog.value > 0 && /^Trying changes\.\.\. \d+ \/ 3000$/.test(prog.text) && prog.cancel && prog.locked && (prog2 === null || prog2 >= prog.value), JSON.stringify([prog, prog2]));
    check('B4: Cancel was clicked while the search was still running', cancelled0);
    await p.sleep(200);
    const cancelled = await p.js(`({ v: document.getElementById('status').dataset.verdict, code: document.getElementById('code').value, status: document.getElementById('status').textContent,
      why: document.getElementById('why').textContent.replace(/SUGGEST A FIX[\\s\\S]*$/, ''), suggest: (document.querySelector('#coach button') || {}).textContent, focus: document.activeElement.textContent,
      ro: document.getElementById('code').readOnly, run: document.getElementById('run').disabled, ghost: !document.getElementById('legend-ghost').hidden, guide: document.getElementById('guide').textContent })`);
    check('B4: Cancel leaves the result, the program and the arena as they were, and puts SUGGEST A FIX back (focused)',
      prog && cancelled.v === failed.v && cancelled.code === failed.code && cancelled.status === failed.status && cancelled.why === failed.why &&
      cancelled.suggest === 'SUGGEST A FIX' && cancelled.focus === 'SUGGEST A FIX' && !cancelled.ro && !cancelled.run && !cancelled.ghost &&
      cancelled.guide === 'It failed. See DIAGNOSIS, or try SUGGEST A FIX', JSON.stringify(cancelled).slice(0, 260));
    await p.js("document.querySelector('#coach button').click()");
    await p.waitFor("!!document.querySelector('.coach-head')", 60000);
    check('B4: after a Cancel the coach can search again and finds the fix', (await p.js("document.querySelector('.coach-head').textContent")) === 'SUGGESTED FIX');
    // ---- B5: visual polish ------------------------------------------------------------------
    await p.js("localStorage.clear()");
    await p.open('skipboot');
    await p.js("document.getElementById('tab-telemetry').click()");
    const empty1 = await p.js("!document.getElementById('telemetry-empty').hidden && document.getElementById('telemetry-empty').textContent");
    await p.js(pick('1'));
    await p.js(refInstant('LFR.levels.getLevel(1).reference'));
    const glow = await p.js("({ anim: getComputedStyle(document.querySelector('#result-panel .verdict.pass')).animationName, dur: getComputedStyle(document.querySelector('#result-panel .verdict.pass')).animationDuration, emptyHidden: document.getElementById('telemetry-empty').hidden })");
    check('B5: TELEMETRY has an empty state before a run, hidden once a run has happened', empty1 === 'No run yet. The graph fills in while the robot runs.' && glow.emptyHidden, JSON.stringify([empty1, glow.emptyHidden]));
    check('B5: a pass gives one brief glow pulse on the RESULT banner', glow.anim === 'pass-glow' && parseFloat(glow.dur) <= 1, JSON.stringify(glow));
    // Focus and hover states: every control type shows a visible outline on keyboard focus.
    const focusOf = async (sel) => {
      await p.js(`document.querySelector(${JSON.stringify(sel)}).focus()`);
      await key(p, 'Tab'); await key(p, 'Tab', 1);   // keyboard focus, so :focus-visible applies
      return p.js(`(() => { const n = document.activeElement; const s = getComputedStyle(n); return { id: n.id || n.className, outline: s.outlineStyle + ' ' + s.outlineWidth }; })()`);
    };
    const outs = [];
    for (const sel of ['#run', '#level', '#tab-diagnosis', '#hint-box summary', '[data-speed="1"]']) outs.push(await focusOf(sel));
    check('B5: buttons, the picker, tabs, the hint and speed buttons show a 2 px focus outline', outs.every((o) => /^solid 2px$/.test(o.outline)), JSON.stringify(outs));
    const trans = await p.js("['#run', '#level', '#tab-telemetry'].map((s) => getComputedStyle(document.querySelector(s)).transitionDuration.split(',').map(parseFloat)).flat()");
    check('B5: transitions are at most 200 ms', trans.length > 0 && trans.every((d) => d <= 0.2), JSON.stringify(trans));
    await p.js("document.getElementById('run').click()");
    const dis = await p.js("({ level: getComputedStyle(document.getElementById('level')).cursor, seed: document.getElementById('seed').disabled, run: getComputedStyle(document.getElementById('run')).cursor })");
    check('B5: disabled controls look disabled (not-allowed cursor)', dis.level === 'not-allowed' && dis.run === 'not-allowed' && dis.seed, JSON.stringify(dis));
    await p.js("document.getElementById('reset').click()");
    await shot('polish-pass');
    check('no page errors', p.errors.length === 0, p.errors.join(' | '));
  } finally { p.close(); }
  const failed = results.filter((r) => !r.ok).length;
  console.log(results.length - failed + ' of ' + results.length + ' checks passed');
  process.exitCode = failed ? 1 : 0;
}
main().catch((e) => { console.error(e); process.exit(1); });
