/**
 * The views of the pack. Each one is a small routine that, frame by frame,
 * puts heat into the cells and moves the pose (see pack.js).
 *
 * `hero` is the opening screen; the others illustrate the workshop topics.
 * All of them are illustrations, not simulation or measurement data.
 */

import { MathUtils } from 'three'
import { HEATING } from './heat.js'
import { CELL } from './layout.js'

const { smoothstep } = MathUtils
const TURN = Math.PI * 2

/** The pose a view settles into unless it says otherwise. */
const REST = { spread: 0, lift: 0, mesh: 0, elevation: 33 }

const randomCell = (cells) => Math.floor(Math.random() * cells.length)
const middleCell = (cells) => cells.findIndex((cell) => cell.ring === 0)

/** Distance between two cells, counted in cells. */
function cellsApart(first, second) {
    return Math.hypot(first.x - second.x, first.z - second.z) / CELL.pitch
}

// ── Hero ────────────────────────────────────────────────────────────────────

const PULSE_LENGTH = 3.4 // seconds
const PULSE_HELD = 0.3 // part of a pulse already played when the page opens

/** How strongly a pulse heats over its life: a quick rise, then a slow fall. */
function pulseStrength(progress) {
    const rise = Math.min(1, progress / 0.12)
    const fall = 1 - smoothstep(progress, 0.4, 1)
    return rise * fall
}

/**
 * Now and then a cell warms and its heat spreads to its neighbours. Pointing
 * at a cell warms it; pressing one sets off a runaway through the pack.
 */
function hero({ cells, heatField, runaway }) {
    // The page opens part-way through a pulse in the middle cell, so the
    // first thing seen is a warm pack rather than a cold one.
    const middle = middleCell(cells)
    let pulse = { cell: middle, age: PULSE_HELD * PULSE_LENGTH }
    let untilNextPulse = PULSE_LENGTH * (1 - PULSE_HELD)
    for (let warmed = 0; warmed < pulse.age; warmed += 0.04) {
        heatField.warm(middle, HEATING * 0.04)
        heatField.step(0.04)
    }

    return {
        rest: REST,
        turnSpeed: 0.11,
        spreadsHeat: true,
        pointerWarms: true,

        update(seconds, pointedCell) {
            runaway.update(seconds)
            if (runaway.active) return

            if (pointedCell >= 0) {
                heatField.warm(pointedCell, HEATING * seconds)
            } else {
                untilNextPulse -= seconds
                if (untilNextPulse <= 0) {
                    pulse = { cell: randomCell(cells), age: 0 }
                    // The next cell starts to warm as this one finishes fading.
                    untilNextPulse = PULSE_LENGTH * 0.85 + Math.random()
                }
            }
            if (pulse.age < PULSE_LENGTH) {
                const strength = pulseStrength(pulse.age / PULSE_LENGTH)
                heatField.warm(pulse.cell, HEATING * strength * seconds)
                pulse.age += seconds
            }
        },

        press(cell) {
            runaway.start(cell)
        }
    }
}

// ── 01 Fundamentals & heat generation ───────────────────────────────────────

/** One cell overheats and the failure runs through the pack, again and again. */
function thermalRunaway({ cells, runaway }) {
    let pause = 0.5

    return {
        rest: REST,
        turnSpeed: 0.16,
        spreadsHeat: true,

        update(seconds) {
            runaway.update(seconds)
            if (runaway.active) return

            pause -= seconds
            if (pause <= 0) {
                runaway.start(randomCell(cells))
                pause = 1.3
            }
        },

        press(cell) {
            runaway.start(cell)
        }
    }
}

// ── 02 Multi-physics modelling ──────────────────────────────────────────────

/** The pack as a meshed model, with a temperature field moving across it. */
function modelling({ cells, heatField, reach }) {
    let clock = 0

    return {
        rest: { ...REST, mesh: 1 },
        turnSpeed: 0.14,
        spreadsHeat: false,

        update(seconds) {
            clock += seconds
            const direction = clock * 0.55
            const alongX = Math.cos(direction)
            const alongZ = Math.sin(direction)

            cells.forEach((cell, index) => {
                // −1 on the cool side of the pack … +1 on the hot side
                const across = (cell.x * alongX + cell.z * alongZ) / reach
                const level = MathUtils.clamp(across * 0.6 + 0.5, 0, 1)
                const temperature = 0.06 + 0.66 * Math.pow(level, 1.3)
                heatField.pull(index, temperature, 5 * seconds)
            })
        }
    }
}

// ── 03 Thermal management systems ───────────────────────────────────────────

