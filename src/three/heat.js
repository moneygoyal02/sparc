/**
 * A small model of heat in the pack: every cell has a temperature between
 * 0 (ambient) and 1 (hot). Heat flows between cells that touch and every
 * cell cools back towards ambient.
 */

/** How quickly heat moves between touching cells, per second */
const SPREAD = 1
/** How quickly a cell cools to ambient, per second */
const COOLING = 1.1
/** Longest step the simple integration below stays stable for, in seconds */
const MAX_STEP = 0.05

/** Heat per second that holds a cell hot against its losses */
export const HEATING = 7

export function createHeatField(cells) {
    let heat = new Float32Array(cells.length)
    let next = new Float32Array(cells.length)

    return {
        /** Current temperature of every cell */
        get values() {
            return heat
        },

        /** Add heat to one cell. */
        warm(index, amount) {
            heat[index] = Math.min(1, heat[index] + amount)
        },

        /** Move one cell part of the way (0 to 1) towards a temperature. */
        pull(index, target, share) {
            heat[index] += (target - heat[index]) * Math.min(1, share)
        },

        /** Let heat spread and fade for the given time. */
        step(seconds) {
            const dt = Math.min(seconds, MAX_STEP)
            for (let index = 0; index < cells.length; index++) {
                let flow = 0
                for (const neighbour of cells[index].neighbours) {
                    flow += heat[neighbour] - heat[index]
                }
                const change = SPREAD * flow - COOLING * heat[index]
                next[index] = Math.min(
                    1,
                    Math.max(0, heat[index] + dt * change)
                )
            }
            const previous = heat
            heat = next
            next = previous
        }
    }
}

/** Seconds a cell keeps heating once it is burning */
const BURN_TIME = 0.9
/** Temperature at which a cell next to burning ones catches too */
const CATCH_AT = 0.16
/** Seconds between a cell catching and burning, which paces the spread */
const FUSE_TIME = 0.3

/**
 * Thermal runaway: one cell overheats, its neighbours catch from it, and
 * the failure runs through the whole pack before everything cools again.
 */
export function createRunaway(cells, heatField) {
    const burning = new Float32Array(cells.length)
    const fuse = new Float32Array(cells.length)
    const caught = new Uint8Array(cells.length)
    let active = false

    function stop() {
        active = false
        burning.fill(0)
        fuse.fill(0)
        caught.fill(0)
    }

    return {
        get active() {
            return active
        },

        /** Set off a runaway in one cell, unless one is already under way. */
        start(index) {
            if (active) return
            active = true
            caught[index] = 1
            burning[index] = BURN_TIME
        },

        stop,

        update(seconds) {
            if (!active) return

            const heat = heatField.values
            let hottest = 0
            let underWay = false

            for (let index = 0; index < cells.length; index++) {
                if (burning[index] > 0) {
                    heatField.warm(index, HEATING * seconds)
                    burning[index] -= seconds
                    underWay = true
                } else if (fuse[index] > 0) {
                    fuse[index] -= seconds
                    if (fuse[index] <= 0) burning[index] = BURN_TIME
                    underWay = true
                } else if (!caught[index] && heat[index] > CATCH_AT) {
                    caught[index] = 1
                    fuse[index] = FUSE_TIME
                    underWay = true
                }
                hottest = Math.max(hottest, heat[index])
            }

            // Over once every cell has burnt out and cooled down.
            if (!underWay && hottest < 0.12) stop()
        }
    }
}
