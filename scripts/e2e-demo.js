'use strict';
// Developer tool: browser checks for Watch demo (final run item 2, final polish B1).
//   (a) On level 1, ice level 4, bumper level 7 and challenge seed 75 the tour plays on that level
//       (the level never changes while it plays), finishes in about 40 s, and afterwards the user's
//       program, level, tab and speed are back, with browser storage unchanged.
//   (b) Cancelling at three moments (Stop at once, Esc mid-run, Stop during the coach step) restores
//       the same state.
//   (c) RUN, a level change, typing, RESET, speed, tabs and Ctrl+Enter during the tour change nothing.
//   (d) Watch demo is disabled while a coach search runs.
// Usage: node scripts/e2e-demo.js [screenshot-folder] [width] [height]
const path = require('node:path');
const os = require('node:os');
const { launch } = require('./cdp');
const OUT = process.argv[2] || path.join(os.tmpdir(), 'lfr-e2e-demo');
const W = Number(process.argv[3]) || 1366, H = Number(process.argv[4]) || 768;
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || !detail ? '' : '  -> ' + detail)); };

const state = `(() => ({
  title: document.getElementById('level-title').textContent,
  level: document.getElementById('level').value,
  seed: document.getElementById('seed').value,
  code: document.getElementById('code').value,
  tab: document.querySelector('[role=tab][aria-selected=true]').id,
  speed: (document.querySelector('[data-speed].active') || {}).dataset.speed,
  storage: JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])),
  playing: document.getElementById('demo').getAttribute('aria-pressed') === 'true',
  guide: document.getElementById('guide').textContent,
  inert: document.querySelectorAll('[inert]').length,
  button: document.getElementById('demo').textContent
}))()`;
const same = (s, before) => s.title === before.title && s.level === before.level && s.code === before.code && s.tab === before.tab &&
  s.speed === before.speed && s.storage === before.storage && !s.playing && s.inert === 0 && s.button === 'Watch demo';
const pick = (v) => `(() => { const s = document.getElementById('level'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event('change')); })()`;

async function key(p, k, mods) {
  const codes = { Escape: 27, Enter: 13 };
  const base = { key: k, code: k, windowsVirtualKeyCode: codes[k] || 0, modifiers: mods || 0 };
  await p.send('Input.dispatchKeyEvent', Object.assign({ type: 'keyDown' }, base));
  await p.send('Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, base));
}
const caption = (p) => p.js("document.getElementById('guide').textContent");
async function waitCaption(p, re, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (re.test(await caption(p))) return true; await p.sleep(80); }
  return false;
}
async function waitEnd(p, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (!(await p.js(state)).playing) return true; await p.sleep(100); }
  return false;
}
// The user's own setup on a level: their program, 2x speed, TELEMETRY tab.
async function setup(p, levelValue, seed) {
  await p.js(pick(levelValue));
  if (seed) await p.js(`(() => { const f = document.getElementById('seed'); f.value = '${seed}'; f.dispatchEvent(new Event('change')); })()`);
  await p.js(`(() => { const c = document.getElementById('code'); c.value = 'forward 10\\n; my own program on ' + ${JSON.stringify(levelValue)}; c.dispatchEvent(new Event('input'));
    document.querySelector('[data-speed="2"]').click(); document.getElementById('tab-telemetry').click(); })()`);
  return p.js(state);
}

