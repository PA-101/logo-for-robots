'use strict';
// Final GUI run (R17): chapter themes, component cards and arena polish. Pure helpers only; the
// browser checks are in scripts/e2e-gui.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const ux = require('../ui.js');
const levels = require('../levels.js');
const gen = require('../gen.js');
const { parse } = require('../lang.js');
const { forAll } = require('./helpers.js');
const css = fs.readFileSync(path.join(__dirname, '..', 'style.css'), 'utf8');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const ch = (seed) => Object.assign(levels.buildLevel(gen.generate(seed)), { seed, chapter: 'challenge' });

function lum(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

test('R17.1 chapterTheme: Basics green, Grip and Power cyan, Bumpers amber, Challenge violet', () => {
  const ids = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((id) => ux.chapterTheme(levels.getLevel(id)).id);
  assert.deepStrictEqual(ids, ['basics', 'basics', 'basics', 'grip', 'grip', 'grip', 'bumpers', 'bumpers', 'bumpers']);
  assert.strictEqual(ux.chapterTheme(ch(42)).id, 'challenge');
  assert.strictEqual(ux.chapterTheme(null).id, 'basics');
  assert.deepStrictEqual(Object.values(ux.CHAPTER_THEMES).map((t) => t.accent), ['#33ff66', '#5ce1ff', '#ffb000', '#d9a0ff']);
});

test('R17.1 every chapter accent has at least 7:1 contrast as text on the panel and page backgrounds, and style.css uses it', () => {
  for (const t of Object.values(ux.CHAPTER_THEMES)) {
    assert.ok(contrast(t.accent, '#0a110a') >= 7, t.id + ' on the panel: ' + contrast(t.accent, '#0a110a').toFixed(2));
    assert.ok(contrast(t.accent, '#050805') >= 7, t.id + ' on the page: ' + contrast(t.accent, '#050805').toFixed(2));
    assert.ok(new RegExp('body\\[data-chapter="' + t.id + '"\\][^{]*\\{[^}]*--accent:\\s*' + t.accent, 'i').test(css), 'style.css sets --accent for ' + t.id);
  }
});

test('R17.2 passedCount counts only the 9 handpicked levels; the header text is "Levels passed N/9"', () => {
  assert.strictEqual(ux.passedCount([]), 0);
  assert.strictEqual(ux.passedCount(['1', '9', 'c1', 'c150', '1']), 2);
  assert.strictEqual(ux.passedCount(['1', '2', '3', '4', '5', '6', '7', '8', '9']), 9);
  assert.strictEqual(ux.passedCount(null), 0);
  assert.strictEqual(ux.passedText(3), 'Levels passed 3/9');
  assert.ok(/id="passed-count"/.test(html) && /id="chapter-badge"/.test(html), 'the header has the count and the badge');
});

test('R17.3 the seven mechanics, in order; every example line parses and every text is one sentence', () => {
  assert.deepStrictEqual(ux.MECHANICS.map((m) => m.id), ['motors', 'ice', 'power', 'wall-ahead', 'bumper', 'layouts', 'challenge']);
  for (const m of ux.MECHANICS) {
    const p = parse(m.example);
    assert.strictEqual(p.ok, true, m.id + ': ' + JSON.stringify(p.errors));
    assert.ok(/^[^.]+\.$/.test(m.sentence.replace(/\d\.\d/g, '')), m.id + ' is one sentence: ' + m.sentence);
    assert.strictEqual(ux.bannerText(m.id), 'New: ' + m.name);
  }
  assert.strictEqual(ux.bannerText('nope'), '');
});

test('R17.3 newMechanics: each mechanic is introduced on the first level whose map or reference uses it', () => {
  const got = {};
  for (let id = 1; id <= 9; id++) got[id] = ux.newMechanics(levels.getLevel(id), levels.getLayouts(id), levels);
  assert.deepStrictEqual(got, { 1: ['motors'], 2: [], 3: [], 4: ['ice', 'power'], 5: [], 6: [], 7: ['bumper', 'layouts'], 8: [], 9: ['wall-ahead'] });
  // The same answer from first principles: level 3 has slick floor, not ice, so ice starts at level 4.
  assert.strictEqual(ux.floorLegend(levels.getLevel(3)), 'slick floor');
  assert.strictEqual(ux.floorLegend(levels.getLevel(4)), 'ice');
  for (const seed of [1, 42, 150]) assert.deepStrictEqual(ux.newMechanics(ch(seed), [ch(seed)], levels), ['challenge']);
  assert.deepStrictEqual(ux.newMechanics(null, null, levels), []);
});

test('R17.3 introQueue drops the seen ones and keeps the order', () => {
  assert.deepStrictEqual(ux.introQueue(['bumper', 'layouts'], []), ['bumper', 'layouts']);
  assert.deepStrictEqual(ux.introQueue(['bumper', 'layouts'], ['bumper']), ['layouts']);
  assert.deepStrictEqual(ux.introQueue(['bumper'], ['bumper']), []);
  assert.deepStrictEqual(ux.introQueue(null, null), []);
});

test('R17.5 parseSeen: known ids only, each once; corrupt, hostile or huge values give an empty or cleaned list', () => {
  assert.deepStrictEqual(ux.parseSeen('["ice","ice","motors"]'), ['ice', 'motors']);
  assert.deepStrictEqual(ux.parseSeen('["ice","__proto__",1,null,"ICE"]'), ['ice']);
  for (const bad of [null, undefined, '', 'x', '{}', '"ice"', '[' + '"ice",'.repeat(800) + '"ice"]']) assert.deepStrictEqual(ux.parseSeen(bad), [], String(bad).slice(0, 20));
});

test('R17.5 createStore keeps seen cards and never throws; the Watch demo store never writes them', () => {
  const mem = {};
  const fake = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); } };
  const st = ux.createStore(() => fake);
  assert.deepStrictEqual(st.getSeen(), []);
  assert.strictEqual(st.addSeen('ice'), true);
  assert.strictEqual(st.addSeen('ice'), true);
  assert.deepStrictEqual(st.getSeen(), ['ice']);
  assert.strictEqual(mem['lfr.seen'], '["ice"]');
  const ro = ux.readOnlyStore(st);
  assert.strictEqual(ro.addSeen('motors'), false);
  assert.deepStrictEqual(ro.getSeen(), ['ice']);
  const broken = ux.createStore(() => { throw new Error('blocked'); });
  assert.deepStrictEqual(broken.getSeen(), []);
  assert.strictEqual(broken.addSeen('ice'), false);
  const full = ux.createStore(() => ({ getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('full'); } }));
  assert.deepStrictEqual(full.getSeen(), []);
  assert.strictEqual(full.addSeen('ice'), false);
});

