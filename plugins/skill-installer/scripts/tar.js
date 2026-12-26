'use strict';
/* A small streaming reader for .tar.gz archives (ustar, with pax and GNU long names). It never holds a file in
 * memory: each entry is offered to a visitor, which either skips it or returns a sink that receives its bytes. */
const fs = require('fs');
const zlib = require('zlib');

const BLOCK = 512;
const META_LIMIT = 1024 * 1024; // a long-name or pax record larger than this is not a real one
const TYPES = { 0: 'file', '\0': 'file', 7: 'file', 5: 'dir', 2: 'symlink', 1: 'hardlink' };

class TarError extends Error {}

const text = (buf) => { const end = buf.indexOf(0); return buf.subarray(0, end < 0 ? buf.length : end).toString('utf8'); };

function number(field) {
  if (field[0] & 0x80) { // base-256, used for sizes that do not fit in octal
    let n = 0;
    for (let i = 1; i < field.length; i++) n = n * 256 + field[i];
    return n;
  }
  const s = text(field).trim();
  if (s && !/^[0-7]+$/.test(s)) throw new TarError('the archive has a damaged header');
  return s ? parseInt(s, 8) : 0;
}

function checksumOk(h) {
  let sum = 0;
  for (let i = 0; i < BLOCK; i++) sum += i >= 148 && i < 156 ? 32 : h[i];
  return sum === number(h.subarray(148, 156));
}

function paxRecords(buf) {
  const out = {};
  let i = 0;
  while (i < buf.length) {
    const space = buf.indexOf(32, i);
    if (space < 0) break;
    const len = Number(buf.subarray(i, space).toString('ascii'));
    if (!Number.isInteger(len) || len <= 0) break;
    const record = buf.subarray(space + 1, i + len - 1).toString('utf8');
    const eq = record.indexOf('=');
    if (eq > 0) out[record.slice(0, eq)] = record.slice(eq + 1);
    i += len;
  }
  return out;
}

// A path that stays inside the archive, or null: absolute paths and ".." are never followed.
function safePath(name) {
  const parts = name.replace(/\\/g, '/').split('/').filter((p) => p && p !== '.');
  return name.startsWith('/') || parts.includes('..') || /\0/.test(name) ? null : parts.join('/');
}

/* visit({ path, type, size, mode }) is called for every entry, in order. For a file it may return
 * { write(chunk), end() } to receive the bytes; anything else skips the entry. maxBytes caps the unpacked size.
 * onGlobal(records) receives the archive's global pax header, where GitHub records the commit. */
async function readTarGz(file, visit, maxBytes = Infinity, onGlobal = null) {
  const gunzip = zlib.createGunzip();
  const source = fs.createReadStream(file);
  source.on('error', (e) => gunzip.destroy(e));
  source.pipe(gunzip);
  let buf = Buffer.alloc(0); let cur = null; let pending = {}; let zeros = 0; let seen = 0;
  try {
    for await (const chunk of gunzip) {
      seen += chunk.length;
      if (seen > maxBytes) throw new TarError('the archive unpacks to more than this installer accepts');
      buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
      for (;;) {
        if (cur) {
          if (cur.left > 0) {
            if (!buf.length) break;
            const n = Math.min(cur.left, buf.length);
            cur.take(buf.subarray(0, n));
            buf = buf.subarray(n);
            cur.left -= n;
            if (cur.left > 0) break;
          }
          if (buf.length < cur.pad) break;
          buf = buf.subarray(cur.pad);
          cur.done();
          cur = null;
          continue;
        }
        if (buf.length < BLOCK) break;
        const h = buf.subarray(0, BLOCK);
        buf = buf.subarray(BLOCK);
        if (h.every((b) => b === 0)) { if (++zeros >= 2) return; continue; }
        zeros = 0;
        if (!checksumOk(h)) throw new TarError('the archive is damaged (bad checksum)');
        const flag = String.fromCharCode(h[156]);
        const size = number(h.subarray(124, 136));
        const pad = (BLOCK - (size % BLOCK)) % BLOCK;
        if (flag === 'x' || flag === 'g' || flag === 'L') { // information about the NEXT entry
          if (size > META_LIMIT) throw new TarError('the archive has an oversized name record');
          const bits = [];
          cur = { left: size, pad, take: (b) => bits.push(Buffer.from(b)), done: () => {
            const data = Buffer.concat(bits);
            if (flag === 'g') { if (onGlobal) onGlobal(paxRecords(data)); } else if (flag === 'x') Object.assign(pending, paxRecords(data));
            else if (flag === 'L') pending.path = text(data);
          } };
          continue;
        }
        const prefix = text(h.subarray(345, 500));
        const name = pending.path || (prefix ? `${prefix}/` : '') + text(h.subarray(0, 100));
        const realSize = pending.size !== undefined ? Number(pending.size) : size;
        pending = {};
        const path = safePath(name);
        const type = TYPES[flag] || 'other';
        const sink = path === null ? null : visit({ path, type: path === null ? 'unsafe' : type, size: type === 'file' ? realSize : 0, mode: number(h.subarray(100, 108)) });
        const bodySize = type === 'file' || !(flag in TYPES) ? realSize : 0;
        const useSink = sink && type === 'file';
        cur = { left: bodySize, pad: (BLOCK - (bodySize % BLOCK)) % BLOCK, take: (b) => { if (useSink) sink.write(b); }, done: () => { if (useSink) sink.end(); } };
      }
    }
  } catch (e) {
    throw e instanceof TarError ? e : new TarError(`the archive could not be read (${e.code || e.message})`);
  }
  if (cur && (cur.left > 0 || zeros < 2)) throw new TarError('the archive ends too early');
}

module.exports = { readTarGz, safePath, TarError, BLOCK };
