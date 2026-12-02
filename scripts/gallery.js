'use strict';
// Developer tool: the six Devpost gallery images at 1920x1080, 100% zoom. Each image is taken in its
// own fresh browser profile (empty storage), so no image shows a "passed" mark from an earlier run.
// Banners ("New: ...") are dismissed on images 1 to 5 so the subject is clear; image 6 is the card.
// Usage: node scripts/gallery.js [folder]   (default docs/screenshots/gallery)
const path = require('node:path');
const fs = require('node:fs');
const { launch } = require('./cdp');
const OUT = process.argv[2] || path.join(__dirname, '..', 'docs', 'screenshots', 'gallery');
const enc = encodeURIComponent;
const dismissAll = "(() => { for (let i = 0; i < 4; i++) { const b = document.getElementById('intro-banner'); if (b.hidden) break; document.getElementById('intro-dismiss').click(); } })()";
const SHOTS = [
  { file: '1-ice-slip.png', hash: 'autorun&level=4&t=60&code=' + enc('forward 450\nright 90\nforward 100\nright 90\nforward 450'),
    act: async (p) => { await p.js("document.querySelector('#why .cause') && document.querySelector('#why .cause').click()"); } },
  { file: '2-coach-fix.png', hash: 'autorun&level=4&t=60',
    act: async (p) => { await p.js("document.querySelector('#coach button').click()"); await p.waitFor("!!document.querySelector('.coach-head')", 120000); } },
  { file: '3-bumper-layouts.png', hash: 'autorun&level=7&t=30&code=' + enc('forward 150\nright 90\nforward 50') },
  { file: '4-challenge-150.png', hash: 'skipboot&level=c150', act: async (p) => { await p.js("document.getElementById('hint-box').open = true"); } },
  { file: '5-pass-next-level.png', hash: 'autorun&level=1&t=30&code=' + enc('forward 200\nright 90\nforward 100'), keepBurst: true },
  { file: '6-component-card.png', hash: 'skipboot&level=4', keepBanner: true,
    act: async (p) => { await p.js("document.getElementById('intro-more').click()"); } }
];
async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  for (const s of SHOTS) {
    const p = await launch({ width: 1920, height: 1080, hash: s.hash });
    try {
      const keys = await p.js('Object.keys(localStorage).filter((k) => k !== "lfr.lastLevel" && !(k === "lfr.passed" && ' + (s.file.startsWith('5') ? 'true' : 'false') + '))');
      if (!s.keepBanner) await p.js(dismissAll);
      if (s.act) await s.act(p);
      // The pass burst lasts 1.2 s from the end of the run: take that one at once.
      await p.sleep(s.keepBurst ? 150 : 400);
      await p.shot(path.join(OUT, s.file));
      const passedMarks = await p.js("Array.from(document.querySelectorAll('#level option')).filter((o) => /passed/.test(o.textContent)).map((o) => o.value)");
      console.log(s.file + '  storage before: ' + JSON.stringify(keys) + '  passed marks shown: ' + JSON.stringify(passedMarks) + (p.errors.length ? '  ERRORS: ' + p.errors.join(' | ') : ''));
    } finally { p.close(); }
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
