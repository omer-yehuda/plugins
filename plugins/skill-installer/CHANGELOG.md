# Changelog

## 3.0.1 (2026-12-28)

Easier to understand.

- The description, the README opening and the command descriptions are rewritten in plain words, and say that this plugin works on its own. Commands and behaviour are unchanged.

## 3.0.0 (2026-12-26)

The installer itself, rewritten from scratch. The four files that were adapted from another project's installer (`si.js`, `github.js`, `install.js`, `source.js`) are gone and none of their code remains. The NOTICE is removed and the licence is MIT, like the rest of this marketplace. The scanner, the gate, the lockfile, audit, inspect and manifest are unchanged, and the commands keep their names.

- **Plan, then apply.** `plan` fetches the chosen skills into a private work folder and scans them. `apply` installs those same files without downloading again: each folder is hashed, the scan runs once more at apply, and a skill whose files changed in between is refused. Before, the dry run and the install each downloaded, so what was installed was not provably what was scanned.
- **One download per repository.** The repository archive is read as a stream by a built-in tar reader (pax and long names, checksums verified), so the file list and every file come from one snapshot of one commit, which is recorded in the lockfile. No GitHub API calls for public repositories. The fallback is a blob-less, no-checkout git clone.
- **Pick skills by name.** `"skills": ["pdf", "docx"]` finds the folders wherever they are; a name that matches two folders asks which.
- A SECONDARY INSPECTION skill waits in the work folder for the answer: adding `"accept": true` to the same ticket installs it without a second download. DENIED still never installs.
- A token that is refused for a public repository no longer blocks the install.
- **`/skill-installer:settings`**: five saved dials and two presets (`strict`, `standard`). `on_secondary` (ask, block): with `block` only CLEARED skills are ever installed, and the script enforces it whatever the request says. `into` (user, project) is where skills go when you do not say. `max_files` and `max_mb` lower the size limits. `officer_model` picks the model for the inspection officer. No setting lets a DENIED skill install or switches the scanner off. Settings are saved per user (in the plugin's data folder) or per project (`.claude/skill-installer.settings.json`, which can be committed). Only names and values from `scripts/dials.json` are ever stored. A request always wins over a saved setting.
- README: Settings, Requirements, "Where your files are, and how to remove them" and Troubleshooting sections.
- Breaking, for scripts only: `si.js prep | run --request` is now `skills.js ticket | catalog | plan | apply | audit --ticket`, and the request fields are `from`, `skills`, `everything`, `into`, `as`, `ref`, `replace`, `accept`.
- Tests: `si.test.js` is replaced by `installer.test.js` (13 tests that build their own archives and git repositories) and `settings.test.js` (6). The scanner suites are unchanged.

## 2.0.0 (2026-11-23)

- **Customs merged in.** The customs scanner, the officer agent, `/skill-installer:inspect` and `/skill-installer:manifest` (formerly `/customs:inspect` and `/customs:manifest`) now ship in this plugin. Scanner docs: [SCANNER.md](docs/SCANNER.md).
- **Install gate.** Every skill is scanned before it is written. CLEARED installs; SECONDARY INSPECTION installs only with `"accept": true` after the user agrees; DENIED never installs. Scanner errors count as SECONDARY INSPECTION.
- **Pinned commits.** The branch or tag is resolved to one commit, and the tree and every file are read from it (closes a window where a push during an install could change files after the listing).
- **`skills.lock.json`.** Source, path, commit, per-file SHA-256, verdict and acceptance for every install.
- **Update diffs.** Reinstalling shows `previousCommit` and the files added, removed and changed.
- **`/skill-installer:audit`.** Rescans every installed skill and compares it with the lockfile. Read only.
- Breaking: an install that used to succeed with only warnings now stops for approval when the scanner says SECONDARY INSPECTION.


## 1.0.0 (2026-11-20)

- `/skill-installer:install`: install one or more skills from a GitHub URL or `owner/repo/path` into `~/.claude/skills` or the project's `.claude/skills`, dry run first, quick risk check, atomic copy, backup on update.
- `/skill-installer:browse`: list the skills in a repo (default `anthropics/skills`) or the plugins in a marketplace (default `omer-yehuda/plugins`), marking installed ones.
- "Did you mean" for wrong skill paths.
- Dependency-free Node.js; GitHub tree API plus raw files, sparse git clone fallback.
- Adapted from OpenAI's Apache-2.0 Codex `skill-installer` (see NOTICE).
