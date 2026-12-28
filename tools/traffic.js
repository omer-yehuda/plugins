#!/usr/bin/env node
// Keeps GitHub's traffic numbers for longer than the 14 days GitHub stores. Zero dependencies.
//   node tools/traffic.js FILE.csv     reads clones and views, merges them into FILE.csv by day
// Needs GITHUB_REPOSITORY (owner/name) and TRAFFIC_TOKEN (read-only "Administration" access to that repository).
// "Unique" is per day: the same person on two days counts twice, so never add the unique columns up.
'use strict';
const fs = require('fs');

const COLUMNS = ['date', 'clones', 'unique_cloners', 'views', 'unique_visitors'];

const parse = (text) => {
  const days = new Map();
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (lines.length && lines[0] !== COLUMNS.join(',')) throw new Error('the file is not a traffic history: unexpected first line');
  for (const line of lines.slice(1)) {
    const [date, ...numbers] = line.split(',');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || numbers.length !== 4 || !numbers.every((n) => /^\d+$/.test(n))) throw new Error(`the file has a broken line: ${line}`);
    days.set(date, numbers.map(Number));
  }
  return days;
};

// A day read while it was still running is replaced by a later, fuller count; a number never goes down.
const merge = (days, clones, views) => {
  const out = new Map(days);
  const put = (rows, at) => rows.forEach(({ timestamp, count, uniques }) => {
    const date = timestamp.slice(0, 10);
    const row = [...(out.get(date) || [0, 0, 0, 0])];
    row[at] = Math.max(row[at], count);
    row[at + 1] = Math.max(row[at + 1], uniques);
    out.set(date, row);
  });
  put(clones, 0);
  put(views, 2);
  return out;
};

const format = (days) => `${[COLUMNS.join(','), ...[...days].sort(([a], [b]) => (a < b ? -1 : 1)).map(([date, row]) => [date, ...row].join(','))].join('\n')}\n`;

const read = async (kind, { repo, token, get = fetch }) => {
  const res = await get(`https://api.github.com/repos/${repo}/traffic/${kind}`, {
    headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, 'user-agent': 'traffic-history' },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${kind}. Check that TRAFFIC_TOKEN has not expired and has Administration: Read-only on ${repo}.`);
  return (await res.json())[kind];
};

const main = async (file, env = process.env, get = fetch) => {
  if (!file) throw new Error('usage: node tools/traffic.js FILE.csv');
  const { GITHUB_REPOSITORY: repo, TRAFFIC_TOKEN: token } = env;
  if (!repo) throw new Error('GITHUB_REPOSITORY is not set');
  if (!token) throw new Error('The TRAFFIC_TOKEN secret is missing. The top of .github/workflows/traffic.yml says how to add it.');
  const before = parse(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
  const [clones, views] = await Promise.all(['clones', 'views'].map((kind) => read(kind, { repo, token, get })));
  const after = merge(before, clones, views);
  fs.writeFileSync(file, format(after));
  return after.size;
};

module.exports = { parse, merge, format, main };

if (require.main === module) {
  main(process.argv[2])
    .then((n) => console.log(`traffic history: ${n} days`))
    .catch((e) => { console.error(`${process.env.GITHUB_ACTIONS ? '::error::' : ''}${e.message}`); process.exitCode = 1; });
}
