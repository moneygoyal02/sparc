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

        /** Advance the model by the given time. */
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
