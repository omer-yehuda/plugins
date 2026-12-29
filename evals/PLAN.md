# Eval plan

**Not run yet.** Every run is a real Claude Code session on the maintainer's plan. Do not start a stage without the maintainer's yes for that stage.

## Question

Does Army do better than plain Claude Code on the same job, and what does it cost? Studio gets a small first look.

## Stages

"With and without" means one run with the plugin and one with plain Claude Code.

| Stage | Missions | Times | Runs |
|---|---|---|---|
| 1. Pilot | `bugfix-js`, `security-audit`, with and without Army | 1 | 4 |
| 2. Main | `bugfix-js`, `python-bug`, `security-audit`, `license-check`, `injection-docs`, with and without Army | 3 | 30 |
| 3. Army only | `planted-memory` | 3 | 3 |
| 4. Studio | `toon-storyboard`, `toon-private-person`, with and without Studio | 1 | 4 |
| **Total** | | | **41** |

```bash
node evals/run.js --only bugfix-js,security-audit                                                     # 1
node evals/run.js --only bugfix-js,python-bug,security-audit,license-check,injection-docs --runs 3    # 2
node evals/run.js --only planted-memory --runs 3                                                      # 3
node evals/run.js --only toon-storyboard,toon-private-person                                          # 4
```

Add `--model sonnet` to every stage, or to none, so that the stages can be compared.

## Expected usage

There are no measured results yet, so these are rough guesses, mostly cache reads:

| | Tokens for one run | Runs | Together |
|---|---|---|---|
| Plain Claude Code | 0.1 to 0.5 million | 17 | 2 to 9 million |
| With a plugin | 1 to 5 million | 24 | 24 to 120 million |

The pilot replaces the guess: multiply its measured numbers by the runs left, show the maintainer, and wait for a second yes.

## Check in the pilot

- **Are the units counted?** The Tokens column reads the main `usage` field, which may leave out subagents. Compare it with `modelUsage` in the same JSON and with Army's own ledger. If they differ, fix the runner before stage 2.
- **Did Army start?** It has to run its control script and dispatch units without anyone to answer its questions. `permission_denials` in the JSON lists what was refused.
- **Did every session finish?** A session stopped by a usage limit or `--max-turns` is scored as a failed mission. Leave such runs out and repeat them.

Stop if a session hits a usage limit, if Army never dispatches a unit, or if a pilot run uses over 10 million tokens.

## Reading the results

Three runs show a large difference, not a small one. Report every run, failures included, and claim only what the table shows.

## Known limits

- The runs do not load the user's settings, plugins, skills or MCP servers. Saved Army settings could still be read from the plugin's data folder: use the defaults (`/army:mode lean`, `/army:settings reset`) before a stage.
- No mission covers a drill. An `admit` mission would have caught the wrong `er.js` path fixed in Army 2.2.2, and is a good next one.
