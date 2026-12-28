# Skill Installer

> **Every skill is scanned before it is installed. A first filter, not a guarantee.** Not affiliated with or endorsed by Anthropic.

**Add skills from GitHub to Claude, with a safety check before each one.** A skill is a set of instructions that Claude follows, sometimes with scripts, so a bad one can do harm.

> Part of [five separate plugins](../../README.md). This one works on its own.

```
/plugin install skill-installer --marketplace omer-yehuda/plugins
```

The check gives one of three answers:

| Answer | Meaning |
|---|---|
| **CLEARED** | No warning signs found. It is installed. |
| **SECONDARY INSPECTION** | Something needs a look. You see what, and you decide. |
| **DENIED** | Dangerous signs found. It is not installed. |

What you can ask:

```
install the frontend-design skill from anthropics/skills
/skill-installer:browse                      # what can I install?
/skill-installer:browse market               # the plugins in this marketplace
/skill-installer:inspect https://github.com/<owner>/<repo>   # check only, install nothing
/skill-installer:audit                       # check again everything I already have
```

## How it works in detail

| Step | What happens |
|---|---|
| Browse | Lists every folder with a `SKILL.md` in a repo (default `anthropics/skills`) and marks the ones you already have. `browse market` lists a plugin marketplace (default `omer-yehuda/plugins`). |
| Pin | One download per repository: its archive, read as a stream. The file list and every file come from that one snapshot of one commit, so a push in the middle of an install cannot slip a different file in. The commit is recorded. |
| Scan (the gate) | The [customs scanner](docs/SCANNER.md) reads every file without running anything. **CLEARED** installs. **SECONDARY INSPECTION** shows the findings and installs only if you say so. **DENIED** never installs. A scanner error counts as SECONDARY INSPECTION, never CLEARED. |
| Plan, then apply | The plan fetches and scans and installs nothing. Apply installs the files the plan scanned, without downloading again: each folder is hashed, the scan runs once more, and a skill whose files changed in between is refused. It is copied next to its destination, then moved into place in one step: never a half-installed skill. Updating keeps the old copy as `.name.backup-<time>` and first shows which files were added, removed or changed. |
| Lock | Records source, path, commit, per-file SHA-256 hashes, the verdict and whether you accepted findings in `skills.lock.json` next to the skills. A project lockfile can be committed and reviewed. |
| Audit | `/skill-installer:audit` rescans every installed skill (including ones installed some other way) and compares the files with the lockfile, so an edit made after install shows up. Read only. |
| Inspect | `/skill-installer:inspect` gives the full passport for any local path, GitHub URL or installed plugin: scanner plus a read-only officer agent that judges intent, with a saved report. `/skill-installer:manifest` lists what a package declares, no verdict. |

Where skills go: `~/.claude/skills/<name>` (or `CLAUDE_CONFIG_DIR/skills`) by default, `<project>/.claude/skills/<name>` when you say "project only". Restart Claude Code or run `/reload-plugins` afterwards. Plugins are installed with `/plugin install`, not with this skill.

## Settings: how much and how Skill Installer works

How careful the installer is, and where skills go, is yours to set.

```
/skill-installer:settings                      # show every dial and where its value comes from
/skill-installer:settings preset strict        # several dials at once
/skill-installer:settings <dial> <value>       # one dial
/skill-installer:settings reset                # everything back to the defaults
```

| Dial | Default | Choices | What it controls |
|---|---|---|---|
| `on_secondary` | ask | ask · block | What happens when the scanner says SECONDARY INSPECTION: ask you and install if you accept, or block so only CLEARED skills are ever installed. |
| `into` | user | user · project | Where skills are installed when you do not say: your own skills folder (every project) or this project's .claude/skills. |
| `officer_model` | sonnet | haiku · sonnet · opus | The model the inspection officer runs on in /skill-installer:inspect. haiku uses the fewest tokens, opus the most. |
| `max_files` | 300 | 20 to 300 | The largest skill, in files, that may be installed. |
| `max_mb` | 10 | 1 to 10 | The largest skill, in megabytes, that may be installed. |

| Preset | What it sets |
|---|---|
| `strict` | Only CLEARED skills install, and only small ones (100 files, 3 MB). |
| `standard` | The defaults: SECONDARY INSPECTION asks you; up to 300 files and 10 MB. |

