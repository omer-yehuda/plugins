---
name: cut
description: Studio film final cut (formerly Premiere). Use ONLY when the user runs /studio:cut or says "premiere, cut the film". Renders the production's stills into a graded, scored film with camera moves, captions and metadata. Never trigger on its own, and never upload the result.
argument-hint: "<production-id> [--draft]"
---

# Studio film: the cut

**Arguments:** $ARGUMENTS

Helper: `node "${CLAUDE_PLUGIN_ROOT}/scripts/premiere.js"` (`P`).

**Settings first.** Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/settings.js" use --data "${CLAUDE_PLUGIN_DATA}"` once. `apply` lists the user's saved choices that differ from this skill's defaults, each with how to apply it: follow them. An empty list means the defaults written below. What the user says in this request wins over a saved choice. The director pass and the final check always run. If the command fails, use the defaults. The user changes these with `/studio:settings`.

1. Run `P list` and match the id the user gave against the printed ids; use only an id the script printed.
2. Run `P check <id>`. Not ok: show the errors and stop. Stills missing: list them and point to `/studio:shoot <id>`.
3. If the shot list names a `voice` file, confirm it is in the production folder (the check says so). If the user wants a voice and has none yet, give them the lines in order from `shots.json` to record, and wait. Premiere does not synthesise a voice.
4. Unless the user asked for the final straight away (or answered in advance, see `/studio:pitch`), render a draft first: `P cut <id> --draft` (half size, fast). Use a long timeout. Tell the user where `draft.mp4` is and ask: **Render the final** · **Change timing or moves** (edit `shots.json`, then `P check` and `P shots`: fix any flow note the change caused) · **Reshoot a still**.
5. Render the final: `P cut <id>`. A 30 second film takes about one to three minutes. It writes `film.mp4`, `captions.srt` and `metadata.md` in the production folder.
6. Run `P finalcheck <id>` (after a draft: `P finalcheck <id> --draft`). Premiere renders one frame of every shot again from its still with the same camera move, grade and fades, and compares it with the file; it also checks the length, the frame shape, the loudness the cut aims for and the captions. `verdict: PASS` means the file is this shot list. `FAIL` lists `problems` by shot: `shots.json` or a still changed after the cut, or the cut stopped early. Cut again and re-check; never hand over a film that failed.
7. Report in about 8 lines: the path of each file, length, size, whether there is a voice, and the two reminders from `metadata.md`: declare AI-generated imagery when uploading, and say so if the voice is an AI voice.

If the render fails with `no-ffmpeg`, tell the user to install ffmpeg. If it fails with `ffmpeg-failed`, show the message as it is; the usual cause is an image file ffmpeg cannot read, so name the shot.

Do not upload, publish or schedule the film. That is the user's decision.
