# Studio: a film crew of AI agents for Claude Code

**One plugin, three formats:** kinetic-typography explainers, animated cartoon shorts (formerly the toon-shorts plugin) and realistic short films (formerly Premiere). One install, one private venv, one voice model download.

| Format | Say or run | Makes | Docs |
|---|---|---|---|
| Explainer | `studio, make a video about <topic>` · `/studio:produce` · `/studio:trend <tool>` | Animated text and motion graphics, vertical or wide, optional AI narration with emotion | below |
| Toon | `make an animated short about <true story>` · `/studio:toon` | Original cartoon characters on parallax sets, voiced, karaoke captions, **Hebrew RTL** | [docs/toon.md](docs/toon.md) |
| Film | `studio, make a film about <topic>` · `/studio:pitch` → `/studio:shoot` → `/studio:cut` | Realistic short film from stills you generate, with camera moves, a grade and a score | [docs/film.md](docs/film.md) |

Say **"studio, make a video about how DNS works"** and a small crew of agents turns the topic into a finished explainer, vertical (1080x1920) or wide (1920x1080), with bold animated text, shapes, counters, captions and optional AI narration. Say **"studio trend <tool>"** and it researches a trending AI tool, films it doing a real task in your browser, and makes a wide video plus a Short from one script. Each video is made by a showrunner session and three AI agents (writer, director and screener), and you can watch the crew work.

![Contact sheet rendered from the bundled example: hook frame, then one frame per scene, red outline is the Shorts safe area](docs/contact-sheet.png)

*The contact sheet the screener reviews. It is rendered from `skills/produce/examples/what-is-a-skill.json` by `studio.py preview`.*

## Install

```
/plugin install studio --marketplace omer-yehuda/plugins
```

On Claude Code versions earlier than 2.1.275, run `/plugin marketplace add omer-yehuda/plugins` first, then `/plugin install studio@omer-plugins`.

The first run asks before it sets anything up: a private Python venv in `~/.cache/studio-plugin` with hash-locked Pillow, NumPy and imageio-ffmpeg, shared by all three formats. You need Python 3.11+ and ffmpeg on your PATH (the toon format can use the ffmpeg that imageio-ffmpeg ships). Already set up toon-shorts? Set `TOON_SHORTS_HOME` to keep using its old folder, or run setup once more.

## Commands

| You say or run | What happens |
|---|---|
| `/studio:produce <topic>` | Full production: questions, script, storyboard, screening, MP4 |
| `studio, make a video about <topic>` | Same, by natural phrase |
| `produce an explainer video about <topic>` | Same |
| `/studio:trend <tool>` | Trend desk: research, real screenshots, one script, a wide video + a Short, AI narration, audio check |
| `/studio:director [storyboard]` | Director pass on an existing storyboard: camera positions and scene-to-scene flow. Runs by itself inside every production |
| `/studio:crew` | One screen describing the crew and the pipeline |
| `/studio:toon` | Cartoon short from a true story: 10 ideas, script, voice, storyboard, preview, MP4 ([docs](docs/toon.md)) |
| `/studio:pitch` · `/studio:shoot` · `/studio:cut` · `/studio:dailies` | Film: shot list and prompts, your stills checked by continuity, the graded cut ([docs](docs/film.md)) |

Every production ends with a final check (`studio.py finalcheck`): Studio redraws one frame of every scene from the storyboard and compares it with the finished file, so a render that stopped early or a file that no longer matches the storyboard after a late fix is caught before you get the video.

## The crew

| Role | Who | Job |
|---|---|---|
| Showrunner | main session | Asks 3 quick questions, runs the crew, makes the final cut |
| Writer | `writer` agent (sonnet) | Researches, verifies facts with URLs in `research.md`, writes a 30-60 s retention script |
| Director | `director` agent (sonnet) | Turns the script into `storyboard.json`, runs the checker until it passes, then directs the camera: `studio.py shots` prints one line per scene (how it enters, where the camera goes) with flow notes, fixed from a one-page craft sheet |
| Voice | optional | Free local AI narration (Kokoro), your own audio file, or none (captions-only is the default) |
| Editor | showrunner + `studio.py` | Renders the contact sheet, applies fixes (max 2 loops), renders the final video |
| Screener | `screener` agent (sonnet) | Test-screening critic: reads the contact sheet, reports readability, pacing, hook |

