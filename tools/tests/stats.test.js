'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { main } = require('../stats');

const HEAD = 'date,stars,forks,release_downloads\n';
const env = { GITHUB_REPOSITORY: 'o/r' };
const now = new Date('2026-02-05T05:17:00Z');
const tmp = (text) => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'stats-')), 'stats.csv'); if (text) fs.writeFileSync(f, text); return f; };
const release = (n) => ({ assets: [{ name: 'army-1.0.0.zip', download_count: n }, { name: 'SHA256SUMS', download_count: 50 }] });
const github = (stars, releases) => async (url) => {
  const page = Number(new URL(url).searchParams.get('page'));
  return { ok: true, json: async () => (page ? releases.slice((page - 1) * 100, page * 100) : { stargazers_count: stars, forks_count: 1 }) };
};

test('adds today and keeps the earlier days, counting zips only', async () => {
  const file = tmp(`${HEAD}2026-02-01,1,0,2\n`);
  await main(file, { env, now, get: github(3, [release(4), release(5)]) });
  assert.equal(fs.readFileSync(file, 'utf8'), `${HEAD}2026-02-01,1,0,2\n2026-02-05,3,1,9\n`);
});

test('a second run on the same day replaces the line', async () => {
  const file = tmp();
  await main(file, { env, now, get: github(3, []) });
  await main(file, { env, now, get: github(4, []) });
  assert.equal(fs.readFileSync(file, 'utf8'), `${HEAD}2026-02-05,4,1,0\n`);
});

test('reads every page of releases', async () => {
  const file = tmp();
  await main(file, { env, now, get: github(0, Array.from({ length: 101 }, () => release(1))) });
  assert.match(fs.readFileSync(file, 'utf8'), /2026-02-05,0,1,101\n$/);
});

test('a broken file or a refused request stops the run and leaves the file as it was', async () => {
  for (const [text, get] of [['something else\n', github(1, [])], [`${HEAD}2026-02-01,x,1,1\n`, github(1, [])], [`${HEAD}2026-02-01,1,1,1\n`, async () => ({ ok: false, status: 403 })]]) {
    const file = tmp(text);
    await assert.rejects(main(file, { env, now, get }), /history|broken line|403/);
    assert.equal(fs.readFileSync(file, 'utf8'), text);
  }
});
