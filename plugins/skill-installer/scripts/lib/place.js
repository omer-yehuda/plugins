'use strict';
/* Where skills live on this computer, and how one is put there: copied next to its destination first, then
 * moved into place in one step, so a skill is never half installed. Replacing keeps the old copy. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const isLink = (p) => { try { return fs.lstatSync(p).isSymbolicLink(); } catch { return false; } };

function projectRoot(cwd) {
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8' });
  return r.status === 0 && r.stdout.trim() ? path.resolve(r.stdout.trim()) : path.resolve(cwd);
}

// into: "user" (every project) or "project" (this one only)
function skillsDir(into, cwd) {
  if (into === 'project') return path.join(projectRoot(cwd), '.claude', 'skills');
  return path.join(process.env.CLAUDE_CONFIG_DIR ? path.resolve(process.env.CLAUDE_CONFIG_DIR) : path.join(os.homedir(), '.claude'), 'skills');
}

function installedNames(root) {
  try { return fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => d.name).sort(); } catch { return []; }
}

function copyTree(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const d of fs.readdirSync(from, { withFileTypes: true })) {
    const a = path.join(from, d.name); const b = path.join(to, d.name);
    if (d.isDirectory()) copyTree(a, b);
    else if (d.isFile()) { fs.copyFileSync(a, b, fs.constants.COPYFILE_EXCL); fs.chmodSync(b, fs.statSync(a).mode & 0o111 ? 0o755 : 0o644); }
  }
}

// -> { dest, replaced, backup }. Throws an Error with a plain message when it must not go ahead.
function place(staged, root, name, replace) {
  if (!NAME.test(name)) throw new Error(`"${name.slice(0, 40)}" cannot be used as a skill folder name`);
  for (let p = root; p !== path.dirname(p); p = path.dirname(p)) {
    if (path.basename(p) === '.claude' || path.basename(p) === 'skills') { if (isLink(p)) throw new Error(`${p} is a link; refusing to install through it`); } else break;
  }
  fs.mkdirSync(root, { recursive: true });
  const dest = path.join(root, name);
  const exists = fs.existsSync(dest) || isLink(dest);
  if (exists && !replace) throw new Error(`"${name}" is already installed in ${root}`);
  if (isLink(dest)) throw new Error(`${dest} is a link; remove it yourself before installing here`);
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const incoming = path.join(root, `.${name}.incoming-${stamp}-${process.pid}`);
  copyTree(staged, incoming);
  let backup = null;
  try {
    if (exists) { backup = path.join(root, `.${name}.backup-${stamp}`); fs.renameSync(dest, backup); }
    fs.renameSync(incoming, dest);
  } catch (e) {
    if (backup && !fs.existsSync(dest)) fs.renameSync(backup, dest); // put the old one back
    fs.rmSync(incoming, { recursive: true, force: true });
    throw new Error(`could not move the skill into place (${e.code || e.message})`);
  }
  return { dest, replaced: exists, backup };
}

module.exports = { place, skillsDir, installedNames, projectRoot, NAME };
