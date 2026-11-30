'use strict';
// Developer tool (UX redesign tasks 46-47): browser checks for the cause marker, the slip bar and
// the coach's suggested-path ghost. Counts arena pixels of the ring and ghost colours before and
// after each action, so the checks do not depend on the canvas transform.
// Usage: node scripts/e2e-markers.js [screenshot-folder] [width] [height]
const path = require('node:path');
const os = require('node:os');
const { launch } = require('./cdp');
const OUT = process.argv[2] || path.join(os.tmpdir(), 'lfr-e2e-markers');
const W = Number(process.argv[3]) || 1366, H = Number(process.argv[4]) || 768;
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); };
const done = "/^(PASS|FAIL)/.test(document.getElementById('status').dataset.verdict) && !document.getElementById('run').disabled";
const pick = (v) => `(() => { const s = document.getElementById('level'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event('change')); })()`;
const type = (text) => `(() => { const c = document.getElementById('code'); c.value = ${JSON.stringify(text)}; c.dispatchEvent(new Event('input')); })()`;
// Pixels close to an RGB colour in the arena canvas.
const count = (rgb) => `(() => { const c = document.getElementById('arena'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - ${rgb[0]}) < 24 && Math.abs(d[i + 1] - ${rgb[1]}) < 24 && Math.abs(d[i + 2] - ${rgb[2]}) < 24) n++; return n; })()`;
const FAIL = [255, 59, 48], GHOST = [159, 232, 180];
const frame = (p) => p.sleep(120);   // let one animation frame draw

async function main() {
  const p = await launch({ width: W, height: H, hash: 'skipboot' });
  const shot = (n) => p.shot(path.join(OUT, W + 'x' + H + '-' + n + '.png'));
  try {
    await p.js("document.querySelector('[data-speed=\"4\"]').click()");
    // Stall: click the root cause, a red ring appears and the legend names the time.
    await p.js(pick('1'));
    await p.js(type('forward 400'));
    await p.js("document.getElementById('run').click()");
    await p.waitFor(done, 30000);
    await frame(p);
    const before = await p.js(count(FAIL));
    const causeText = await p.js("document.querySelector('#why .cause').textContent");
    await p.js("document.querySelector('#why .cause').click()");
    await frame(p);
    const after = await p.js(count(FAIL));
    const legend = await p.js("({ hidden: document.getElementById('legend-marker').hidden, text: document.getElementById('legend-marker-text').textContent, pressed: document.querySelector('#why .cause').getAttribute('aria-pressed') })");
    const t = /at ([\d.]+) s/.exec(causeText);
    check('stall cause click: a red ring is drawn', after > before + 30, before + ' -> ' + after);
    check('stall cause click: the legend shows the cause and its time', !legend.hidden && t && legend.text === 'STALL at ' + t[1] + ' s' && legend.pressed === 'true', JSON.stringify(legend) + ' / ' + causeText.slice(0, 40));
    await shot('marker-stall');
    await p.js("document.getElementById('reset').click()");
    await frame(p);
    check('RESET clears the marker', (await p.js("document.getElementById('legend-marker').hidden")) && (await p.js(count(FAIL))) <= before, '');

    // Slip on ice at full power: the slip cause has the asked-for / grip-limit bar with its numbers.
    await p.js(pick('4'));
    await p.js(type('forward 450\nright 90\nforward 100\nright 90\nforward 450'));
    await p.js("document.getElementById('run').click()");
    await p.waitFor(done, 60000);
    const slip = await p.js(`(() => { const li = [...document.querySelectorAll('#why li')].find((l) => /slipped/.test(l.textContent));
      return li ? { cause: li.querySelector('.cause').textContent, bar: (li.querySelector('.slip-text') || {}).textContent, fills: [...li.querySelectorAll('.slip-fill')].map((f) => f.style.width) } : null; })()`);
    // Final polish item 7: the numbers are shown once, in the bar caption. The expected caption comes
    // from the same run simulated in Node (the simulation is deterministic).
    const ux = require('../ui.js'), sim = require('../sim.js'), lang = require('../lang.js'), lv = require('../levels.js'), ex = require('../explain.js');
    const ref = sim.runToEnd(lv.getLevel(4), lang.parse('forward 450\nright 90\nforward 100\nright 90\nforward 450').program);
    const want = ux.slipBar(ref.events, ex.fmt);
    const card = slip ? slip.cause + ' ' + slip.bar : '';
    const once = (s) => card.split(s).length - 1 === 1;
    check('slip card: the asked-for and grip-limit numbers appear once, in the bar caption', slip && slip.bar === want.text && once(ex.fmt(want.asked, 2) + ' N') && once(ex.fmt(want.limit, 2) + ' N') && !/ N, but /.test(slip.cause) && slip.fills[0] === '100%', JSON.stringify(slip));
    await p.js("[...document.querySelectorAll('#why .cause')].find((b) => /slipped/.test(b.textContent)).click()");
    await frame(p);
    check('slip cause click: the legend names the slip', /^SLIP at [\d.]+ s$/.test(await p.js("document.getElementById('legend-marker-text').textContent")));
    check('1366x768 with a long diagnosis: the page still does not scroll (the panel scrolls inside)', W !== 1366 || H !== 768 || await p.js('document.documentElement.scrollHeight <= innerHeight'));
    await shot('marker-slip');

    // Suggested path: shown after SUGGEST A FIX, before APPLY FIX, and gone after applying.
    await p.js(pick('1'));
    await p.js(type('forward 200\nright 90\nforward 50'));
    await p.js("document.getElementById('run').click()");
    await p.waitFor(done, 30000);
    await frame(p);
    const g0 = await p.js(count(GHOST));
    await p.js("document.querySelector('#coach button').click()");
    await p.waitFor("!!document.querySelector('.coach-head')", 20000);
    await frame(p);
    const g1 = await p.js(count(GHOST));
    const gl = await p.js("!document.getElementById('legend-ghost').hidden");
    check('coach: the dashed suggested path is drawn with a legend entry before APPLY FIX', g1 > g0 + 40 && gl, g0 + ' -> ' + g1 + ' legend ' + gl);
    await shot('coach-ghost');
    await p.js("document.querySelector('#coach .btn.primary').click()");
    await frame(p);
    const g2 = await p.js(count(GHOST));
    check('APPLY FIX clears the suggested path', g2 <= g0 + 5 && (await p.js("document.getElementById('legend-ghost').hidden")), String(g2));
    check('no page errors', p.errors.length === 0, p.errors.join(' | '));
  } finally { p.close(); }
  for (const r of results) console.log((r.ok ? 'ok   ' : 'FAIL ') + r.name + (r.ok || !r.detail ? '' : '  -> ' + r.detail));
  const failed = results.filter((r) => !r.ok).length;
  console.log(results.length - failed + ' of ' + results.length + ' checks passed at ' + W + 'x' + H);
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exit(1); });

