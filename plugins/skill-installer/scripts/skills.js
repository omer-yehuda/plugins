#!/usr/bin/env node
/*
 * Skill Installer. Zero npm dependencies (Node 18+). Nothing from a downloaded skill is ever run.
 *
 *   skills.js ticket                    make a private work folder and print the ticket file to fill in
 *   skills.js catalog --ticket FILE     list the skills (or, for a marketplace, the plugins) in a repository
 *   skills.js plan    --ticket FILE     fetch the chosen skills into the work folder, scan them, write a plan
 *   skills.js apply   --ticket FILE     install exactly what the plan scanned, record it in skills.lock.json
 *   skills.js audit   --ticket FILE     rescan every installed skill and compare it with the lockfile
 *
 * What the user typed never reaches a command line: it travels in the ticket file, as JSON.
 *   catalog: { "from": "owner/repo[/path]" | URL, "kind": "skills" | "plugins", "ref": "" }
 *   plan:    { "from": ..., "skills": ["pdf"], "everything": false, "into": "user" | "project", "as": "", "ref": "", "replace": false }
 *   apply:   the same ticket; add "accept": true only after the user accepted the findings of a SECONDARY INSPECTION
 *   audit:   { "into": "user" | "project" }
 *
 * The user's saved settings (settings.js) apply: where skills go by default, the size limits, and "on_secondary":
 * with "block", a SECONDARY INSPECTION skill is never installed, accept or not.
 *
 * The gate (gate.js, the customs scanner) decides: CLEARED installs, SECONDARY INSPECTION needs "accept",
 * DENIED never installs. apply scans again, so the verdict never rests on a file the plan wrote.
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { parseSource, cleanPath, label, SpecError } = require('./spec');
const { openRepo, RepoError } = require('./repo');
const catalog = require('./catalog');
const { describe, digest, LIMITS } = require('./skillfile');
const { place, skillsDir, installedNames, NAME } = require('./place');
const gate = require('./gate');
const lock = require('./lock');
const auditor = require('./audit');
const settings = require('./settings');

const PREFIX = 'skill-installer-';
const DEFAULTS = { skills: 'anthropics/skills', plugins: 'omer-yehuda/plugins' };
const fail = (error, message, extra) => ({ ok: false, error, message, ...extra });

// ---------------------------------------------------------------- ticket
function newTicket() {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), PREFIX));
  fs.writeFileSync(path.join(dir, '.ticket'), `${process.pid}\n`);
  return { ok: true, ticket: path.join(dir, 'ticket.json'), note: 'Write the request as JSON to this exact path with the Write tool.' };
}

// The ticket must be the file a `ticket` call made: in a folder of ours, directly under the temp folder, no links.
function readTicket(file) {
  if (typeof file !== 'string' || path.basename(file) !== 'ticket.json') return fail('bad-ticket', 'pass --ticket with the path that `ticket` printed');
  const dir = path.dirname(path.resolve(file));
  let st; let fst;
  try { st = fs.lstatSync(dir); fst = fs.lstatSync(path.join(dir, 'ticket.json')); } catch { return fail('bad-ticket', 'that ticket does not exist (or nothing was written to it yet)'); }
  const ours = path.dirname(dir) === fs.realpathSync(os.tmpdir()) && path.basename(dir).startsWith(PREFIX) && st.isDirectory() && fs.existsSync(path.join(dir, '.ticket'));
  if (!ours || !fst.isFile() || fst.size > 64 * 1024) return fail('bad-ticket', 'that path is not a ticket made by this installer');
  let req;
  try { req = JSON.parse(fs.readFileSync(path.join(dir, 'ticket.json'), 'utf8')); } catch { return fail('bad-ticket', 'the ticket is not valid JSON'); }
  if (!req || typeof req !== 'object' || Array.isArray(req)) return fail('bad-ticket', 'the ticket must be a JSON object');
  return { ok: true, dir, req };
}

const discard = (dir) => fs.rmSync(dir, { recursive: true, force: true });
const text = (v) => (typeof v === 'string' ? v : '');

async function open(t, kind, opts) {
  const src = parseSource(text(t.req.from) || DEFAULTS[kind], text(t.req.ref));
  if (!text(t.req.from) && kind === 'skills') src.path = 'skills';
  const view = await openRepo(src, { workDir: t.dir, token: process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '', ...opts });
  return { src, view };
}

// ---------------------------------------------------------------- catalog
async function runCatalog(t, cwd, opts) {
  const kind = t.req.kind === 'plugins' ? 'plugins' : 'skills';
  const { src, view } = await open(t, kind, opts);
  if (kind === 'plugins') {
    const m = await catalog.plugins(view, t.dir);
    if (!m) return fail('no-marketplace', `${label(src)} has no .claude-plugin/marketplace.json`);
    const from = `${src.owner}/${src.repo}`;
    return { ok: true, kind, from, via: view.via, marketplace: m.marketplace, add: `/plugin marketplace add ${from}`,
      plugins: m.plugins.map((p) => ({ ...p, install: `/plugin install ${p.name}@${m.marketplace}` })) };
  }
  const dirs = catalog.skillDirs(view.entries, src.path);
  if (!dirs.length) return fail('no-skills', `no SKILL.md under ${label(src)}`, { didYouMean: catalog.nearest(src.path, catalog.skillDirs(view.entries, '')) });
  const have = { user: installedNames(skillsDir('user', cwd)), project: installedNames(skillsDir('project', cwd)) };
  const skills = (await catalog.describe(view, dirs.slice(0, 200), t.dir)).map((s) => ({ ...s, installed: ['user', 'project'].filter((k) => have[k].includes(s.name)) }));
  return { ok: true, kind, from: label(src), via: view.via, commit: view.commit, count: dirs.length, skills };
}

// The gate's decision, tightened by the user's setting: with on_secondary = block only CLEARED installs.
const decide = (verdict, accept, dial) => (verdict !== 'CLEARED' && dial.on_secondary === 'block' ? 'blocked' : gate.decide(verdict, accept));

// ---------------------------------------------------------------- plan
async function runPlan(t, cwd, opts) {
  const req = t.req;
  const dial = settings.effective({ cwd, data: opts.data }).values;
  const limit = { files: Math.min(LIMITS.files, dial.max_files), bytes: Math.min(LIMITS.bytes, dial.max_mb * 1048576) };
  const into = req.into === 'project' || req.into === 'user' ? req.into : dial.into;
  const wants = Array.isArray(req.skills) ? req.skills.filter((s) => typeof s === 'string' && s.trim()).map((s) => cleanPath(s.trim())) : [];
  const as = text(req.as).trim();
  const { src, view } = await open(t, 'skills', opts);
  const pick = catalog.resolve(view.entries, src.path, wants, req.everything === true);
  if (pick.error) return fail('not-found', pick.error, { choices: pick.choices, didYouMean: pick.didYouMean });
  if (as && pick.dirs.length !== 1) return fail('bad-request', '"as" renames one skill; it cannot be used with several');
  if (as && !NAME.test(as)) return fail('bad-request', '"as" must be letters, digits, dots, dashes or underscores');
  const root = skillsDir(into, cwd);
  const locked = lock.read(root).skills;
  const stage = path.join(t.dir, 'stage');
  discard(stage);
  const items = []; const refused = [];
  for (const dir of pick.dirs) {
    const name = as || path.posix.basename(dir);
    const inside = view.entries.filter((e) => e.path.startsWith(`${dir}/`));
    const odd = inside.filter((e) => e.type !== 'file' && e.type !== 'dir');
    const bytes = inside.reduce((n, e) => n + e.size, 0);
    const files = inside.filter((e) => e.type === 'file').length;
    let why = '';
    if (!NAME.test(name)) why = 'its folder name cannot be used as a skill name (give "as")';
    else if (items.some((i) => i.name === name)) why = 'another chosen skill has the same name';
    else if (odd.length) why = `it contains ${odd[0].type === 'submodule' ? 'a git submodule' : 'a link'} (${odd[0].path.slice(dir.length + 1)}), which is never installed`;
    else if (files > limit.files || bytes > limit.bytes) why = `it has ${files} files and ${(bytes / 1048576).toFixed(1)} MB (your limits are ${limit.files} files and ${limit.bytes / 1048576} MB; see /skill-installer:settings)`;
    if (why) { refused.push({ skill: dir, why }); continue; }
    items.push({ name, from: dir, staged: path.join(stage, String(items.length), name), dest: path.join(root, name) });
  }
  await view.extract((e) => {
    const item = items.find((i) => e.path.startsWith(`${i.from}/`));
    if (!item) return null;
    const out = path.resolve(item.staged, e.path.slice(item.from.length + 1));
    return out.startsWith(item.staged + path.sep) ? out : null;
  });
  for (const i of items) {
    const scan = gate.inspectDir(i.staged); // reads every file as text; runs nothing
    const hashes = lock.hashFiles(lock.readInstalled(i.staged).files);
    const before = locked[i.name];
    Object.assign(i, describe(i.staged, i.name), { digest: digest(i.staged), commit: view.commit, verdict: scan.verdict, action: decide(scan.verdict, false, dial),
      findings: scan.findings, unscanned: scan.unscanned || [], installed: fs.existsSync(i.dest) });
    if (i.installed && before) Object.assign(i, { previousCommit: before.commit || null, changes: lock.diff(before.files, hashes.files) });
  }
  const good = items.filter((i) => !i.problems.length);
  const meta = { source: `${src.owner}/${src.repo}`, ref: src.ref, commit: view.commit, into, root, replace: req.replace === true };
  fs.writeFileSync(path.join(t.dir, 'plan.json'), JSON.stringify({ ...meta, items: good.map(({ name, from, staged, dest, digest: d }) => ({ name, from, staged, dest, digest: d })) }));
  const show = ({ staged, digest: d, problems, ...rest }) => rest; // work-folder paths are of no use to the reader
  const can = good.filter((i) => i.action !== 'blocked');
  return { ok: can.length > 0, ...(can.length ? {} : { error: 'nothing-to-install', message: good.length ? 'every chosen skill was DENIED by the scanner' : 'no chosen skill can be installed' }),
    source: label(src), via: view.via, commit: view.commit, into, root, ready: good.map(show),
    notASkill: items.filter((i) => i.problems.length).map(({ from, problems }) => ({ skill: from, problems })), refused,
    next: can.length ? 'Nothing is installed yet. Run apply with the same ticket to install exactly these files.' : undefined };
}

// ---------------------------------------------------------------- apply
function runApply(t, cwd, opts) {
  const dial = settings.effective({ cwd, data: opts.data }).values;
  let plan;
  try { plan = JSON.parse(fs.readFileSync(path.join(t.dir, 'plan.json'), 'utf8')); } catch { return fail('no-plan', 'run plan first: there is nothing scanned to install'); }
  const accept = t.req.accept === true;
  const started = Date.now(); const installed = []; const skipped = [];
  for (const i of plan.items) {
    const inWork = path.resolve(i.staged).startsWith(path.join(t.dir, 'stage') + path.sep) && path.resolve(i.dest) === path.join(plan.root, i.name);
    if (!inWork || digest(i.staged) !== i.digest) { skipped.push({ name: i.name, why: 'the files changed after they were scanned; plan again' }); continue; }
    const scan = gate.inspectDir(i.staged); // again, so the verdict never rests on a file in the work folder
    const action = decide(scan.verdict, accept, dial);
    if (action !== 'install') {
      skipped.push({ name: i.name, verdict: scan.verdict, why: scan.verdict === 'DENIED' ? 'DENIED by the scanner: it is never installed' : action === 'blocked' ? 'SECONDARY INSPECTION, and your settings block anything that is not CLEARED (on_secondary = block)' : 'SECONDARY INSPECTION: the user has to accept the findings first ("accept": true)' });
      continue;
    }
    try {
      const done = place(i.staged, plan.root, i.name, plan.replace);
      const hashes = lock.hashFiles(lock.readInstalled(done.dest).files);
      lock.record(plan.root, i.name, { source: plan.source, path: i.from, ref: plan.ref || null, commit: plan.commit || null, files: hashes.files, sha256: hashes.sha256,
        verdict: scan.verdict, accepted: scan.verdict !== 'CLEARED', installedAt: new Date().toISOString() });
      installed.push({ name: i.name, ...done, commit: plan.commit || null, verdict: scan.verdict });
    } catch (e) { skipped.push({ name: i.name, why: e.message }); }
  }
  const left = plan.items.filter((i) => skipped.some((x) => x.name === i.name && /accept the findings/.test(x.why)));
  if (left.length) fs.writeFileSync(path.join(t.dir, 'plan.json'), JSON.stringify({ ...plan, items: left })); // they wait for the user's answer
  else discard(t.dir);
  return { ok: installed.length > 0 && skipped.length === 0, ...(installed.length ? {} : { error: 'nothing-installed', message: 'no skill was installed' }), source: plan.source, commit: plan.commit || null,
    installed, skipped, ms: Date.now() - started, lockfile: installed.length ? path.join(plan.root, lock.LOCK) : undefined,
    next: installed.length ? 'Restart Claude Code (or run /reload-plugins) to pick up the new skill.' : undefined };
}

// opts: { data } is the plugin's data folder (settings); { archiveFile } is for tests and reads a ready archive.
async function run(cmd, ticketFile, cwd, opts = {}) {
  if (cmd === 'ticket') return newTicket();
  if (!['catalog', 'plan', 'apply', 'audit'].includes(cmd)) return fail('usage', 'usage: skills.js ticket | catalog --ticket FILE | plan --ticket FILE | apply --ticket FILE | audit --ticket FILE');
  const t = readTicket(ticketFile);
  if (!t.ok) return t;
  try {
    if (cmd === 'apply') return runApply(t, cwd, opts);
    if (cmd === 'audit') { discard(t.dir); return auditor.audit(t.req.into === 'project' ? 'project' : 'user', cwd); }
    const res = cmd === 'catalog' ? await runCatalog(t, cwd, opts) : await runPlan(t, cwd, opts);
    if (cmd === 'catalog') discard(t.dir);
    else for (const junk of ['repo.tar.gz', 'clone', 'peek']) discard(path.join(t.dir, junk)); // keep only what apply needs
    return res;
  } catch (e) {
    if (e instanceof SpecError) return fail('bad-source', e.message);
    if (e instanceof RepoError) return fail('fetch-failed', e.message);
    return fail('failed', `${e.code || 'error'}: ${String(e.message).slice(0, 300)}`);
  }
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf('--ticket'); const d = argv.indexOf('--data');
  run(argv[0], i >= 0 ? argv[i + 1] : undefined, process.cwd(), d >= 0 ? { data: argv[d + 1] } : {}).then((res) => {
    process.stdout.write(`${JSON.stringify(res, null, 1)}\n`);
    process.exitCode = res.ok ? 0 : res.error === 'usage' ? 2 : 1;
  });
}
module.exports = { run, newTicket, readTicket };
