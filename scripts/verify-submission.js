'use strict';
// Developer tool (final run item 6): checks that the repository is ready to submit.
// Prints PASS, FAIL or WARN per check and exits 1 if any check FAILs.
// Usage: node scripts/verify-submission.js
// The pure checks are exported for tests/verify-submission.test.js; the full test suite only runs
// when the script is run directly (so the test of this file never starts the suite again).
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const LIVE_URL = 'https://pa-101.github.io/logo-for-robots/';
const APP_FILES = ['index.html', 'style.css', 'lang.js', 'levels.js', 'sim.js', 'telemetry.js', 'explain.js', 'coach.js', 'gen.js', 'export.js', 'ui.js'];
const REQUIRED_DOCS = [
  'README.md', 'LICENSE', 'package.json',
  '.kiro/specs/logo-robots/requirements.md', '.kiro/specs/logo-robots/design.md', '.kiro/specs/logo-robots/tasks.md',
  '.kiro/steering/product.md', '.kiro/steering/tech.md', '.kiro/steering/design.md',
  'docs/mcp-proof.md', 'docs/kiro-writeup-draft.md', 'docs/devpost-description-draft.md', 'docs/devpost-checklist.md',
  'docs/video-script.md', 'docs/blog-notes.md', 'docs/screenshots/hooks/README.md'
];
const PLACEHOLDER = /\[YOU:/g;

// ---- pure checks (no file system, no processes) -------------------------------------

const result = (status, name, detail) => ({ status, name, detail: detail || '' });

// The src and href values of <script> and <link> tags.
function assetPaths(html) {
  const out = [];
  const re = /<(script|link)\b[^>]*?\s(src|href)\s*=\s*"([^"]*)"/gi;
  let m;
  while ((m = re.exec(String(html || '')))) out.push(m[3]);
  return out;
}

// Relative paths only: no scheme (http:, file:, data:), no protocol-relative //, no leading /.
function isRelativePath(p) {
  const s = String(p || '');
  return s.length > 0 && !/^[a-z][a-z0-9+.-]*:/i.test(s) && !s.startsWith('//') && !s.startsWith('/') && !s.startsWith('\\');
}

function checkRelativeAssets(html) {
  const paths = assetPaths(html);
  if (!paths.length) return result('FAIL', 'index.html has only relative script and style paths', 'no <script src> or <link href> found');
  const bad = paths.filter((p) => !isRelativePath(p));
  return bad.length ? result('FAIL', 'index.html has only relative script and style paths', bad.join(', '))
    : result('PASS', 'index.html has only relative script and style paths', paths.length + ' paths');
}

