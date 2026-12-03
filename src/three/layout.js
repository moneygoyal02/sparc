/**
 * The shape of the cell cluster: a hexagonal pack of cylindrical cells.
 * Shared by the 3D scene and by the flat drawing shown where WebGL is missing.
 */

export const CELL = {
    radius: 0.5,
    height: 2.4,
    /** Centre-to-centre spacing of neighbouring cells */
    pitch: 1.12
}

/**
 * Cells in a hexagonal pack: one in the middle and `rings` rings around it.
 * Each cell knows its position on the floor (x, z), which ring it is in, and
 * which cells it touches.
 */
export function hexagonalPack(rings = 2, pitch = CELL.pitch) {
    const cells = []

    for (let q = -rings; q <= rings; q++) {
        for (let r = -rings; r <= rings; r++) {
            if (Math.abs(q + r) > rings) continue
            cells.push({
                x: pitch * (q + r / 2),
                z: pitch * (Math.sqrt(3) / 2) * r,
                ring: Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)),
                neighbours: []
            })
        }
    }

    cells.forEach((cell, index) => {
        cells.forEach((other, otherIndex) => {
            if (otherIndex === index) return
            const distance = Math.hypot(other.x - cell.x, other.z - cell.z)
            if (distance < pitch * 1.01) cell.neighbours.push(otherIndex)
        })
    })

    return cells
}
