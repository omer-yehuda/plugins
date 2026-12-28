#!/usr/bin/env node
// Proposes art directions that differ from the last twenty sites, and remembers the chosen one.
//   node direction.mjs propose --site "corner bakery" [--tone calm|playful|premium] [--count 3]
//   node direction.mjs check --choice choice.json      node direction.mjs record --site "corner bakery" --choice choice.json
//   node direction.mjs list
// choice.json is one proposal, edited freely. The JSON itself also works in place of the file name.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

export const AXES = {
  // How the home page is a place. This is what people remember, so it never repeats while others are free.
  world: ['winding trail', 'cutaway building', 'floating islands', 'tabletop from above', 'train line', 'growing garden', 'deep sea descent', 'theatre stage', 'shelf of jars and boxes', 'pop-up book', 'night sky map', 'harbour town', 'workshop conveyor', 'mountain climb', 'market street'],
  finish: ['soft clay', 'comic', 'cut paper', 'felt', 'two-ink print', 'glazed china', 'night glow'],
  palette: ['noon sky', 'terracotta and sage', 'plum and apricot', 'mint and tomato', 'mustard and ink', 'ice and coral', 'moss and cream', 'rose and brick', 'indigo and lemon', 'sand and teal', 'lilac and lime', 'charcoal and peach'],
  light: ['bright noon', 'low golden sun', 'overcast and even', 'single lamp', 'early morning mist', 'moonlight'],
  frame: ['white round window', 'torn paper edge', 'wooden sign', 'ticket with notches', 'arched doorway', 'stitched patch', 'enamel plate', 'folded card', 'no frame, sits on the ground'],
  letters: ['rounded and heavy', 'condensed poster', 'warm serif', 'wide geometric', 'hand-drawn', 'slab', 'light and airy'],
  motion: ['springy', 'slow drift', 'mechanical clicks', 'paper flutter', 'swinging and hanging', 'pouring and settling'],
  travel: ['circle dive', 'doors open', 'page fold', 'camera slides along', 'curtain', 'lift goes up or down', 'lens focus', 'pieces reassemble', 'a drawer slides out'],
  guide: ['a person', 'an animal', 'an object with a face', 'a small vehicle', 'a pair of hands', 'no guide, the light leads'],
};
const UNFIT = {
  calm: { finish: ['comic', 'felt', 'two-ink print'], motion: ['springy', 'mechanical clicks'], guide: ['an object with a face'], letters: ['hand-drawn'] },
  premium: { finish: ['comic', 'felt'], motion: ['springy'], guide: ['an object with a face', 'an animal'], letters: ['hand-drawn', 'rounded and heavy'] },
  playful: {},
};
const keys = Object.keys(AXES);
const STRONG = ['world', 'finish', 'palette'];
const FEWEST = 6;
const REMEMBERED = 20; // compared with this many latest sites; with more, the ideas would run out

export const differences = (a, b) => keys.filter((k) => a[k] !== b[k]);
// Once every world has been used, one may return, but not one of the last few sites'.
const mayReturn = (old, past) => AXES.world.every((w) => past.some((p) => p.world === w)) && past.indexOf(old) < past.length - 5;
/** What is wrong with a direction next to the earlier sites; empty when it is different enough. */
export const clashes = (choice, past) =>
  past.slice(-REMEMBERED).flatMap((old, _, all) => {
    const different = differences(choice, old);
    const same = STRONG.filter((k) => !different.includes(k));
    const out = [];
    if (choice.world === old.world && !mayReturn(old, all)) out.push(`same world as ${old.site}: ${old.world}`);
    if (same.length > 1) out.push(`too close to ${old.site}: same ${same.join(' and ')}`);
    if (different.length < FEWEST) out.push(`only ${different.length} of ${keys.length} axes differ from ${old.site}`);
    return out;
  });

const random = (seed) => {
  let n = 0;
  return () => createHash('sha256').update(`${seed}:${n++}`).digest().readUInt32BE(0) / 2 ** 32;
};
export const propose = (site, past, { tone = 'playful', count = 3 } = {}) => {
  const next = random(site);
  const recent = past.slice(-REMEMBERED);
  const uses = (k, v) => recent.filter((p) => p[k] === v).length;
  const pick = (k, taken, loose) => {
    const fit = AXES[k].filter((v) => !UNFIT[tone]?.[k]?.includes(v));
    // The least used value first; among equals, one no other proposal has.
    // Every failed try loosens this a little, so it does not get stuck on the same mix.
    const score = (v) => uses(k, v) * 10 + taken.filter((t) => t[k] === v).length * 3 + next() * loose;
    return fit.map((v) => [score(v), v]).sort((a, b) => a[0] - b[0])[0][1];
  };
  const made = [];
  for (let tries = 0; made.length < count && tries < 400; tries++) {
    const option = Object.fromEntries(keys.map((k) => [k, pick(k, made, 1 + tries / 4)]));
    if (option.finish === 'night glow' && !['single lamp', 'moonlight'].includes(option.light)) option.light = 'moonlight';
    if (clashes(option, [...past, ...made.map((m, i) => ({ site: `proposal ${i + 1}`, ...m }))]).length === 0) made.push(option);
  }
  return made;
};

const ledgerFile = () => process.env.LIVING_WORLD_LEDGER ?? path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(homedir(), '.claude'), 'living-world', 'ledger.json');
export const readLedger = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : []);
const save = (file, entries) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(`${file}.part`, `${JSON.stringify(entries, null, 2)}\n`);
  renameSync(`${file}.part`, file);
};

const main = () => {
  const { positionals: [command], values } = parseArgs({ allowPositionals: true, options: { site: { type: 'string' }, tone: { type: 'string' }, count: { type: 'string' }, choice: { type: 'string' } } });
  const file = ledgerFile();
  const past = readLedger(file);
  if (command === 'list') return console.log(JSON.stringify(past, null, 2));
  if (command === 'propose' && values.site) {
    if (values.tone && !UNFIT[values.tone]) throw new Error(`--tone is one of: ${Object.keys(UNFIT).join(', ')}`);
    // The site itself may be redone: its own earlier entry does not count.
    return console.log(JSON.stringify(propose(values.site, past.filter((p) => p.site !== values.site), { tone: values.tone, count: Number(values.count ?? 3) }), null, 2));
  }
  if ((command === 'record' || command === 'check') && values.choice) {
    const choice = JSON.parse(values.choice.trim().startsWith('{') ? values.choice : readFileSync(values.choice, 'utf8').replace(/^\uFEFF/, ''));
    const missing = keys.filter((k) => typeof choice[k] !== 'string' || !choice[k]);
    if (missing.length) throw new Error(`The choice lacks: ${missing.join(', ')}`);
    const others = past.filter((p) => p.site !== values.site);
    const problems = clashes(choice, others);
    if (problems.length) throw new Error(`Not different enough:\n- ${problems.join('\n- ')}`);
    if (command === 'check') return console.log('Different enough.');
    if (!values.site) throw new Error('record needs --site');
    save(file, [...others, { site: values.site, ...choice, date: new Date().toISOString().slice(0, 10) }]);
    return console.log(`Recorded in ${file}`);
  }
  throw new Error('Use: propose --site <name> | check --choice <file.json> | record --site <name> --choice <file.json> | list');
};
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
