'use strict';
/* Where a skill comes from. Turns what the user typed (owner/repo, owner/repo/path, owner/repo@ref or a
 * github.com URL) into { owner, repo, ref, path }, and refuses anything that is not a plain GitHub location. */

const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPO = /^[A-Za-z0-9._-]{1,100}$/;
const REF = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/;
const SEGMENT = /^[A-Za-z0-9._ +@()-]{1,120}$/;

class SpecError extends Error {}

function cleanPath(text) {
  const parts = String(text || '').split('/').filter((p) => p !== '' && p !== '.');
  for (const p of parts) {
    if (p === '..' || !SEGMENT.test(p)) throw new SpecError(`"${p.slice(0, 40)}" is not a folder name this installer accepts`);
  }
  return parts.join('/');
}

function checkRef(ref) {
  if (!REF.test(ref) || ref.includes('..') || ref.includes('//') || ref.endsWith('/') || ref.endsWith('.lock')) throw new SpecError('that branch or tag name is not valid');
  return ref;
}

// text: what the user gave. ref: an explicit branch or tag, which wins over one inside the text.
function parseSource(text, ref) {
  let s = String(text || '').trim();
  if (!s) throw new SpecError('no repository given');
  if (/[\s\\\0]/.test(s) || s.length > 400) throw new SpecError('a source is one GitHub URL or owner/repo/path, with no spaces');
  let urlRef = '';
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) {
    let u;
    try { u = new URL(s); } catch { throw new SpecError('that is not a valid URL'); }
    if (u.protocol !== 'https:' || u.hostname !== 'github.com' || u.username || u.password || u.port) throw new SpecError('only https://github.com sources are accepted');
    s = decodeURIComponent(u.pathname).replace(/^\/+|\/+$/g, '');
  }
  const at = /^([^/]+\/[^/@]+)@([^/].*)$/.exec(s); // owner/repo@ref
  if (at) { s = at[1]; urlRef = at[2]; }
  const parts = s.split('/');
  const [owner, repoRaw, kind, ...rest] = parts;
  const repo = String(repoRaw || '').replace(/\.git$/, '');
  if (!OWNER.test(owner || '') || !REPO.test(repo) || repo === '.' || repo === '..') throw new SpecError('expected owner/repo, owner/repo/path or a github.com URL');
  let tail = parts.slice(2);
  if (kind === 'tree' || kind === 'blob') { // github.com/owner/repo/tree/<ref>/<path>
    if (!rest.length) throw new SpecError('the URL names no branch');
    urlRef = urlRef || rest[0];
    tail = rest.slice(1);
    if (kind === 'blob' && tail.length && /^SKILL\.md$/i.test(tail[tail.length - 1])) tail = tail.slice(0, -1);
  }
  const chosen = String(ref || '').trim() || urlRef;
  return { owner, repo, ref: chosen ? checkRef(chosen) : '', path: cleanPath(tail.join('/')) };
}

const label = (src) => `${src.owner}/${src.repo}${src.ref ? `@${src.ref}` : ''}${src.path ? `/${src.path}` : ''}`;

module.exports = { parseSource, cleanPath, label, SpecError };
