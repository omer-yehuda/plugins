// Run: node --test plugins/<plugin>/tests/settings.test.js
// The same file is used in every plugin that has settings: it reads that plugin's own dials.json.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const SCRIPT = path.join(ROOT, 'scripts', 'settings.js');
const { run, check, SCHEMA } = require(SCRIPT);
const HOME = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'settings-test-')));
const fresh = () => ({ data: fs.mkdtempSync(path.join(HOME, 'data-')), cwd: fs.mkdtempSync(path.join(HOME, 'project-')) });
const go = (o, ...args) => run([...args, '--data', o.data], o.cwd);
const other = (d) => (d.values ? d.values.find((v) => v !== d.default) : d.default === d.min ? d.max : d.min);

test('dials.json: every dial has a valid default, a description and a rule for skills; presets set real values', () => {
  assert.match(SCHEMA.plugin, /^[a-z][a-z-]+$/);
  for (const [key, d] of Object.entries(SCHEMA.dials)) {
    assert.match(key, /^[a-z][a-z_]+$/, key);
    assert.ok(check(key, d.default).ok, `${key}: the default is not an allowed value`);
    assert.ok(d.what && d.what.length > 20 && d.use && d.use.length > 20, `${key}: needs "what" and "use"`);
    assert.ok(!/\u2014/.test(d.what + d.use), `${key}: em dash`);
  }
  for (const [name, p] of Object.entries(SCHEMA.presets)) {
    assert.ok(p.what, name);
    for (const [k, v] of Object.entries(p.set)) assert.ok(check(k, v).ok && check(k, v).value === v, `preset ${name}: ${k}=${v}`);
  }
  const defaults = Object.fromEntries(Object.entries(SCHEMA.dials).map(([k, d]) => [k, d.default]));
  assert.ok(Object.values(SCHEMA.presets).some((p) => Object.entries(p.set).every(([k, v]) => defaults[k] === v)), 'one preset must equal the defaults');
});

test('show, set, preset and reset: saved per user, and only allowed values are stored', () => {
  const o = fresh();
  const first = go(o, 'show');
  assert.ok(first.ok && first.dials.every((d) => d.from === 'default') && first.matchesPreset);
  const [key, d] = Object.entries(SCHEMA.dials)[0];
  const set = go(o, 'set', key, String(other(d)));
  assert.deepStrictEqual([set.ok, set.settings[key], set.scope, set.dials[0].from], [true, other(d), 'user', 'user']);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(o.data, 'settings.json'), 'utf8')), { [key]: other(d) });
  for (const bad of [['set', key, 'nonsense; rm -rf /'], ['set', 'no_such_dial', '1'], ['set', key], ['preset', 'nope'], ['reset', 'no_such_dial'], ['frobnicate']]) {
    const r = go(o, ...bad);
    assert.strictEqual(r.ok, false, bad.join(' '));
    assert.ok(r.message, bad.join(' '));
  }
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(o.data, 'settings.json'), 'utf8')), { [key]: other(d) }, 'a refused change stores nothing');
  const name = Object.keys(SCHEMA.presets)[0];
  const preset = go(o, 'preset', name);
  assert.strictEqual(preset.matchesPreset === name || Object.entries(SCHEMA.presets[name].set).every(([k, v]) => preset.settings[k] === v), true);
  assert.strictEqual(go(o, 'reset', key).settings[key], d.default);
  assert.ok(go(o, 'reset').dials.every((x) => x.from === 'default'));
});

test('a project file wins over the user file, and a tampered file is read key by key', () => {
  const o = fresh();
  const [key, d] = Object.entries(SCHEMA.dials)[0];
  const p = run(['set', key, String(other(d)), '--project', '--data', o.data], o.cwd);
  assert.deepStrictEqual([p.ok, p.scope, p.dials[0].from], [true, 'project', 'project']);
  assert.strictEqual(p.saved, path.join(fs.realpathSync(o.cwd), '.claude', `${SCHEMA.plugin}.settings.json`));
  go(o, 'set', key, String(d.default));
  assert.strictEqual(go(o, 'show').settings[key], other(d), 'the project value still wins');
  fs.writeFileSync(p.saved, JSON.stringify({ [key]: 'DROP TABLE', extra: 'x', __proto__: { a: 1 } }));
  assert.strictEqual(go(o, 'show').dials[0].from, 'user', 'a value that is not allowed is ignored');
  fs.writeFileSync(p.saved, 'not json');
  assert.strictEqual(go(o, 'show').ok, true);
});

test('use: one line for a skill, listing only the choices that differ from the defaults', () => {
  const o = fresh();
  assert.deepStrictEqual(go(o, 'use').apply, []);
  const [key, d] = Object.entries(SCHEMA.dials)[0];
  go(o, 'set', key, String(other(d)));
  const u = go(o, 'use');
  assert.strictEqual(u.apply.length, 1);
  assert.ok(u.apply[0].startsWith(`${key} = ${other(d)}: `));
  const cli = spawnSync(process.execPath, [SCRIPT, 'use', '--data', o.data], { cwd: o.cwd, encoding: 'utf8' });
  assert.strictEqual(cli.stdout.trim().split('\n').length, 1);
  assert.strictEqual(spawnSync(process.execPath, [SCRIPT, 'set', key, 'zzz', '--data', o.data], { cwd: o.cwd }).status, 1);
  const unsub = run(['show', '--data', '${CLAUDE_PLUGIN_DATA}'], o.cwd); // a host that does not fill the variable in
  assert.ok(unsub.ok && !unsub.files.user.includes('$'));
});

test('links are never written through', { skip: process.platform === 'win32' ? 'symlinks need rights on Windows' : false }, () => {
  const o = fresh();
  const secret = path.join(HOME, 'secret.txt');
  fs.writeFileSync(secret, 'keep');
  fs.symlinkSync(secret, path.join(o.data, 'settings.json'));
  const [key, d] = Object.entries(SCHEMA.dials)[0];
  const r = go(o, 'set', key, String(other(d)));
  assert.deepStrictEqual([r.ok, r.error], [false, 'not-saved']);
  assert.strictEqual(fs.readFileSync(secret, 'utf8'), 'keep');
});

test('every skill that the dials steer reads them, and the settings command is typed-only', () => {
  const skills = path.join(ROOT, 'skills');
  const text = fs.readFileSync(path.join(skills, 'settings', 'SKILL.md'), 'utf8');
  assert.match(text, /disable-model-invocation: true/);
  assert.match(text, /Only dial names, values and preset names/);
  const readers = fs.readdirSync(skills).filter((s) => fs.existsSync(path.join(skills, s, 'SKILL.md')) && /settings\.js" use|army\.js" (dials|start)/.test(fs.readFileSync(path.join(skills, s, 'SKILL.md'), 'utf8')));
  assert.ok(readers.length >= 2, `only ${readers.join(', ')} read the settings`);
});
