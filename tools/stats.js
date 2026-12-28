#!/usr/bin/env node
// Keeps a history of this repository's public numbers: stars, forks and downloads of release zips. Zero dependencies.
//   node tools/stats.js FILE.csv     adds today's line to FILE.csv, or replaces it if today is already there
// Needs GITHUB_REPOSITORY (owner/name). GH_TOKEN is optional and only raises GitHub's request limit.
// Installs with /plugin install are not in these numbers: they copy the repository and GitHub shows no public count of that.
'use strict';
const fs = require('fs');

const HEAD = 'date,stars,forks,release_downloads';
const PAGE = 100;

const parse = (text) => {
  const lines = text.split(/\r?\n/).filter(Boolean);
  if (lines.length && lines[0] !== HEAD) throw new Error('the file is not a stats history: unexpected first line');
  const broken = lines.slice(1).find((l) => !/^\d{4}-\d{2}-\d{2}(,\d+){3}$/.test(l));
  if (broken) throw new Error(`the file has a broken line: ${broken}`);
  return new Map(lines.slice(1).map((l) => [l.slice(0, 10), l]));
};

const downloads = (releases) => releases.flatMap((r) => r.assets).filter((a) => a.name.endsWith('.zip')).reduce((sum, a) => sum + a.download_count, 0);

const read = async (url, { token, get }) => {
  const res = await get(url, {
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'repo-stats', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${url}`);
  return res.json();
};

const allReleases = async (base, opts, page = 1) => {
  const rows = await read(`${base}/releases?per_page=${PAGE}&page=${page}`, opts);
  return rows.length < PAGE ? rows : [...rows, ...(await allReleases(base, opts, page + 1))];
};

const main = async (file, { env = process.env, get = fetch, now = new Date() } = {}) => {
  if (!file) throw new Error('usage: node tools/stats.js FILE.csv');
  if (!env.GITHUB_REPOSITORY) throw new Error('GITHUB_REPOSITORY is not set');
  const days = parse(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
  const base = `https://api.github.com/repos/${env.GITHUB_REPOSITORY}`;
  const opts = { token: env.GH_TOKEN, get };
  const [repo, releases] = await Promise.all([read(base, opts), allReleases(base, opts)]);
  const date = now.toISOString().slice(0, 10);
  const line = [date, repo.stargazers_count, repo.forks_count, downloads(releases)].join(',');
  days.set(date, line);
  fs.writeFileSync(file, `${[HEAD, ...[...days.values()].sort()].join('\n')}\n`);
  return line;
};

module.exports = { main };

if (require.main === module) {
  main(process.argv[2])
    .then((line) => console.log(`${HEAD}\n${line}`))
    .catch((e) => { console.error(`${process.env.GITHUB_ACTIONS ? '::error::' : ''}${e.message}`); process.exitCode = 1; });
}
