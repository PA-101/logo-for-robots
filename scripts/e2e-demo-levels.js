'use strict';
// Developer tool: Watch demo never leaves the level it was started on (user report, final GUI run
// Part 0: "Watch demo takes me back to level 1, demos level 1, then moves to level 2 and stops").
// In a fresh browser profile, for levels 2 to 9 and challenge seeds 42 and 150:
//   - select the level and record the selected level (picker value, plus the seed for a challenge);
//   - click Watch demo, record the selected level every 500 ms while it plays and at the end;
//   - check the tour demoed THAT level (its title stays, and its captions name that level's goal);
//   - start it again and cancel with Esc after about 3 s, then record the level once more.
// Also: after Run instantly, after APPLY and UNDO, with a saved program (after a reload), when the
// page was opened with a level hash, and that the last caption "Fixed. Try the next level." never
// navigates. Prints a table: level, start, during, end, result.
// Usage: node scripts/e2e-demo-levels.js [width] [height]
const { launch } = require('./cdp');
const W = Number(process.argv[2]) || 1366, H = Number(process.argv[3]) || 768;
const results = [];
const rows = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || !detail ? '' : '  -> ' + detail)); };
// The selected level: 'level 4' or 'challenge 42', with the title shown above the arena.
const SEL = `(() => { const v = document.getElementById('level').value;
  return { key: v === 'challenge' ? 'challenge ' + document.getElementById('seed').value : 'level ' + v,
    title: document.getElementById('level-title').textContent,
    objective: document.getElementById('level-objective').textContent,
    playing: document.getElementById('demo').getAttribute('aria-pressed') === 'true',
    guide: document.getElementById('guide').textContent,
    code: document.getElementById('code').value }; })()`;