A setting is saved for you and used in every project. Add "for this project" and it is saved in the project's `.claude/skill-installer.settings.json`, which you can commit so a team shares it; a project value wins over yours. What you say in a single request always wins over a saved setting. No setting lets a DENIED skill install, and none switches the scanner off.

## Why the gate matters

Public skill registries have had real malware: audits in 2026 found hundreds of malicious skills, some padded past scanner size limits to slip through. This scanner treats a file it cannot read in full as a finding (`TRUNCATED`), never as clean, and scans hooks, skills and scripts first so a file-count cutoff cannot hide them. See [SCANNER.md](docs/SCANNER.md) for every rule, the weighting and what it cannot catch.

## Tested

Run on 2026-12-26 against the public `anthropics/skills` repo, through the gate:

| Test | Result |
|---|---|
| Browse `anthropics/skills` | 19 skills listed with descriptions |
| Plan `pdf` and `frontend-design` | 12 and 2 files, both CLEARED, pinned to one commit |
| Apply | both installed, `skills.lock.json` written |
| Typo `fronted-design` | did you mean `skills/frontend-design` |
| Archive route blocked | falls back to a blob-less git clone |

Offline tests build their own archives and git repositories and cover the gate (CLEARED installs, SECONDARY needs `accept`, DENIED never installs), the lockfile, update diffs, audit, files changed between plan and apply, links, limits and refused sources: `node --test plugins/skill-installer/tests/*.test.js`.

## Safety

- Only `https://github.com` sources. Owner, repo, branch and paths are checked (no `..`, no absolute paths, no option-looking branches).
- User text never reaches the shell: the skills write a ticket file and the scripts read it. A ticket is accepted only if the script made its folder.
- Symlinks and submodules are refused; a skill is capped at 300 files and 10 MB.
- Nothing from a downloaded skill is ever run. Scanning copies the files into a private temp folder, reads them as text and deletes the folder. Archive paths that try to leave the folder are never written. The git fallback runs with hooks and symlinks off and no prompts.
- `GITHUB_TOKEN` or `GH_TOKEN` is used when set (private repos). If the token is refused for a public repo, the public route is tried without it.

Behind a proxy, set `NODE_USE_ENV_PROXY=1` (Node 22.21+); otherwise the git fallback is used.

## Where your files are, and how to remove them

| What | Where |
|---|---|
| Installed skills | `~/.claude/skills/<name>` (or `CLAUDE_CONFIG_DIR/skills`), or `.claude/skills/<name>` in the project |
| The lockfile | `skills.lock.json` next to the skills |
| Old copies kept on update | `.name.backup-<time>` next to the skills. Delete them when you are happy with the update. |
| Inspection reports | `.customs/` in the project |
| Settings | the plugin's data folder (`~/.claude/plugins/data/…`, or `~/.claude/skill-installer-data`); project settings in `.claude/skill-installer.settings.json` |

To remove a skill, delete its folder and its entry in `skills.lock.json`. To remove the plugin: `/plugin uninstall skill-installer@omer-plugins`. Installed skills stay where they are.

## Requirements

Node.js 18 or later. `git` is used only when the archive download is not possible. No account and no API key for public repositories.

## Troubleshooting

| You see | Do this |
|---|---|
| "fetch-failed" | No route to GitHub. Behind a proxy, set `NODE_USE_ENV_PROXY=1` (Node 22.21 or later) or make sure `git` works. A private repository needs `GITHUB_TOKEN`. |
| "not-found" with suggestions | The name is not in that repository. Pick one of the suggestions, or browse first with `/skill-installer:browse`. |
| A skill you trust is SECONDARY INSPECTION | The scanner is cautious by design. Read the findings, then choose "install anyway", or run `/skill-installer:inspect` for the full report. |
| A skill is refused as too large | The limit is yours: `/skill-installer:settings max_files 300`. |
| You want nothing flagged to ever install | `/skill-installer:settings preset strict`. |

## Licence

MIT ([LICENSE](LICENSE)). The installer was rewritten from scratch in 3.0.0: the four files that were adapted from another project are gone, and no code from them remains. The scanner and officer were written for the Customs plugin.

Not affiliated with, sponsored or endorsed by Anthropic.