function findUrls(text) { return String(text || '').match(/https?:\/\/[^\s"'<>)]+/gi) || []; }

// files: [{ name, text }]
function checkNoUrls(files) {
  const hits = [];
  for (const f of files || []) for (const u of findUrls(f.text)) hits.push(f.name + ': ' + u);
  return hits.length ? result('FAIL', 'app files contain no http(s) URLs', hits.slice(0, 5).join('; '))
    : result('PASS', 'app files contain no http(s) URLs', (files || []).length + ' files');
}

function countPlaceholders(text) { return (String(text || '').match(PLACEHOLDER) || []).length; }

function checkReadmePlaceholders(readme) {
  const n = countPlaceholders(readme);
  return n ? result('FAIL', 'README.md has no [YOU:] placeholder', n + ' found') : result('PASS', 'README.md has no [YOU:] placeholder');
}

// files: [{ name, text }] in docs/. Placeholders there are expected until you fill them in.
function checkDocPlaceholders(files) {
  const hits = (files || []).map((f) => [f.name, countPlaceholders(f.text)]).filter(([, n]) => n > 0);
  return hits.length ? result('WARN', 'docs/ has no [YOU:] placeholder left', hits.map(([n, k]) => n + ' (' + k + ')').join(', '))
    : result('PASS', 'docs/ has no [YOU:] placeholder left');
}

function checkReadmeLive(readme) {
  return String(readme || '').includes(LIVE_URL) ? result('PASS', 'README.md contains the live link', LIVE_URL)
    : result('FAIL', 'README.md contains the live link', LIVE_URL + ' not found');
}

function parseJson(text) { try { return { ok: true, value: JSON.parse(String(text)) }; } catch (e) { return { ok: false, error: e.message }; } }

function checkMcpJson(text) {
  if (text === null || text === undefined) return result('FAIL', '.kiro/settings/mcp.json is valid JSON', 'missing');
  const j = parseJson(text);
  if (!j.ok) return result('FAIL', '.kiro/settings/mcp.json is valid JSON', j.error);
  const servers = j.value && j.value.mcpServers && typeof j.value.mcpServers === 'object' ? Object.keys(j.value.mcpServers) : [];
  return servers.length ? result('PASS', '.kiro/settings/mcp.json is valid JSON', 'servers: ' + servers.join(', '))
    : result('FAIL', '.kiro/settings/mcp.json is valid JSON', 'no mcpServers entry');
}

// files: [{ name, text }] in .kiro/agents. An agent is a .md file whose front matter has a name.
function checkAgents(files, want) {
  const n = want || 2;
  const agents = (files || []).filter((f) => /\.md$/.test(f.name) && /^---\r?\n[\s\S]*?\bname:\s*\S+[\s\S]*?\r?\n---/.test(String(f.text || '')));
  return agents.length >= n ? result('PASS', '.kiro/agents has ' + n + ' agents', agents.map((f) => f.name).join(', '))
    : result('FAIL', '.kiro/agents has ' + n + ' agents', agents.length + ' found');
}

// files: [{ name, text }] in .kiro/hooks. A hook is a .json file with version "v1" and at least one hook.
function checkHooks(files, want) {
  const n = want || 2;
  const hooks = (files || []).filter((f) => {
    if (!/\.json$/.test(f.name)) return false;
    const j = parseJson(f.text);
    return j.ok && j.value && j.value.version === 'v1' && Array.isArray(j.value.hooks) && j.value.hooks.length > 0;
  });
  return hooks.length >= n ? result('PASS', '.kiro/hooks has ' + n + ' hooks', hooks.map((f) => f.name).join(', '))
    : result('FAIL', '.kiro/hooks has ' + n + ' hooks', hooks.length + ' valid hook files found');
}

function checkRequiredDocs(existing) {
  const have = new Set(existing || []);
  const missing = REQUIRED_DOCS.filter((d) => !have.has(d));
  return missing.length ? result('FAIL', 'all required docs exist', 'missing: ' + missing.join(', '))
    : result('PASS', 'all required docs exist', REQUIRED_DOCS.length + ' files');
}

// gitCheckIgnore: { status, stdout } from `git check-ignore -v .kiro` (status 1 means "not ignored").
function checkKiroNotIgnored(exists, gitCheckIgnore) {
  if (!exists) return result('FAIL', '.kiro exists and is not ignored', '.kiro is missing');
  const g = gitCheckIgnore || {};
  if (g.status === 1) return result('PASS', '.kiro exists and is not ignored');
  if (g.status === 0) return result('FAIL', '.kiro exists and is not ignored', String(g.stdout || '').trim());
  return result('FAIL', '.kiro exists and is not ignored', 'git check-ignore did not run');
}

// The summary lines of `node --test` output ("ℹ tests 372", "ℹ fail 0"; the symbol may be mangled).
function parseTestSummary(output) {
  const num = (k) => { const m = new RegExp('^\\S*\\s*' + k + ' (\\d+)\\s*$', 'm').exec(String(output || '')); return m ? Number(m[1]) : null; };
  return { tests: num('tests'), pass: num('pass'), fail: num('fail') };
}

function checkSuite(summary, exitCode) {
  const s = summary || {};
  const ok = exitCode === 0 && s.fail === 0 && s.tests > 0 && s.pass === s.tests;
  return ok ? result('PASS', 'the full test suite passes', s.pass + ' of ' + s.tests)
    : result('FAIL', 'the full test suite passes', JSON.stringify(s) + ' exit ' + exitCode);
}

// ---- file system and process wrapper ------------------------------------------------

function readIf(rel) { const p = path.join(ROOT, rel); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; }
function dirFiles(rel) {
  const d = path.join(ROOT, rel);
  return fs.existsSync(d) ? fs.readdirSync(d).filter((n) => fs.statSync(path.join(d, n)).isFile()).map((n) => ({ name: n, text: fs.readFileSync(path.join(d, n), 'utf8') })) : [];
}
function walkMd(rel) {
  const out = [];
  const d = path.join(ROOT, rel);
  if (!fs.existsSync(d)) return out;
  for (const n of fs.readdirSync(d)) {
    const p = path.join(d, n), r = rel + '/' + n;
    if (fs.statSync(p).isDirectory()) out.push(...walkMd(r));
    else if (/\.md$/.test(n)) out.push({ name: r, text: fs.readFileSync(p, 'utf8') });
  }
  return out;
}

function runAll(options) {
  const o = options || {};
  const readme = readIf('README.md') || '';
  const checks = [
    fs.existsSync(path.join(ROOT, 'LICENSE')) ? result('PASS', 'LICENSE exists') : result('FAIL', 'LICENSE exists'),
    checkKiroNotIgnored(fs.existsSync(path.join(ROOT, '.kiro')), spawnSync('git', ['check-ignore', '-v', '.kiro'], { cwd: ROOT, encoding: 'utf8' })),
    checkAgents(dirFiles('.kiro/agents')),
    checkHooks(dirFiles('.kiro/hooks')),
    checkMcpJson(readIf('.kiro/settings/mcp.json')),
    checkReadmeLive(readme),
    checkRelativeAssets(readIf('index.html') || ''),
    checkNoUrls(APP_FILES.map((n) => ({ name: n, text: readIf(n) || '' }))),
    checkRequiredDocs(REQUIRED_DOCS.filter((d) => fs.existsSync(path.join(ROOT, d)))),
    checkReadmePlaceholders(readme),
    checkDocPlaceholders(walkMd('docs'))
  ];
  if (o.suite !== false) {
    const r = spawnSync(process.execPath, ['--test', 'tests/'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    checks.push(checkSuite(parseTestSummary(r.stdout + r.stderr), r.status));
  }
  return checks;
}

if (require.main === module) {
  const checks = runAll();
  for (const c of checks) console.log(c.status.padEnd(5) + c.name + (c.detail ? '  (' + c.detail + ')' : ''));
  const fails = checks.filter((c) => c.status === 'FAIL').length, warns = checks.filter((c) => c.status === 'WARN').length;
  console.log((fails ? 'FAIL' : 'PASS') + ': ' + (checks.length - fails - warns) + ' passed, ' + warns + ' warned, ' + fails + ' failed');
  process.exitCode = fails ? 1 : 0;
}

module.exports = {
  LIVE_URL, APP_FILES, REQUIRED_DOCS, assetPaths, isRelativePath, checkRelativeAssets, findUrls, checkNoUrls,
  countPlaceholders, checkReadmePlaceholders, checkDocPlaceholders, checkReadmeLive, checkMcpJson, checkAgents,
  checkHooks, checkRequiredDocs, checkKiroNotIgnored, parseTestSummary, checkSuite, runAll
};
