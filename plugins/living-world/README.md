# Living World

**Turn an ordinary website into an illustrated place people enter.**

> Part of [six separate plugins](../../README.md). This one works on its own.

You have a site or an app that works but looks like every other one. Living World redesigns it: the home page becomes a scene, and each page is a spot in that scene. A bakery becomes a house with a brick oven. An accountant's office becomes a cabinet of drawers. The pictures are drawn for your site only, and what the site already does keeps working.

## How it can look

Six made-up sites. Each has its own place, material, colours and letters, and every object in them was drawn by this plugin.

| | |
|---|---|
| ![Glowing sea creatures, each one a page](docs/aquarium.webp) | ![A felt mountain with a path between a tent, a fire, a boot and a backpack](docs/campsite.webp) |
| **An aquarium:** the deeper you go, the brighter it glows | **A campsite:** a felt mountain, and the path is the menu |
| ![A comic-style train whose carriages carry instruments](docs/music.webp) | ![White and blue china on a table in front of a round window](docs/teahouse.webp) |
| **A music school:** a comic-book train with a carriage for each instrument | **A tea house:** quiet blue and white china |
| ![A house with a brick oven and a room for each page](docs/bakery.webp) | ![A cabinet of drawers in two-ink print](docs/office.webp) |
| **A bakery:** a paper house with a room for each page | **Accountants:** a cabinet of drawers, printed in two inks |

*The bakery and the accountants are full sites redesigned with the plugin. The other four are home pages made to show its styles.*

## Install

```
/plugin install living-world --marketplace omer-yehuda/plugins
```

Restart Claude Code, open the folder of your site and say:

```
redesign this site as a living world
/living-world:redesign
תעצב מחדש את האתר
```

## What happens

| Step | What you see |
|---|---|
| 1. Learn | It looks at every page on phone and desktop size, and finds what your site is really about |
| 2. Choose | Two or three ideas in plain words, with a recommendation. You pick |
| 3. Try | A small demo: the home scene and one page. You say what to change |
| 4. Draw | All the pictures, in the style you chose |
| 5. Move in | The site changes one part at a time and works after every step |
| 6. Check | Phone, desktop, keyboard, reduced motion, speed, and your site's own tests |

It works in the site's language, also right to left.

## Good to know

- **No two sites look alike.** It remembers your last 20 sites and refuses a look that is too close to one of them. The list stays on your computer, in `~/.claude/living-world/ledger.json`. Delete the file to start fresh.
- **Real things stay real.** Prices, texts and data are not changed. Products for sale, money and medicine should be shown with real photos.
- **You decide** when to publish, merge or install anything.
- **It is a big job.** A full redesign takes time and uses a good part of your Claude usage. Start with the demo step.

## What you need

- Node.js 22 or later
- Google Chrome or Microsoft Edge, already installed. Chromium works too
- No account, no paid service, no image generator and no packages to install

A graphics card makes drawing fast. Without one it works, but slowly.

## Troubleshooting

| You see | Do this |
|---|---|
| "No Chrome or Edge found" | Install one, or set `RENDER3D_BROWSER` to the full path of the program |
| "Node 22 or newer is needed" | Update Node.js from nodejs.org |
| "Drawn without a GPU" | The picture is fine. It only took longer |
| "Not different enough" | The idea is too close to an earlier site. Change the world or the finish |

To remove it: `/plugin uninstall living-world@omer-plugins`.

## Development

`node --test plugins/living-world/tests/*.test.js`. The drawing test runs only where a browser is found.

## Licence

MIT ([LICENSE](LICENSE)). A few maths functions in `kit/common.glsl` carry their own MIT notice: keep it with the file. The pictures you draw need no credit. Not affiliated with, sponsored or endorsed by Anthropic.
