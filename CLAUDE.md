# Plugins marketplace

Six separate Claude Code plugins. Army is the large one; the others work without it. House rules: [CONTRIBUTING.md](CONTRIBUTING.md).

## Layout

- `.claude-plugin/marketplace.json`: the store list.
- `plugins/<name>/`: one plugin each, with `.claude-plugin/plugin.json`, `CHANGELOG.md`, `README.md`, `skills/`, `tests/`, and where needed `agents/`, `hooks/`, `scripts/`.
- `tools/`: checks, packing and generators. Their tests are in `tools/tests/`.
- `evals/`: missions that compare a plugin with plain Claude Code.
- `docs/`: the public site (GitHub Pages). `RELEASE`: the current release tag.

## Generated files: edit the source, then run the command

| File | Source | Command |
|---|---|---|
| Army agent headers, unit and drill tables | `plugins/army/units.json`, `plugins/army/doctrine/shared/standing-orders.md` | `node tools/sync-army.js` |
| `docs/index.html` | `plugins/army/scripts/map-template.html`, Army's data and version | `node plugins/army/scripts/build-map.js --out docs/index.html` |
| Video Creator style commands | `plugins/video-creator/styles/styles.json` | `node plugins/video-creator/scripts/gen-skills.js` |

## Test

```bash
node tools/check.js --quick                    # after every change
node tools/check.js                            # before a pull request: adds the slow Studio suites
node --test plugins/<name>/tests/*.test.js     # one plugin
claude --plugin-dir plugins/<name>             # try it live
```

- A bug fix comes with a test that failed before it.
- Inside a plugin, write paths as `${CLAUDE_PLUGIN_ROOT}/...`. A test checks that each one exists.
- `node evals/run.js` starts real sessions and uses the maintainer's plan. Never run it without a yes for that run. See [evals/PLAN.md](evals/PLAN.md).

## Release

1. Every plugin change: raise `version` in its `plugin.json`, add the entry at the top of its `CHANGELOG.md`, update its row in `README.md`. For Army, rebuild `docs/index.html` too.
2. Open a pull request. Users get the change when it is merged into `main`.
3. To publish zips, put a new tag in `RELEASE` (such as `v2026.12.29`) in its own pull request. **Merging that change publishes the release.** A published tag is never reused.

Merging and releasing are the maintainer's decision: do neither without a clear yes.