async function main() {
  const p = await launch({ width: W, height: H, hash: 'skipboot' });
  const shot = (n) => p.shot(path.join(OUT, W + 'x' + H + '-' + n + '.png'));
  try {
    // (a) the whole tour on four kinds of level
    for (const [value, seed, label] of [['1', null, 'level 1'], ['4', null, 'ice level 4'], ['7', null, 'bumper level 7'], ['challenge', 75, 'challenge seed 75']]) {
      const before = await setup(p, value, seed);
      const t0 = Date.now();
      await p.js("document.getElementById('demo').click()");
      const seen = [];
      let moved = null, mid = null;
      while (Date.now() - t0 < 70000) {
        const s = await p.js(state);
        if (!s.playing && seen.length) break;
        if (s.title !== before.title || s.level !== before.level) moved = s.title + ' / ' + s.level;
        if (s.guide && seen[seen.length - 1] !== s.guide) seen.push(s.guide);
        if (!mid && /dashed path/.test(s.guide)) { mid = s; await shot('demo-' + value + '-coach'); }
        await p.sleep(100);
      }
      const secs = (Date.now() - t0) / 1000;
      const after = await p.js(state);
      check('(a) ' + label + ': the tour stays on the level the whole time', !moved, moved);
      check('(a) ' + label + ': the tour finishes in about 40 s (' + secs.toFixed(1) + ' s)', secs < 45, secs.toFixed(1) + ' s');
      check('(a) ' + label + ': captions start with the goal and end "Fixed. Try the next level."',
        /^Starter with a small bug\. Goal: /.test(seen[0] || '') && seen.includes('RUN again') && seen[seen.length - 1] === 'Fixed. Try the next level.', JSON.stringify(seen).slice(0, 300));
      check('(a) ' + label + ': while it plays the page is inert, the button says Stop demo and the speed is 4x',
        mid && mid.inert >= 8 && mid.button === 'Stop demo' && mid.speed === '4', JSON.stringify(mid && { inert: mid.inert, button: mid.button, speed: mid.speed }));
      check('(a) ' + label + ': afterwards program, level, tab and speed are back and storage is unchanged', same(after, before), JSON.stringify(after).slice(0, 240));
    }
    const live = await p.js("({ role: document.getElementById('guide').getAttribute('role'), live: document.getElementById('guide').getAttribute('aria-live') })");
    check('captions use the existing aria-live region (the guide line)', live.role === 'status' && live.live === 'polite', JSON.stringify(live));

    // (b) cancel at three moments, on the ice level
    const before = await setup(p, '4');
    const cancels = [
      ['Stop button right away', async () => { await p.sleep(300); await p.js("document.getElementById('demo').click()"); }],
      ['Esc while the robot runs', async () => { await waitCaption(p, /^RUN/, 8000); await p.sleep(400); await key(p, 'Escape'); }],
      ['Stop during the coach step', async () => { await waitCaption(p, /SUGGEST A FIX/, 30000); await p.js("document.getElementById('demo').click()"); }]
    ];
    for (const [name, act] of cancels) {
      await p.js("document.getElementById('demo').click()");
      await act();
      const ended = await waitEnd(p, 3000);
      await p.sleep(200);
      const s = await p.js(state);
      check('(b) cancel, ' + name + ': state restored', ended && same(s, before), JSON.stringify(s).slice(0, 220));
    }

    // (c) user actions during the tour do nothing harmful (on level 1)
    const b1 = await setup(p, '1');
    await p.js("document.getElementById('demo').click()");
    await waitCaption(p, /^RUN/, 8000);
    await p.js("document.getElementById('run').click(); document.getElementById('run').click()");
    await p.js(pick('7'));
    await p.js("(() => { const c = document.getElementById('code'); c.value = 'forward 999'; c.dispatchEvent(new Event('input')); })()");
    await p.js("document.getElementById('reset').click(); document.querySelector('[data-speed=\"1\"]').click(); document.getElementById('tab-diagnosis').click()");
    await p.js("document.getElementById('code').focus()");
    await key(p, 'Enter', 2);
    const during = await p.js(state);
    check('(c) RUN, level change, typing, RESET, speed and Ctrl+Enter during the tour change nothing',
      during.playing && during.title === b1.title && during.level === '1' && during.speed === '4' &&
      during.code.startsWith('; starter: has a small bug') && !during.code.includes('forward 999'), JSON.stringify(during).slice(0, 220));
    const finished = await waitEnd(p, 60000);
    check('(c) the tour still finishes and restores the user state', finished && same(await p.js(state), b1), '');

    // (d) disabled while a coach search runs (level 5's starter takes a moment to search)
    await p.js(pick('5'));
    await p.js("localStorage.removeItem('lfr.program.5')");
    await p.js(pick('4'));
    await p.js(pick('5'));
    await p.js("document.querySelector('[data-speed=\"4\"]').click(); document.getElementById('run-instant').click(); document.querySelector('#coach button').click()");
    const busy = await p.js("({ demo: document.getElementById('demo').disabled, searching: !!document.querySelector('.coach-progress') })");
    await p.js("document.getElementById('demo').click()");
    const started = await p.js("document.getElementById('demo').getAttribute('aria-pressed')");
    await p.waitFor("!!document.querySelector('.coach-head')", 60000);
    const afterSearch = await p.js("document.getElementById('demo').disabled");
    check('(d) Watch demo is disabled while the coach searches, and enabled after', (!busy.searching || busy.demo) && started === 'false' && afterSearch === false, JSON.stringify([busy, started, afterSearch]));
    check('no page errors', p.errors.length === 0, p.errors.join(' | '));
  } finally { p.close(); }
  const failed = results.filter((r) => !r.ok).length;
  console.log(results.length - failed + ' of ' + results.length + ' checks passed at ' + W + 'x' + H);
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exit(1); });
