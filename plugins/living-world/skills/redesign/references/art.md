# Drawing with render3d

```
node render.mjs --list
node render.mjs home/lamp --out ../../public/art      # writes home/lamp.webp
```

One render at a time on a laptop (at most two). A still takes about a second, a backdrop several. Without a graphics
card it still works, only much slower: draw at `--scale 0.5` until the picture is right. If Chrome or Edge is installed in an
unusual place, set `RENDER3D_BROWSER` to its path. If the project
has no Node or no Chrome or Edge, draw the same shapes as SVG with the finish rules in `worlds.md`; the rest of
this skill still applies.

## A picture

`scenes/<group>/assets.mjs` lists the pictures and `scenes/<group>/<name>.glsl` draws one. Copy
`scenes/example/` and change it. `build` adds shapes with `U(r, distance, material)`; `paint` gives colour and shine
for each material. Shapes in `kit/common.glsl`: `sph`, `ell`, `box`, `cyl`, `cap`, `cone`, `tor`, `bez` (a curve),
and `smin` / `smax` to melt shapes together. `scenes/look.mjs` holds the finish and the sun for the whole site.

What makes it look modern: few big shapes, generous rounding, parts that melt with `smin` where they meet, and one
clear outline. What makes it look crude: many small parts, sharp joins, thin legs, equal sizes.

Colours come out lighter and stronger than written. Render `example/swatch` first with the site's five colours, compare
it with the palette and correct them once, instead of in every picture.

Cropped or tiny in its frame? In `object(file, zoom, { tgt: [x, y, z] })` a smaller zoom is a closer camera, and
`tgt` is the point in the middle. Things about 1.2 units wide fit at 0.15 to 0.18; wide or tall ones need 0.2 to 0.28.
Leave about 8% air on every side.

Two-ink print (`LOOK 4`) chooses the ink by how colourful a material is, not by its hue: greyish and dark materials
print in `INK_A`, colourful ones in `INK_B`. Set the inks and `PAPER` in `look.mjs`, for example
`defines: ['LOOK 4', 'INK_A vec3(.05,.25,.18)', 'INK_B vec3(.75,.20,.15)', 'PAPER vec3(.98,.95,.88)']`.

## A wide backdrop

`scenery()`, `sun()` and `cloud()` in `kit/land.mjs` compose a 2200x1240 picture, modelled in its own pixels
(`kit/land-head.glsl` explains `loc`, `slope`, `crown`):

```js
import { cloud, scenery, sun } from '../../kit/land.mjs';
export default {
  street: { size: [2200, 1240], tile: 256, layers: [
    { gradient: [[0, '#e9a26b'], [0.6, '#f8e3c4']] }, sun(520, 300), cloud(1300, 180, 320), scenery('street'),
  ] },
};
```

The sky gradient, sun and clouds are choices, not defaults: an indoor world has a wall and a lamp instead, and often
needs no wide backdrop at all: CSS draws the wall, the renderer draws the things. Far shapes fade into `HAZE` behind
`z=-9`; if hills vanish, bring them closer or set `HAZE` to a colour of the palette. A `slope` goes on to the horizon,
so clip it with `max(slope(...), -p.z-6.)`. Keep the
hero in the middle half and readable in the middle quarter, because a phone shows only that. Leave the bottom
40% calm for people, objects and buttons.

## Animated figures

An asset with `frames` (a list such as `{ P: [a,b,c,d], Q: [...] }`, which the shader reads as `uP`, `uQ`, `uR`; a
wrong key gives identical frames without an error), `cols` and `half: true` becomes a film strip. Twelve to
twenty-four frames per action at 9 to 14 per second is plenty. Keep the feet, scale and light identical in every
strip. In a loop only what is meant to move may move: a mouth that changes while resting looks like silent talking.

## Look for these

| Defect | Cause and cure |
|---|---|
| Checkerboard in grass, sand or leaves | Products of sines or raw noise. Use `softNoise` with two close colours |
| Dark blobs apart from their object | Cast shadows in a backdrop. `land-head.glsl` turns them off; keep it so |
| Empty picture | `pow` of a negative number gave NaN. Clamp first |
| Stern or odd face | Eyes too small, brows too low, mouth too thin. Big eyes, light catches, soft brows |
| Hero cut on a phone | Too wide or off centre. Narrow the view or set the crop point |
| Soft or washed edges | Drawn smaller than shown. Render at twice the shown size |
| Pasted-on look | Different sun, scale or finish from its neighbours |

Make one sheet with every picture side by side and compare. Redo the weakest three.

## Several artists at once

Agree the finish, the sun and the first two pictures before splitting work. One folder each, shared shapes in new
files under `kit/`. Give each helper the sheet of approved pictures, not a description of the style.