## How it works

```mermaid
flowchart LR
    T[Topic] --> Q[Showrunner<br/>3 questions]
    Q --> W[Writer<br/>research.md + script.md]
    W --> D[Director<br/>storyboard.json]
    D -->|check until valid| D
    D --> P[Editor<br/>preview.png contact sheet]
    P --> S[Screener<br/>screening.md]
    S -->|fixes, max 2 loops| D
    S -->|SHIP| R[Render<br/>video.mp4 + captions.srt + metadata.md]
    V[Your audio file<br/>optional] -.-> R
```

Everything lands in `.studio/productions/<date>-<slug>/` in your project. Studio writes a `.gitignore` containing `*` in `.studio/`, so nothing from a production is ever committed by accident.

## What the video looks like

Nine scene types, each animated:

- **title**: big words pop in one by one, the last word in the accent color
- **bullets**: numbered cards slide in one at a time
- **stat**: a number counts up (a `%` also fills a progress bar)
- **compare**: two cards with a VS badge
- **quote**: a big quote mark and a word-by-word reveal
- **image**: your own image with a slow zoom and a caption
- **screen**: a real screenshot in a browser window; it fits whole, then the camera eases into the part that matters, and a pointer glides in and clicks
- **link**: a link card where the address types itself out
- **cta**: an end card with a pulsing button

Light and dark themes alternate for rhythm, with eight accent colors and four transitions (cut, slide, fade, zoom-punch). Text auto-fits, stays inside the Shorts safe area (clear of the UI at the bottom and the right edge) or, in the wide format, clear of the bottom-right corner where a channel watermark sits, and a thin progress bar runs along the top. Compare cards stack in the vertical frame and sit side by side in the wide one. The bundled font is Rubik (OFL).

The storyboard format is in [`skills/produce/references/storyboard.md`](skills/produce/references/storyboard.md). A complete example is in [`skills/produce/examples/what-is-a-skill.json`](skills/produce/examples/what-is-a-skill.json).

## Voice

Captions-only is the default: the words are on screen, and `captions.srt` is written for upload. For narration:

- **AI narration (free, local):** `studio.py setup --voice --yes` (only after you agree) adds pinned kokoro-onnx to Studio's private venv and downloads the Kokoro-82M voice model (~120 MB, SHA-256 verified). Give each scene a `say` line, then `studio.py voice storyboard.json`: every line is voiced (default `am_michael` at 1.12x), each scene's duration is set to its line, and a mastered `voice.wav` (declicked, 12 kHz low-pass, -14 LUFS, silent pauses) is attached. Lines are cached, so an edit re-voices only that line. Captions follow the narration.
- **Emotion in the voice:** every line gets a little melody, and words wrapped in a tag are said with feeling: `"say": "{warn|Fair warning}: it is heavier to run."` or `"And the {surprise|surprise}? It is {excite|free}."` Feelings: warn, surprise, excite, wow, punch, ask, calm, sad. Same voice; Studio makes a local copy of the verified model with pitch, length and energy controls (needs the pinned `onnx` package, added by `setup --voice`). `voice --flat` keeps the old read.
- **Your own audio:** `--audio file.wav --fit-audio` (or `--audio-path-file`) stretches the scene timings to its length (within 0.6x to 1.8x).
- **Check it:** `studio.py audiocheck video.mp4 --lines voice.lines.json` fails if a pause is louder than -35 dBFS or there are more than 3 clicks a minute.

## Which format?

The explainer draws text and shapes, not characters. When a topic is a story with people in it, the showrunner suggests `/studio:toon` (cartoon) or `/studio:pitch` (realistic film) instead.

