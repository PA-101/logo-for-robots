'use strict';
// Developer tool (final run item 4): a long soak test of the real UI in headless Chrome or Edge.
// It loads index.html from a file path and drives it with clicks and key presses, like a user.
//
//   1. all 9 reference programs pass (every layout on chapter 3 levels);
//   2. all 9 starters fail, SUGGEST A FIX finds a fix, APPLY FIX, RUN, and it passes;
//   3. the reference programs of 25 random challenge seeds pass (the seeds are printed);
//   4. edge cases: storage that throws, rapid double-click on RUN, RESET mid-run, a level change
//      mid-run, a resize mid-run, a hidden tab mid-run, an empty program, the 2000-command limit;
//   and no console errors anywhere.
//
// Usage: node scripts/e2e-soak.js [screenshot-folder] [rng-seed]
// It takes several minutes (the runs play at 4x). Prints one line per check, exits 1 on a failure.
const path = require('node:path');
const os = require('node:os');
const { launch } = require('./cdp');
const OUT = process.argv[2] || path.join(os.tmpdir(), 'lfr-e2e-soak');
const RNG_SEED = Number(process.argv[3]) || 20261125;
const W = 1366, H = 768;
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || !detail ? '' : '  -> ' + detail)); };

const done = "/^(PASS|FAIL)/.test(document.getElementById('status').dataset.verdict || '') && !document.getElementById('run').disabled";
const verdict = "document.getElementById('status').dataset.verdict || ''";
const pick = (v) => `(() => { const s = document.getElementById('level'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event('change')); })()`;
const type = (text) => `(() => { const c = document.getElementById('code'); c.value = ${JSON.stringify(text)}; c.dispatchEvent(new Event('input')); })()`;
const statusText = "document.getElementById('status').textContent";

// mulberry32, the same PRNG the generator uses, so the seed list is reproducible.
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

