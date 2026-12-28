---
name: headline
description: Write a title, a paragraph and a post about what changed in one plugin or package since the last tag, checked against the commits.
argument-hint: "<plugin or package name>"
disable-model-invocation: true
---

# The Newsroom: one headline

**Unit:** $ARGUMENTS

Follow `/army:edition` with these differences:

- In Phase 1 write `"unit": "<the name the user gave>"` in the input file and leave `since` empty. `no-such-unit` means nothing changed there in this range: say so and stop.
- In Phase 3 brief the editor to write ONLY `release-notes.md` (a headline, one paragraph, then the cited changes), `posts.md` (one X post and one LinkedIn post) and `sources.md`.
- Phases 4 and 5 are unchanged. The house rules apply in full.
