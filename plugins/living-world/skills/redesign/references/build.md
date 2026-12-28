# Building it into the site

## Keep the engine, change the view

- Find where each page gets its data and actions. The new view calls the same hooks, stores, routes and forms.
- Keep addresses. If the home page changes, the old one stays reachable and old links redirect.
- Put the shared frame (background, title, buttons, cards, dialogs) in one place, so a page cannot be forgotten.
- Name pictures by a rule (`art/<page>/<thing>.webp`) and find them by that rule. Adding a page then needs no list.

## Never wait for art

- Decide once per visit whether the scene can be shown. If its pictures fail or take over five seconds, show the
  plain version in the same frame, on the same step.
- Every picture has a stand-in (a simple shape or icon) on `error`. No broken-image icon, no blocked button.
- Load a place's pictures when it is entered. Preload only the next likely one. Keep them out of an offline
  bundle's first download, and store them after the first visit.
- Large pictures cost memory, not only download: 2200x1240 takes about 11 MB once decoded. Use a small copy for
  thumbnails, and decode sprite sheets one at a time.

## Motion that behaves

- Move with `transform` and `opacity`. Do not animate `clip-path`, filters or shadows over a full screen.
- State never depends on an animation, a sound or a voice ending. Clear timers when leaving. A double tap acts once.
- `prefers-reduced-motion`: same places and controls, no travel, drift, parallax or bouncing.
- Sound only after a touch, with a mute button that is remembered. Talking animation follows the real `start` and
  `end` events of the audio, never a guess of its length.

## Layout traps

- Right-to-left sites: positions in a scene are geography. Set them so a mirroring CSS tool cannot flip them (inline
  styles or a `dir="ltr"` stage), and keep the text itself right-to-left.
- Text over a picture needs its own surface. Text straight on a busy scene fails somewhere.
- One layout for wide and one for tall screens, with a test that nothing overlaps and targets are at least 44 px.
- Labels on crowded maps or shelves: show a name only where it has room; keep it for screen readers.
- Scroll the next step into view on arrival, and return to the same spot after going back.

## Small site, plain HTML

No framework is needed. One stylesheet with the direction as custom properties, one script for travel and the
guide, and the pictures. Keep it working with the script turned off: real links, real headings, real text.

## Fonts and small print

- Offline or private sites carry their own font files (checked licence, only the needed letters and weights). A font that
  is merely installed on your computer will be missing on the visitor's.
- A link with a `#part` scrolls after deferred scripts run: open the right place from the address once, on `load`, and on
  `hashchange`.

## Rollout

Small steps that each leave the site working: frame, home place, page types, leftovers, removal. Measure the first
load before starting and after every step. Tests that describe the old look change; tests that describe behaviour stay.