async function key(p, k, mods) {
  const codes = { Enter: 13 };
  const base = { key: k, code: k, windowsVirtualKeyCode: codes[k] || 0, modifiers: mods || 0 };
  await p.send('Input.dispatchKeyEvent', Object.assign({ type: 'keyDown' }, base, k === 'Enter' ? { text: '\r' } : {}));
  await p.send('Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, base));
}

async function errorsIn(p, label, fn) {
  const before = p.errors.length;
  await fn();
  const added = p.errors.slice(before);
  if (added.length) check('no console errors: ' + label, false, added.join(' | '));
  return added.length;
}

async function main() {
  const p = await launch({ width: W, height: H, hash: 'skipboot' });
  const shot = (n) => p.shot(path.join(OUT, n + '.png'));
  let errorCount = 0;
  try {
    const where = await p.js("({ protocol: location.protocol, file: location.pathname.split('/').pop(), ready: document.body.getAttribute('data-ready') })");
    check('loads from a file path (file://.../index.html)', where.protocol === 'file:' && where.file === 'index.html' && where.ready === '1', JSON.stringify(where));
    await p.js("document.querySelector('[data-speed=\"4\"]').click()");

    // 1. reference programs
    errorCount += await errorsIn(p, 'reference programs', async () => {
      for (let id = 1; id <= 9; id++) {
        await p.js(pick(String(id)));
        await p.js(`(() => { const c = document.getElementById('code'); c.value = LFR.levels.getLevel(${id}).reference; c.dispatchEvent(new Event('input')); })()`);
        await p.js("document.getElementById('run').click()");
        await p.waitFor(done, 60000);
        const v = await p.js(verdict);
        check('reference program passes on level ' + id, id >= 7 ? /^PASS on all 3 layouts\./.test(v) : /^PASS: /.test(v), v);
      }
    });

    // 2. starters: fail, coach, apply, pass
    errorCount += await errorsIn(p, 'starters and the coach', async () => {
      for (let id = 1; id <= 9; id++) {
        await p.js("localStorage.clear()");
        await p.js(pick(String(id === 1 ? 2 : 1)));     // leave the level so the next pick loads a fresh starter
        await p.js("localStorage.clear()");
        await p.js(pick(String(id)));
        const code = await p.js("document.getElementById('code').value");
        await p.js("document.getElementById('run').click()");
        await p.waitFor(done, 60000);
        const first = await p.js(verdict);
        await p.js("document.querySelector('#coach button').click()");
        await p.waitFor("!!document.querySelector('.coach-head')", 180000);
        const head = await p.js("document.querySelector('.coach-head').textContent");
        let second = '';
        if (head === 'SUGGESTED FIX') {
          await p.js("document.querySelector('#coach .btn.primary').click()");
          await p.js("document.getElementById('run').click()");
          await p.waitFor(done, 60000);
          second = await p.js(verdict);
        }
        check('level ' + id + ' starter fails, the coach fixes it, and the fix passes',
          code.startsWith('; starter: has a small bug') && /^FAIL: /.test(first) && head === 'SUGGESTED FIX' && /^PASS/.test(second),
          JSON.stringify({ first, head, second }));
      }
    });
    await shot('after-starters');

    // 3. random challenge seeds
    const r = rng(RNG_SEED);
    const seeds = new Set();
    while (seeds.size < 25) seeds.add(1 + Math.floor(r() * 150));
    const list = [...seeds];
    console.log('challenge seeds (rng ' + RNG_SEED + '): ' + list.join(' '));
    errorCount += await errorsIn(p, 'challenge seeds', async () => {
      for (const s of list) {
        await p.js(pick('challenge'));
        await p.js(`(() => { const f = document.getElementById('seed'); f.value = '${s}'; f.dispatchEvent(new Event('change')); })()`);
        await p.js(`(() => { const c = document.getElementById('code'); c.value = LFR.gen.generate(${s}).reference; c.dispatchEvent(new Event('input')); })()`);
        // Some ice seeds take a long time (seed 144's reference runs 682 simulated seconds), so the
        // wait follows the level's own time limit at 4x, plus a margin.
        const limit = await p.js(`LFR.gen.generate(${s}).timeLimit`);
        await p.js("document.getElementById('run').click()");
        await p.waitFor(done, Math.ceil(limit / 4) * 1000 + 30000);
        const v = await p.js(verdict);
        const title = await p.js("document.getElementById('level-title').textContent");
        check('challenge seed ' + s + ': the reference passes', /^PASS: /.test(v) && title.startsWith('Challenge ' + s + ' (seed ' + s + ')'), v + ' / ' + title);
      }
    });

    // 4. edge cases
    errorCount += await errorsIn(p, 'edge cases', async () => {
      await p.js(pick('1'));
      await p.js("document.querySelector('[data-speed=\"1\"]').click()");
      const prog = 'forward 200\nright 90\nforward 100';

      // rapid double-click on RUN: one run, the normal result
      await p.js(type(prog));
      await p.js("document.getElementById('run').click(); document.getElementById('run').click()");
      await p.sleep(300);
      const t1 = await p.js(statusText);
      await p.waitFor(done, 30000);
      const dbl = await p.js(verdict);
      check('rapid double-click on RUN: one run, the normal result', /RUNNING/.test(t1) && dbl === 'PASS: Reached the goal in 5.9 s with 84% battery left.', t1 + ' / ' + dbl);

      // RESET mid-run
      await p.js("document.getElementById('run').click()");
      await p.sleep(800);
      await p.js("document.getElementById('reset').click()");
      const rs = await p.js(`({ s: ${statusText}, ro: document.getElementById('code').readOnly, run: document.getElementById('run').disabled, level: document.getElementById('level').disabled, v: ${verdict} })`);
      check('RESET mid-run: back to READY, editor and controls unlocked', /^t 0\.0 s  \|  READY  \|  slips so far: 0$/.test(rs.s) && !rs.ro && !rs.run && !rs.level && rs.v === '', JSON.stringify(rs));

      // a level change mid-run: the picker is disabled, JUMP TO is ignored; a forced change event loads cleanly
      await p.js("document.getElementById('run').click()");
      await p.sleep(600);
      const mid = await p.js("({ disabled: document.getElementById('level').disabled })");
      await p.js("document.querySelectorAll('#shortcuts .btn')[1].click()");
      const afterJump = await p.js("({ title: document.getElementById('level-title').textContent, running: /RUNNING/.test(document.getElementById('status').textContent) })");
      await p.js(pick('3'));
      const forced = await p.js(`({ title: document.getElementById('level-title').textContent, s: ${statusText}, ro: document.getElementById('code').readOnly, run: document.getElementById('run').disabled })`);
      check('level change mid-run: picker disabled and JUMP TO ignored while running',
        mid.disabled && afterJump.title === 'Level 1: First Steps' && afterJump.running, JSON.stringify([mid, afterJump]));
      check('level change mid-run: a forced change loads the new level cleanly, READY and unlocked',
        forced.title === 'Level 3: Slippery Corner' && /READY/.test(forced.s) && !forced.ro && !forced.run, JSON.stringify(forced));
      await p.js(pick('1'));
      await p.js(type(prog));

      // resize mid-run
      await p.js("document.getElementById('run').click()");
      await p.sleep(700);
      await p.send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 700, deviceScaleFactor: 1, mobile: false });
      await p.waitFor(done, 30000);
      const rz = await p.js(verdict);
      await p.send('Emulation.clearDeviceMetricsOverride');
      check('resize mid-run: the run ends with the normal result', rz === 'PASS: Reached the goal in 5.9 s with 84% battery left.', rz);

      // empty program
      await p.js(type(''));
      await p.js("document.getElementById('run').click()");
      const empty = await p.js("({ head: (document.querySelector('#messages .headline') || {}).textContent, running: document.getElementById('run').disabled })");
      check('empty program: says there is nothing to run, and does not run', empty.head === 'NOTHING TO RUN. Type a command, for example forward 50.' && !empty.running, JSON.stringify(empty));

      // the 2000-command limit
      await p.js(type('repeat 100 [ repeat 21 [ forward 1 ] ]'));
      await p.js("document.getElementById('run').click()");
      const lim = await p.js("({ msg: document.getElementById('messages').textContent, running: document.getElementById('run').disabled })");
      check('2000-command limit: a clear message, and the program does not run', /more than 2000/.test(lim.msg) && !lim.running, lim.msg);
      await shot('limit-message');

      // Ctrl+Enter twice fast also gives one run
      await p.js(type(prog));
      await p.js("document.getElementById('code').focus()");
      await key(p, 'Enter', 2); await key(p, 'Enter', 2);
      await p.waitFor(done, 30000);
      check('Ctrl+Enter pressed twice: one run, the normal result', (await p.js(verdict)) === 'PASS: Reached the goal in 5.9 s with 84% battery left.');

    });

    // localStorage that throws, from the very first script on a fresh load
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('storage blocked'); } });" });
    await p.open('skipboot');
    const blocked = await p.js(`(async () => {
      const out = { ready: document.body.getAttribute('data-ready'), title: document.getElementById('level-title').textContent };
      const s = document.getElementById('level'); s.value = '4'; s.dispatchEvent(new Event('change'));
      out.title4 = document.getElementById('level-title').textContent;
      out.starter = document.getElementById('code').value.split('\\n')[0];
      document.querySelector('[data-speed="4"]').click();
      const c = document.getElementById('code'); c.value = LFR.levels.getLevel(4).reference; c.dispatchEvent(new Event('input'));
      document.getElementById('run').click();
      let thrown = false; try { void localStorage; } catch (e) { thrown = true; }
      out.thrown = thrown;
      return out; })()`);
    await p.waitFor(done, 60000);
    const bv = await p.js(verdict);
    check('localStorage throws on access: the page loads, switches level, shows the starter and runs',
      blocked.thrown && blocked.ready === '1' && blocked.title === 'Level 1: First Steps' && blocked.title4 === 'Level 4: Ice Hairpin' &&
      blocked.starter === '; starter: has a small bug' && /^PASS: /.test(bv), JSON.stringify(blocked) + ' ' + bv);
    // Last: a hidden tab mid-run. Headless Chrome keeps the page hidden after freeze and resume,
    // so animation frames do not come back; this check must come after every other run.
    await p.js(pick('1'));
    await p.js("document.querySelector('[data-speed=\"1\"]').click()");
    await p.js(type('forward 200\nright 90\nforward 100'));
    // hidden tab mid-run (headless Chrome stays hidden after freeze and resume)
    await p.js("document.getElementById('run').click()");
    await p.sleep(600);
    await p.send('Page.setWebLifecycleState', { state: 'frozen' });
    await p.send('Page.setWebLifecycleState', { state: 'active' });
    const h1 = await p.js(`({ v: document.visibilityState, t: ${statusText} })`);
    await p.sleep(1200);
    const h2 = await p.js(`({ t: ${statusText} })`);
    check('hidden tab mid-run: the run pauses without errors (the clock does not jump)', h1.v === 'hidden' && h1.t === h2.t && /RUNNING/.test(h2.t), JSON.stringify([h1, h2]));
    if (p.errors.length) errorCount += p.errors.length;
    check('zero console errors in any state', errorCount === 0 && p.errors.length === 0, p.errors.join(' | '));
  } finally { p.close(); }
  const failed = results.filter((x) => !x.ok).length;
  console.log(results.length - failed + ' of ' + results.length + ' checks passed at ' + W + 'x' + H);
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exit(1); });
