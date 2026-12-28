// Run: node --test plugins/ai-security-audit/tests/*.test.js   (needs Python 3, no packages, no network)
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const SKILL = path.join(__dirname, '..', 'skills', 'audit');
const python = ['python3', 'python'].find((p) => spawnSync(p, ['-c', 'import sys; sys.exit(sys.version_info < (3, 8))']).status === 0);
const opts = { skip: python ? false : 'Python 3 is not installed' };
const tmp = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'audit-test-')));
const py = (script, args, env) => spawnSync(python, [path.join(SKILL, 'scripts', script), ...args], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', ...env } });
const rows = (f) => fs.readFileSync(path.join(SKILL, 'references', f), 'utf8').split('\n').filter((l) => /^[A-Z]{3}-\d/.test(l));

test('the catalogue: every control is complete and has a Hebrew title, and the skill links to files that exist', () => {
  const controls = rows('controls.psv').map((l) => l.split(/(?<!\\)\|/));
  assert.ok(controls.length > 100);
  for (const c of controls) { assert.strictEqual(c.length, 7, c[0]); assert.match(c[2], /^[1-5]$/, c[0]); }
  const ids = controls.map((c) => c[0]).sort();
  assert.strictEqual(new Set(ids).size, ids.length);
  assert.deepStrictEqual(rows('titles-he.psv').map((l) => l.split('|')[0]).sort(), ids);
  const text = fs.readFileSync(path.join(SKILL, 'SKILL.md'), 'utf8');
  for (const m of text.matchAll(/`((?:references|scripts)\/[\w.-]+)`/g)) assert.ok(fs.existsSync(path.join(SKILL, m[1])), m[1]);
});

test('triage finds the leads and never prints a whole secret', opts, () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'a.js'), [
    'const c = mqtt.connect("mqtt://device:SuperSecret99@broker.example.invalid");',
    'localStorage.setItem("token", "abc12345secret");',
    'const password = "hunter2hunter2";',
    'eval(req.query.x); // "\u05e9\u05dc\u05d5\u05dd"',
  ].join('\n'));
  fs.writeFileSync(path.join(dir, 'm.sql'), 'create table public.orders(id int);\ncreate policy p on orders using (true);\n');
  const out = path.join(tmp(), 'leads.json');
  const r = py('triage.py', [dir, '--json', out], { PYTHONIOENCODING: 'cp1252' }); // a Windows console
  assert.strictEqual(r.status, 0, r.stderr);
  const all = r.stdout + fs.readFileSync(out, 'utf8');
  for (const secret of ['SuperSecret99', 'abc12345secret', 'hunter2hunter2']) assert.ok(!all.includes(secret), `${secret} was printed`);
  const found = new Set(JSON.parse(fs.readFileSync(out, 'utf8')).leads.map((l) => l.control));
  for (const id of ['IOT-06', 'IDN-03', 'SEC-01', 'INP-03', 'DAT-01', 'DAT-02']) assert.ok(found.has(id), id);
});

test('triage says so when it stops listing matches', opts, () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'a.js'), 'eval(x);\n'.repeat(250));
  const r = py('triage.py', [dir, '--json', path.join(dir, 'l.json')]);
  assert.match(r.stdout, /Too many to list: a\.js: .*250 matches, first 200 listed/);
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'l.json'), 'utf8')).leads.length, 200);
});

test('the skill only reads and recommends', () => {
  const text = fs.readFileSync(path.join(SKILL, 'SKILL.md'), 'utf8');
  assert.match(text, /Never change anything/);
  assert.match(text, /The real-risk test/);
  assert.doesNotMatch(text, /^## Fixing|fixes are wanted|needs_check/m);
});

test('assess: honest checks, the score cap, and a Hebrew report', opts, () => {
  const dir = tmp(); const file = path.join(dir, 'a.json');
  assert.strictEqual(py('assess.py', ['init', '--surfaces', 'web,api', '--name', '\u05d1\u05d3\u05d9\u05e7\u05d4 <b>', '--lang', 'he', '--out', file]).status, 0);
  const edit = (fn) => { const d = JSON.parse(fs.readFileSync(file, 'utf8')); fn(d); fs.writeFileSync(file, JSON.stringify(d)); };
  edit((d) => { for (const c of d.controls) c.status = 'pass'; });
  const bare = py('assess.py', ['check', file]);
  assert.strictEqual(bare.status, 1);
  assert.match(bare.stdout, /'pass' needs evidence/);
  edit((d) => { for (const c of d.controls) c.evidence = 'a.js:1'; const c = d.controls.find((x) => x.id === 'ACL-01'); c.status = 'fail'; });
  assert.match(py('assess.py', ['check', file]).stdout, /ACL-01: 'fail' without a finding/);
  edit((d) => { d.findings = [{ id: 'F-01', title: 'x', severity: 'critical', confidence: 'confirmed', controls: ['ACL-01'], harms: ['integrity'], evidence: 'a.js:1', impact: 'i', scenario: 's', fix: 'f', verify: 'v', phase: 'now' }]; });
  const ok = py('assess.py', ['report', file, '--out-dir', path.join(dir, 'r')]);
  assert.strictEqual(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /"final": 39/);
  assert.match(ok.stdout, /"verdict": "block"/);
  for (const [change, says] of [
    [(f) => { delete f.harms; }, /F-01: missing harms/], [(f) => { f.harms = ['style']; }, /harms must be from/],
    [(f) => { delete f.scenario; }, /F-01: missing scenario/], [(f) => { f.confidence = 'needs_check'; }, /it is not a finding/], [(f) => { f.severity = 'info'; }, /bad severity/]]) {
    const before = fs.readFileSync(file, 'utf8');
    edit((d) => change(d.findings[0]));
    assert.match(py('assess.py', ['check', file]).stdout, says);
    fs.writeFileSync(file, before);
  }
  const page = fs.readFileSync(path.join(dir, 'r', 'report.html'), 'utf8');
  assert.ok(page.includes('dir="rtl"') && page.includes('&lt;b&gt;') && !page.includes('<b>&gt;'));
  const kept = fs.readFileSync(file, 'utf8'); // a clean system: no findings is a valid report, and hardening costs nothing
  edit((d) => { d.findings = []; d.controls.find((x) => x.id === 'ACL-01').status = 'pass'; d.hardening = ['a tip']; });
  const clean = py('assess.py', ['report', file, '--out-dir', path.join(dir, 'c')]);
  assert.match(clean.stdout, /"final": 100/);
  const md = fs.readFileSync(path.join(dir, 'c', 'report.md'), 'utf8');
  assert.ok(md.includes('\u05dc\u05d0 \u05e0\u05de\u05e6\u05d0\u05d5 \u05e1\u05d9\u05db\u05d5\u05e0\u05d9\u05dd') && md.includes('a tip') && !md.includes('###'), 'no empty action plan');
  fs.writeFileSync(file, kept);
  edit((d) => { d.summary = 'AKIA' + 'A'.repeat(16); });
  assert.match(py('assess.py', ['check', file]).stdout, /A full secret appears/);
  edit((d) => { d.summary = ''; d.controls.pop(); });
  assert.match(py('assess.py', ['check', file]).stdout, /applicable control was removed/);
});