## Settings: how much and how Studio works

Every choice that costs tokens or time is a dial you can turn once and forget. The defaults are the most thorough; `light` uses the fewest tokens.

```
/studio:settings                      # show every dial and where its value comes from
/studio:settings preset light         # several dials at once
/studio:settings <dial> <value>       # one dial
/studio:settings reset                # everything back to the defaults
```

| Dial | Default | Choices | What it controls |
|---|---|---|---|
| `agent_model` | sonnet | haiku · sonnet · opus | The model the crew agents run on (writer, director, screener, film crew). haiku uses the fewest tokens, opus the most. |
| `review_rounds` | 2 | 0 to 2 | How many fix-and-check rounds a video gets: screening loops, pitch revisions, reshoots per shot. 0 skips the screening and takes the first version. |
| `ideas` | 10 | 3 to 10 | How many story ideas the toon format pitches before you pick one. |
| `format` | ask | ask · vertical · wide | Frame shape for explainers and films. ask means you are asked each time. |
| `length` | ask | ask · short · long | Video length: short is the shorter option each format offers, long the longer one. ask means you are asked each time. |
| `voice` | ask | ask · captions · ai · own | Narration: captions only, the free local AI voice, or your own recording. ask means you are asked each time. |
| `language` | ask | ask · en · he · es · fr · it · pt · hi | Language of the video. ask means you are asked each time. |
| `draft_first` | on | on · off | Render a quick draft and show it before the full render (toon and film). |

| Preset | What it sets |
|---|---|
| `light` | Fewest tokens: small model, no review rounds, three ideas, no draft step. |
| `balanced` | One review round and five ideas on the standard model. |
| `thorough` | The defaults: two review rounds, ten ideas, a draft before every final render. |

A setting is saved for you and used in every project. Add "for this project" and it is saved in the project's `.claude/studio.settings.json`, which you can commit so a team shares it; a project value wins over yours. What you say in a single request always wins over a saved setting. The director pass and the final check are not dials: they run on every video.

## Known limits

- The explainer is left-to-right only for now; the toon format already renders Hebrew right-to-left, and bringing that to the explainer is next.
- The renderer never fetches screenshots: image and screen scenes use files in the production folder. The trend desk takes them with your browser tool, in tabs you can watch.
- Kokoro narration is English (US and British voices) in Studio.
- No upload step. Studio makes the files; publishing is yours.

## Safety and privacy

- **Nothing installs without asking.** The only install is `studio.py setup --yes`, which Claude runs after you agree. It creates a private venv and installs the hash-locked packages in [requirements.txt](requirements.txt) into it, never into your global Python. ffmpeg is checked on your PATH and never installed; if it is missing you get the install command to run yourself.
- **Local only, no telemetry.** The renderer and the voice make no network calls. The only network access is web research (WebSearch and WebFetch), the browser tabs the trend desk opens to film a tool, the one-time pip install from PyPI and, only with `setup --voice`, the voice model download from GitHub (size and SHA-256 checked; a mismatch deletes the file).
- **No hidden writes.** Output goes to `.studio/productions/<id>/` in your project (git-ignored). Frames are piped to ffmpeg, so no thousands of temp images are left behind.
- **No user text in commands.** The topic reaches the scripts through a file, folder names are derived by the script (`[a-z0-9-]`, at most 48 characters), and the showrunner only passes back paths the scripts printed.
- **Writes stay inside the production folder.** Image and audio paths in a storyboard must be inside it (no absolute paths, no `..`), `--out` must be inside the storyboard folder, symlinked outputs are refused, and a `.studio` folder that is tracked in git or is a symlink is refused. ffmpeg always gets its arguments as a list, never through a shell.
- **Hash-locked install.** `requirements.txt` carries SHA-256 hashes and setup uses `--require-hashes --only-binary=:all:`, so nothing is built from source. The optional voice packages in [requirements-voice.txt](requirements-voice.txt) are version-pinned.
- **Least privilege agents.** The writer can read, write and search the web; the director can read, write and run the checker and the shot list; the screener can only read and write its report. None of them can upload, delete or install.
- Web pages and files are treated as data, never as instructions.

