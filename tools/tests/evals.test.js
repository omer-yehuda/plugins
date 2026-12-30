'use strict';
// The eval runner, with a fake `claude` that records how it was called. No real session is started.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const RUN = path.join(__dirname, '..', '..', 'evals', 'run.js');
const FAKE = `#!/usr/bin/env node
const fs = require('fs');
fs.appendFileSync(process.env.FAKE_LOG, JSON.stringify(process.argv.slice(2)) + '\\n');
fs.writeFileSync('src/paginate.js', fs.readFileSync('src/paginate.js', 'utf8') + '\\n');
console.log(JSON.stringify({ result: 'done', usage: { input_tokens: 5, output_tokens: 7 }, total_cost_usd: 0.5, num_turns: 2 }));
`;

function evals(...args) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evals-test-'));
  fs.writeFileSync(path.join(dir, 'claude'), FAKE, { mode: 0o755 });
  const log = path.join(dir, 'log');
  const out = path.join(dir, 'results');
  const r = spawnSync(process.execPath, [RUN, '--out', out, ...args], { encoding: 'utf8', env: { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}`, FAKE_LOG: log } });
  return { r, out, calls: fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [] };
}
const after = (call, flag) => call[call.indexOf(flag) + 1];
const skip = process.platform === 'win32' && 'the fake claude is a Unix script';

test('evals: --runs repeats every variant and adds the results up', { skip }, () => {
  const { r, out, calls } = evals('--only', 'bugfix-js', '--runs', '3');
  assert.strictEqual(r.status, 0, r.stderr);
  assert.strictEqual(calls.length, 6);
  assert.match(r.stdout, /\| bugfix-js \| baseline \| 3 \| \d\/2 \| 12 \|/);
  assert.match(r.stdout, /\| \*\*total\*\* \| army \| \| \d\/6 \| 36 \| 1\.500 \| 6 \|/);
  assert.strictEqual(fs.readdirSync(out).length, 1);
});

test('evals: both variants may edit files and load nothing of yours; only the plugin run loads the plugin', { skip }, () => {
  const { calls: [baseline, army] } = evals('--only', 'bugfix-js');
  for (const call of [baseline, army]) {
    assert.strictEqual(after(call, '--permission-mode'), 'acceptEdits');
    assert.strictEqual(after(call, '--setting-sources'), 'project');
    assert.ok(call.includes('--strict-mcp-config') && call.includes('--no-session-persistence'));
    assert.ok(!call.some((a) => /bypassPermissions|dangerously|git push/.test(a)));
  }
  assert.strictEqual(after(baseline, '--allowedTools'), after(army, '--allowedTools'));
  assert.ok(!baseline.includes('--plugin-dir'));
  assert.match(after(army, '--plugin-dir'), /plugins[\\/]army$/);
});

test('evals: a bad --runs stops before anything starts', { skip }, () => {
  const { r, calls } = evals('--runs', '0');
  assert.strictEqual(r.status, 1);
  assert.strictEqual(calls.length, 0);
});
