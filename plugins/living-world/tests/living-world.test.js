'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const SKILL = path.join(__dirname, '..', 'skills', 'redesign');
const RENDER = path.join(SKILL, 'assets', 'render3d');
const load = (...p) => import(pathToFileURL(path.join(SKILL, ...p)).href);
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'living-world-'));
const run = (file, args, env = {}) => spawnSync(process.execPath, [file, ...args], { encoding: 'utf8', timeout: 110000, env: { ...process.env, ...env } });
const node22 = Number(process.versions.node.split('.')[0]) >= 22;

test('direction: a new computer starts empty, records a choice from a file and refuses a look-alike', () => {
  const dir = tmp();
  const env = { LIVING_WORLD_LEDGER: path.join(dir, 'l', 'ledger.json') };
  const cli = (...a) => run(path.join(SKILL, 'scripts', 'direction.mjs'), a, env);
  assert.deepStrictEqual(JSON.parse(cli('list').stdout), []);
  const made = JSON.parse(cli('propose', '--site', 'one', '--tone', 'calm').stdout);
  assert.strictEqual(made.length, 3);
  assert.strictEqual(new Set(made.map((m) => m.world)).size, 3);
  const file = path.join(dir, 'choice.json');
  fs.writeFileSync(file, '\uFEFF' + JSON.stringify(made[0])); // some Windows editors add this mark
  assert.match(cli('record', '--site', 'one', '--choice', file).stdout, /Recorded/);
  const again = cli('check', '--choice', file);
  assert.strictEqual(again.status, 1);
  assert.match(again.stderr, /same world as one/);
  assert.match(cli('propose', '--site', 'x', '--tone', 'loud').stderr, /--tone is one of/);
});

test('direction: still has ideas after forty sites, for every tone', async () => {
  const { propose, clashes } = await load('scripts', 'direction.mjs');
  for (const tone of ['playful', 'calm', 'premium']) {
    const past = [];
    for (let i = 0; i < 40; i++) {
      const [first] = propose(`site ${i}`, past, { tone });
      assert.ok(first, `${tone}: nothing left after ${i} sites`);
      assert.deepStrictEqual(clashes(first, past), []);
      if (i < 15) assert.ok(!past.some((p) => p.world === first.world), 'worlds do not repeat while one is free');
      past.push({ site: `site ${i}`, ...first });
    }
  }
});

test('browser: found on Windows, Mac and Linux; the sandbox stays on for a normal user', async () => {
  const { findBrowser, browserArgs } = await load('assets', 'render3d', 'browser.mjs');
  const only = (want) => (p) => p === want;
  const win = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  assert.strictEqual(findBrowser({ PROGRAMFILES: 'C:\\Program Files' }, 'win32', only(win)), win);
  const mac = '/Users/a/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  assert.strictEqual(findBrowser({ HOME: '/Users/a' }, 'darwin', only(mac)), mac);
  assert.strictEqual(findBrowser({ PATH: '/opt/x:/usr/bin' }, 'linux', only('/opt/x/chromium')), '/opt/x/chromium');
  assert.throws(() => findBrowser({}, 'linux', () => false), /RENDER3D_BROWSER/);
  assert.ok(!browserArgs('p', 'u', { platform: 'linux', uid: 1000 }).includes('--no-sandbox'));
  assert.ok(!browserArgs('p', 'u', { platform: 'win32' }).includes('--no-sandbox'));
});

test('render: without a graphics card it tries once more in software; a mistake in a picture is not retried', { skip: !node22 && 'needs Node 22' }, async () => {
  const { renderJob } = await load('assets', 'render3d', 'run.mjs');
  const dir = tmp();
  const fails = (text) => {
    const tries = [];
    const launch = async (url, more, software) => {
      tries.push(software);
      if (software) await fetch(`${url}done`, { method: 'POST', body: '{"gpu":"software"}' });
      else await fetch(`${url}error`, { method: 'POST', body: text });
      return { exited: new Promise(() => {}), close: async () => {} };
    };
    return { tries, done: renderJob({ name: 'a/b', fileName: 'a/b.webp' }, { outDir: dir, timeoutMs: 5000, launch }) };
  };
  const first = fails('null');
  assert.strictEqual((await first.done).gpu, 'software');
  assert.deepStrictEqual(first.tries, [false, true]);
  const second = fails("ERROR: 0:12: 'foo' : undeclared identifier");
  await assert.rejects(second.done, /undeclared/);
  assert.deepStrictEqual(second.tries, [false]);
});

test('render and sheet: draws a real picture from a copied folder', { skip: !node22 && 'needs Node 22' }, async (t) => {
  const { findBrowser } = await load('assets', 'render3d', 'browser.mjs');
  try { findBrowser(); } catch { return t.skip('no Chrome or Edge here'); }
  const dir = path.join(tmp(), 'a folder with spaces');
  fs.cpSync(RENDER, dir, { recursive: true });
  const r = run(path.join(dir, 'render.mjs'), ['example/kettle', '--scale', '0.3', '--out', path.join(dir, 'art')]);
  assert.strictEqual(r.status, 0, r.stderr);
  const file = path.join(dir, 'art', 'example', 'kettle@0.3x.webp');
  assert.strictEqual(fs.readFileSync(file).toString('latin1', 8, 12), 'WEBP');
  const s = run(path.join(SKILL, 'scripts', 'shots.mjs'), ['--sheet', path.join(dir, 'art'), '--out', path.join(dir, 'sheet.png'), '--wait', '300']);
  assert.strictEqual(s.status, 0, s.stderr);
  assert.ok(fs.statSync(path.join(dir, 'sheet.png')).size > 1000);
  assert.ok(!fs.existsSync(path.join(dir, 'sheet.png.html')));
});

test('generic: no personal paths, and the maths functions keep their licence notice', () => {
  for (const f of fs.readdirSync(SKILL, { recursive: true }).map((x) => path.join(SKILL, x)).filter((x) => fs.statSync(x).isFile())) {
    const text = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(text, /[A-Z]:\\Users|\/Users\/\w|\/home\/\w|reference design|\u2014/, f);
    if (!f.endsWith('common.glsl')) assert.doesNotMatch(text, /https?:\/\/(?!127\.0\.0\.1|\$)/, f);
  }
  assert.match(fs.readFileSync(path.join(RENDER, 'kit', 'common.glsl'), 'utf8'), /Permission is hereby granted/);
});