/** The pack runs hot until a cold plate under it draws the heat out. */
function cooling({ cells, heatField, pose }) {
    const WARM_UP = 1.6
    const COOLED_BY = 5
    const RESTART = 7.2
    let clock = 0

    return {
        rest: REST,
        turnSpeed: 0.14,
        spreadsHeat: false,

        update(seconds) {
            clock = (clock + seconds) % RESTART

            // Hottest in the middle, where the cells shield each other.
            const running = clock < COOLED_BY + 0.2
            cells.forEach((cell, index) => {
                const temperature = running ? 0.64 - 0.13 * cell.ring : 0
                heatField.pull(
                    index,
                    temperature,
                    (running ? 2.2 : 4) * seconds
                )
            })

            // The cooled level climbs from the base of the cells to the top,
            // and is let go once the pack is cold all through.
            const climbed = smoothstep(clock, WARM_UP, COOLED_BY)
            const coldThrough = clock > COOLED_BY + 1.2
            pose.cooled = coldThrough ? -0.3 : -0.3 + 1.6 * climbed
        }
    }
}

// ── 04 Packaging & design optimization ──────────────────────────────────────

/** Packed tight the middle runs warm; spaced apart, the pack stays cool. */
function spacing({ cells, heatField, pose }) {
    let clock = 0

    return {
        rest: REST,
        turnSpeed: 0.16,
        spreadsHeat: false,

        update(seconds) {
            clock += seconds
            const apart = 0.5 - 0.5 * Math.cos((clock * TURN) / 6.5)
            pose.spread = apart

            const trapped = 1 - smoothstep(apart, 0.1, 0.75)
            cells.forEach((cell, index) => {
                const temperature = trapped * (0.62 - 0.2 * cell.ring)
                heatField.pull(index, temperature, 3 * seconds)
            })
        }
    }
}

// ── 05 Experimental characterization & validation ───────────────────────────

/** A scan passes over the pack and leaves each cell's temperature behind it. */
function thermography({ cells, heatField, pose, reach }) {
    const SWEEP = 3
    const HOLD = 1.8
    const CLEAR = 1
    const edge = reach + 0.6
    let clock = 0
    let hotSpot = cells[randomCell(cells)]

    return {
        rest: { ...REST, elevation: 50 },
        turnSpeed: 0.06,
        spreadsHeat: false,

        update(seconds) {
            clock += seconds
            if (clock > SWEEP + HOLD + CLEAR) {
                clock = 0
                hotSpot = cells[randomCell(cells)]
            }

            // The sheet crosses from one side to the other, and is seen only
            // while it is over the pack.
            pose.scan = -edge + 2 * edge * Math.min(1, clock / SWEEP)
            pose.scanShown =
                1 - smoothstep(Math.abs(pose.scan), reach - 0.9, reach)

            const showing = clock < SWEEP + HOLD
            cells.forEach((cell, index) => {
                const distance = cellsApart(cell, hotSpot)
                // Hottest at one cell, falling away over two or three cells.
                const measured = 0.06 + 0.62 * Math.exp(-0.6 * distance)
                const scanned = showing && cell.x < pose.scan
                heatField.pull(
                    index,
                    scanned ? measured : 0,
                    (scanned ? 9 : 3) * seconds
                )
            })
        }
    }
}

// ── 06 Smart monitoring & emerging trends ───────────────────────────────────

/** Each cell is checked in turn; the one with a fault is flagged. */
function monitoring({ cells, heatField, hop }) {
    const BETWEEN_CHECKS = 0.17 // seconds
    const FLAGGED_FOR = 2.6 // seconds

    // Round the pack, ring by ring from the middle.
    const bearing = (cell) => Math.atan2(cell.z, cell.x)
    const round = cells
        .map((cell, index) => index)
        .sort(
            (first, second) =>
                cells[first].ring - cells[second].ring ||
                bearing(cells[first]) - bearing(cells[second])
        )

    let clock = 0
    let checking = -1
    let faulty = randomCell(cells)
    let flagged = 0

    return {
        rest: REST,
        turnSpeed: 0.12,
        spreadsHeat: false,

        update(seconds) {
            clock += seconds
            while (clock >= BETWEEN_CHECKS) {
                clock -= BETWEEN_CHECKS
                checking = (checking + 1) % round.length
                const cell = round[checking]
                hop[cell] = 1
                if (cell === faulty) flagged = FLAGGED_FOR
            }

            // Once a flag has run its time, the fault moves to another cell.
            const wasFlagged = flagged > 0
            flagged -= seconds
            if (wasFlagged && flagged <= 0) faulty = randomCell(cells)

            cells.forEach((cell, index) => {
                hop[index] = Math.max(0, hop[index] - 3.2 * seconds)
                const fault = index === faulty && flagged > 0
                heatField.pull(
                    index,
                    fault ? 0.85 : hop[index] * 0.3,
                    11 * seconds
                )
            })
        }
    }
}

const VIEWS = {
    hero,
    runaway: thermalRunaway,
    modelling,
    cooling,
    spacing,
    thermography,
    monitoring
}

/** Starts the named view on the given pack. */
export function createView(name, pack) {
    const start = VIEWS[name] ?? VIEWS.hero
    return start(pack)
}
