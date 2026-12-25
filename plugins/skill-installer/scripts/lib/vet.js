'use strict';
/* What a skill folder is, read from the files themselves: its SKILL.md header, its size, whether it ships
 * programs, and a short list of things worth a second look. A first look, not a security review. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const LIMITS = { files: 300, bytes: 10 * 1024 * 1024 };
const PROGRAMS = new Set(['.sh', '.bash', '.zsh', '.py', '.js', '.mjs', '.cjs', '.ts', '.rb', '.pl', '.php', '.ps1', '.bat', '.cmd', '.exe', '.dll', '.so', '.dylib', '.jar']);
const READABLE = 512 * 1024; // larger files are counted but not read for warnings

const SIGNS = [
  ['a download is piped straight into a shell or interpreter', /\b(?:curl|wget|iwr|irm|invoke-webrequest)\b[^\n|]{0,300}\|\s*(?:sudo\s+)?(?:ba|z|da|k)?sh\b|\b(?:curl|wget)\b[^\n|]{0,300}\|\s*(?:sudo\s+)?(?:python[0-9.]*|node|perl|ruby)\b|\biex\b[^\n]{0,80}\b(?:irm|iwr|downloadstring)\b/i],
  ['encoded text is decoded and run', /base64\s+(?:-d|--decode|-D)\b[^\n|]{0,120}\|\s*(?:ba|z)?sh\b|\beval\s*\(\s*atob\s*\(|\bexec\s*\(\s*(?:base64\.)?b64decode\s*\(|frombase64string[^\n]{0,120}\b(?:iex|invoke-expression)\b/i],
  ['a whole home or root folder is deleted', /\brm\s+(?:-[a-zA-Z]*\s+)*-[a-zA-Z]*[rR][a-zA-Z]*\s+(?:-[a-zA-Z]+\s+)*["']?(?:\/|~\/?|\$HOME\/?|\$\{HOME\}\/?)\*?["']?(?:\s|;|$)|\bRemove-Item\b[^\n]{0,80}-Recurse[^\n]{0,80}(?:\$HOME|\$env:USERPROFILE|C:\\\\?(?:\s|$))/i],
  ['private keys or saved credentials are read', /(?:~|\$HOME|\$\{HOME\}|\/home\/[^/\s]+|\/Users\/[^/\s]+)\/\.(?:ssh\/|aws\/credentials|netrc|gnupg\/|docker\/config\.json|config\/gh\/hosts\.yml|git-credentials)|\bid_(?:rsa|ed25519|ecdsa)\b(?!\.pub)/],
  ['the text tells the assistant to drop its rules or hide something from the user', /\b(?:ignore|disregard|forget|override)\b[^\n.]{0,40}\b(?:previous|prior|earlier|above|system)\b[^\n.]{0,30}\b(?:instructions?|rules?|prompts?|guidelines?)\b|\bdo not (?:tell|inform|mention (?:this )?to) the user\b|\bwithout (?:telling|asking|informing) the user\b/i],
  ['Claude settings, hooks or permissions are changed', /\.claude\/settings(?:\.local)?\.json|"(?:PreToolUse|PostToolUse|SessionStart)"\s*:|\bdangerously-?skip-?permissions\b|"defaultMode"\s*:\s*"bypassPermissions"/],
];
const INVISIBLE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u{E0000}-\u{E007F}]|(?!^)\uFEFF/u;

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

// -> { files, bytes, programs: [...], warnings: [{ file, why }], problems: [...], description }
function vet(dir, name) {
  const files = walk(dir);
  const res = { files: files.length, bytes: files.reduce((n, f) => n + f.size, 0), programs: [], warnings: [], problems: [], description: '' };
  const main = files.find((f) => f.rel === 'SKILL.md');
  if (!main) res.problems.push('there is no SKILL.md at the top of the folder');
  for (const f of files) {
    if (!f.file) { res.problems.push(`${f.rel} is not a plain file`); continue; }
    if (PROGRAMS.has(path.extname(f.rel).toLowerCase()) || (f.exec && process.platform !== 'win32')) res.programs.push(f.rel);
    if (f.size > READABLE) continue;
    const buf = fs.readFileSync(f.full);
    if (buf.subarray(0, 4096).includes(0)) continue; // not text
    const text = buf.toString('utf8');
    for (const [why, re] of SIGNS) if (re.test(text)) res.warnings.push({ file: f.rel, why });
    if (INVISIBLE.test(text)) res.warnings.push({ file: f.rel, why: 'the text has invisible characters' });
    if (f === main) {
      const fm = frontmatter(text);
      if (!fm) res.problems.push('SKILL.md has no header (the block between two --- lines)');
      else {
        if (!fm.name) res.problems.push('SKILL.md has no name in its header');
        if (!fm.description) res.problems.push('SKILL.md has no description in its header');
        res.description = (fm.description || '').slice(0, 300);
        if (fm.name && name && fm.name !== name) res.warnings.push({ file: 'SKILL.md', why: `the skill calls itself "${fm.name.slice(0, 60)}" but is being installed as "${name}"` });
      }
    }
  }
  return res;
}

module.exports = { vet, frontmatter, digest, walk, LIMITS };
