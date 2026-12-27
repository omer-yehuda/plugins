# Contributing

Forks and pull requests are welcome. The code is MIT licensed, so you can also take it and build your own thing without asking.

## Three ways to take part

| You want to | Do this |
|---|---|
| Use the plugins | Follow the [README](README.md). Nothing else needed. |
| Change them for yourself | Fork the repository. Point Claude Code at your fork: `/plugin marketplace add <you>/plugins`. |
| Send a change back | Fork, make a branch, open a pull request against `main`. |

## Run the checks before you open a pull request

One command runs what CI runs:

```bash
node tools/check.js            # everything it can run on your machine
node tools/check.js --quick    # skip the slow Python render suites
```

It needs Node 18 or later. The Python suites need Python 3.11 or later and `pip install -r plugins/studio/requirements-dev.txt`; some render tests also need `ffmpeg` on your PATH. Anything that cannot run on your machine is reported as skipped, with the reason, and CI will run it for you.

Try a plugin live without installing it: `claude --plugin-dir plugins/<name>`.

## What a good pull request looks like

- **One change.** A bug fix, a feature or a doc fix. Unrelated changes go in separate pull requests.
- **Tests.** A bug fix comes with a test that failed before it. A feature comes with tests for what it promises.
- **Version and changelog.** Bump `version` in the plugin's `.claude-plugin/plugin.json` and add an entry at the top of its `CHANGELOG.md`. Users stay on a pinned version until the number changes.
- **Docs that match.** If a command, a setting or a default changed, the plugin's README and the skill text say so.

## House rules

These hold for every plugin here. A pull request that breaks one will be asked to change.

1. **Free to run.** No plugin may need a paid service, a paid API or an account with a card on file. Anything installed must be free and open source, and pinned to a version.
2. **Your own work.** Write the code and the text yourself. Do not paste code or prose from other projects, whatever their licence. A dependency is fine when it is pinned and listed; a copied file is not.
3. **Ask before acting.** A plugin asks the user before it installs anything, deletes anything, or sends anything outside the machine. Nothing uploads or publishes by itself.
4. **The user sets the dial.** Anything that costs tokens or time (model tier, number of agents, review rounds, optional steps) has a setting the user can change, a sensible default and a line in the README. See "Settings" in each plugin's README.
5. **User text never reaches a shell.** Skills pass what the user typed through a file written with the Write tool, never on a command line.
6. **No em dashes, plain words.** Docs are written for people who have not seen the project before.

## Adding a new plugin

1. Copy the scaffold: `cp -r templates/plugin-template plugins/<name>`
2. Edit `plugins/<name>/.claude-plugin/plugin.json`: a kebab-case `name`, a one-sentence `description`, a `version`. Names must not start with `claude-` or `anthropic-`.
3. Add skills (`skills/<skill>/SKILL.md`), agents (`agents/*.md`) and hooks (`hooks/hooks.json`) as needed.
4. Register it in `.claude-plugin/marketplace.json`.
5. Run `node tools/check.js`.

Open an issue first if the plugin is large, so we can agree on its shape before you build it.

## Reviews

Every change is reviewed by the maintainer ([@omer-yehuda](https://github.com/omer-yehuda)). Small fixes are usually quick. A feature may come back with questions. A pull request can be declined if it does not fit where the project is going; your fork is always yours.

## Security

Do not open a public issue for a vulnerability. See [SECURITY.md](SECURITY.md).

## Conduct

Be kind and be specific. See the [Code of Conduct](CODE_OF_CONDUCT.md).
