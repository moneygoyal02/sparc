/**
 * A thermal model of the cell pack, simple enough to run live in a browser:
 * every cell has one temperature, and each one's heat balance is
 *
 *     m·c · dT/dt = I²R + q(T) + Σ [ G·(Tn − T) + σ·ε·A·F·(Tn⁴ − T⁴) ] − (h·A' + Gp)·(T − T∞)
 *
 * I²R is the heat a cell makes while it carries current; q(T) is the heat
 * of its own decomposition, which matters only when it is far too hot; the
 * sum runs over its neighbours and moves heat across the gap by conduction
 * through the air and by radiation; the last term is what the air, and a
 * cold plate if there is one, take away.
 *
 * What it leaves out is listed in the README: gradients inside a cell,
 * vented gas and flame, and the electrical circuit. It is a teaching model,
 * not a design tool.
 *
 * Nothing here touches the page, so it can be tested with `npm test`.
 */

/** Stefan–Boltzmann constant, W/(m² K⁴) */
const STEFAN_BOLTZMANN = 5.670374419e-8
/** 0 °C in kelvin */
const ZERO_CELSIUS = 273.15

/** A 21700-format lithium-ion cell. Typical values, rounded. */
export const CELL_SPEC = Object.freeze({
    /** kg */
    mass: 0.068,
    /** J/(kg K) */
    specificHeat: 1000,
    /** m */
    diameter: 0.021,
    /** m */
    length: 0.07,
    /** A h */
    capacity: 5,
    /** Ω, for the heat made by current */
    resistance: 0.03,
    /** of the wrapped surface, for radiation */
    emissivity: 0.8
})

export const SURROUNDINGS = Object.freeze({
    /** °C, of the air and of the coolant */
    temperature: 25,
    /** W/(m K), of the air between the cells */
    airConductivity: 0.03
})

/**
 * The ways of cooling the pack. `coefficient` is the convection coefficient
 * to the air in W/(m² K); `plate` is what a cold plate takes from each cell,
 * in W/K.
 */
export const COOLING = Object.freeze({
    air: Object.freeze({ name: 'Still air', coefficient: 10, plate: 0 }),
    fan: Object.freeze({ name: 'Fan', coefficient: 50, plate: 0 }),
    plate: Object.freeze({ name: 'Cold plate', coefficient: 10, plate: 0.2 })
})

/**
 * Air reaches the part of a cell's side that faces a neighbour only through
 * the gap between them: in proportion gap / (gap + this length, in metres).
 */
const AIR_REACH = 0.004

/**
 * A cell that is too hot heats itself. One Arrhenius reaction stands for all
 * of its chemistry, fitted to two milestones of accelerating-rate
 * calorimetry: self-heating becomes measurable (0.02 K/min) near 90 °C and
 * runs away (1 K/s) near 200 °C.
 */
export const REACTION = Object.freeze({
    slow: Object.freeze({ temperature: 90, rate: 0.02 / 60 }),
    fast: Object.freeze({ temperature: 200, rate: 1 }),
    /**
     * J the body of a failing cell keeps; the rest leaves with the vented
     * gas. It is what lifts an insulated cell from 200 °C to about 800 °C.
     */
    energy: 40e3,
    /** K/s, so the main event lasts some seconds, as it does */
    fastestRate: 40
})

/** An internal short circuit turns this much of a cell's charge to heat, W. */
export const FAULT = Object.freeze({ power: 150 })

/** Temperatures that matter, °C */
export const LIMITS = Object.freeze({
    /** above this a battery management system stops the current */
    operating: 60,
    /** about where a cell begins to heat itself */
    selfHeating: REACTION.slow.temperature,
    /** about where that becomes a runaway */
    runaway: REACTION.fast.temperature
})

/** K, the cell-to-cell difference a pack is usually designed to stay under */
export const WANTED_SPREAD = 5

/** J/K */
export const HEAT_CAPACITY = CELL_SPEC.mass * CELL_SPEC.specificHeat
/** m² */
const SIDE_AREA = Math.PI * CELL_SPEC.diameter * CELL_SPEC.length
/** m² */
const END_AREA = (Math.PI * CELL_SPEC.diameter ** 2) / 4

const kelvin = (celsius) => celsius + ZERO_CELSIUS

