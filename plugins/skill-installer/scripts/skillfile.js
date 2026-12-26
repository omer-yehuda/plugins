'use strict';
/* What a skill folder is, read from its own files: the SKILL.md header, how many files and bytes, whether it
 * ships programs, and one hash for the whole folder. Whether it is safe is the gate's question, not this file's. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const LIMITS = { files: 300, bytes: 10 * 1024 * 1024 };
const PROGRAMS = new Set(['.sh', '.bash', '.zsh', '.py', '.js', '.mjs', '.cjs', '.ts', '.rb', '.pl', '.php', '.ps1', '.bat', '.cmd', '.exe', '.dll', '.so', '.dylib', '.jar']);

// The header between the first two "---" lines of SKILL.md, as plain key/value text.
function frontmatter(textIn) {
  const text = textIn.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  if (!text.startsWith('---\n')) return null;
  const end = text.indexOf('\n---', 3);
  if (end < 0) return null;
  const out = {}; let key = null;
  for (const line of text.slice(4, end).split('\n')) {
    const m = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (m) { key = m[1]; out[key] = /^[>|][+-]?$/.test(m[2]) ? '' : m[2].replace(/^(["'])(.*)\1$/, '$2'); } else if (key && /^\s+\S/.test(line)) out[key] = `${out[key]} ${line.trim()}`.trim();
  }
  return out;
}

function walk(dir, base = dir, out = []) {
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    const st = fs.lstatSync(full);
    if (st.isDirectory()) walk(full, base, out);
    else out.push({ rel: path.relative(base, full).split(path.sep).join('/'), full, size: st.size, file: st.isFile(), exec: !!(st.mode & 0o111) });
  }
  return out;
}

// One hash for a whole folder: what was looked at is what gets installed.
function digest(dir) {
  const h = crypto.createHash('sha256');
  for (const f of walk(dir)) h.update(`${f.rel}\0${crypto.createHash('sha256').update(fs.readFileSync(f.full)).digest('hex')}\n`);
  return h.digest('hex');
}

// -> { files, bytes, scripts, problems: [...], notes: [...], description }
function describe(dir, name) {
  const files = walk(dir);
  const res = { files: files.length, bytes: files.reduce((n, f) => n + f.size, 0), scripts: false, problems: [], notes: [], description: '' };
  const main = files.find((f) => f.rel === 'SKILL.md');
  if (!main) res.problems.push('there is no SKILL.md at the top of the folder');
  for (const f of files) {
    if (!f.file) res.problems.push(`${f.rel} is not a plain file`);
    else if (PROGRAMS.has(path.extname(f.rel).toLowerCase()) || (f.exec && process.platform !== 'win32')) res.scripts = true;
  }
  if (main && main.file) {
    const fm = main.size <= 512 * 1024 ? frontmatter(fs.readFileSync(main.full, 'utf8')) : null;
    if (!fm) res.problems.push('SKILL.md has no header (the block between two --- lines)');
    else {
      if (!fm.name) res.problems.push('SKILL.md has no name in its header');
      if (!fm.description) res.problems.push('SKILL.md has no description in its header');
      res.description = (fm.description || '').slice(0, 300);
      if (fm.name && name && fm.name !== name) res.notes.push(`the skill calls itself "${fm.name.slice(0, 60)}" but is being installed as "${name}"`);
    }
  }
  return res;
}

module.exports = { describe, frontmatter, digest, walk, LIMITS };
