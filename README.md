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
npm test         # checks the thermal model (needs Node 21 or newer)
```

## Changing what the site says

All text, people, fees and links live in one file: `src/data/workshop.js`.
Edit it and the layout follows; no component needs to change.

- **Programme** – edit `programmeDays` in time order, keeping each day's `id`
  stable for links. Mark breaks and meals with `isBreak: true`. If the list is
  empty, the site shows `programmeNotice` instead of the schedule.
- **People** – each photo is written as `photo(file, x, y, zoom)`. `x` and `y`
  say where the face is in the picture, in percent, and `zoom` enlarges a face
  that is small in its photo. Put the image in `public/assets/images/`.
- **Topics** – each topic names the 3D picture shown beside it (`view`) and
  the line written under that picture (`picture`). The views are listed under
  [The 3D](#the-3d).
- **Thermal lab** – the words around it are in `lab`. Its numbers are not
  here: they belong to the model. See [The thermal lab](#the-thermal-lab).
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
| `src/styles/lab.css`      | The thermal lab, which is set on ink too               |

Colours are written only in `tokens.css`. To change the accent, edit `--accent`
there, or try a ready-made alternative by adding `data-theme="cobalt"` or
`data-theme="evergreen"` to the `<html>` tag in `index.html`. The 3D pack
reads the same tokens, so it follows.

Every section uses `src/components/Section.jsx`, which draws the rule, the
numbered label and the title. To add a section, wrap its content in `Section`
and list it in `src/App.jsx` and in `links` in `src/components/Header.jsx`.

Typefaces: Instrument Serif for titles, Geist for text, Geist Mono for small
labels. All three are open fonts (SIL Open Font License).

Text on the page cannot be selected, and so cannot be copied, apart from the
contact details in the footer. `user-select: none` on `body` in
`src/styles/base.css` does this; `.footer-column` in `src/styles/closing.css`
is the exception.

## The 3D

three.js is used in four places: the three below, and
[the thermal lab](#the-thermal-lab). Everything is built from code; there are
no model files.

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

These three are illustrations, not simulation or measurement data. The
thermal lab is the part of the site that is calculated.

three.js is loaded in its own file, after the page, and the topic pictures,
the lab and the embers start only when their sections come near. On limited
devices:

- **No WebGL** – flat drawings of the pack are shown instead, and the embers
  are left out. The lab's flat drawing still shows every temperature, and a
  cell in it can still be clicked.
- **Reduced motion** – each picture is drawn once, as a still, and the topics
  change only when chosen. The lab waits, paused, until it is run; its pack
  does not turn, and there are no sparks or streams of air.
- **Off screen** – the animations pause, and so does the lab's clock.

## The thermal lab

Section 03 is a model of the nineteen-cell pack that the visitor runs. They
set the load, the cooling and the spacing of the cells, start a fault in a
cell, and see whether the pack contains it or is lost to it. Three ready-made
experiments show a healthy pack, a fault that is contained and a fault that
takes the whole pack.

### The model

Every cell has one temperature, and each cell's heat balance is

```text
m·c · dT/dt = I²R + q(T) + Σ [ G·(Tn − T) + σ·ε·A·F·(Tn⁴ − T⁴) ] − (h·A′ + Gp)·(T − T∞)
```

| Term            | What it stands for                                                                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `m·c`           | The heat capacity of a 21700 cell: 68 g at 1000 J/(kg·K)                                                                                                                  |
| `I²R`           | The heat of the current. A cell holds 5 A·h and has 30 mΩ, so it makes 0.75 W at 1 C and 3 W at 2 C                                                                       |
| `q(T)`          | The heat of a cell's own decomposition: one Arrhenius reaction through 0.02 K/min at 90 °C and 1 K/s at 200 °C. A cell keeps 40 kJ of it, which takes it to about 800 °C  |
| `G·(Tn − T)`    | Conduction through the air between two neighbours, from the shape factor of two parallel cylinders                                                                        |
| `σ·ε·A·F·(…)`   | Radiation between two neighbours, from the view factor of two parallel cylinders, with an emissivity of 0.8                                                               |
| `h·A′·(T − T∞)` | What the air at 25 °C takes: 10 W/(m²·K) when still, 50 with a fan. `A′` is the surface the air reaches: of the side that faces a neighbour, the share gap / (gap + 4 mm) |
| `Gp·(T − T∞)`   | What a cold plate at 25 °C takes: 0.2 W/K from every cell                                                                                                                 |

A fault is an internal short circuit that turns 150 W to heat inside one cell.
The battery management system, while switched on, stops the current when any
cell reaches 60 °C.

Time is stepped explicitly, a quarter of a second at a time at most. Heat
takes most of a minute to pass between two cells even at 800 °C, and a cell
in runaway heats by no more than 40 K/s, so steps that short follow both.

### What it leaves out

- **Temperature differences inside a cell.** A cell is one number.
- **Vented gas and flame.** In a real pack these often carry a failure from
  one cell to the next, so a real pack is less forgiving than this one.
- **The electrical circuit.** Every cell carries the same current, and the
  state of charge is not followed.
- **The air warming up** as it passes between the cells.

The constants are typical, rounded values and not measurements of any one
cell. It is a model to learn from, not to design with, and the page says so
under "How the model works".

### How it is shown

- **Time** runs as a time-lapse, 120 times faster than the clock. It slows
  down, to no less than 15 times, whenever a cell would otherwise change by
  more than 100 K in a second on screen.
- **Colour** follows one logarithmic scale from 25 °C to 800 °C, so that a
  pack a few degrees warm and a cell on fire can both be read from it.
- **The chart** follows the hottest and the coolest cell; the band between
  them is the spread across the pack.
- **The sentence** above the figures says what the pack is doing, and a
  screen reader is told when that changes in kind.

### Checking it

`npm test` runs the model without the page. It checks the formulas against
values worked by hand, one cell against its exact steady state, the pack for
conservation of energy and for symmetry, the battery management system, and
the two experiments with a fault: that it stays in one cell when the pack is
cooled, and takes all nineteen when the pack is already hot.

| File                            | What it holds                                              |
| ------------------------------- | ---------------------------------------------------------- |
| `src/lab/model.js`              | The model, and every number in it                          |
| `src/lab/model.test.js`         | Its tests                                                  |
| `src/lab/colours.js`            | The temperature scale, shared by the pack and the legend   |
| `src/lab/chart.js`              | The chart                                                  |
| `src/three/labScene.js`         | The pack in 3D: glow, sparks, air, the cold plate          |
| `src/components/ThermalLab.jsx` | Runs the model, and holds the controls and the experiments |
| `src/components/PackMap.jsx`    | The flat drawing shown where WebGL is missing              |

To change a number, edit it in `src/lab/model.js`: the page, including the
list under "How the model works", reads its figures from there. Run
`npm test` afterwards. A test that then fails is telling you that one of the
experiments no longer ends the way its name says. The experiments are
`SCENARIOS` at the top of `src/components/ThermalLab.jsx`.

## Earlier design

The previous design (the 3D battery module with topic views) is kept on the
local git branch `backup/previous-design`.
