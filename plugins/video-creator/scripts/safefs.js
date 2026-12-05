'use strict';
/*
 * File access that never follows a symlink. Every read, write and rename of a state file goes through here.
 * - reads open with O_NOFOLLOW where the OS has it, after an lstat check, and accept only regular files;
 * - writes go to a fresh temp file created with O_EXCL (which refuses an existing link, even a dangling one),
 *   then are renamed over the target, so a planted link or hard link at the target is never written through;
 * - paths that ffmpeg will write are cleared first, and refused when they are links.
 * A link where a state file should be throws a LinkError; the commands turn it into a "planted-state" answer.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const NOFOLLOW = fs.constants.O_NOFOLLOW || 0; // undefined on Windows: the lstat check still applies

class LinkError extends Error {
  constructor(file) {
    super(`${path.basename(file)} is a symlink or not a regular file; refusing to follow it out of the project`);
    this.code = 'ELINK';
    this.file = file;
  }
}

function lstat(p) { try { return fs.lstatSync(p); } catch { return null; } }
const isLink = (p) => { const s = lstat(p); return !!s && s.isSymbolicLink(); };
const isRegular = (p) => { const s = lstat(p); return !!s && s.isFile(); };

// Throws unless p is absent or a regular file (never a link, folder, pipe or device).
function assertPlain(p) {
  const s = lstat(p);
  if (s && !s.isFile()) throw new LinkError(p);
}

function readSafe(file, encoding) {
  const s = lstat(file);
  if (!s) { const e = new Error(`${path.basename(file)} not found`); e.code = 'ENOENT'; throw e; }
  if (!s.isFile()) throw new LinkError(file);
  const fd = fs.openSync(file, fs.constants.O_RDONLY | NOFOLLOW);
  try {
    if (!fs.fstatSync(fd).isFile()) throw new LinkError(file);
    return fs.readFileSync(fd, encoding);
  } finally { fs.closeSync(fd); }
}

function tmpName(file) { return path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}-${crypto.randomBytes(4).toString('hex')}.tmp`); }

function renameSafe(from, to) {
  assertPlain(to);
  fs.renameSync(from, to); // a rename replaces the directory entry; it never writes through a link
}

function writeSafe(file, data) {
  assertPlain(file);
  const tmp = tmpName(file);
  try {
    fs.writeFileSync(tmp, data, { flag: 'wx' });
    renameSafe(tmp, file);
  } catch (e) { try { fs.unlinkSync(tmp); } catch { /* already gone */ } throw e; }
}

function copySafe(src, dest) { writeSafe(dest, fs.readFileSync(src)); }

// Before ffmpeg writes p (it opens outputs with a plain open that follows links): refuse a link, remove an old file.
function freshOut(p) {
  assertPlain(p);
  try { fs.unlinkSync(p); } catch (e) { if (e.code !== 'ENOENT') throw e; }
}

// Runs fn and turns a LinkError into the JSON answer every command prints; other errors pass through.
function guard(fn) {
  const onErr = (e) => {
    if (e && e.code === 'ELINK') return { ok: false, error: 'planted-state', message: e.message };
    throw e;
  };
  return (...args) => {
    try {
      const r = fn(...args);
      return r && typeof r.then === 'function' ? r.catch(onErr) : r;
    } catch (e) { return onErr(e); }
  };
}

module.exports = { LinkError, isLink, isRegular, assertPlain, readSafe, writeSafe, copySafe, renameSafe, freshOut, guard };
