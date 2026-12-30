#!/usr/bin/env node
// Runs what CI runs, on your machine. Zero dependencies.
//   node tools/check.js            everything this machine can run
//   node tools/check.js --quick    skip the slow Python render suites
// A step that cannot run here (a tool is missing) is reported as skipped with the reason; CI still runs it.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const quick = process.argv.includes('--quick');
const NODE_PLUGINS = ['army', 'skill-installer', 'studio', 'video-creator', 'ai-security-audit', 'living-world'];
const results = [];

const has = (bin, args = ['--version']) => { const r = spawnSync(bin, args, { stdio: 'ignore', shell: process.platform === 'win32' }); return !r.error && r.status === 0; };
const python = ['python3', 'python'].find((p) => has(p)) || null;
const pyHas = (mod) => !!python && spawnSync(python, ['-c', `import ${mod}`], { stdio: 'ignore' }).status === 0;

function step(name, fn) {
  const started = Date.now();
  let res;
  try { res = fn(); } catch (e) { res = { ok: false, detail: e.message }; }
  const mark = res.skip ? 'SKIP' : res.ok ? 'ok  ' : 'FAIL';
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`${mark}  ${name}${res.skip ? `  (${res.skip})` : `  ${secs}s`}`);
  if (!res.ok && !res.skip && res.detail) console.log(res.detail.split('\n').map((l) => `      ${l}`).join('\n'));
  results.push({ name, ...res });
}

function run(cmd, args, cwd = ROOT) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, shell: process.platform === 'win32' && cmd !== process.execPath });
  if (r.error) return { ok: false, detail: `could not start ${cmd}: ${r.error.code}` };
  return { ok: r.status === 0, detail: `${r.stdout || ''}${r.stderr || ''}`.trim().split('\n').slice(-25).join('\n') };
}
const node = (...args) => run(process.execPath, args);
const testFiles = (plugin) => { const d = path.join(ROOT, 'plugins', plugin, 'tests'); return fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith('.test.js')).map((f) => path.join(d, f)) : []; };

// ---- manifests and generated files
step('marketplace and plugin manifests are valid JSON with a name and a version', () => {
  const bad = [];
  const market = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin', 'marketplace.json'), 'utf8'));
  for (const p of market.plugins) {
    const file = path.join(ROOT, p.source, '.claude-plugin', 'plugin.json');
    try { const m = JSON.parse(fs.readFileSync(file, 'utf8')); if (m.name !== p.name || !/^\d+\.\d+\.\d+$/.test(m.version || '')) bad.push(`${p.name}: name or version`); } catch { bad.push(`${p.name}: ${path.relative(ROOT, file)} missing or not JSON`); }
  }
  return { ok: !bad.length, detail: bad.join('\n') };
});
step('claude plugin validate (marketplace and every plugin)', () => {
  if (!has('claude')) return { skip: 'the claude CLI is not installed' };
  const dirs = ['.', ...fs.readdirSync(path.join(ROOT, 'plugins')).map((d) => path.join('plugins', d))];
  const failed = dirs.map((d) => [d, run('claude', ['plugin', 'validate', d])]).filter(([, r]) => !r.ok);
  return { ok: !failed.length, detail: failed.map(([d, r]) => `${d}\n${r.detail}`).join('\n') };
});
step('army files in sync with units.json', () => node('tools/sync-army.js', '--check'));
step('always-loaded descriptions within the token budget', () => node('tools/token-budget.js', '--check'));
step('video-creator style commands in sync with styles.json', () => node('plugins/video-creator/scripts/gen-skills.js', '--check'));
step('doc links resolve, and the settings script is the same in every plugin', () => node('tools/check-docs.js'));
step('every live plugin can be packed (version matches its changelog)', () => node('tools/pack.js', '--list'));
step('army map builds', () => node('plugins/army/scripts/build-map.js', '--out', path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'check-')), 'map.html')));

// ---- tests
const toolTests = path.join(ROOT, 'tools', 'tests');
for (const f of fs.readdirSync(toolTests).filter((x) => x.endsWith('.test.js'))) step(`tools: ${f}`, () => node('--test', path.join(toolTests, f)));
for (const p of NODE_PLUGINS) step(`${p}: node tests`, () => { const files = testFiles(p); return files.length ? node('--test', ...files) : { skip: 'no tests' }; });
const studio = path.join(ROOT, 'plugins', 'studio');
step('studio: examples are valid storyboards', () => {
  if (!python) return { skip: 'Python is not installed' };
  const jobs = [['skills/produce/scripts/studio.py', 'skills/produce/examples'], ['skills/toon/scripts/toon.py', 'skills/toon/examples']];
  const failed = jobs.flatMap(([script, dir]) => fs.readdirSync(path.join(studio, dir)).filter((f) => f.endsWith('.json')).map((f) => [f, run(python, [script, 'check', path.join(dir, f)], studio)])).filter(([, r]) => !r.ok);
  return { ok: !failed.length, detail: failed.map(([f, r]) => `${f}\n${r.detail}`).join('\n') };
});
for (const [name, args] of [['studio: explainer tests (pytest)', []], ['studio: toon tests (pytest)', ['toon-tests']]]) {
  step(name, () => {
    if (quick) return { skip: '--quick' };
    if (!python) return { skip: 'Python is not installed' };
    if (!pyHas('pytest') || !pyHas('pytest_cov') || !pyHas('PIL')) return { skip: 'run: pip install -r plugins/studio/requirements-dev.txt' };
    return run(python, ['-m', 'pytest', '-q', ...args], studio);
  });
}
step('studio: Python files stay under 200 lines', () => {
  const long = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (f.endsWith('.py') && fs.readFileSync(f, 'utf8').split('\n').length - 1 > 200) long.push(path.relative(ROOT, f)); } })(studio);
  return { ok: !long.length, detail: long.join('\n') };
});

const failed = results.filter((r) => !r.ok && !r.skip);
const skipped = results.filter((r) => r.skip);
console.log(`\n${results.length - failed.length - skipped.length} passed, ${failed.length} failed, ${skipped.length} skipped`);
process.exitCode = failed.length ? 1 : 0;
