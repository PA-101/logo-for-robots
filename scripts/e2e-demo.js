'use strict';
// Developer tool (final run item 2): browser checks for Watch demo.
//   (a) the tour finishes in under 35 s and restores the user's level, program, tab and speed,
//       without writing to browser storage;
//   (b) cancelling at three different moments (Stop button at once, Esc mid-run, Stop during the
//       coach step) restores the same state;
//   (c) clicking RUN, changing the level, typing, Ctrl+Enter and RESET during the tour change
//       nothing, and the tour still finishes and restores.
// Usage: node scripts/e2e-demo.js [screenshot-folder] [width] [height]
const path = require('node:path');
const os = require('node:os');
const { launch } = require('./cdp');
const OUT = process.argv[2] || path.join(os.tmpdir(), 'lfr-e2e-demo');
const W = Number(process.argv[3]) || 1366, H = Number(process.argv[4]) || 768;
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); };

const USER = { level: '4', code: 'power 70\nforward 450\n; my own program', speed: '2', tab: 'tab-telemetry' };
const state = `(() => ({
  title: document.getElementById('level-title').textContent,
  level: document.getElementById('level').value,
  code: document.getElementById('code').value,
  tab: document.querySelector('[role=tab][aria-selected=true]').id,
  speed: (document.querySelector('[data-speed].active') || {}).dataset.speed,
  storage: JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])),
  playing: document.getElementById('demo').getAttribute('aria-pressed') === 'true',
  guide: document.getElementById('guide').textContent,
  inert: document.querySelectorAll('[inert]').length,
  button: document.getElementById('demo').textContent
}))()`;
const sameAsUser = (s, before) => s.level === USER.level && s.code === USER.code && s.tab === USER.tab && s.speed === USER.speed &&
  s.storage === before.storage && !s.playing && s.inert === 0 && s.button === 'Watch demo' && s.title === 'Level 4: Ice Hairpin';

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

async function main() {
  const p = await launch({ width: W, height: H, hash: 'skipboot' });
  const shot = (n) => p.shot(path.join(OUT, W + 'x' + H + '-' + n + '.png'));
  try {
    // The user's own setup: level 4, their program, 2x speed, TELEMETRY tab.
    await p.js(`(() => { const s = document.getElementById('level'); s.value = '4'; s.dispatchEvent(new Event('change'));
      const c = document.getElementById('code'); c.value = ${JSON.stringify(USER.code)}; c.dispatchEvent(new Event('input'));
      document.querySelector('[data-speed="2"]').click(); document.getElementById('tab-telemetry').click(); })()`);
    const before = await p.js(state);
    check('setup: the user state is in place', before.level === '4' && before.code === USER.code && before.speed === '2' && before.tab === USER.tab, JSON.stringify(before).slice(0, 160));

    // (a) the whole tour
    const t0 = Date.now();
    await p.js("document.getElementById('demo').click()");
    const seen = [];
    let mid = null;
    while (Date.now() - t0 < 40000) {
      const s = await p.js(state);
      if (!s.playing && seen.length) break;
      if (s.guide && seen[seen.length - 1] !== s.guide) seen.push(s.guide);
      if (!mid && /dashed path/.test(s.guide)) { mid = s; await shot('demo-coach'); }
      await p.sleep(100);
    }
    const secs = (Date.now() - t0) / 1000;
    const after = await p.js(state);
    check('(a) the tour finishes in under 35 s', secs < 35, secs.toFixed(1) + ' s');
    check('(a) captions appear in order in the guide line', seen[0] === 'A program with a small bug' && seen.includes('RUN again') &&
      seen.indexOf('Fixed. Now try the ice levels.') === seen.length - 1, JSON.stringify(seen));
    check('(a) while playing, the rest of the page is inert and the button says Stop demo', mid && mid.inert >= 8 && mid.button === 'Stop demo' && mid.speed === '4', JSON.stringify(mid && { inert: mid.inert, button: mid.button, speed: mid.speed }));
    check('(a) afterwards level, program, tab and speed are restored, and storage is unchanged', sameAsUser(after, before), JSON.stringify(after).slice(0, 220));
    const live = await p.js("({ role: document.getElementById('guide').getAttribute('role'), live: document.getElementById('guide').getAttribute('aria-live') })");
    check('(a) captions use the existing aria-live region', live.role === 'status' && live.live === 'polite', JSON.stringify(live));
    await shot('demo-after');

    // (b) cancel at three moments
    const cancels = [
      ['Stop button right away', async () => { await p.sleep(300); await p.js("document.getElementById('demo').click()"); }],
      ['Esc while the robot runs', async () => { await waitCaption(p, /^RUN: /, 8000); await p.sleep(400); await key(p, 'Escape'); }],
      ['Stop during the coach step', async () => { await waitCaption(p, /SUGGEST A FIX/, 15000); await p.js("document.getElementById('demo').click()"); }]
    ];
    for (const [name, act] of cancels) {
      await p.js("document.getElementById('demo').click()");
      await act();
      const ended = await waitEnd(p, 3000);
      await p.sleep(200);
      const s = await p.js(state);
      check('(b) cancel, ' + name + ': state restored', ended && sameAsUser(s, before), JSON.stringify(s).slice(0, 220));
    }

    // (c) user actions during the tour do nothing harmful
    await p.js("document.getElementById('demo').click()");
    await waitCaption(p, /^RUN: /, 8000);
    await p.js("document.getElementById('run').click(); document.getElementById('run').click()");
    await p.js("(() => { const s = document.getElementById('level'); s.value = '7'; s.dispatchEvent(new Event('change')); })()");
    await p.js("(() => { const c = document.getElementById('code'); c.value = 'forward 999'; c.dispatchEvent(new Event('input')); })()");
    await p.js("document.getElementById('reset').click(); document.querySelector('[data-speed=\"1\"]').click(); document.getElementById('tab-diagnosis').click()");
    await p.js("document.getElementById('code').focus()");
    await key(p, 'Enter', 2);
    const during = await p.js(state);
    check('(c) RUN, level change, typing, RESET, speed and Ctrl+Enter during the tour change nothing',
      during.playing && during.title === 'Level 1: First Steps' && during.level === '1' && during.speed === '4' &&
      during.code.startsWith('; starter: has a small bug') && !during.code.includes('forward 999'), JSON.stringify(during).slice(0, 220));
    const finished = await waitEnd(p, 40000);
    const s3 = await p.js(state);
    check('(c) the tour still finishes and restores the user state', finished && sameAsUser(s3, before), JSON.stringify(s3).slice(0, 220));
    check('no page errors', p.errors.length === 0, p.errors.join(' | '));
  } finally { p.close(); }
  for (const r of results) console.log((r.ok ? 'ok   ' : 'FAIL ') + r.name + (r.ok || !r.detail ? '' : '  -> ' + r.detail));
  const failed = results.filter((r) => !r.ok).length;
  console.log(results.length - failed + ' of ' + results.length + ' checks passed at ' + W + 'x' + H);
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exit(1); });
