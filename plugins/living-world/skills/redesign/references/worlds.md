# From nine axes to a design

Use the axes to decide, then write a one-page direction note: the sentence that describes the place, five colours
with their jobs, the finish, the frame, the two typefaces, three motion rules and what the guide does.

## World: how the home page is a place

| World | Home page | Moving around | Good for |
|---|---|---|---|
| winding trail | stops along a path | scroll the path, next stop glows | courses, steps, progress |
| cutaway building | rooms side by side and stacked | tap a room, the wall slides | teams, services, clinics |
| floating islands | islands at different heights | pan or scroll in depth | unrelated sections |
| tabletop from above | things laid out on a table | lift an object to open it | food, crafts, portfolios |
| train line | carriages or stations on one line | sideways, always clear where you are | timelines, processes |
| growing garden | beds and plants that grow with use | plants open | habits, communities, saving |
| deep sea descent | depth is the scroll | the light and creatures change | stories, research |
| theatre stage | one scene changes its set | curtain and set changes | events, product stories |
| shelf of jars and boxes | rows of labelled containers | take one down, it opens | shops, archives, recipes |
| pop-up book | spreads that rise from the page | turn the page | education, brand stories |
| night sky map | points joined into figures | zoom to a figure | knowledge, networks |
| harbour town | boats, sheds, a pier | move along the quay | logistics, local business |
| workshop conveyor | things being made | follow the item | factories, software pipelines |
| mountain climb | camps going up | climb, the view widens | training, goals |
| market street | stalls with awnings | walk along the stalls | directories, many sellers |

Many pages need a world that takes many items without shrinking them (trail, shelf, street). Few pages can afford
one large scene (building, stage, table).

## Finish: `LOOK` in the renderer

0 soft clay, 1 comic, 2 cut paper, 3 felt, 4 two-ink print, 5 glazed china, 6 night glow. The finish must reach
the interface too, or the art looks pasted on:

- clay: thick rounded buttons with a solid lower edge
- comic: dark outlines, flat colour, slanted panels
- cut paper: layered edges with small hard shadows, no gradients
- felt: stitched borders, soft wide corners, muted colour
- two-ink print: two colours and paper, dots for tone, everything slightly off register
- china: white space, thin coloured lines, one bright highlight
- night glow: dark ground, light only from things that matter; check text contrast first

## Palette, light, frame, letters

- Build five colours from the name: ground, surface, ink, main action, accent. Ink on surface needs 4.5:1. Take
  one colour from a real object of the subject, so it is not a stock palette.
- The light in the pictures and the shadows in the interface come from the same side.
- The frame is how pictures and cards end. Use one frame family and draw it in CSS (`mask`, `clip-path`, borders).
- Choose typefaces that contain every language the site uses, and check their licence. One face with character for
  titles, one calm face for reading.

## Motion and travel

- Motion has a material: paper flutters and stops, felt settles slowly, machines click to a stop, china barely
  moves. Pick two durations and two curves and keep them.
- Travel is the one big move between places, 300 to 600 ms, never blocking a tap. Going back plays it in reverse
  and returns to the same spot.
- Still pictures moved with CSS are enough for almost everything. Keep sprite sheets for the guide.

## Guide

Someone or something shows what to do next. Pick from the subject, and give it three states: resting, pointing,
pleased. It faces the visitor, turned slightly to the middle of the screen. "No guide" is a real choice for calm and
premium sites: let light or an open door point the way.
