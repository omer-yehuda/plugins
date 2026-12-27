'use strict';
/* What a repository offers: its skill folders (any folder holding a SKILL.md) and, for a plugin marketplace,
 * its plugins. Also resolves what the user asked for against that list, with "did you mean" for near misses. */
const fs = require('fs');
const path = require('path');
const { frontmatter } = require('./skillfile');

const under = (p, base) => !base || p === base || p.startsWith(`${base}/`);

// Every folder that has a SKILL.md directly inside it, at or below base.
function skillDirs(entries, base) {
  return entries.filter((e) => e.type === 'file' && /(^|\/)SKILL\.md$/.test(e.path)).map((e) => e.path.replace(/\/?SKILL\.md$/, ''))
    .filter((d) => d && under(d, base)).sort();
}

function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) { const t = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
  }
  return row[b.length];
}

// Up to three folders whose name is close to what was typed, the closest whole path first.
function nearest(want, dirs) {
  const w = want.toLowerCase(); const wName = path.posix.basename(w);
  return dirs.map((d) => ({ d, name: distance(wName, path.posix.basename(d).toLowerCase()), whole: distance(w, d.toLowerCase()) }))
    .filter((x) => Math.min(x.name, x.whole) <= Math.max(2, Math.floor(path.posix.basename(x.d).length / 3)))
    .sort((a, b) => a.name - b.name || a.whole - b.whole).slice(0, 3).map((x) => x.d);
}

/* What to install. wants: names or paths the user picked (may be empty). everything: all skills under base.
 * -> { dirs } or { error, choices, didYouMean } */
function resolve(entries, base, wants, everything) {
  const all = skillDirs(entries, '');
  const here = all.filter((d) => under(d, base));
  if (everything) return here.length ? { dirs: here } : { error: `no skills under ${base || 'this repository'}`, choices: all.slice(0, 40) };
  if (!wants.length) {
    if (base && all.includes(base)) return { dirs: [base] };
    if (!base && here.length === 1) return { dirs: here };
    const error = here.length ? `${base || 'this repository'} holds ${here.length} skills: say which` : `there is no SKILL.md at ${base || 'the top of this repository'}`;
    return { error, choices: (here.length ? here : all).slice(0, 40), didYouMean: here.length ? [] : nearest(base, all) };
  }
  const dirs = [];
  for (const w of wants) {
    const exact = [base ? `${base}/${w}` : w, w].find((p) => all.includes(p));
    const byName = here.filter((d) => path.posix.basename(d) === w);
    if (exact) dirs.push(exact);
    else if (byName.length === 1) dirs.push(byName[0]);
    else if (byName.length > 1) return { error: `more than one skill is called "${w}"`, choices: byName };
    else return { error: `no skill called "${w}" in ${base || 'this repository'}`, choices: here.slice(0, 40), didYouMean: nearest(w, here.length ? here : all) };
  }
  return { dirs: [...new Set(dirs)] };
}

// Descriptions for a list of skill folders: only their SKILL.md files are pulled out.
async function describe(view, dirs, workDir) {
  const at = new Map(dirs.map((d, i) => [`${d}/SKILL.md`, path.join(workDir, 'peek', String(i), 'SKILL.md')]));
  await view.extract((e) => (e.size <= 256 * 1024 ? at.get(e.path) || null : null));
  return dirs.map((d) => {
    let fm = null;
    try { fm = frontmatter(fs.readFileSync(at.get(`${d}/SKILL.md`), 'utf8')); } catch { /* too large or unreadable */ }
    return { path: d, name: path.posix.basename(d), description: ((fm && fm.description) || '').replace(/\s+/g, ' ').slice(0, 200) };
  });
}

// The plugins a marketplace lists, from .claude-plugin/marketplace.json.
async function plugins(view, workDir) {
  const out = path.join(workDir, 'peek', 'marketplace.json');
  await view.extract((e) => (e.path === '.claude-plugin/marketplace.json' && e.size <= 1024 * 1024 ? out : null));
  let doc;
  try { doc = JSON.parse(fs.readFileSync(out, 'utf8')); } catch { return null; }
  const clean = (v, n) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n);
  return { marketplace: clean(doc.name, 80), plugins: (Array.isArray(doc.plugins) ? doc.plugins : []).filter((p) => p && typeof p.name === 'string').slice(0, 200)
    .map((p) => ({ name: clean(p.name, 80), description: clean(p.description, 240), category: clean(p.category, 40) })) };
}

module.exports = { skillDirs, resolve, nearest, describe, plugins };
