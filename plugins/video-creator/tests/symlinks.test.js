// Run: node --test plugins/video-creator/tests/*.test.js   (render tests need ffmpeg and are skipped without it)
// Every place the plugin reads, writes or deletes a file must refuse to follow a link out of the project.
// Where the OS will not let this user make symlinks (Windows without Developer Mode), a test skips itself.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const vc = require('../scripts/vc.js');
const S = require('../scripts/styles.js');
const F = require('../scripts/safefs.js');

const SCRIPT = path.join(__dirname, '..', 'scripts', 'vc.js');
const tmp = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'vc-link-')));
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
const render = { skip: hasFfmpeg ? false : 'ffmpeg is not installed' };
const { styles: BUILTIN } = S.loadAll();
const SECRET = 'outside the project: must never change\n';

const SHOTS = [
  { id: '01-hook', seconds: 2, move: 'push-in', prompt: 'A cube village at sunrise, wide view', line: 'Every morning it rebuilds itself.' },
  { id: '02-hero', seconds: 2, move: 'orbit', prompt: 'The character stretches outside a cube house' },
];

// A file outside the project that a planted link points at.
function outside() {
  const f = path.join(tmp(), 'secret.txt');
  fs.writeFileSync(f, SECRET);
  return f;
}
// Makes a link, or skips the test when the OS refuses (folders use a junction on Windows, which needs no privilege).
function link(t, target, at) {
  const dir = fs.statSync(target).isDirectory();
  try { fs.symlinkSync(target, at, dir && process.platform === 'win32' ? 'junction' : (dir ? 'dir' : 'file')); return true; } catch (e) {
    if (e.code === 'EPERM' || e.code === 'EACCES') { t.skip('this user cannot make symlinks here'); return false; }
    throw e;
  }
}
function project(style) {
  const p = tmp();
  const r = vc.init(p, { title: 'Cube Village', style: style || 'voxel', platform: 'square' });
  assert.ok(r.ok, JSON.stringify(r));
  fs.writeFileSync(r.files.project, JSON.stringify({ title: 'Cube Village', style: r.style, platform: r.platform, shots: SHOTS }));
  return { p, r };
}
function media(r) {
  SHOTS.forEach((s) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=0x335577:s=400x400', '-frames:v', '1', path.join(r.files.media, `${s.id}.png`)]));
}
const unchanged = (f) => assert.strictEqual(fs.readFileSync(f, 'utf8'), SECRET, `${f} was written through a link`);

test('safefs: reads refuse links, writes never go through a link or a hard link', (t) => {
  const d = tmp(); const secret = outside();
  const l = path.join(d, 'l.txt');
  if (!link(t, secret, l)) return;
  assert.throws(() => F.readSafe(l, 'utf8'), { code: 'ELINK' });
  assert.throws(() => F.writeSafe(l, 'x'), { code: 'ELINK' });
  assert.throws(() => F.freshOut(l), { code: 'ELINK' });
  assert.ok(F.isLink(l), 'a refused link is left where it is, not deleted');
  unchanged(secret);
  const dangling = path.join(d, 'dangling.txt');
  fs.symlinkSync(path.join(d, 'nowhere', 'new.txt'), dangling, 'file');
  assert.throws(() => F.writeSafe(dangling, 'x'), { code: 'ELINK' });
  assert.ok(!fs.existsSync(path.join(d, 'nowhere')), 'a dangling link never creates its target');
  const hard = path.join(d, 'hard.txt'); fs.linkSync(secret, hard);
  F.writeSafe(hard, 'mine\n');
  assert.strictEqual(fs.readFileSync(hard, 'utf8'), 'mine\n');
  unchanged(secret);
  assert.deepStrictEqual(fs.readdirSync(d).filter((n) => n.endsWith('.tmp')), [], 'no temp files left behind');
  assert.throws(() => F.writeSafe(d, 'x'), { code: 'ELINK' }, 'a folder is not a file');
});

test('state files: project.json, prompts.md, style.json and the .gitignore are never written through a link', async (t) => {
  const { p, r } = project(); const secret = outside();
  if (!link(t, secret, path.join(r.dir, 'prompts.md'))) return;
  assert.strictEqual(vc.prompts(p, r.id).error, 'planted-state');
  fs.unlinkSync(path.join(r.dir, 'prompts.md'));
  fs.rmSync(path.join(r.dir, 'style.json')); link(t, secret, path.join(r.dir, 'style.json'));
  assert.strictEqual((await vc.build(p, r.id, 'ffmpeg-not-needed')).error, 'planted-state');
  const gi = path.join(p, '.video-creator', '.gitignore');
  fs.rmSync(gi); link(t, secret, gi);
  assert.strictEqual(vc.init(p, { title: 'second', style: 'anime', platform: 'shorts' }).error, 'planted-state');
  unchanged(secret);
});

test('project.json behind a link is neither read by check nor by list', (t) => {
  const { p, r } = project(); const evil = path.join(tmp(), 'project.json');
  fs.writeFileSync(evil, JSON.stringify({ style: 'stolen', shots: SHOTS }));
  fs.rmSync(r.files.project);
  if (!link(t, evil, r.files.project)) return;
  assert.strictEqual(vc.check(p, r.id).error, 'planted-state');
  const row = vc.list(p).projects.find((x) => x.id === r.id);
  assert.strictEqual(row.style, 'new', 'list must not read a linked project.json');
});

test('custom styles: a linked styles folder, .video-creator folder or pack file is not read, and saving never writes through a link', (t) => {
  const p = tmp(); const pack = { ...BUILTIN.watercolor, id: 'vhs' }; delete pack.custom;
  const elsewhere = tmp(); const { id, ...body } = pack;
  fs.writeFileSync(path.join(elsewhere, `${id}.json`), JSON.stringify(body));
  fs.mkdirSync(path.join(p, '.video-creator'));
  if (!link(t, elsewhere, path.join(p, '.video-creator', 'styles'))) return;
  assert.ok(!vc.styles(p).styles.some((s) => s.id === 'vhs'), 'a linked styles folder is ignored');
  assert.strictEqual(vc.addStyle(p, pack).error, 'planted-state');
  const q = tmp(); link(t, path.join(elsewhere), path.join(q, '.video-creator'));
  fs.mkdirSync(path.join(elsewhere, 'styles')); fs.writeFileSync(path.join(elsewhere, 'styles', 'vhs.json'), JSON.stringify(body));
  assert.ok(!vc.styles(q).styles.some((s) => s.id === 'vhs'), 'a linked .video-creator folder is ignored');
  const z = tmp(); const secret = outside();
  fs.mkdirSync(path.join(z, '.video-creator', 'styles'), { recursive: true });
  link(t, secret, path.join(z, '.video-creator', 'styles', 'vhs.json'));
  assert.ok(vc.styles(z).problems.some((x) => /symlink/.test(x)));
  assert.strictEqual(vc.addStyle(z, pack).error, 'planted-state');
  unchanged(secret);
});

test('media, voice and music behind a link count as missing, never as input', (t) => {
  const { p, r } = project(); const evil = path.join(tmp(), 'x.png'); fs.writeFileSync(evil, 'png');
  if (!link(t, evil, path.join(r.files.media, '01-hook.png'))) return;
  link(t, evil, path.join(r.dir, 'voice.wav'));
  const doc = JSON.parse(fs.readFileSync(r.files.project, 'utf8')); doc.voice = 'voice.wav';
  fs.writeFileSync(r.files.project, JSON.stringify(doc));
  const c = vc.check(p, r.id);
  assert.ok(c.missing.includes('01-hook'));
  assert.ok(c.errors.some((e) => /voice file/.test(e)));
  fs.rmSync(r.files.media, { recursive: true }); link(t, tmp(), r.files.media);
  assert.strictEqual(vc.check(p, r.id).error, 'planted-state');
});

test('the CLI answers a planted link with planted-state JSON and exit code 1', (t) => {
  const { p, r } = project(); const secret = outside();
  if (!link(t, secret, path.join(r.dir, 'prompts.md'))) return;
  const res = spawnSync(process.execPath, [SCRIPT, 'prompts', r.id], { cwd: p, encoding: 'utf8' });
  assert.strictEqual(res.status, 1, res.stderr);
  assert.strictEqual(JSON.parse(res.stdout).error, 'planted-state');
  unchanged(secret);
});

test('render outputs: captions, metadata, cards, the font copy and the work folder are never written through a link', render, async (t) => {
  const { p, r } = project('anime'); const secret = outside();
  media(r);
  if (!link(t, secret, path.join(r.dir, 'captions.srt'))) return;
  assert.strictEqual((await vc.render(p, r.id, 'ffmpeg', 'draft', {})).error, 'planted-state');
  fs.unlinkSync(path.join(r.dir, 'captions.srt'));
  link(t, secret, path.join(r.dir, 'metadata.md'));
  assert.strictEqual((await vc.render(p, r.id, 'ffmpeg', 'draft', {})).error, 'planted-state');
  fs.unlinkSync(path.join(r.dir, 'metadata.md'));
  fs.rmSync(path.join(r.dir, 'draft.mp4'), { force: true });
  link(t, secret, path.join(r.dir, 'draft.mp4'));
  assert.strictEqual((await vc.render(p, r.id, 'ffmpeg', 'draft', {})).error, 'planted-state');
  fs.unlinkSync(path.join(r.dir, 'draft.mp4'));
  fs.mkdirSync(path.join(r.dir, '.work'), { recursive: true });
  fs.rmSync(path.join(r.dir, '.work', 'font.ttf'), { force: true });
  link(t, secret, path.join(r.dir, '.work', 'font.ttf'));
  assert.strictEqual((await vc.render(p, r.id, 'ffmpeg', 'animatic', {})).error, 'planted-state');
  fs.unlinkSync(path.join(r.dir, '.work', 'font.ttf'));
  fs.rmSync(path.join(r.dir, '.work', 'card-01-hook.png'), { force: true });
  link(t, secret, path.join(r.dir, '.work', 'card-01-hook.png'));
  assert.strictEqual((await vc.render(p, r.id, 'ffmpeg', 'animatic', {})).error, 'planted-state');
  unchanged(secret);
  fs.rmSync(path.join(r.dir, '.work'), { recursive: true }); link(t, tmp(), path.join(r.dir, '.work'));
  assert.strictEqual((await vc.render(p, r.id, 'ffmpeg', 'draft', {})).error, 'planted-state');
});

test('the shot cache: a linked segment is never reused or overwritten, and a linked key never trusted', render, async (t) => {
  const { p, r } = project('anime'); const secret = outside();
  media(r);
  assert.ok((await vc.render(p, r.id, 'ffmpeg', 'draft', {})).ok);
  const seg = path.join(r.dir, '.work', 'seg-01.mp4');
  fs.rmSync(seg);
  if (!link(t, secret, seg)) return;
  assert.strictEqual((await vc.render(p, r.id, 'ffmpeg', 'draft', {})).error, 'planted-state', 'a linked segment is refused, not reused');
  fs.unlinkSync(seg);
  const key = path.join(r.dir, '.work', 'seg-02.key'); fs.rmSync(key); link(t, secret, key);
  assert.strictEqual((await vc.render(p, r.id, 'ffmpeg', 'draft', {})).error, 'planted-state');
  fs.unlinkSync(key);
  for (const f of ['seg-01.mp4', 'seg-01.tmp.mp4']) fs.rmSync(path.join(r.dir, '.work', f), { force: true }); // shot 1 must be encoded again
  link(t, secret, path.join(r.dir, '.work', 'seg-01.tmp.mp4'));
  assert.strictEqual((await vc.render(p, r.id, 'ffmpeg', 'draft', {})).error, 'planted-state');
  unchanged(secret);
});

test('the contact sheet is never written through a link', render, async (t) => {
  const { p, r } = project('anime'); const secret = outside();
  media(r);
  if (!link(t, secret, path.join(r.dir, 'sheet.jpg'))) return;
  assert.strictEqual(vc.sheet(p, r.id, 'ffmpeg').error, 'planted-state');
  unchanged(secret);
  fs.unlinkSync(path.join(r.dir, 'sheet.jpg'));
  const ok = vc.sheet(p, r.id, 'ffmpeg');
  assert.ok(ok.ok && fs.lstatSync(ok.sheet).isFile(), JSON.stringify(ok));
});