// The Arrhenius rate A·exp(−B/T) through the two milestones.
const ACTIVATION =
    Math.log(REACTION.fast.rate / REACTION.slow.rate) /
    (1 / kelvin(REACTION.slow.temperature) -
        1 / kelvin(REACTION.fast.temperature))
const PREFACTOR =
    REACTION.fast.rate *
    Math.exp(ACTIVATION / kelvin(REACTION.fast.temperature))

/** How fast a cell at this temperature (°C) heats itself, in K/s. */
export function selfHeatingRate(temperature) {
    return Math.min(
        PREFACTOR * Math.exp(-ACTIVATION / kelvin(temperature)),
        REACTION.fastestRate
    )
}

/**
 * Conduction through the air between two neighbouring cells, in W/K: the
 * shape factor for two parallel cylinders. `gap` is in metres.
 */
export function gapConductance(gap) {
    const pitchOverDiameter = (CELL_SPEC.diameter + gap) / CELL_SPEC.diameter
    const shapeFactor =
        (2 * Math.PI) / Math.acosh(2 * pitchOverDiameter ** 2 - 1)
    return SURROUNDINGS.airConductivity * shapeFactor * CELL_SPEC.length
}

/**
 * The share of one cell's radiation that lands on a neighbour: the view
 * factor between two long parallel cylinders. `gap` is in metres.
 */
export function viewFactor(gap) {
    const spacing = 1 + gap / CELL_SPEC.diameter
    return (
        (Math.sqrt(spacing ** 2 - 1) + Math.asin(1 / spacing) - spacing) /
        Math.PI
    )
}

/** The heat one cell makes at this load (in C), in W. */
export function heatMade(load) {
    return (load * CELL_SPEC.capacity) ** 2 * CELL_SPEC.resistance
}

const DEFAULT_SETTINGS = Object.freeze({
    /** Discharge rate in C: 1 C empties the cell in an hour */
    load: 1,
    /** One of the keys of COOLING */
    cooling: 'air',
    /** Gap between neighbouring cells, in millimetres */
    gap: 2,
    /** Whether a battery management system stops the current when too hot */
    bms: true
})

/** The longest time step, in seconds, that `advance` takes. */
const TIME_STEP = 0.25

/**
 * A pack of the given cells. Each cell is an object with `neighbours`, the
 * list of the cells it stands next to (as in src/three/layout.js).
 */
