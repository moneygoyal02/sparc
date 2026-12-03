import { useEffect, useRef, useState } from 'react'
import { CELL, hexagonalPack } from '../three/layout.js'

const DESCRIPTION =
    'A pack of cylindrical lithium-ion cells. One cell warms up and its heat spreads to the cells around it.'

const drawnCells = hexagonalPack(2)

/** A flat drawing of the same pack, for browsers without WebGL. */
function PackDrawing() {
    return (
        <svg
            className="pack-drawing"
            viewBox="-3.3 -3.3 6.6 6.6"
            role="img"
            aria-label={DESCRIPTION}
        >
            {drawnCells.map((cell) => (
                <g
                    key={`${cell.x} ${cell.z}`}
                    transform={`translate(${cell.x} ${cell.z})`}
                >
                    <circle
                        r={CELL.radius}
                        className={`pack-drawing-cell is-ring-${cell.ring}`}
                    />
                    <circle r="0.2" className="pack-drawing-cap" />
                </g>
            ))}
        </svg>
    )
}

/**
 * The 3D cell pack. three.js is loaded only when this mounts, so the page
 * itself stays light; where WebGL is missing a drawing takes its place.
 */
function CellScene() {
    const canvas = useRef(null)
    const [status, setStatus] = useState('loading')

    useEffect(() => {
        let cluster = null
        let cancelled = false
        const reducedMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)'
        ).matches

        import('../three/cellCluster.js')
            .then(({ createCellCluster }) => {
                if (cancelled) return
                cluster = createCellCluster(canvas.current, {
                    reducedMotion,
                    onReady: () => setStatus('ready')
                })
            })
            .catch(() => {
                if (!cancelled) setStatus('unavailable')
            })

        return () => {
            cancelled = true
            cluster?.dispose()
        }
    }, [])

    return (
        <figure className={`cell-scene is-${status}`}>
            <div className="cell-scene-frame">
                {status === 'unavailable' ? (
                    <PackDrawing />
                ) : (
                    <canvas ref={canvas} role="img" aria-label={DESCRIPTION} />
                )}
            </div>
            <figcaption className="label cell-scene-hint">
                <span className="hint-for-mouse">Point at a cell</span>
                <span className="hint-for-touch">Touch a cell</span>
                <span> — heat spreads to its neighbours</span>
            </figcaption>
        </figure>
    )
}

export default CellScene
