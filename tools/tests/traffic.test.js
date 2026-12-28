'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { parse, merge, format, main } = require('../traffic');

const day = (date, count, uniques) => ({ timestamp: `${date}T00:00:00Z`, count, uniques });
const HEAD = 'date,clones,unique_cloners,views,unique_visitors\n';
const env = { GITHUB_REPOSITORY: 'o/r', TRAFFIC_TOKEN: 'test-only' };
const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'traffic-')), 'traffic.csv');
const answer = (clones, views) => async (url) => ({ ok: true, json: async () => (url.endsWith('/clones') ? { clones } : { views }) });

test('days older than GitHub keeps stay in the file, sorted by date', () => {
  const old = parse(`${HEAD}2026-01-01,5,2,9,3\n`);
  const out = format(merge(old, [day('2026-02-02', 1, 1), day('2026-02-01', 4, 2)], [day('2026-02-01', 7, 6)]));
  assert.equal(out, `${HEAD}2026-01-01,5,2,9,3\n2026-02-01,4,2,7,6\n2026-02-02,1,1,0,0\n`);
});

test('a later, fuller count replaces a partial day, and a lower one does not', () => {
  const first = merge(new Map(), [day('2026-02-01', 3, 1)], []);
  const fuller = merge(first, [day('2026-02-01', 8, 4)], []);
  assert.deepEqual(fuller.get('2026-02-01'), [8, 4, 0, 0]);
  assert.deepEqual(merge(fuller, [day('2026-02-01', 0, 0)], []).get('2026-02-01'), [8, 4, 0, 0]);
});

test('running twice changes nothing', async () => {
  const file = tmp();
  const get = answer([day('2026-02-01', 3, 1)], [day('2026-02-01', 2, 2)]);
  await main(file, env, get);
  const once = fs.readFileSync(file, 'utf8');
  await main(file, env, get);
  assert.equal(fs.readFileSync(file, 'utf8'), once);
});

test('a broken history file stops the run and is left as it was', async () => {
  for (const text of ['something else\n', `${HEAD}2026-02-01,x,1,1,1\n`]) {
    const file = tmp();
    fs.writeFileSync(file, text);
    await assert.rejects(main(file, env, answer([], [])), /history|broken line/);
    assert.equal(fs.readFileSync(file, 'utf8'), text);
  }
});

test('a missing or refused token gives a clear message without the token in it', async () => {
  await assert.rejects(main(tmp(), { GITHUB_REPOSITORY: 'o/r' }), /TRAFFIC_TOKEN secret is missing/);
  await assert.rejects(main(tmp(), env, async () => ({ ok: false, status: 403 })), (e) => /403/.test(e.message) && !e.message.includes('test-only'));
});
