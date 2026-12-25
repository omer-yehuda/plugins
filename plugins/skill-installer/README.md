# Skill Installer

**Install Claude skills straight from GitHub. It plans first, and installs exactly what it looked at.**

```
/plugin install skill-installer --marketplace omer-yehuda/plugins
```

Then just ask:

```
install the frontend-design skill from anthropics/skills
/skill-installer:install https://github.com/anthropics/skills/tree/main/skills/pdf
/skill-installer:browse                      # skills in anthropics/skills, installed ones marked
/skill-installer:browse market               # every plugin in this marketplace, with install lines
install pdf, docx and xlsx from anthropics/skills, project only
```

## What it does

| Step | What happens |
|---|---|
| Browse | Lists every folder with a `SKILL.md` in a repo (default `anthropics/skills`) with its description, and marks the ones you already have. `browse market` lists a plugin marketplace (default `omer-yehuda/plugins`). |
| Plan | Fetches the repository once, copies only the chosen skill folders into a private work folder, checks each `SKILL.md` header, counts files and size, and lists the files that can be run. Nothing is installed. |
| Quick risk check | Flags a download piped into a shell, encoded text that is decoded and run, a whole home or root folder being deleted, reads of SSH keys or saved credentials, text telling Claude to drop its rules or hide something from you, changes to Claude settings or hooks, and invisible characters. If anything is flagged, or the skill ships programs, Claude asks before installing and offers `/customs:inspect` when the Customs plugin is installed. |
| Apply | Installs the files the plan looked at. It does not download again, and it refuses a skill whose files changed after the plan (each folder is hashed). The skill is copied next to its destination and moved into place in one step, so it is never half installed. Replacing keeps the old copy as `.name.backup-<time>`. |
| Typos | A wrong name answers with "did you mean" and the list of skills that do exist. |

Where skills go: `~/.claude/skills/<name>` (or `CLAUDE_CONFIG_DIR/skills`) by default, `<project>/.claude/skills/<name>` when you say "project only". Restart Claude Code or run `/reload-plugins` afterwards.

## How it fetches

One request for the repository's `.tar.gz`, read as a stream by a small built-in reader: no git, no GitHub API calls and no rate limit for public repositories. If the archive cannot be fetched, it falls back to a blob-less git clone that checks nothing out except the files it needs. `GITHUB_TOKEN` or `GH_TOKEN` is used when set (private repositories); if the token is refused, the public route is tried without it.

Behind a proxy, set `NODE_USE_ENV_PROXY=1` (Node 22.21+); otherwise the git route is used.

## Tested

Run on 2026-12-25 against the public `anthropics/skills` repository:

| Test | Result |
|---|---|
| Browse `anthropics/skills` | 19 skills listed with descriptions, over the archive route |
| Browse the marketplace | plugins listed with their install lines |
| Plan `pdf` | 12 files, 8 programs listed, asks before installing; also run over the git route |
| Plan and apply `frontend-design` | 2 files installed |
| Same skill again | refused ("already installed"); with replace, the old copy is kept as a backup |
| Typo `fronted-design` | did you mean `skills/frontend-design` |

10 offline tests build their own archives and git repositories and cover the rest: refused sources, damaged archives, links and submodules, the 300-file limit, renames, project scope, and files changed between plan and apply.

Limits, honestly: the risk check is a handful of patterns, not a security review. It will flag documentation that quotes install commands, and a clean result does not mean a skill is safe. For a real scan use [Customs](../customs/README.md). A branch or tag can be named; a bare commit hash only works over the archive route. Plugins are installed with `/plugin install`, not with this skill.

## Safety

- Only `https://github.com` sources. Owner, repository, branch and paths are checked (no `..`, no absolute paths, no option-looking branches, no spaces).
- What you type never reaches a command line: the skill writes a ticket file and the script reads it. A ticket is accepted only if the script made its folder.
- Links and git submodules inside a skill are refused; a skill is capped at 300 files and 10 MB, and a repository archive at 300 MB.
- Archive paths that try to leave the folder (`..`, absolute) are never written, and no existing file is ever written over while fetching.
- Nothing from a downloaded skill is ever run. The git route runs with hooks off, links off and no prompts.

## Licence

MIT ([LICENSE](LICENSE)). Version 2.0.0 is a from-scratch rewrite: no code from version 1 remains. Not affiliated with, sponsored or endorsed by Anthropic.
