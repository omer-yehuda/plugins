#!/usr/bin/env node
// Two checks on the things that drift quietly. Zero dependencies. Exit 1 when one fails.
//   1. Every relative link in a Markdown file points at a file that exists.
//   2. The shared settings script is the same file in every plugin that has one, and each has its dials.json.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SKIP = new Set(['.git', 'node_modules', 'fixtures', '.army', '.studio', '.premiere', '.video-creator']);
const problems = [];

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (e.name.endsWith('.md')) out.push(full);
  }
  return out;
}

for (const file of walk(ROOT)) {
  const text = fs.readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, ''); // code is not prose
  for (const m of text.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const target = m[1].split('#')[0];
    if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('<')) continue; // anchors, URLs, placeholders
    if (!fs.existsSync(path.resolve(path.dirname(file), decodeURIComponent(target)))) problems.push(`${path.relative(ROOT, file)}: link to ${m[1]} goes nowhere`);
  }
}

const copies = fs.readdirSync(path.join(ROOT, 'plugins')).map((p) => path.join(ROOT, 'plugins', p, 'scripts', 'settings.js')).filter((f) => fs.existsSync(f));
const first = copies.length ? fs.readFileSync(copies[0], 'utf8') : '';
for (const f of copies) {
  if (fs.readFileSync(f, 'utf8') !== first) problems.push(`${path.relative(ROOT, f)} differs from ${path.relative(ROOT, copies[0])}: the settings script must be the same in every plugin`);
  if (!fs.existsSync(path.join(path.dirname(f), 'dials.json'))) problems.push(`${path.relative(ROOT, path.dirname(f))} has settings.js but no dials.json`);
  const plugin = path.basename(path.dirname(path.dirname(f)));
  if (!fs.existsSync(path.join(ROOT, 'plugins', plugin, 'skills', 'settings', 'SKILL.md'))) problems.push(`plugins/${plugin} has settings.js but no settings skill`);
}

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`docs links and shared settings script: ok (${copies.length} plugins with settings)`);
