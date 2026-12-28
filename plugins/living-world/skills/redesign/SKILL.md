---
name: redesign
description: 'Redesigns an existing website or app into an illustrated, animated world with its own rendered 3D-style art: the home page is a place and the pages are spots in it. Every site gets a different art direction. Use to redesign, restyle or refresh a site as animated, immersive, playful, illustrated or "a world", or when it looks generic, and in Hebrew: תעצב מחדש את האתר, עיצוב מונפש ומיוחד. Not for a small CSS tweak, one component, or a site with no content yet.'
---

# Living world

Turn an existing site into a place people enter. The home page is a scene, each section is a spot in it, and
the art is drawn for this site only. Everything the site already does keeps working.

Two things make the result good, and both are easy to lose:

- **The world comes from the site's subject.** A bakery is not a bakery with clouds behind it. Its shelf, its
  oven and its street are the navigation.
- **No two sites look alike.** Left alone, a model repeats its last success: blue sky, white cards, round
  frames, bouncing clay. A script keeps a record of earlier sites and refuses a direction that is too close.

`<skill>` below is the folder of this file. Everything runs on this computer with Node 22 or newer and the installed Chrome or
Edge; if either is missing, say so and see `references/art.md` for drawing without them.

## Bundled

| File | Use |
|---|---|
| `scripts/direction.mjs` | Proposes and records art directions that differ from the last twenty |
| `references/worlds.md` | How each axis becomes layout, frames, type and motion. Read it when choosing (step 2) |
| `references/art.md` | Drawing with the renderer, and the defects to look for. Read it before drawing (step 4) |
| `references/build.md` | Structure, motion, speed, accessibility and safe rollout in code. Read it before step 5 |
| `scripts/shots.mjs` | Screenshots at exact phone and desktop sizes, and a contact sheet of drawn pictures. Closes its own browser |
| `assets/render3d/` | A ray-marching renderer: small shader files in, transparent WebP out. No packages, no image service, uses the installed Chrome or Edge |

## Work in this order

### 1. Learn the site

Run it and look at every page on a phone (390x844) and a desktop (1280x760):
`node <skill>/scripts/shots.mjs --url <address> --out before`. List pages, main actions, content
types, states (empty, error, signed in), languages and text direction. Read the project's own rules
(`AGENTS.md`, `CLAUDE.md`, README). Save "before" screenshots: they are the proof that nothing was lost.

Then write down, in the site's own words: what people come to do, the ten most concrete things in its world
(objects, places, tools, creatures), and who the visitors are. These objects become the art.

If the project uses a photo or a real person as a reference for a character, get the person's (or both
parents') permission first and keep the photo out of the repository and every online service.

### 2. Choose a direction that fits and differs

```
node <skill>/scripts/direction.mjs propose --site "<name>" --tone playful|calm|premium
```

It returns three directions over nine axes: world, finish, palette, light, frame, letters, motion, travel and
guide. Treat them as raw material. Bend each one towards the subject from step 1 until it could belong to no
other site ("shelf of jars" for a pharmacy is drawers with labels, for a honey farm it is hives). Swap any
axis that hurts the visitors, write the result to a `choice.json` outside the project, and check it is still different:

```
node <skill>/scripts/direction.mjs check --choice choice.json
```

Show the user two or three directions in plain words, one short paragraph each, with your recommendation. If
they already told you to go ahead alone, choose and say which. Record the final one
(`record --site "<name>" --choice choice.json`) as soon as it is chosen, before drawing: the next site, or another one in progress, can only differ from what was recorded.

The user naming a site they admire is a wish for a feeling. Take its pace and warmth, never its drawings,
characters or layout.

### 3. Prove it with one slice

Build a separate demo: the home place, one spot opened from it, and one way back. Real content, both screen
sizes, real motion. No product code yet. (A one-page site is its own slice: build it straight in a copy.) This is where taste is corrected cheaply: one round of "smoother, more
modern" here saves redrawing thirty pictures later. Get the user's yes before continuing, unless they waived it.

### 4. Draw the art

Copy `assets/render3d/` to the project's tools folder, set the site's finish and light once in
`scenes/look.mjs`, and draw in this order: one hero object, one full backdrop, then everything else. The first
two set the bar for all the rest.

Look at every picture yourself at full size, at the size it is used, and cropped as a phone shows it
(`node <skill>/scripts/shots.mjs --sheet <folder of webp> --out sheet.png`). Two or
three rounds each is normal. Details and known defects: `references/art.md`.

### 5. Move the site in, one safe part at a time

Put the frame in first (background, title, buttons, cards), then the home place, then each page type. Reuse the
site's logic and texts and replace only the view. If a picture is missing or slow, the visitor still gets the
page: name, link and action never wait for art. `references/build.md` has the patterns.

Sweep every page, not just the showpieces. A leftover old card, icon, empty state, sign-in page or app icon is
what people notice. Remove old art and code only after a search proves nothing uses it.

### 6. Check like a visitor

- Every page and state at 390x844, 1280x760 and a phone on its side; no sideways scroll, nothing covered.
- Keyboard only, visible focus, names on every control, reduced motion, text at 200%.
- Weight: a site that already has pictures gets no heavier on the first visit. A text-only site may grow to about
  600 KB in all, with everything below the first screen loaded later. Offline still works if it did.
- Old accounts, links and saved data still work. The project's own tests pass; do not weaken one to pass.
- Nothing pretends: a mouth moves only while a voice is heard, a glow means "touch me", a ticking clock means time.
- Side by side with the earlier sites in the record: would someone say "same designer, same template"? If so,
  change the world or the finish, not the colours.

## Limits

- Original art only. Check the rights of landmarks, logos and characters before drawing them, and never draw
  what the subject must show truthfully (money, medicine, a product for sale): use real photos there. With no photos to use, draw it, label it as an
  illustration, and tell the user which photos to take.
- Something that was already broken (a form that sends nowhere) is reported to the user, not hidden behind new art.
- Keep facts, prices, legal texts and data untouched.
- Publishing, merging, paying for a service and installing packages stay the user's decision.
