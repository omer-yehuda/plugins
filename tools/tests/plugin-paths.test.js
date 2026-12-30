'use strict';
// Every ${CLAUDE_PLUGIN_ROOT}/... path in a skill, agent or hook must exist, or the command fails only when a user runs it.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const PLUGINS = path.join(__dirname, '..', '..', 'plugins');
const FOLDERS = ['skills', 'agents', 'hooks', 'commands'];
// Longer endings come first, so x.json is not read as x.js.
const PATH = /\$\{?CLAUDE_PLUGIN_ROOT\}?[\\/]+([\w@.\\/-]+?\.(?:json|jsx|js|mjs|cjs|md|py|sql|glsl|html|sh|psv|ttf)(?![\w])|[\w@.\\/-]*[\w@-])/g;

/** Every plugin path in a text, as { line, path }. */
const pathsIn = (text) => [...text.matchAll(PATH)].map((m) => ({ line: text.slice(0, m.index).split('\n').length, path: m[1].replace(/\\/g, '/') }));

function files(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return ['node_modules', '__pycache__'].includes(e.name) ? [] : files(full);
    return /\.(md|json|js|mjs|py|sh)$/.test(e.name) ? [full] : [];
  });
}

/** The broken paths of one plugin. Only its own folders are read, so tests/fixtures (broken on purpose) is left out. */
const broken = (plugin) => FOLDERS.flatMap((d) => files(path.join(plugin, d))).flatMap((file) =>
  pathsIn(fs.readFileSync(file, 'utf8')).filter((p) => !fs.existsSync(path.join(plugin, p.path)))
    .map((p) => `${path.relative(path.dirname(PLUGINS), file)}:${p.line} ${p.path}`));

test('every plugin path in skills, agents and hooks exists', () => {
  const plugins = fs.readdirSync(PLUGINS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(PLUGINS, e.name));
  const seen = plugins.flatMap((p) => FOLDERS.flatMap((d) => files(path.join(p, d)))).reduce((n, f) => n + pathsIn(fs.readFileSync(f, 'utf8')).length, 0);
  assert.ok(seen > 100, `only ${seen} paths were found: the pattern no longer reads them`);
  assert.deepStrictEqual(plugins.flatMap(broken), []);
});

test('paths are read whole: .json before .js, inside JSON quotes, at the end of a sentence, folders', () => {
  const read = (t) => pathsIn(t).map((p) => p.path);
  assert.deepStrictEqual(read('see ${CLAUDE_PLUGIN_ROOT}/scripts/dials.json now'), ['scripts/dials.json']);
  assert.deepStrictEqual(read('"command": "node \\"${CLAUDE_PLUGIN_ROOT}/scripts/atc/atc.js\\" gate"'), ['scripts/atc/atc.js']);
  assert.deepStrictEqual(read('Read `${CLAUDE_PLUGIN_ROOT}/docs/a.md`. Then $CLAUDE_PLUGIN_ROOT/docs/b.md.'), ['docs/a.md', 'docs/b.md']);
  assert.deepStrictEqual(read('all of ${CLAUDE_PLUGIN_ROOT}/doctrine/<unit>/'), ['doctrine']);
  assert.deepStrictEqual(pathsIn('a\nb ${CLAUDE_PLUGIN_ROOT}/x.py')[0].line, 2);
});

test('a missing file is reported, and a broken fixture under tests/ is not', () => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'paths-'));
  const write = (f, t) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), t); };
  write('scripts/er/er.js', '');
  write('agents/a.md', 'node "${CLAUDE_PLUGIN_ROOT}/scripts/er/er.js"\nnode "${CLAUDE_PLUGIN_ROOT}/scripts/er.js"');
  write('tests/fixtures/x/hooks/hooks.json', '"${CLAUDE_PLUGIN_ROOT}/scripts/none.js"');
  assert.strictEqual(broken(dir).length, 1);
  assert.match(broken(dir)[0], /a\.md:2 scripts\/er\.js$/);
});
