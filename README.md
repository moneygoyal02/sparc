# SPARC Workshop 2026 — NIT Jalandhar

Website for the SPARC sponsored 2-day workshop _Advanced Battery Technologies
for Next-Generation Energy Storage: Modelling, Design, and Thermal Management_
(December 18–19, 2026).

Built with React and Vite. The 3D is plain three.js.

## Run

```bash
npm install
npm run dev      # local development
npm run build    # production build into dist/
npm run preview  # serve the production build
```

## Changing what the site says

All text, people, fees and links live in one file: `src/data/workshop.js`.
Edit it and the layout follows; no component needs to change.

- **Programme** – add the days to `programmeDays` (the format is shown in a
  comment there). While it is empty the site shows `programmeNotice`.
- **People** – each photo is written as `photo(file, x, y, zoom)`. `x` and `y`
  say where the face is in the picture, in percent, and `zoom` enlarges a face
  that is small in its photo. Put the image in `public/assets/images/`.
- **Topics** – each topic names the 3D picture shown beside it (`view`) and
  the line written under that picture (`picture`). The views are listed under
  [The 3D](#the-3d).
- **Registration link** – `workshop.registrationUrl`.

## Design

The look is deliberately plain: paper, ink, hairlines and one accent colour.

| File                      | What it holds                                          |
| ------------------------- | ------------------------------------------------------ |
| `src/styles/tokens.css`   | Every colour, typeface and measure                     |
| `src/styles/fonts.css`    | The typefaces, served from `public/assets/fonts/`      |
| `src/styles/base.css`     | Reset, type, and the shared label, button and portrait |
| `src/styles/header.css`   | The top bar and its menu on small screens              |
| `src/styles/scene.css`    | The frame the 3D is drawn in, and the flat drawing     |
| `src/styles/hero.css`     | The opening screen                                     |
| `src/styles/sections.css` | The section frame and each section's layout            |
| `src/styles/closing.css`  | Registration and footer, which are set on ink          |

Colours are written only in `tokens.css`. To change the accent, edit `--accent`
there, or try a ready-made alternative by adding `data-theme="cobalt"` or
`data-theme="evergreen"` to the `<html>` tag in `index.html`. The 3D pack
reads the same tokens, so it follows.

Every section uses `src/components/Section.jsx`, which draws the rule, the
numbered label and the title. To add a section, wrap its content in `Section`
and list it in `src/App.jsx` and in `links` in `src/components/Header.jsx`.

Typefaces: Instrument Serif for titles, Geist for text, Geist Mono for small
labels. All three are open fonts (SIL Open Font License).

## The 3D

three.js is used in three places. Everything is built from code; there are no
model files.

**Hero** – a hexagonal pack of nineteen cylindrical cells that turns slowly.
A cell warms up, its heat spreads to the cells it touches and fades.

- Pointing at a cell warms it.
- Clicking or tapping a cell sets off a thermal runaway through the pack.
- Dragging turns the pack.
- Scrolling down the page pulls the cells apart.

**Topics** – the same pack illustrates whichever topic is chosen, by pointing
at it, tapping it or reaching it with the keyboard. Left alone, the pictures
move through the topics by themselves. Each topic in `src/data/workshop.js`
names its view:

| View           | What the pack does                                         |
| -------------- | ---------------------------------------------------------- |
| `runaway`      | One cell overheats and the failure runs through the pack   |
| `modelling`    | Mesh lines over the cells, and a moving temperature field  |
| `cooling`      | The warm pack is cooled from the base of the cells upwards |
| `spacing`      | Packed tight it runs warm; spaced apart it stays cool      |
| `thermography` | A scan crosses the pack and maps each cell's temperature   |
| `monitoring`   | The cells are checked in turn; a faulty one is flagged     |

**Registration** – embers drift upwards behind the text.

| File                           | What it holds                                         |
| ------------------------------ | ----------------------------------------------------- |
| `src/three/layout.js`          | Cell size and the hexagonal arrangement               |
| `src/three/heat.js`            | The heat model: spreading, cooling and runaway        |
| `src/three/pack.js`            | The pack as a scene: shapes, materials, light, camera |
| `src/three/views.js`           | What the pack does in the hero and for each topic     |
| `src/three/cellCluster.js`     | Runs the pack on a canvas: frame loop and pointer     |
| `src/three/embers.js`          | The embers                                            |
| `src/components/CellScene.jsx` | Loads the pack and provides the fallbacks             |
| `src/components/Embers.jsx`    | Loads the embers                                      |

To add a view, write it in `views.js`, add it to `VIEWS` at the end of that
file, and name it in a topic.

The pictures are illustrations, not simulation or measurement data.

three.js is loaded in its own file, after the page, and the topic pictures and
the embers start only when their sections come near. On limited devices:

- **No WebGL** – flat drawings of the pack are shown instead, and the embers
  are left out.
- **Reduced motion** – each picture is drawn once, as a still, and the topics
  change only when chosen.
- **Off screen** – the animations pause.

## Earlier design

The previous design (the 3D battery module with topic views) is kept on the
local git branch `backup/previous-design`.
