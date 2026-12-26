#!/usr/bin/env node
/*
 * Settings: the dials a user can turn for this plugin, kept between sessions. Zero dependencies (Node 18+).
 *
 *   settings.js show                      every dial: its value, where the value comes from, what it does
 *   settings.js use                       one line for a skill: the values in force and how to apply each
 *   settings.js set KEY VALUE [--project] change one dial
 *   settings.js preset NAME   [--project] set several dials at once
 *   settings.js reset [KEY]   [--project] back to the default (one dial, or all of them)
 *
 * The dials, their allowed values and the presets are declared in dials.json next to this file.
 * Values are looked up in this order: this project's file, then the user's file, then the default.
 *   user:    <CLAUDE_PLUGIN_DATA or ~/.claude/<plugin>-data>/settings.json      (--data DIR overrides the folder)
 *   project: <project root>/.claude/<plugin>.settings.json                      (can be committed and shared)
 * Only keys and values from dials.json are ever stored; anything else is refused.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const SCHEMA = JSON.parse(fs.readFileSync(path.join(__dirname, 'dials.json'), 'utf8'));
const fail = (error, message, extra) => ({ ok: false, error, message, ...extra });
const unset = (v) => !v || /\$\{|\$[A-Z_]/.test(v); // an unsubstituted ${CLAUDE_PLUGIN_DATA} is not a folder

function userFile(data) {
  const dir = !unset(data) ? path.resolve(data) : !unset(process.env.CLAUDE_PLUGIN_DATA) ? process.env.CLAUDE_PLUGIN_DATA : path.join(os.homedir(), '.claude', `${SCHEMA.plugin}-data`);
  return path.join(dir, 'settings.json');
}
function projectFile(cwd) {
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' });
  const root = r.status === 0 && r.stdout.trim() ? path.resolve(r.stdout.trim()) : path.resolve(cwd);
  return path.join(root, '.claude', `${SCHEMA.plugin}.settings.json`);
}

const isLink = (p) => { try { return fs.lstatSync(p).isSymbolicLink(); } catch { return false; } };

// A stored file is only trusted key by key: unknown keys and values that are no longer allowed are dropped.
function read(file) {
  let raw;
  try { if (isLink(file)) return {}; raw = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; }
  const out = {};
  for (const key of Object.keys(SCHEMA.dials)) if (raw && Object.prototype.hasOwnProperty.call(raw, key)) { const v = check(key, raw[key]); if (v.ok) out[key] = v.value; }
  return out;
}
function write(file, values) {
  if (isLink(file) || isLink(path.dirname(file))) throw new Error(`${file} is a link; not writing through it`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(values, null, 2)}\n`, { flag: 'wx' });
  fs.renameSync(tmp, file);
}

const choices = (d) => (d.values ? d.values.join(' | ') : `${d.min} to ${d.max}`);

// Is this value allowed for this dial? -> { ok, value } or { ok: false, message }
function check(key, input) {
  const d = SCHEMA.dials[key];
  if (!d) {
    const near = Object.keys(SCHEMA.dials).filter((k) => k.includes(String(key).toLowerCase()) || String(key).toLowerCase().includes(k));
    return { ok: false, message: `there is no dial called "${String(key).slice(0, 40)}"${near.length ? `; did you mean ${near.join(' or ')}?` : ''}` };
  }
  const text = String(input).trim().toLowerCase();
  if (d.values) return d.values.includes(text) ? { ok: true, value: text } : { ok: false, message: `${key} can be: ${choices(d)}` };
  const n = Number(text);
  return /^\d+$/.test(text) && n >= d.min && n <= d.max ? { ok: true, value: n } : { ok: false, message: `${key} is a whole number from ${d.min} to ${d.max}` };
}

// Every dial with its value in force. opts: { data, cwd }
function effective(opts = {}) {
  const user = read(userFile(opts.data));
  const project = read(projectFile(opts.cwd || process.cwd()));
  const values = {}; const from = {};
  for (const [key, d] of Object.entries(SCHEMA.dials)) {
    if (key in project) { values[key] = project[key]; from[key] = 'project'; } else if (key in user) { values[key] = user[key]; from[key] = 'user'; } else { values[key] = d.default; from[key] = 'default'; }
  }
  return { values, from };
}

function show(opts) {
  const { values, from } = effective(opts);
  const preset = Object.entries(SCHEMA.presets || {}).find(([, p]) => Object.entries(p.set).every(([k, v]) => values[k] === v));
  return { ok: true, plugin: SCHEMA.plugin, settings: values, matchesPreset: preset ? preset[0] : null,
    dials: Object.entries(SCHEMA.dials).map(([key, d]) => ({ key, value: values[key], from: from[key], default: d.default, choices: choices(d), what: d.what })),
    presets: Object.entries(SCHEMA.presets || {}).map(([name, p]) => ({ name, what: p.what, sets: p.set })),
    files: { user: userFile(opts.data), project: projectFile(opts.cwd || process.cwd()) } };
}

function change(opts, patch, remove) {
  const file = opts.project ? projectFile(opts.cwd || process.cwd()) : userFile(opts.data);
  const stored = read(file);
  for (const k of remove) delete stored[k];
  Object.assign(stored, patch);
  try { write(file, stored); } catch (e) { return fail('not-saved', e.message); }
  return { ...show(opts), saved: file, scope: opts.project ? 'project' : 'user' };
}

function run(argv, cwd = process.cwd()) {
  const pos = []; const opts = { cwd };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--project') opts.project = true;
    else if (argv[i] === '--data') opts.data = argv[++i];
    else pos.push(argv[i]);
  }
  const [cmd, a, b] = pos;
  if (cmd === 'show' || cmd === undefined) return show(opts);
  if (cmd === 'use') { // what a skill reads at its start: only the choices that differ from the defaults, with how to apply each
    const { values } = effective(opts);
    return { ok: true, settings: values, apply: Object.entries(SCHEMA.dials).filter(([k, d]) => values[k] !== d.default).map(([k, d]) => `${k} = ${values[k]}: ${d.use || d.what}`) };
  }
  if (cmd === 'set') {
    if (a === undefined || b === undefined) return fail('usage', 'usage: settings.js set KEY VALUE [--project]');
    const v = check(a, b);
    return v.ok ? change(opts, { [a]: v.value }, []) : fail('bad-value', v.message);
  }
  if (cmd === 'preset') {
    const p = (SCHEMA.presets || {})[String(a).toLowerCase()];
    return p ? change(opts, p.set, []) : fail('bad-value', `presets are: ${Object.keys(SCHEMA.presets || {}).join(' | ')}`);
  }
  if (cmd === 'reset') {
    if (a !== undefined && !SCHEMA.dials[a]) return fail('bad-value', check(a, '').message);
    return change(opts, {}, a === undefined ? Object.keys(SCHEMA.dials) : [a]);
  }
  return fail('usage', 'usage: settings.js show | set KEY VALUE | preset NAME | reset [KEY]   (add --project for this project only)');
}

if (require.main === module) {
  const res = run(process.argv.slice(2));
  process.stdout.write(`${JSON.stringify(res, null, process.argv[2] === 'use' ? 0 : 1)}\n`);
  process.exitCode = res.ok ? 0 : res.error === 'usage' ? 2 : 1;
}
module.exports = { run, effective, check, SCHEMA };