const pick = (v) => `(() => { const s = document.getElementById('level'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event('change')); })()`;
const seed = (n) => `(() => { const f = document.getElementById('seed'); f.value = '${n}'; f.dispatchEvent(new Event('change')); })()`;
async function esc(p) {
  const base = { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 };
  await p.send('Input.dispatchKeyEvent', Object.assign({ type: 'keyDown' }, base));
  await p.send('Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, base));
}
async function select(p, target) {
  if (target.seed) { await p.js(pick('challenge')); await p.js(seed(target.seed)); }
  else await p.js(pick(String(target.id)));
  return p.js(SEL);
}
// Plays the whole tour, sampling every 500 ms. Returns the start, every sample, the end and captions.
async function playTour(p, maxMs) {
  const start = await p.js(SEL);
  await p.js("document.getElementById('demo').click()");
  const samples = [], captions = [];
  const t0 = Date.now();
  let started = false;
  while (Date.now() - t0 < maxMs) {
    const s = await p.js(SEL);
    if (s.playing) started = true;
    if (started && !s.playing) break;
    samples.push(s);
    if (captions[captions.length - 1] !== s.guide) captions.push(s.guide);
    await p.sleep(500);
  }
  await p.sleep(300);
  const end = await p.js(SEL);
  return { start, samples, captions, end, ms: Date.now() - t0, finished: started && !end.playing };
}
async function escTour(p) {
  await p.js("document.getElementById('demo').click()");
  await p.sleep(3000);
  const during = await p.js(SEL);
  await esc(p);
  await p.sleep(400);
  return { during, after: await p.js(SEL) };
}
function judge(label, start, tour, escRes) {
  const keys = tour.samples.map((s) => s.key);
  const moved = keys.filter((k) => k !== start.key);
  const titles = tour.samples.filter((s) => s.title !== start.title).map((s) => s.title);
  const firstCaption = tour.captions.find((c) => /^Starter with a small bug|^RUN|solution|passes as it is/i.test(c)) || '';
  // "fix" tours start with "Starter with a small bug. Goal: <objective>"; the others show the level's own solution.
  const namesLevel = tour.captions.some((c) => c.indexOf(start.objective) >= 0) || /solution|passes/i.test(tour.captions.join(' '));
  const lastFixed = tour.captions.some((c) => c === 'Fixed. Try the next level.');
  const ok = tour.finished && moved.length === 0 && titles.length === 0 && tour.end.key === start.key && tour.end.title === start.title &&
    namesLevel && (!escRes || (escRes.during.key === start.key && escRes.after.key === start.key && !escRes.after.playing));
  rows.push({ level: label, start: start.key, during: moved.length ? 'MOVED: ' + Array.from(new Set(moved)).join(', ') : 'same in ' + keys.length + ' samples',
    end: tour.end.key + (escRes ? ' (Esc: ' + escRes.after.key + ')' : ''), result: ok ? 'PASS' : 'FAIL' });
  check(label + ': the selected level stays ' + start.key + ' during the tour, at the end' + (escRes ? ' and after Esc' : '') + ', and the tour demos it (' + Math.round(tour.ms / 1000) + ' s' + (lastFixed ? ', ends "Fixed. Try the next level."' : '') + ')',
    ok, JSON.stringify({ moved, titles: titles.slice(0, 2), end: tour.end.key, finished: tour.finished, first: firstCaption, captions: tour.captions.slice(0, 3), esc: escRes && { during: escRes.during.key, after: escRes.after.key } }));
  return ok;
}
async function main() {
  // A fresh profile: launch() always starts Chrome with a new, empty user-data folder.
  let p = await launch({ width: W, height: H, hash: 'skipboot' });
  try {
    // The page itself writes only the last-level key on load; there are no programs and no passed marks.
    const keys = await p.js('Object.keys(localStorage).sort()');
    check('fresh profile: no saved programs and no passed marks at the start', keys.every((k) => k === 'lfr.lastLevel' || k === 'lfr.last'), JSON.stringify(keys));
    const targets = [2, 3, 4, 5, 6, 7, 8, 9].map((id) => ({ id, label: 'level ' + id })).concat([{ seed: 42, label: 'challenge 42' }, { seed: 150, label: 'challenge 150' }]);
    for (const t of targets) {
      const start = await select(p, t);
      check(t.label + ': selecting it shows it', start.key === t.label, start.key);
      const tour = await playTour(p, 90000);
      const escRes = await escTour(p);
      judge(t.label, start, tour, escRes);
    }
    // After Run instantly (level 4).
    let start = await select(p, { id: 4 });
    await p.js("document.getElementById('run-instant').click()");
    await p.sleep(300);
    judge('level 4 after Run instantly', start, await playTour(p, 90000));
    // After APPLY and UNDO (level 3).
    start = await select(p, { id: 3 });
    await p.js("document.getElementById('run-instant').click()");
    await p.sleep(300);
    await p.js("document.querySelector('#coach button').click()");
    await p.waitFor("!!document.querySelector('.coach-head')", 60000);
    const applied = await p.js("(() => { const b = document.querySelector('#coach .btn.primary'); if (!b) return false; b.click(); return true; })()");
    await p.sleep(300);
    const undone = await p.js("(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => /^UNDO/.test(x.textContent)); if (!b) return false; b.click(); return true; })()");
    await p.sleep(300);
    check('level 3: APPLY FIX and UNDO were both available', applied && undone, JSON.stringify({ applied, undone }));
    judge('level 3 after APPLY and UNDO', start, await playTour(p, 90000));
    // With a saved program (level 6): type a program, reload, then the tour; the program comes back.
    start = await select(p, { id: 6 });
    await p.js("(() => { const c = document.getElementById('code'); c.value = 'forward 20\\n; my saved program'; c.dispatchEvent(new Event('input')); })()");
    await p.open('skipboot');
    start = await p.js(SEL);
    check('saved program: after a reload the page is back on level 6 with the saved program', start.key === 'level 6' && /my saved program/.test(start.code), start.key + ' ' + JSON.stringify(start.code));
    const savedTour = await playTour(p, 90000);
    judge('level 6 with a saved program', start, savedTour);
    check('saved program: it is in the editor again after the tour', /my saved program/.test(savedTour.end.code), JSON.stringify(savedTour.end.code));
  } finally { p.close(); }
  // Opened with a level hash, in another fresh profile: #level=8 and #level=c42.
  for (const [hash, label] of [['skipboot&level=8', 'level 8'], ['skipboot&level=c42', 'challenge 42']]) {
    p = await launch({ width: W, height: H, hash });
    try {
      const start = await p.js(SEL);
      check('opened with #' + hash + ': the page shows ' + label, start.key === label, start.key);
      const tour = await playTour(p, 90000);
      judge(label + ' opened with a level hash', start, tour);
      // The last caption never navigates: wait 2 s more and check again.
      await p.sleep(2000);
      const later = await p.js(SEL);
      check(label + ' (hash): 2 s after "Fixed. Try the next level." the level is still ' + label, later.key === label, later.key);
      check(label + ' (hash): no page errors', p.errors.length === 0, p.errors.join(' | '));
    } finally { p.close(); }
  }
  console.log('');
  console.log('| level | start | during | end | result |');
  console.log('|---|---|---|---|---|');
  for (const r of rows) console.log('| ' + [r.level, r.start, r.during, r.end, r.result].join(' | ') + ' |');
  const failed = results.filter((r) => !r.ok).length;
  console.log(results.length - failed + ' of ' + results.length + ' checks passed at ' + W + 'x' + H);
  process.exitCode = failed ? 1 : 0;
}
main().catch((e) => { console.error(e); process.exit(1); });
