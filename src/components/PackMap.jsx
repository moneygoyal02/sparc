import { temperatureCss } from '../lab/colours.js'
import { CELL_SPEC } from '../lab/model.js'
import { CELL, hexagonalPack } from '../three/layout.js'

const cells = hexagonalPack(2)
/** How far apart the cells are drawn at rest, in cell diameters */
const DRAWN_PITCH = CELL.pitch / (2 * CELL.radius)

/**
 * The thermal lab's pack seen from above, each cell coloured by its
 * temperature: what is shown where WebGL is missing. Like the 3D pack, a
 * cell can be clicked to start a fault in it.
 */
function PackMap({ reading, gap, palette, onPick, onPoint }) {
    const growth = (1 + gap / (CELL_SPEC.diameter * 1000)) / DRAWN_PITCH

    return (
        <svg
            className="lab-map"
            viewBox="-3.8 -3.8 7.6 7.6"
            role="img"
            aria-label="The cell pack seen from above, each cell coloured by its temperature"
            onPointerLeave={() => onPoint(-1)}
        >
            {cells.map((cell, index) => (
                <circle
                    key={`${cell.x} ${cell.z}`}
                    cx={cell.x * growth}
                    cy={cell.z * growth}
                    r={CELL.radius}
                    fill={temperatureCss(
                        reading.temperatures[index],
                        palette,
                        reading.lost[index]
                    )}
                    onClick={() => onPick(index)}
                    onPointerEnter={() => onPoint(index)}
                />
            ))}
        </svg>
    )
}

export default PackMap
