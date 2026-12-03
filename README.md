# SPARC Workshop 2026 — NIT Jalandhar

Website for the SPARC sponsored 2-day workshop _Advanced Battery Technologies
for Next-Generation Energy Storage: Modelling, Design, and Thermal Management_
(December 18–19, 2026).

Built with React and Vite. The 3D cell pack in the hero is plain three.js.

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
- **Registration link** – `workshop.registrationUrl`.

## Design

The look is deliberately plain: paper, ink, hairlines and one accent colour.

| File                      | What it holds                                          |
| ------------------------- | ------------------------------------------------------ |
| `src/styles/tokens.css`   | Every colour, typeface and measure                     |
| `src/styles/fonts.css`    | The typefaces, served from `public/assets/fonts/`      |
| `src/styles/base.css`     | Reset, type, and the shared label, button and portrait |
| `src/styles/header.css`   | The top bar and its menu on small screens              |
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

## The 3D cell pack

A hexagonal pack of nineteen cylindrical cells, built from code (there are no
model files). It turns slowly; a cell warms up, its heat spreads to the cells
it touches and fades. Pointing at a cell warms it, and dragging turns the pack.

| File                           | What it holds                                |
| ------------------------------ | -------------------------------------------- |
| `src/three/layout.js`          | Cell size and the hexagonal arrangement      |
| `src/three/heat.js`            | The heat model: spreading and cooling        |
| `src/three/cellCluster.js`     | The three.js scene, lighting and interaction |
| `src/components/CellScene.jsx` | Loads the scene and provides the fallbacks   |

The heat is an illustration, not simulation or measurement data.

three.js is loaded only when the hero mounts, in its own file, so the page
itself stays small. On limited devices:

- **No WebGL** – a flat drawing of the pack is shown instead.
- **Reduced motion** – the pack is drawn once, as a still picture.
- **Off screen** – the animation pauses.

## Earlier design

The previous design (the 3D battery module with topic views) is kept on the
local git branch `backup/previous-design`.
