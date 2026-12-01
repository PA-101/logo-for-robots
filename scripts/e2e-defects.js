'use strict';
// Developer tool (final polish run): browser regression checks for defects D1 to D4 in
// .kiro/defect-log.md. Each check failed before its fix.
// Usage: node scripts/e2e-defects.js
const { launch } = require('./cdp');
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); };
const done = "/^(PASS|FAIL)/.test(document.getElementById('status').dataset.verdict || '') && !document.getElementById('run').disabled";
const pick = (v) => `(() => { const s = document.getElementById('level'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event('change')); })()`;
const type = (text) => `(() => { const c = document.getElementById('code'); c.value = ${JSON.stringify(text)}; c.dispatchEvent(new Event('input')); })()`;

async function main() {
  const p = await launch({ width: 1366, height: 768, hash: 'skipboot' });
  try {
    // D1: the status line must not be a live region that re-announces every frame.
    const live = await p.js(`(() => { const s = document.getElementById('status'); const g = document.getElementById('guide');
      const isLive = (n) => n.getAttribute('aria-live') && n.getAttribute('aria-live') !== 'off' || ['status', 'log', 'alert'].includes(n.getAttribute('role'));
      return { status: isLive(s), guide: isLive(g) }; })()`);
    await p.js(pick('1'));
    await p.js(type('forward 200\nright 90\nforward 100'));
    await p.js("window.__changes = 0; new MutationObserver(() => window.__changes++).observe(document.getElementById('status'), { childList: true, subtree: true, characterData: true }); document.getElementById('run').click()");
    await p.sleep(2000);
    const changes = await p.js('window.__changes');
    check('D1: the status line is not a live region (it changes ' + changes + ' times in 2 s), and the guide line still is', !live.status && live.guide, JSON.stringify(live));
    await p.waitFor(done, 30000);

    // D2: JUMP TO must not overwrite the user's saved program for that level.
    await p.js(pick('4'));
    await p.js(type('power 55\nforward 10\n; my own work'));
    await p.js("[...document.querySelectorAll('#shortcuts .btn')].find((b) => /^Grip/.test(b.textContent)).click()");
    const shown = await p.js("document.getElementById('code').value.split('\\n')[0]");
    await p.js(pick('2'));
    await p.open('skipboot');
    await p.js(pick('4'));
    const back = await p.js("document.getElementById('code').value");
    check('D2: JUMP TO shows its lesson starter but keeps the saved program for that level', shown.startsWith('; Level 4 at full power') && back === 'power 55\nforward 10\n; my own work', JSON.stringify([shown, back]));

    // D3: the seed controls are locked like the level picker during a run.
    await p.js(pick('challenge'));
    await p.js("document.querySelector('[data-speed=\"1\"]').click(); document.getElementById('run').click()");
    await p.sleep(300);
    const lock = await p.js("({ seed: document.getElementById('seed').disabled, prev: document.getElementById('seed-prev').disabled, next: document.getElementById('seed-next').disabled, level: document.getElementById('level').disabled })");
    await p.js("document.getElementById('seed-next').click()");
    const still = await p.js("({ title: document.getElementById('level-title').textContent, running: document.getElementById('run').disabled })");
    check('D3: during a run SEED, PREV and NEXT are disabled, and NEXT does not change level', lock.seed && lock.prev && lock.next && lock.level && still.running && /\(seed 1\)/.test(still.title), JSON.stringify([lock, still]));
    await p.js("document.getElementById('reset').click()");
    const unlocked = await p.js("({ seed: document.getElementById('seed').disabled, prev: document.getElementById('seed-prev').disabled, next: document.getElementById('seed-next').disabled })");
    check('D3: after RESET they are enabled again', !unlocked.seed && !unlocked.prev && !unlocked.next, JSON.stringify(unlocked));

    // D4: a change of devicePixelRatio at the same CSS size rebuilds the canvases sharply.
    await p.send('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 2, mobile: false });
    await p.sleep(400);
    const dpr = await p.js("(() => { const a = document.getElementById('arena'), g = document.getElementById('graph'); return { dpr: devicePixelRatio, a: [a.width, Math.round(a.getBoundingClientRect().width * devicePixelRatio)], g: [g.width, Math.round(g.getBoundingClientRect().width * devicePixelRatio)] }; })()");
    await p.send('Emulation.clearDeviceMetricsOverride');
    check('D4: at device pixel ratio 2 the canvases have 2x pixels', dpr.dpr === 2 && Math.abs(dpr.a[0] - dpr.a[1]) <= 2 && (dpr.g[1] === 0 || Math.abs(dpr.g[0] - dpr.g[1]) <= 2), JSON.stringify(dpr));
    check('no page errors', p.errors.length === 0, p.errors.join(' | '));
  } finally { p.close(); }
  for (const r of results) console.log((r.ok ? 'ok   ' : 'FAIL ') + r.name + (r.ok || !r.detail ? '' : '  -> ' + r.detail));
  const failed = results.filter((r) => !r.ok).length;
  console.log(results.length - failed + ' of ' + results.length + ' checks passed');
  process.exitCode = failed ? 1 : 0;
}
main().catch((e) => { console.error(e); process.exit(1); });