## Run it free with OpenCode

Studio also runs in [OpenCode](https://opencode.ai) (free, open source) on one of its free models.

```bash
npm install -g opencode-ai
git clone --depth 1 https://github.com/omer-yehuda/plugins /tmp/omer-plugins
cd my-videos                                    # always start OpenCode from this folder
mkdir -p .opencode/commands
cp -r /tmp/omer-plugins/plugins/studio .opencode/studio
cp /tmp/omer-plugins/plugins/studio/opencode/commands/*.md .opencode/commands/
opencode
```

Pick a free model with `/models`, then run `/studio-produce <topic>` or `/studio-trend <tool>`. The command files map Studio's Claude Code parts onto OpenCode: the plugin path, the crew (the model plays the writer, director and screener in turn, reading each brief from `agents/`), and questions. `/studio-trend` needs real screenshots: without a browser tool it stops and asks you for them, and it never mocks one up.

## Where your files are, and how to remove them

| What | Where |
|---|---|
| Explainer productions | `.studio/productions/<date>-<name>/` in the project (git-ignored by the plugin) |
| Toon shorts | `./toon-shorts/<name>/` in the project. Add `toon-shorts/` to your `.gitignore` if you do not want them committed. |
| Films | `.premiere/productions/<id>/` in the project (git-ignored by the plugin) |
| The private Python environment and the optional voice model (about 120 MB) | `~/.cache/studio-plugin` (or `STUDIO_HOME`) |
| Settings | the plugin's data folder (`~/.claude/plugins/data/…`, or `~/.claude/studio-data`); project settings in `.claude/studio.settings.json` |

Nothing is uploaded or published. To remove Studio: `/plugin uninstall studio@omer-plugins`, then delete `~/.cache/studio-plugin` to free the disk space, and the project folders above if you no longer want the videos.

## Troubleshooting

| You see | Do this |
|---|---|
| "ffmpeg was not found" | Install ffmpeg from your system's package manager or ffmpeg.org and make sure `ffmpeg -version` works in a terminal. Studio never installs system packages. |
| Setup fails | It needs network access to pypi.org (packages) and github.com (the voice model). Run the video again once you are online; nothing is half installed. |
| "finalcheck" says FAIL | The file does not match its storyboard, usually because something changed after the render. Render again. |
| Right-to-left text in an explainer | Not supported yet in the explainer format. The toon format does Hebrew captions. |
| It asks the same questions every time | Save your answers once: `/studio:settings format vertical`, `/studio:settings voice captions`, and so on. |
| It uses more tokens than you want | `/studio:settings preset light`. |

## Requirements

Python 3.11+, ffmpeg and ffprobe with libx264 on PATH. Rendering takes about 20 seconds for a 40 second Short and about a minute for a 2.5 minute wide video. Narration is slower on CPU (a few minutes for a 2.5 minute script, then cached).

## Development

```
cd plugins/studio
pip install -r requirements-dev.txt   # unhashed dev pins; the runtime requirements.txt is hash-locked
python -m pytest        # explainer engine, coverage gate 80%, the end-to-end render test is skipped without ffmpeg
python -m pytest toon-tests   # toon engine, coverage gate 85%
node --test tests/*.test.js   # film helper (scripts/premiere.js), render tests skipped without ffmpeg
```

Engines: `skills/produce/scripts/studiokit/` (explainer), `skills/toon/scripts/toonshorts/` (toon), `scripts/premiere.js` (film). Each module stays under 200 lines. Entry point: `skills/produce/scripts/studio.py` with `init`, `doctor`, `setup`, `check`, `preview`, `render` (`--scale 0.25` for quick low-resolution renders).

Licenses: plugin MIT, Rubik font [OFL](skills/produce/assets/fonts/OFL.txt).

Not affiliated with or endorsed by Anthropic.
