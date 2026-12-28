<div align="center">

<img src="docs/images/icon.png" width="84" alt="Army icon">

# Omer Yehuda's plugins for Claude Code

**Six free add-ons for [Claude Code](https://code.claude.com). Install one, or all of them.**

[![Validate](https://github.com/omer-yehuda/plugins/actions/workflows/validate.yml/badge.svg)](https://github.com/omer-yehuda/plugins/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Claude Code](https://img.shields.io/badge/Claude%20Code-plugin%20marketplace-d97757)
![Node](https://img.shields.io/badge/node-%3E%3D18-339933)
![Python](https://img.shields.io/badge/python-3.11%2B-3776ab)

</div>

A plugin teaches Claude Code something new. You install it once, then ask for things in plain words. You do not need to be a programmer to use these, and none of them needs a paid service.

## What is here

**The Army is one plugin. The other five are separate tools.** Each one works on its own: you do not need the Army to use the others, and you do not need the others to use the Army.

### The Army: a whole team for a big job

| Plugin | What it is for | Try saying | Version |
|---|---|---|---|
| [**army**](plugins/army/README.md) | Hand Claude a whole project. It plans the work, gives each part to a specialist (code, research, design, security, legal, marketing and more), checks the result and reports back. | `raise the army build a landing page for my habit app` | 2.2.1 |

It also has eight small tools, called drills, for one job at a time: [see them below](#the-army).

### Separate tools: one job each

| Plugin | What it is for | Try saying | Version |
|---|---|---|---|
| [**studio**](plugins/studio/README.md) | Make a video from an idea: an explainer with moving text, a cartoon short, or a short film. | `studio, make a video about how the internet works` | 2.3.2 |
| [**video-creator**](plugins/video-creator/README.md) | Make a video in one look you choose, such as anime, clay, pixel art or film noir. | `/video-creator:anime a courier who races the sunrise` | 1.3.1 |
| [**living-world**](plugins/living-world/README.md) | Turn an ordinary website into an illustrated place people enter. The pictures are drawn for your site only. | `redesign this site as a living world` | 1.0.0 |
| [**skill-installer**](plugins/skill-installer/README.md) | Add skills from GitHub more safely. Each one is scanned for warning signs before it is installed. | `install the pdf skill from anthropics/skills` | 3.0.1 |
| [**ai-security-audit**](plugins/ai-security-audit/README.md) | Find out if your own app has real security problems. It explains and recommends, and never changes your code. | `is my app safe to launch?` | 1.0.1 |

[![Six made-up websites turned into illustrated places by Living World](docs/images/living-world.webp)](plugins/living-world/README.md)

*Made with **living-world**: six made-up websites, six different looks.*

### Which one do I need?

| I want to... | Use |
|---|---|
| Get a big task done from start to finish | **army** |
| Choose between two options, fix one bug, or check a release | **army** (a drill) |
| Explain a topic or tell a story on video, with a voice | **studio** |
| Make a video with a strong visual style | **video-creator** |
| Make my website look special | **living-world** |
| Add a skill I found on GitHub | **skill-installer** |
| Check my app before I launch it | **ai-security-audit** |

**Studio or Video Creator?** Studio's explainers and cartoons are drawn on your computer, so you do not need an image generator. Video Creator plans the shots and edits the video, and you make the pictures with an image tool you already use.

## Get started

**1. Install.** Open Claude Code and paste the line of the plugin you want:

```
/plugin install army --marketplace omer-yehuda/plugins
/plugin install studio --marketplace omer-yehuda/plugins
/plugin install video-creator --marketplace omer-yehuda/plugins
/plugin install skill-installer --marketplace omer-yehuda/plugins
/plugin install ai-security-audit --marketplace omer-yehuda/plugins
/plugin install living-world --marketplace omer-yehuda/plugins
```

**2. Restart** Claude Code, or type `/reload-plugins`.

**3. Ask.** Type one of the "Try saying" lines above, with your own idea in it.

<details>
<summary>The install line does not work? You may have an older Claude Code (before 2.1.275)</summary>

```
/plugin marketplace add omer-yehuda/plugins
/plugin install army@omer-plugins
/plugin install studio@omer-plugins
/plugin install video-creator@omer-plugins
/plugin install skill-installer@omer-plugins
/plugin install ai-security-audit@omer-plugins
/plugin install living-world@omer-plugins
```
</details>

To update later: `/plugin marketplace update omer-plugins`. To remove one: `/plugin uninstall army@omer-plugins`.

**What you need:** Claude Code, and a few free programs on your computer.

| Plugin | Needs |
|---|---|
| army, skill-installer | Node.js 18 or later |
| studio | Python 3.11 or later, and ffmpeg |
| video-creator | Node.js 18 or later, and ffmpeg |
| ai-security-audit | Python 3 |
| living-world | Node.js 22 or later, and Chrome or Edge |

---

## The Army

Say **"raise the army"** and a job, and Claude acts as the chief of staff:

1. It asks its questions once, at the start.
2. It writes a plan and picks the specialists the job needs. There are 18 of them, called units.
3. They work, several at a time where possible.
4. An inspector who did not do the work checks the result against what you asked for.
5. You get one report. Before anything risky, such as deleting, publishing or pushing code, it asks you.

[![A mission playing out in the command center](docs/images/mission.gif)](https://omer-yehuda.github.io/plugins/)

**[Watch a mission in your browser](https://omer-yehuda.github.io/plugins/)**, nothing to install.

### Drills: small jobs, without the whole Army

They come with the Army, and each one runs on its own.

| Say | What you get |
|---|---|
| `put it on trial: REST or GraphQL?` | Each side is argued, and an independent judge decides |
| `admit this bug: the total is off by one cent` | A test that shows the bug, then the smallest fix |
| `let the critics taste it` | Three independent reviews and a star rating |
| `mission control, are we go?` | A clear yes, wait or no before a release |
| `newsroom, write the edition` | Release notes and posts, checked against the real changes |
| `ask the archive why we chose REST` | An answer from your project's saved records, with the file it came from |
| `send this skill to the academy` | A test that shows if a skill really helps |
| `/army:claim src/billing/**` | Two Claude sessions stay out of each other's files |

**Watch**

- [Stop Prompting Claude. Give It a Mission.](https://www.youtube.com/shorts/h9i1ZHay0JE) (YouTube Short)
- [14 AI Units. 1 Command. (Claude Code Army)](https://www.youtube.com/shorts/2X-fzvEffys) (YouTube Short, recorded with v1.0's 14 units)

**See it**

| | |
|---|---|
| [![The operations table at the safety gate](docs/images/hero-gate.png)](https://omer-yehuda.github.io/plugins/) | [![Order of battle with shoulder patches](docs/images/order-of-battle.png)](https://omer-yehuda.github.io/plugins/#units) |
| **The mission:** a live operations table. HQ deploys units, then holds at the safety gate for your authorization | **Order of battle:** 18 units as shoulder patches; the rank stars follow the Lean/Full rations switch |
| [![Classified personnel file](docs/images/dossier.png)](https://omer-yehuda.github.io/plugins/?unit=defense) | [![Rules of engagement](docs/images/rules.png)](https://omer-yehuda.github.io/plugins/#roe) |
| **Personnel files:** each unit's assignment, kit, doctrine and every field manual | **Rules of engagement:** safety gates, local memory and token rations, stated honestly |

[Everything about the Army](plugins/army/README.md)

---

## You decide how much it does

Bigger teams and more checks use more of your Claude usage. Army, Studio, Video Creator and Skill Installer each have a settings command, and they remember what you choose:

```
/army:settings preset light          fewer agents and checks
/army:mode eco                       the cheapest models that can do the job
/army:budget 300k                    a target to stay within
/studio:settings preset light
/video-creator:settings platform shorts
/skill-installer:settings preset strict
```

Each plugin's page lists all of its settings.

## Is it safe?

- **Nothing is sent to me.** The plugins have no tracking. What they save stays on your computer. Some do go online for the job itself, for example to research a topic or download a skill.
- **You stay in charge.** By default the Army asks before it deletes, publishes or pushes. This is a speed bump, not a locked door, so read what it asks.
- **Studio asks before it installs anything**, and keeps it in one private folder.
- **A clean result is not a promise.** The skill scanner and the security audit find many problems, but not every problem. The Army's legal unit points out risks and is **not legal advice**.

---

<details>
<summary>Used an older plugin (court, er, toon-shorts, customs and others)? Here is where it went</summary>

| Old plugin | Now |
|---|---|
| court, er, critics, mission-control, academy, archive, newsroom, atc | army drills: `/army:trial`, `/army:admit`, `/army:taste`, `/army:countdown`, `/army:exam`, `/army:recall`, `/army:edition`, `/army:claim` and their siblings |
| toon-shorts, premiere | studio: `/studio:toon`, `/studio:pitch` · `shoot` · `cut` · `dailies` |
| customs | skill-installer: `/skill-installer:inspect`, `/skill-installer:manifest`, and it gates every install |

The old plugins were removed in December 2026. Nothing was lost: the same commands live in the plugins above, and your records folders (`.court/`, `.er/`, `.premiere/` and so on) keep working. If you still have an old one installed, install the new plugin and remove the old one:

```
/plugin install army@omer-plugins
/plugin uninstall court@omer-plugins
```
</details>

<details>
<summary>For developers: what is in this repository, and what each plugin costs in tokens</summary>

```
.claude-plugin/marketplace.json   Marketplace catalog
plugins/
  army/
    .claude-plugin/plugin.json    Plugin manifest
    units.json                    Single source of truth: routing, tools, descriptions
    skills/                       missions (raise, raise-all, status, map), controls (settings, mode, gates, budget) and the 8 drills
    agents/                       18 unit subagents (frontmatter generated from units.json) and the drill crews
    doctrine/                     110 field manuals, loaded on demand
    hooks/hooks.json              Safety gate + SessionStart re-injection
    scripts/army.js               Zero-dependency control script and gate
    scripts/build-map.js          Generates the command-center map (fonts embedded)
    tests/                        Gate + lifecycle tests
    CHANGELOG.md
  skill-installer/
    skills/                       install · browse · audit · inspect · manifest · settings
    scripts/skills.js             Zero-dependency installer: ticket, catalog, plan, apply, audit (archive stream + git fallback), gated by scripts/scan.js
    docs/SCANNER.md               The customs scanner: rules, weighting, limits
  studio/
    skills/toon/                  SKILL.md · references · examples · toon engine (scripts/toonshorts)
    skills/pitch|shoot|cut|dailies/  film format; helper in scripts/premiere.js
    toon-tests/                   pytest suite for the toon engine (coverage gate 85%)
    skills/produce/               SKILL.md · examples · renderer (scripts/studiokit, Pillow + ffmpeg, Kokoro voice)
    skills/trend/                 SKILL.md · trend desk: real footage, wide video + Short
    tests/                        pytest suite
  video-creator/
    skills/                       one per style, plus make · shoot · render · mix · restyle · new-style · styles · settings
    styles/                       The 14 style packs
    scripts/vc.js                 Zero-dependency helper: plan, animatic, render (ffmpeg)
  ai-security-audit/
    skills/audit/                 SKILL.md · playbooks and the control catalogue · triage and report scripts (Python, no packages)
  living-world/
    skills/redesign/              SKILL.md · design guides · direction and screenshot scripts · the picture renderer (WebGL, no packages)
  (most plugins)/scripts/settings.js + dials.json    The saved settings: same script everywhere, one list of dials per plugin
docs/                             Live site (GitHub Pages): interactive map + screenshots
evals/                            Each plugin vs. plain Claude on fixed missions
templates/plugin-template/        Scaffold for new plugins
tools/check.js                    Runs what CI runs, on your machine
tools/pack.js                     One zip per plugin, checksums and release notes in dist/
tools/sync-army.js                Generates agent frontmatter and tables, CI drift check
.github/workflows/validate.yml    CI: manifest validation + tests
RELEASE                           The current release tag; merging a new one into main publishes it
.github/workflows/release.yml     Publishes the release with the zips
```

`node tools/token-budget.js` shows what each plugin adds to every session: the skill and agent descriptions Claude always sees. Hidden commands cost nothing until you type them. The checks fail when a plugin goes over its budget: 3,000 always-loaded characters per plugin (army 6,500 and studio 3,600, because they replaced 9 and 3 plugins), 520 per description, and 12,000 per skill body (20,000 for the security audit).
</details>

## Fork it, change it, send it back

The code is MIT licensed. Fork it and make it yours, or send a pull request: both are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) has the house rules (free to run, your own work, the user sets the dial) and how to add a plugin from the [template](templates/plugin-template).

One command runs what CI runs:

```bash
node tools/check.js            # manifests, generated files, doc links, every test suite this machine can run
node tools/check.js --quick    # skip the slow Python render suites
claude --plugin-dir plugins/<name>     # try a plugin live without installing it
```

To publish a release: put the new tag in the [RELEASE](RELEASE) file and merge that into `main` (or push the tag yourself). GitHub then checks, packs and publishes one zip per plugin. If a run fails, merge the fix, then Actions, release, Run workflow. `node tools/pack.js` makes the same zips locally in `dist/`.

Other tools: `node tools/sync-army.js` regenerates Army's files from `units.json`; `node plugins/army/scripts/build-map.js --out docs/index.html` rebuilds the live map; `node evals/run.js` compares plugins with plain Claude (it starts real sessions and uses tokens, so it is never run by CI).

## License

[MIT](LICENSE) © 2026 Omer Yehuda.

Independent community project. Not affiliated with, sponsored or endorsed by Anthropic. Claude and Claude Code are trademarks of Anthropic, PBC.
