'use strict';
// Developer tool (close-out item 3): browser checks for Run instantly.
// On level 1, an ice level (4) and a bumper level (7), the instant result equals a live run of
// the same program: the verdict, the status line, the DIAGNOSIS text and the arena drawing (pixel
// hash). Afterwards RESET, SUGGEST A FIX and APPLY FIX still work, Shift+Enter runs instantly, and
// the button is disabled while Watch demo plays.
// Usage: node scripts/e2e-instant.js [screenshot-folder] [width] [height]
const path = require('node:path');
const os = require('node:os');
const { launch } = require('./cdp');
const OUT = process.argv[2] || path.join(os.tmpdir(), 'lfr-e2e-instant');
const W = Number(process.argv[3]) || 1366, H = Number(process.argv[4]) || 768;
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); };
const done = "/^(PASS|FAIL)/.test(document.getElementById('status').dataset.verdict || '') && !document.getElementById('run').disabled";
const pick = (v) => `(() => { const s = document.getElementById('level'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event('change')); })()`;
const type = (text) => `(() => { const c = document.getElementById('code'); c.value = ${JSON.stringify(text)}; c.dispatchEvent(new Event('input')); })()`;
// Everything a finished run shows, plus a hash of the arena pixels. The goal pulse and the stall blink
// animate with Date.now(), so the check pins Date.now to one value while it draws both snapshots.
const freeze = "void (window.__realNow = window.__realNow || Date.now, Date.now = () => 1700000000000)";
const unfreeze = "void (Date.now = window.__realNow || Date.now)";
const shown = `(() => { const c = document.getElementById('arena'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let h = 2166136261; for (let i = 0; i < d.length; i += 7) { h ^= d[i]; h = Math.imul(h, 16777619) >>> 0; }
  return { verdict: document.getElementById('status').dataset.verdict, status: document.getElementById('status').textContent,
    why: document.getElementById('why').textContent.replace(/SUGGEST A FIX[\\s\\S]*$/, ''), chips: document.getElementById('layout-chips').textContent,
    tab: document.querySelector('[role=tab][aria-selected=true]').id, arena: h, guide: document.getElementById('guide').textContent }; })()`;

async function key(p, k, mods) {
  const base = { key: k, code: k, windowsVirtualKeyCode: k === 'Enter' ? 13 : 0, modifiers: mods || 0 };
  await p.send('Input.dispatchKeyEvent', Object.assign({ type: 'keyDown' }, base, k === 'Enter' ? { text: '\r' } : {}));
  await p.send('Input.dispatchKeyEvent', Object.assign({ type: 'keyUp' }, base));
}

