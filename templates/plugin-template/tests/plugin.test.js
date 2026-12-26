// Run: node --test plugins/<name>/tests/*.test.js
// Start here: these checks keep the manifest and the skill files honest. Add tests for what your scripts do.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, '.claude-plugin', 'plugin.json'), 'utf8'));

test('the manifest has a kebab-case name, a version and a description', () => {
  assert.match(manifest.name, /^[a-z][a-z0-9-]*$/);
  assert.ok(!/^(claude|anthropic)-/.test(manifest.name), 'those prefixes are reserved');
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.ok(manifest.description && manifest.description.length > 20);
});

test('every skill has a name and a description, and never puts user text in a shell block', () => {
  const dir = path.join(ROOT, 'skills');
  for (const name of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    const text = fs.readFileSync(path.join(dir, name, 'SKILL.md'), 'utf8');
    assert.match(text, /^---\nname: /, `${name}: frontmatter`);
    assert.match(text, /\ndescription: \S/, `${name}: description`);
    for (const block of text.matchAll(/```bash\n([\s\S]*?)```/g)) assert.ok(!block[1].includes('$ARGUMENTS'), `${name}: $ARGUMENTS inside a shell block`);
  }
});