test('R17.4 appendLine puts the example on a line of its own at the end', () => {
  assert.strictEqual(ux.appendLine('', 'power 60'), 'power 60');
  assert.strictEqual(ux.appendLine('forward 50', 'power 60'), 'forward 50\npower 60');
  assert.strictEqual(ux.appendLine('forward 50\n', 'power 60'), 'forward 50\npower 60');
  assert.strictEqual(ux.appendLine(null, 'until-bump'), 'until-bump');
});

test('R17.6 marginPattern: one shape per chapter, none of them hatching or a skid-mark bar', () => {
  assert.deepStrictEqual(['basics', 'grip', 'bumpers', 'challenge', 'x'].map(ux.marginPattern), ['dots', 'plus', 'triangles', 'rings', 'dots']);
});

test('R17.6 property: margin pattern points never touch the maze rectangle and stay on the canvas', () => {
  forAll(1717, 300, (rng) => {
    const W = rng.int(200, 900), H = rng.int(150, 700);
    const rect = { x: rng.int(0, 60), y: rng.int(0, 60) };
    rect.w = rng.int(20, Math.max(20, W - rect.x)); rect.h = rng.int(20, Math.max(20, H - rect.y));
    const r = rng.int(1, 5), gap = rng.int(0, 6), step = rng.int(10, 30);
    for (const pt of ux.marginPoints(W, H, rect, step, r, gap)) {
      const clear = pt.x + r + gap < rect.x || pt.x - r - gap > rect.x + rect.w || pt.y + r + gap < rect.y || pt.y - r - gap > rect.y + rect.h;
      assert.ok(clear, 'point ' + JSON.stringify(pt) + ' touches ' + JSON.stringify(rect));
      assert.ok(pt.x - r >= 0 && pt.y - r >= 0 && pt.x + r <= W && pt.y + r <= H, 'on the canvas');
    }
  });
});

test('R17.7 shellGlow follows the charge and trailAlpha follows the speed, both clamped', () => {
  let prev = -1;
  for (let f = 0; f <= 1.0001; f += 0.1) { const g = ux.shellGlow(f); assert.ok(g.blur > prev); prev = g.blur; }
  assert.deepStrictEqual(ux.shellGlow(-5), ux.shellGlow(0));
  assert.deepStrictEqual(ux.shellGlow(7), ux.shellGlow(1));
  assert.deepStrictEqual(ux.shellGlow(NaN), ux.shellGlow(0));
  assert.ok(ux.trailAlpha(0, 0.8) < ux.trailAlpha(0.4, 0.8) && ux.trailAlpha(0.4, 0.8) < ux.trailAlpha(0.8, 0.8));
  assert.strictEqual(ux.trailAlpha(5, 0.8), 1);
  assert.strictEqual(ux.trailAlpha(-0.8, 0.8), 1, 'driving backward fast is fast too');
  assert.strictEqual(ux.trailAlpha(1, 0), 0.2);
});

test('R17.8 burstParticles is deterministic; burstState lasts at most 1.2 s and is still under reduced motion', () => {
  assert.deepStrictEqual(ux.burstParticles(7, 24), ux.burstParticles(7, 24));
  assert.strictEqual(ux.burstParticles(7, 24).length, 24);
  assert.notDeepStrictEqual(ux.burstParticles(7, 24), ux.burstParticles(8, 24));
  assert.strictEqual(ux.BURST_MS, 1200);
  assert.strictEqual(ux.burstState(0, false).on, true);
  assert.strictEqual(ux.burstState(1200, false).on, true);
  assert.strictEqual(ux.burstState(1201, false).on, false);
  assert.strictEqual(ux.burstState(-1, false).on, false);
  assert.ok(ux.burstState(600, false).reach > ux.burstState(100, false).reach);
  assert.deepStrictEqual(ux.burstState(0, true), ux.burstState(5000, true), 'reduced motion: the same still frame at any time');
});

test('R17.4 the page has the COMPONENTS button beside COMMANDS and the cards dialog', () => {
  assert.ok(/id="commands-btn"[^>]*>COMMANDS<\/button>\s*<button id="components-btn"[^>]*>COMPONENTS<\/button>/.test(html), 'COMPONENTS right after COMMANDS');
  assert.ok(/<dialog id="components-dialog"/.test(html));
  assert.ok(/id="intro-banner"/.test(html), 'the banner sits in the objective area');
});
