# Changelog

## 2.0.0 (2026-12-25)

A from-scratch rewrite. Version 1 was adapted from another project's installer; none of its code remains, the NOTICE is gone and the licence is now MIT like the rest of this marketplace. The two commands keep their names and do the same job.

- **Plan, then apply.** `plan` fetches the chosen skills into a private work folder, checks them and installs nothing. `apply` installs those same files without downloading again, and refuses a skill whose files changed in between (each folder is hashed). Version 1 downloaded twice, so what was installed was not provably what was checked.
- **One request per repository.** The repository's `.tar.gz` is read as a stream by a built-in tar reader (pax and long names, checksums verified). No GitHub API calls and no rate limit for public repositories. The fallback is a blob-less, no-checkout git clone.
- **Pick skills by name.** `"skills": ["pdf", "docx"]` finds the folders wherever they are in the repository; a name that matches two folders asks which.
- A token that is refused for a public repository no longer blocks the install: the public route is tried without it.
- One more risk sign: changes to Claude settings, hooks or permissions.
- New script interface: `skills.js ticket | catalog | plan | apply`, with requests in a ticket file.
- 10 offline tests that build their own archives and git repositories.
