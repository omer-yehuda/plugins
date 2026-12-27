#!/usr/bin/env node
// Packs the plugins for a release. Zero dependencies; needs git.
//   node tools/pack.js            writes dist/<plugin>-<version>.zip for every live plugin, SHA256SUMS and RELEASE_NOTES.md
//   node tools/pack.js --list     only prints what would be packed
// Each zip has the plugin at its root (.claude-plugin/plugin.json first level), taken from the last commit, so nothing
// uncommitted or ignored can slip in. Tests are left out: users do not need them. Retired plugins (their description
// starts with "Deprecated") are not packed.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const LEFT_OUT = ['tests', 'toon-tests', 'requirements-dev.txt', 'pyproject.toml'];
const git = (...args) => execFileSync('git', args, { cwd: ROOT, maxBuffer: 256 * 1024 * 1024 });
const show = (file) => git('show', `HEAD:${file}`).toString('utf8');

const dirty = git('status', '--porcelain').toString().trim();
if (dirty && !process.argv.includes('--list')) {
  console.error(`Commit or stash first: a package is made from the last commit, and these are not in it.\n${dirty}`);
  process.exit(1);
}

// The newest entry of a changelog, without its heading line.
function newest(changelog) {
  const parts = changelog.split(/^## /m).slice(1);
  if (!parts.length) return { head: '', body: '' };
  const nl = parts[0].indexOf('\n');
  return { head: parts[0].slice(0, nl).trim(), body: parts[0].slice(nl + 1).trim() };
}

const live = JSON.parse(show('.claude-plugin/marketplace.json')).plugins.filter((p) => !/^Deprecated/.test(p.description));
const items = live.map((p) => {
  const dir = p.source.replace(/^\.\//, '');
  const manifest = JSON.parse(show(`${dir}/.claude-plugin/plugin.json`));
  const entry = newest(show(`${dir}/CHANGELOG.md`));
  if (!entry.head.startsWith(manifest.version)) throw new Error(`${p.name}: plugin.json says ${manifest.version} but the newest CHANGELOG entry is "${entry.head}"`);
  return { name: p.name, dir, version: manifest.version, title: manifest.displayName || p.name, entry, file: `${p.name}-${manifest.version}.zip` };
});
if (process.argv.includes('--list')) { for (const i of items) console.log(`${i.file}  from ${i.dir}`); process.exit(0); }

fs.mkdirSync(DIST, { recursive: true });
for (const f of fs.readdirSync(DIST)) if (/^[a-z0-9-]+-\d+\.\d+\.\d+\.zip$|^SHA256SUMS$|^RELEASE_NOTES\.md$/.test(f)) fs.rmSync(path.join(DIST, f)); // only its own earlier output
const when = git('log', '-1', '--format=%cI').toString().trim(); // the commit's time, so the same commit gives the same zip
const sums = [];
for (const i of items) {
  const out = path.join(DIST, i.file);
  git('archive', '--format=zip', `--mtime=${when}`, '-o', out, `HEAD:${i.dir}`, '--', '.', ...LEFT_OUT.map((x) => `:(exclude)${x}`));
  const buf = fs.readFileSync(out);
  sums.push(`${crypto.createHash('sha256').update(buf).digest('hex')}  ${i.file}`);
  console.log(`${i.file}  ${(buf.length / 1024).toFixed(0)} KB`);
}
fs.writeFileSync(path.join(DIST, 'SHA256SUMS'), `${sums.join('\n')}\n`);
fs.writeFileSync(path.join(DIST, 'RELEASE_NOTES.md'), [
  '## Install', '', 'In Claude Code:', '', '```', ...items.map((i) => `/plugin install ${i.name} --marketplace omer-yehuda/plugins`), '```', '',
  'Or download a zip below, unpack it into its own folder and run `claude --plugin-dir <folder>`. `SHA256SUMS` lists the checksums. Everything is free to run: no paid service, API key or card.', '',
  ...items.flatMap((i) => [`## ${i.title} ${i.version}`, '', i.entry.body, '']),
].join('\n'));
console.log(`SHA256SUMS and RELEASE_NOTES.md written to ${path.relative(process.cwd(), DIST) || '.'}`);
