'use strict';
// Final run item 6: the pure checks of scripts/verify-submission.js, on good and bad inputs, plus the
// real repository without the suite step (that step would start this test file again).
const test = require('node:test');
const assert = require('node:assert');
const v = require('../scripts/verify-submission.js');

test('relative asset paths: only relative script and style paths pass', () => {
  assert.deepStrictEqual(v.assetPaths('<link rel="stylesheet" href="style.css"><script src="lang.js"></script>'), ['style.css', 'lang.js']);
  assert.strictEqual(v.checkRelativeAssets('<script src="ui.js"></script><link href="./style.css">').status, 'PASS');
  for (const bad of ['https://cdn.example/x.js', 'http://x/y.js', '//cdn.example/x.js', '/abs/ui.js', 'file:///C:/x.js', 'data:text/javascript,1']) {
    const r = v.checkRelativeAssets('<script src="ui.js"></script><script src="' + bad + '"></script>');
    assert.strictEqual(r.status, 'FAIL', bad);
    assert.ok(r.detail.includes(bad), r.detail);
  }
  assert.strictEqual(v.checkRelativeAssets('<p>no assets</p>').status, 'FAIL', 'a page with no assets is suspicious');
});

test('no http(s) URLs in app files', () => {
  assert.deepStrictEqual(v.findUrls('see https://a.example/x and http://b.example.'), ['https://a.example/x', 'http://b.example.']);
  assert.strictEqual(v.checkNoUrls([{ name: 'a.js', text: 'var x = 1;' }]).status, 'PASS');
  const r = v.checkNoUrls([{ name: 'a.js', text: 'ok' }, { name: 'b.js', text: 'fetch("https://evil.example/api")' }]);
  assert.strictEqual(r.status, 'FAIL');
  assert.ok(r.detail.startsWith('b.js: https://evil.example/api'), r.detail);
});

test('placeholders: FAIL in README.md, WARN in docs/', () => {
  assert.strictEqual(v.countPlaceholders('a [YOU: x] b [YOU: y]'), 2);
  assert.strictEqual(v.checkReadmePlaceholders('all done').status, 'PASS');
  assert.strictEqual(v.checkReadmePlaceholders('fill [YOU: name]').status, 'FAIL');
  assert.strictEqual(v.checkDocPlaceholders([{ name: 'docs/a.md', text: 'done' }]).status, 'PASS');
  const w = v.checkDocPlaceholders([{ name: 'docs/a.md', text: '[YOU: one] [YOU: two]' }, { name: 'docs/b.md', text: 'done' }]);
  assert.strictEqual(w.status, 'WARN');
  assert.strictEqual(w.detail, 'docs/a.md (2)');
});

test('README live link, mcp.json, agents and hooks', () => {
  assert.strictEqual(v.checkReadmeLive('Live: ' + v.LIVE_URL).status, 'PASS');
  assert.strictEqual(v.checkReadmeLive('Live: https://pa-101.github.io/other/').status, 'FAIL');
  assert.strictEqual(v.checkMcpJson('{"mcpServers":{"sim-mcp":{"command":"node"}}}').status, 'PASS');
  for (const bad of [null, '{bad json', '{}', '{"mcpServers":{}}']) assert.strictEqual(v.checkMcpJson(bad).status, 'FAIL', String(bad));
  const agent = (n) => ({ name: n + '.md', text: '---\nname: ' + n + '\ntools: ["read"]\n---\nbody' });
  assert.strictEqual(v.checkAgents([agent('a'), agent('b')]).status, 'PASS');
  assert.strictEqual(v.checkAgents([agent('a'), { name: 'notes.md', text: 'no front matter' }]).status, 'FAIL');
  const hook = (n) => ({ name: n + '.json', text: JSON.stringify({ version: 'v1', hooks: [{ name: n }] }) });
  assert.strictEqual(v.checkHooks([hook('a'), hook('b')]).status, 'PASS');
  assert.strictEqual(v.checkHooks([hook('a'), { name: 'b.json', text: '{"version":"v1","hooks":[]}' }]).status, 'FAIL');
  assert.strictEqual(v.checkHooks([hook('a'), { name: 'b.json', text: 'not json' }]).status, 'FAIL');
});

test('required docs, .kiro not ignored, and the suite summary', () => {
  assert.strictEqual(v.checkRequiredDocs(v.REQUIRED_DOCS).status, 'PASS');
  const miss = v.checkRequiredDocs(v.REQUIRED_DOCS.filter((d) => d !== 'docs/video-script.md'));
  assert.strictEqual(miss.status, 'FAIL');
  assert.strictEqual(miss.detail, 'missing: docs/video-script.md');
  assert.strictEqual(v.checkKiroNotIgnored(true, { status: 1, stdout: '' }).status, 'PASS');
  assert.strictEqual(v.checkKiroNotIgnored(true, { status: 0, stdout: '.gitignore:1:.kiro\t.kiro' }).status, 'FAIL');
  assert.strictEqual(v.checkKiroNotIgnored(false, { status: 1 }).status, 'FAIL');
  assert.strictEqual(v.checkKiroNotIgnored(true, { status: null }).status, 'FAIL');
  const out = 'x\n\u2139 tests 372\n\u2139 suites 0\n\u2139 pass 372\n\u2139 fail 0\n';
  assert.deepStrictEqual(v.parseTestSummary(out), { tests: 372, pass: 372, fail: 0 });
  assert.deepStrictEqual(v.parseTestSummary('\u00e2\u201e\u00b9 tests 5\n\u00e2\u201e\u00b9 pass 4\n\u00e2\u201e\u00b9 fail 1'), { tests: 5, pass: 4, fail: 1 });
  assert.strictEqual(v.checkSuite({ tests: 372, pass: 372, fail: 0 }, 0).status, 'PASS');
  assert.strictEqual(v.checkSuite({ tests: 5, pass: 4, fail: 1 }, 1).status, 'FAIL');
  assert.strictEqual(v.checkSuite({ tests: null, pass: null, fail: null }, 0).status, 'FAIL');
});

test('the real repository passes every check except the suite step, and docs placeholders are only a WARN', () => {
  const checks = v.runAll({ suite: false });
  const fails = checks.filter((c) => c.status === 'FAIL');
  assert.deepStrictEqual(fails, [], JSON.stringify(fails));
  assert.ok(checks.every((c) => c.status === 'PASS' || (c.status === 'WARN' && c.name.startsWith('docs/'))));
  assert.strictEqual(checks.length, 11);
});