async function main() {
  const p = await launch({ width: W, height: H, hash: 'skipboot' });
  const shot = (n) => p.shot(path.join(OUT, W + 'x' + H + '-' + n + '.png'));
  try {
    await p.js("document.querySelector('[data-speed=\"4\"]').click()");
    const cases = [
      ['1', 'level 1 starter', null],
      ['4', 'ice level 4 at full power', 'forward 450\nright 90\nforward 100\nright 90\nforward 450'],
      ['7', 'bumper level 7, measured distances', 'forward 150\nright 90\nforward 50']
    ];
    for (const [id, label, text] of cases) {
      await p.js("localStorage.clear()");
      await p.js(pick(id === '1' ? '2' : '1'));
      await p.js(pick(id));
      if (text) await p.js(type(text));
      // live run
      await p.js("document.getElementById('run').click()");
      await p.waitFor(done, 90000);
      await p.js(freeze);
      await p.sleep(150);
      const live = await p.js(shown);
      await p.js(unfreeze);
      // instant run of the same program
      await p.js("document.getElementById('reset').click()");
      const t0 = Date.now();
      await p.js("document.getElementById('run-instant').click()");
      const ms = Date.now() - t0;
      await p.js(freeze);
      await p.sleep(150);
      const inst = await p.js(shown);
      await p.js(unfreeze);
      check(label + ': Run instantly shows exactly what the live run showed', JSON.stringify(inst) === JSON.stringify(live),
        JSON.stringify(Object.keys(live).filter((k) => live[k] !== inst[k]).map((k) => [k, live[k], inst[k]])).slice(0, 400));
      check(label + ': it finishes at once (' + ms + ' ms)', /^(PASS|FAIL)/.test(inst.verdict) && ms < 5000, inst.verdict + ' ' + ms + ' ms');
      await shot('instant-' + id);
    }

    // RESET, SUGGEST A FIX and APPLY FIX afterwards: level 1's starter, run instantly (it fails)
    await p.js("localStorage.clear()");
    await p.js(pick('2'));
    await p.js(pick('1'));
    await p.js("document.getElementById('run-instant').click()");
    await p.js("document.getElementById('reset').click()");
    const rs = await p.js("({ s: document.getElementById('status').textContent, v: document.getElementById('status').dataset.verdict, ro: document.getElementById('code').readOnly, run: document.getElementById('run').disabled, inst: document.getElementById('run-instant').disabled })");
    check('RESET after an instant run: READY, unlocked, both run buttons enabled', /READY/.test(rs.s) && rs.v === '' && !rs.ro && !rs.run && !rs.inst, JSON.stringify(rs));
    await p.js("document.getElementById('run-instant').click()");
    await p.js("document.querySelector('#coach button').click()");
    await p.waitFor("!!document.querySelector('.coach-head')", 120000);
    const head = await p.js("document.querySelector('.coach-head').textContent");
    await p.js("document.querySelector('#coach .btn.primary') && document.querySelector('#coach .btn.primary').click()");
    const ap = await p.js("({ guide: document.getElementById('guide').textContent, code: document.getElementById('code').value })");
    await p.js("document.getElementById('run-instant').click()");
    const after = await p.js("document.getElementById('status').dataset.verdict");
    check('SUGGEST A FIX and APPLY FIX work after an instant run, and the fix passes instantly',
      head === 'SUGGESTED FIX' && ap.guide === 'Fix applied. Press RUN.' && /^PASS: Reached the goal/.test(after), JSON.stringify({ head, ap, after }).slice(0, 220));

    // Shift+Enter in the editor
    await p.js(pick('1'));
    await p.js(type('forward 200\nright 90\nforward 100'));
    await p.js("document.getElementById('code').focus()");
    await key(p, 'Enter', 8);
    await p.sleep(150);
    const sh = await p.js("({ v: document.getElementById('status').dataset.verdict, code: document.getElementById('code').value })");
    check('Shift+Enter runs instantly and does not add a line', sh.v === 'PASS: Reached the goal in 5.9 s with 84% battery left.' && sh.code === 'forward 200\nright 90\nforward 100', JSON.stringify(sh));

    // disabled during Watch demo, and enabled again after it
    await p.js("document.getElementById('demo').click()");
    await p.sleep(400);
    const during = await p.js("({ d: document.getElementById('run-instant').disabled })");
    await p.js("document.getElementById('run-instant').click()");
    const still = await p.js("document.getElementById('demo').getAttribute('aria-pressed')");
    await p.js("document.getElementById('demo').click()");
    await p.sleep(300);
    const afterDemo = await p.js("({ d: document.getElementById('run-instant').disabled, code: document.getElementById('code').value })");
    check('Run instantly is disabled while Watch demo plays, and enabled after it', during.d && still === 'true' && !afterDemo.d && afterDemo.code === 'forward 200\nright 90\nforward 100', JSON.stringify([during, still, afterDemo]));
    check('the COMMANDS list names Shift+Enter', await p.js("/Shift\\+Enter runs it instantly/.test(document.getElementById('commands-pop').textContent)"));
    check('no page errors', p.errors.length === 0, p.errors.join(' | '));
  } finally { p.close(); }
  for (const r of results) console.log((r.ok ? 'ok   ' : 'FAIL ') + r.name + (r.ok || !r.detail ? '' : '  -> ' + r.detail));
  const failed = results.filter((r) => !r.ok).length;
  console.log(results.length - failed + ' of ' + results.length + ' checks passed at ' + W + 'x' + H);
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exit(1); });