export function createPackModel(cells, initialSettings = {}) {
    const count = cells.length
    const settings = { ...DEFAULT_SETTINGS, ...initialSettings }

    let temperature = new Float64Array(count)
    let next = new Float64Array(count)
    const fourthPower = new Float64Array(count)
    /** J of reaction heat each cell still holds */
    const energy = new Float64Array(count)
    const shorted = new Uint8Array(count)
    /** The hottest each cell has been, °C */
    const peak = new Float64Array(count)
    /** W/K from each cell to the air */
    const toAir = new Float64Array(count)

    let acrossGap = 0
    let radiated = 0
    let toPlate = 0

    let time = 0
    let tripped = false
    // What happened in the latest step, for the read-outs
    let heatIn = 0
    let heatOut = 0
    let fastestChange = 0
    // Running totals, for checking that energy is conserved
    let energyIn = 0
    let energyOut = 0

    function configure() {
        const cooling = COOLING[settings.cooling]
        const gap = settings.gap / 1000
        acrossGap = gapConductance(gap)
        radiated =
            STEFAN_BOLTZMANN *
            CELL_SPEC.emissivity *
            SIDE_AREA *
            viewFactor(gap)
        toPlate = cooling.plate

        const reach = gap / (gap + AIR_REACH)
        cells.forEach((cell, index) => {
            // Six neighbours would hide the whole side of a cell.
            const facing = Math.min(1, cell.neighbours.length / 6)
            const open = 1 - facing + facing * reach
            toAir[index] =
                cooling.coefficient * (SIDE_AREA * open + 2 * END_AREA)
        })
    }

    function reset() {
        temperature.fill(SURROUNDINGS.temperature)
        peak.fill(SURROUNDINGS.temperature)
        energy.fill(REACTION.energy)
        shorted.fill(0)
        time = 0
        tripped = false
        heatIn = 0
        heatOut = 0
        fastestChange = 0
        energyIn = 0
        energyOut = 0
    }

    function step(seconds) {
        const ambient = SURROUNDINGS.temperature
        const joule = tripped ? 0 : heatMade(settings.load)

        for (let index = 0; index < count; index++) {
            fourthPower[index] = kelvin(temperature[index]) ** 4
        }

        heatIn = 0
        heatOut = 0
        fastestChange = 0

        for (let index = 0; index < count; index++) {
            const own = temperature[index]
            let made = 0

            // A cell that has burnt out carries no current and has no
            // reaction left in it.
            if (energy[index] > 0) {
                const reaction = Math.min(
                    HEAT_CAPACITY * selfHeatingRate(own),
                    energy[index] / seconds
                )
                energy[index] = Math.max(0, energy[index] - reaction * seconds)
                made = joule + reaction
                if (shorted[index]) made += FAULT.power
            }

            let exchanged = 0
            for (const neighbour of cells[index].neighbours) {
                exchanged +=
                    acrossGap * (temperature[neighbour] - own) +
                    radiated * (fourthPower[neighbour] - fourthPower[index])
            }

            const removed = (toAir[index] + toPlate) * (own - ambient)
            const change = (made + exchanged - removed) / HEAT_CAPACITY

            next[index] = own + change * seconds
            if (next[index] > peak[index]) peak[index] = next[index]
            if (Math.abs(change) > fastestChange) {
                fastestChange = Math.abs(change)
            }
            heatIn += made
            heatOut += removed
        }

        const previous = temperature
        temperature = next
        next = previous
        time += seconds
        energyIn += heatIn * seconds
        energyOut += heatOut * seconds

        if (settings.bms && !tripped) {
            for (let index = 0; index < count; index++) {
                if (temperature[index] >= LIMITS.operating) {
                    tripped = true
                    break
                }
            }
        }
    }

    configure()
    reset()

    return {
        cells,
        settings,

        /** Temperature of each cell, °C. Read it afresh after every step. */
        get temperature() {
            return temperature
        },
        /** The hottest each cell has been, °C */
        peak,
        /** Seconds since the last reset */
        get time() {
            return time
        },
        /** Whether the battery management system has stopped the current */
        get tripped() {
            return tripped
        },
        /** Heat made and heat removed during the latest step, W */
        get heatIn() {
            return heatIn
        },
        get heatOut() {
            return heatOut
        },
        /** The fastest any cell is changing temperature, K/s */
        get fastestChange() {
            return fastestChange
        },
        /** All the heat put in and taken out since the last reset, J */
        get energyIn() {
            return energyIn
        },
        get energyOut() {
            return energyOut
        },

        /** Whether this cell has burnt out. */
        isLost(index) {
            return energy[index] <= 0
        },
        /** Whether this cell is in runaway right now. */
        isBurning(index) {
            return (
                energy[index] > 0 &&
                energy[index] < REACTION.energy * 0.98 &&
                temperature[index] >= LIMITS.runaway
            )
        },
        /** How much of its reaction heat this cell has released, 0 to 1 */
        burnt(index) {
            return 1 - energy[index] / REACTION.energy
        },
        hasFault(index) {
            return shorted[index] === 1
        },
        get lostCount() {
            let lost = 0
            for (let index = 0; index < count; index++) {
                if (energy[index] <= 0) lost++
            }
            return lost
        },

        /** Changes settings. A tripped battery management system is re-armed. */
        set(changes) {
            Object.assign(settings, changes)
            tripped = false
            configure()
        },

        /** Back to a cold, whole pack; the settings stay. */
        reset,

        /** Starts an internal short circuit in a cell. */
        startFault(index) {
            if (energy[index] > 0) shorted[index] = 1
        },

        /** One explicit step of the given length, in seconds. */
        step,

        /** Moves the model on by this many seconds. */
        advance(seconds) {
            let left = seconds
            while (left > 1e-9) {
                const taken = Math.min(TIME_STEP, left)
                step(taken)
                left -= taken
            }
        },

        /**
         * Runs on until the temperatures have stopped changing, or a cell
         * begins to run away, or the given time has passed.
         */
        settle(hours = 8) {
            const until = time + hours * 3600
            while (time < until) {
                step(1)
                if (fastestChange < 2e-5 || fastestChange > 0.5) break
            }
        }
    }
}
