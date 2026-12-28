# Changelog

## 1.3.1 (2026-12-28)

Easier to understand.

- The description, the README opening and the command descriptions are rewritten in plain words, and say that this plugin works on its own. Commands and behaviour are unchanged.

## 1.3.0 (2026-12-26)

You set the dial.

- **`/video-creator:settings`**: six saved dials and three presets (`light`, `balanced`, `thorough`). `agent_model` (haiku, sonnet, opus), `review_rounds` (0 to 2), `platform`, `seconds` and `sound`, which skip the question once you have answered it for good, and `draft_first` (on, off). A flag on a command still wins for that one video.
- make, shoot and render read the saved choices first. With nothing saved, behaviour is unchanged.
- **Free tools only, stated in the shoot.** A video never needs a paid service. The shoot stops at a paywall, an upgrade prompt, a checkout or a request for card details, and never suggests a paid tool: wait for the free allowance, use another free tool, or have the visuals drawn here.
- Settings are saved per user (in the plugin's data folder) or per project (`.claude/video-creator.settings.json`, which can be committed). Only names and values from `scripts/dials.json` are ever stored. A request always wins over a saved setting.
- README: Settings, Requirements, "Where your files are, and how to remove them" and Troubleshooting sections; the commands table says which commands use an image or video tool.
- **Fixed: a render that was refused half-way kept encoding in the background.** When one shot stopped the render, the answer came back while other shots were still being written into `.work/`. The render now waits for the running shots to end before it answers. This also made one symlink test fail now and then.
- Tests: 6 new (the shared settings suite), and one for the wait.

## 1.2.1 (2026-12-05)

Symlink hardening.

- **No file is read, written or deleted through a symlink.** A new `scripts/safefs.js` handles every state file: reads open with `O_NOFOLLOW` (where the OS has it) and take only regular files; writes go to a fresh temp file made with `O_EXCL` and are then renamed into place, so a planted symlink, dangling link or hard link at the target is never written through.
- Covered: `project.json`, `style.json`, `prompts.md`, the `.gitignore`, custom style packs, `captions.srt`, `metadata.md`, the font copy, animatic cards and their text, the shot cache keys and segments, the contact sheet and the finished video.
- **ffmpeg outputs are cleared first and a link there is refused**, because ffmpeg follows links when it writes. The contact sheet is now written in `.work/` and renamed to `sheet.jpg`.
- `render` checks the video, captions and metadata names before any work, so a planted link stops it before anything is written.
- `list` no longer reads a linked `project.json`; custom styles are ignored when `.video-creator/` or its `styles/` folder is a link; `.work/` is re-checked after it is created; a linked cached segment is never reused.
- A planted link answers `{"ok":false,"error":"planted-state"}` (exit code 1) on every command.
- 9 new tests in `tests/symlinks.test.js` (symlinks, a dangling link, a hard link, linked folders; Windows junctions where symlinks need privileges).

## 1.2.0 (2026-11-28)

- **Videos finish when the request is answered in advance.** If the request already approves the plan or asks for the finished video (or nobody is there to answer), `make` goes straight on through the shoot and a full-size final render. Before, an unattended run handed over the half-size animatic as the result.
- The animatic is a plan, not the video: `make` never hands it over as the result.
- **Draw them here.** The shoot offers a camera for when no generator is connected: Claude draws each still with code in the style's own words, and says they are drawn stand-ins.

## 1.1.0 (2026-11-26)

Cheaper on tokens, faster to render.

- **Always-loaded context cut by 86%** (6,364 to 909 characters, about 1,600 to 230 tokens in every session). The 14 style commands and `shoot`, `render`, `mix`, `restyle`, `new-style` are now typed-only (`disable-model-invocation: true`); they still work as slash commands. Spoken requests go through the one visible skill, `make`, which routes shoot, render, restyle and new-style requests.
- **One writer instead of two** for a new video: the screenwriter writes the story in the style directly, following the shared `skills/make/style-writing.md`. The style artist is now used only by `restyle`.
- **Agents read files, not pasted briefs**: `init`, `restyle` and `build` save `style.json` next to `project.json`.
- **`V build <id>`**: check, `prompts.md`, style snapshot and animatic in one call (was three).
- **Compact helper output**: one line of JSON per command (`--pretty` for humans); `styles` prints only id, name and tagline.
- **Frame check from one labelled contact sheet**: each thumbnail carries its shot number and id; full-size images are opened only when a thumbnail is not enough (at most three), instead of every image.
- **Faster renders**: shots are encoded in parallel, unchanged shots are reused on re-render (`shotsReused`), the per-shot pass is a fast near-lossless intermediate, and the final encode uses x264 `faster`. Six 4-second 1080x1920 shots: first render 132 s to 65 s, re-render after one edit 129 s to 38 s (4-core machine).
- Style command bodies are one line; the style details come from `style.json` instead of being repeated in each command.

## 1.0.0 (2026-11-26)

- 14 style commands generated from one style-pack file: `voxel` (blocky voxel world), `3d-realistic`, `3d-cartoon`, `anime`, `claymation`, `pixel-art`, `low-poly`, `comic`, `watercolor`, `cyberpunk`, `paper-cutout`, `documentary`, `noir`, `horror`.
- `/video-creator:make <style> <idea>`: a screenwriter writes a hook-first, looping shot list; a style artist writes the character and world and translates every shot into the style's vocabulary. The style blocks are joined into each prompt by code, word for word.
- `/video-creator:mix a+b`, `/video-creator:restyle <id> <style>`, `/video-creator:new-style <description>` (custom packs in `.video-creator/styles/`).
- Free animatic: palette cards with the real timing, moves, transitions, captions and music bed, rendered in seconds with no model.
- `/video-creator:shoot`: stills and clips from the model you choose (yourself, a connected generator tool, or your browser), hero gate, contact sheet and a frame checker that rules KEEP or REDO.
- `/video-creator:render [--draft] [--burn]`: per-style fps (12 for claymation and pixel art), grade, texture filters (pixelate, scanlines, glitch, posterize, grain, handheld, jitter, paper, bars), 16 transition types, synthesized royalty-free music bed per style, voice and music files, loudness for social, captions burned in or as SRT. Platforms: Shorts/TikTok/Reels 9:16, YouTube 16:9, square 1:1, feed 4:5.
- Security: no user text on any command line, ffmpeg run without a shell on relative paths inside the project, media names derived from validated shot ids, planted-state and symlink checks, no network calls.
