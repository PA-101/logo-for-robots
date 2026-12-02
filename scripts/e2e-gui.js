'use strict';
// Developer tool: browser checks for the final GUI run (R17).
//   - chapter themes: data-chapter, the badge text and the accent on the level title;
//   - "Levels passed N/9" goes up after a pass;
//   - component cards: the banner appears the first time, DISMISS hides it for good (also after a
//     reload), "learn more" opens the card, COMPONENTS reopens any card, "Try this line" appends the
//     example and UNDO puts the program back;
//   - with browser storage blocked the banners still work and nothing breaks;
//   - Watch demo never shows a banner or marks a card seen;
//   - the arena margin pattern never touches the maze, and the page does not scroll at 1366x768;
//   - with reduced motion the pass burst is a still frame.
// Usage: node scripts/e2e-gui.js [screenshot-folder]
const path = require('node:path');
const os = require('node:os');
const { launch } = require('./cdp');
const OUT = process.argv[2] || path.join(os.tmpdir(), 'lfr-e2e-gui');
const results = [];
const check = (name, ok, detail) => { results.push({ name, ok: !!ok, detail }); console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || !detail ? '' : '  -> ' + detail)); };
const pick = (v) => `(() => { const s = document.getElementById('level'); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event('change')); })()`;
const S = `(() => ({
  chapter: document.body.getAttribute('data-chapter'),
  badge: document.getElementById('chapter-badge').textContent,
  passed: document.getElementById('passed-count').textContent,
  titleColor: getComputedStyle(document.getElementById('level-title')).color,
  banner: !document.getElementById('intro-banner').hidden,
  bannerText: document.getElementById('intro-text').textContent,
  dialog: document.getElementById('components-dialog').open,
  card: document.getElementById('comp-title').textContent,
  code: document.getElementById('code').value,
  undo: !document.getElementById('comp-undo').hidden,
  seen: (() => { try { return localStorage.getItem('lfr.seen'); } catch (e) { return 'blocked'; } })(),
  scroll: document.documentElement.scrollHeight - innerHeight,
  clear: document.getElementById('arena').getAttribute('data-margin-clear')
}))()`;
async function main() {
  let p = await launch({ width: 1366, height: 768, hash: 'skipboot&level=4' });
  try {
    let s = await p.js(S);
    check('level 4: theme "grip", badge GRIP AND POWER, cyan level title', s.chapter === 'grip' && s.badge === 'GRIP AND POWER' && s.titleColor === 'rgb(92, 225, 255)', JSON.stringify(s));
    check('level 4: the first visit shows "New: Ice patches"', s.banner && s.bannerText === 'New: Ice patches', s.bannerText);
    check('level 4: the page does not scroll at 1366x768 with the banner shown', s.scroll <= 0, String(s.scroll));
    check('level 4: the margin pattern stays clear of the maze', s.clear === 'none' || parseFloat(s.clear) >= 0, s.clear);
    await p.shot(path.join(OUT, 'banner.png'));
    // DISMISS: the next new mechanic on this level (power) shows, then nothing.
    await p.js("document.getElementById('intro-dismiss').click()");
    s = await p.js(S);
    check('DISMISS: "Ice patches" goes and "New: The power command" comes next', s.banner && s.bannerText === 'New: The power command' && /"ice"/.test(s.seen), JSON.stringify({ t: s.bannerText, seen: s.seen }));
    // learn more: opens that card and marks it seen.
    await p.js("document.getElementById('intro-more').click()");
    await p.sleep(200);
    s = await p.js(S);
    check('"learn more" opens the power card and the banner is gone', s.dialog && s.card === 'THE POWER COMMAND' && !s.banner && /"power"/.test(s.seen), JSON.stringify({ d: s.dialog, c: s.card, b: s.banner, seen: s.seen }));
    await p.shot(path.join(OUT, 'card.png'));
    // Try this line, then UNDO.
    const before = s.code;
    await p.js("document.getElementById('comp-try').click()");
    s = await p.js(S);
    check('"Try this line" appends "power 70" on its own line, with UNDO offered', s.code === (before === '' || before.endsWith('\n') ? before : before + '\n') + 'power 70' && s.undo, JSON.stringify(s.code.slice(-30)));
    const stored = await p.js("localStorage.getItem('lfr.program.4')");
    check('the appended program is saved like typing', stored === s.code, JSON.stringify(stored && stored.slice(-20)));
    await p.js("document.getElementById('comp-undo').click()");
    s = await p.js(S);
    check('UNDO puts the program back exactly, and the UNDO button goes away', s.code === before && !s.undo, JSON.stringify(s.code.slice(-30)));
    await p.js("document.getElementById('components-close').click()");
    await p.sleep(150);
    // Reload: both level 4 cards are seen, so no banner.
    await p.open('skipboot&level=4');
    s = await p.js(S);
    check('after a reload level 4 shows no banner (both cards seen)', !s.banner, s.bannerText);
    // COMPONENTS reopens any card.
    await p.js("document.getElementById('components-btn').click()");
    await p.sleep(150);
    await p.js("document.querySelector('#comp-list [data-mech=\"bumper\"]').click()");
    s = await p.js(S);
    check('COMPONENTS reopens the cards, and any card can be picked (THE BUMPER)', s.dialog && s.card === 'THE BUMPER', s.card);
    const diagram = await p.js("(() => { const c = document.getElementById('comp-diagram'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lit = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 150) lit++; return lit; })()");
    check('the card diagram is drawn (lit pixels on its canvas)', diagram > 200, String(diagram));
    await p.js("document.getElementById('components-close').click()");
    await p.sleep(150);
    // Watch demo on level 1 (motors not seen yet): no banner while it plays, nothing marked seen.
    await p.js(pick('1'));
    s = await p.js(S);
    check('level 1: "New: Motors and battery" and the Basics theme', s.banner && s.bannerText === 'New: Motors and battery' && s.chapter === 'basics' && s.badge === 'BASICS', JSON.stringify(s));
    const seenBefore = s.seen;
    await p.js("document.getElementById('demo').click()");
    await p.sleep(2500);
    const during = await p.js(S);
    await p.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await p.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await p.sleep(400);
    s = await p.js(S);
    check('Watch demo: no banner while it plays, the seen list is unchanged, and the banner is back after', !during.banner && s.seen === seenBefore && s.banner, JSON.stringify({ during: during.banner, seen: s.seen, after: s.banner }));
    // A pass raises "Levels passed".
    await p.open('autorun&level=1&t=30&code=' + encodeURIComponent('forward 200\nright 90\nforward 100'));
    await p.sleep(300);
    s = await p.js(S);
    check('after passing level 1 the header says "Levels passed 1/9"', s.passed === 'Levels passed 1/9', s.passed);
    // Challenge: violet theme and the generated-levels card.
    await p.open('skipboot&level=c42');
    s = await p.js(S);
    check('challenge 42: theme "challenge", badge CHALLENGE, "New: Generated levels"', s.chapter === 'challenge' && s.badge === 'CHALLENGE' && s.bannerText === 'New: Generated levels', JSON.stringify(s));
    check('no page errors (storage on)', p.errors.length === 0, p.errors.join(' | '));
  } finally { p.close(); }
  // Storage blocked: the banner still shows, DISMISS still works for the session, no errors.
  p = await launch({ width: 1366, height: 768, hash: 'skipboot' });
  try {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: "Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } });" });
    await p.open('skipboot&level=7');
    let s = await p.js(S);
    check('storage blocked: level 7 shows "New: The bumper"', s.banner && s.bannerText === 'New: The bumper' && s.seen === 'blocked', JSON.stringify(s));
    await p.js("document.getElementById('intro-dismiss').click()");
    s = await p.js(S);
    check('storage blocked: DISMISS still works (the layouts card comes next)', s.banner && s.bannerText === 'New: Layouts A, B and C', s.bannerText);
    await p.js("document.getElementById('intro-dismiss').click()");
    s = await p.js(S);
    check('storage blocked: after both, no banner for the rest of the session', !s.banner, s.bannerText);
    check('storage blocked: no page errors', p.errors.length === 0, p.errors.join(' | '));
  } finally { p.close(); }
  // Reduced motion: the pass burst is the same still frame at two moments.
  p = await launch({ width: 1366, height: 768, hash: 'skipboot' });
  try {
    await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await p.open('autorun&level=1&t=30&code=' + encodeURIComponent('forward 200\nright 90\nforward 100'));
    const hash = "(() => { const c = document.getElementById('arena'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 2166136261; for (let i = 0; i < d.length; i += 7) { h ^= d[i]; h = Math.imul(h, 16777619) >>> 0; } return h; })()";
    await p.sleep(200);
    const h1 = await p.js(hash);
    await p.sleep(1500);
    const h2 = await p.js(hash);
    check('reduced motion: the pass burst is still (the arena is identical 1.5 s apart, past the 1.2 s burst)', h1 === h2, h1 + ' vs ' + h2);
  } finally { p.close(); }
  const failed = results.filter((r) => !r.ok).length;
  console.log(results.length - failed + ' of ' + results.length + ' checks passed');
  process.exitCode = failed ? 1 : 0;
}
main().catch((e) => { console.error(e); process.exit(1); });
