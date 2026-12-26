'use strict';
/* Two ways to look inside a GitHub repository without running anything from it:
 *   archive: download the repository's .tar.gz once and read it as a stream (no git needed)
 *   git:     a blob-less, no-checkout clone, used when the archive cannot be fetched
 * Both give the same view: { via, commit, entries: [{ path, type, size, exec }], extract(pick) } where
 * pick(entry) returns the absolute file to write, or null. Only regular files are ever written. Either way the
 * whole view is one snapshot of one commit: a push during an install cannot change a file after it was listed. */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { readTarGz, safePath } = require('./tar');

const MAX_DOWNLOAD = 300 * 1024 * 1024;
const MAX_UNPACKED = 1500 * 1024 * 1024;

class RepoError extends Error {}

function writer(file, exec) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const fd = fs.openSync(file, 'wx', exec ? 0o755 : 0o644); // "x": never write over or through an existing file
  return { write: (b) => fs.writeSync(fd, b), end: () => fs.closeSync(fd) };
}

// ---------------------------------------------------------------- archive
function archiveUrl(src, token) {
  const ref = encodeURIComponent(src.ref || 'HEAD').replace(/%2F/g, '/');
  return token ? `https://api.github.com/repos/${src.owner}/${src.repo}/tarball/${ref}` : `https://codeload.github.com/${src.owner}/${src.repo}/tar.gz/${ref}`;
}

async function download(url, file, token, fetchImpl) {
  const headers = { 'user-agent': 'skill-installer', accept: 'application/octet-stream, application/vnd.github+json' };
  if (token) headers.authorization = `Bearer ${token}`;
  let res;
  try { res = await fetchImpl(url, { headers, redirect: 'follow' }); } catch (e) { throw new RepoError(`could not reach GitHub (${(e.cause && e.cause.code) || e.code || e.message})`); }
  if (res.status === 404) throw new RepoError('GitHub has no such repository or branch (a private repository needs GITHUB_TOKEN)');
  if (res.status === 401 || res.status === 403) throw new RepoError(`GitHub refused the download (${res.status}): check the token, or wait if a rate limit was reached`);
  if (!res.ok || !res.body) throw new RepoError(`GitHub answered ${res.status}`);
  const fd = fs.openSync(file, 'wx', 0o600);
  let size = 0;
  try {
    for await (const chunk of res.body) {
      size += chunk.length;
      if (size > MAX_DOWNLOAD) throw new RepoError('the repository archive is larger than 300 MB; give a smaller repository');
      fs.writeSync(fd, chunk);
    }
  } finally { fs.closeSync(fd); }
}

const stripRoot = (p) => { const i = p.indexOf('/'); return i < 0 ? '' : p.slice(i + 1); }; // GitHub wraps everything in one folder

async function openArchive(src, opts) {
  const file = path.join(opts.workDir, 'repo.tar.gz');
  if (opts.archiveFile) fs.copyFileSync(opts.archiveFile, file); // tests hand in a ready archive
  else await download(archiveUrl(src, opts.token), file, opts.token, opts.fetchImpl || fetch);
  const entries = []; let commit = '';
  try {
    await readTarGz(file, (e) => { const p = stripRoot(e.path); if (p) entries.push({ path: p, type: e.type, size: e.size, exec: !!(e.mode & 0o111) }); return null; }, MAX_UNPACKED,
      (g) => { if (/^[0-9a-f]{40}$/.test(g.comment || '')) commit = g.comment; });
  } catch (e) { throw new RepoError(e.message); }
  return { via: 'archive', commit, entries, extract: async (pick) => {
    await readTarGz(file, (e) => {
      const p = stripRoot(e.path);
      const out = p && e.type === 'file' ? pick({ path: p, type: e.type, size: e.size }) : null;
      return out ? writer(out, !!(e.mode & 0o111)) : null;
    }, MAX_UNPACKED);
  } };
}

// ---------------------------------------------------------------- git
function git(args, cwd, input) {
  const r = spawnSync('git', ['-c', 'core.hooksPath=/dev/null', '-c', 'core.symlinks=false', '-c', 'credential.interactive=false', '-c', 'advice.detachedHead=false', ...args], {
    cwd, input, maxBuffer: 256 * 1024 * 1024,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '', GCM_INTERACTIVE: 'never', GIT_LFS_SKIP_SMUDGE: '1' },
  });
  if (r.error) throw new RepoError(r.error.code === 'ENOENT' ? 'git is not installed' : `git could not start (${r.error.code})`);
  if (r.status !== 0) throw new RepoError(`git ${args.find((a) => !a.startsWith('-'))} failed: ${r.stderr.toString().trim().split('\n').slice(-1)[0].slice(0, 200)}`);
  return r.stdout;
}

const GIT_TYPES = { 100644: 'file', 100755: 'file', 120000: 'symlink', 160000: 'submodule' };

function openGit(src, opts) {
  const dir = path.join(opts.workDir, 'clone');
  const remote = opts.remote || `https://github.com/${src.owner}/${src.repo}.git`;
  const args = ['clone', '--quiet', '--no-checkout', '--depth', '1', '--filter=blob:none', '--no-tags', '--single-branch'];
  if (src.ref) args.push('--branch', src.ref);
  git([...(opts.remote ? [] : ['-c', 'protocol.file.allow=never']), ...args, '--', remote, dir], opts.workDir);
  const entries = [];
  for (const row of git(['ls-tree', '-r', '-z', '--long', 'HEAD'], dir).toString('utf8').split('\0')) {
    const m = /^(\d+) \w+ [0-9a-f]+ +(-|\d+)\t([\s\S]+)$/.exec(row);
    const p = m && safePath(m[3]);
    if (p) entries.push({ path: p, type: GIT_TYPES[m[1]] || 'other', size: m[2] === '-' ? 0 : Number(m[2]), exec: m[1] === '100755' });
  }
  const commit = git(['rev-parse', 'HEAD'], dir).toString('utf8').trim();
  return { via: 'git', commit: /^[0-9a-f]{40}$/.test(commit) ? commit : '', entries, extract: async (pick) => {
    const wanted = entries.filter((e) => e.type === 'file').map((e) => [e, pick(e)]).filter(([, out]) => out);
    if (!wanted.length) return;
    git(['--literal-pathspecs', 'checkout', 'HEAD', '--pathspec-from-file=-', '--pathspec-file-nul'], dir, wanted.map(([e]) => e.path).join('\0'));
    for (const [e, out] of wanted) {
      const from = path.join(dir, e.path);
      if (!fs.lstatSync(from).isFile()) continue; // never follow anything that is not a plain file
      const w = writer(out, e.exec);
      w.write(fs.readFileSync(from));
      w.end();
    }
  } };
}

// Archive first (with the token when there is one, then without it, since a token scoped to other repositories
// is refused for a public one); git when no archive can be had. All failing reports the reasons.
async function openRepo(src, opts) {
  const tries = opts.archiveFile || !opts.token ? [opts] : [opts, { ...opts, token: '' }];
  const why = [];
  for (const o of tries) {
    try { return await openArchive(src, o); } catch (e) {
      if (!(e instanceof RepoError) || opts.archiveFile) throw e;
      why.push(e.message);
      fs.rmSync(path.join(opts.workDir, 'repo.tar.gz'), { force: true });
    }
  }
  try { return openGit(src, opts); } catch (e) { throw new RepoError(`${[...new Set(why)].join('; ')}; and the git route also failed: ${e.message}`); }
}

module.exports = { openRepo, openArchive, openGit, archiveUrl, RepoError };
