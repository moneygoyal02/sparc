import { useEffect, useRef, useState } from 'react'
import { CELL, hexagonalPack } from '../three/layout.js'

const DESCRIPTION =
    'A pack of cylindrical lithium-ion cells, showing how heat moves through it.'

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

const prefersStillness = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The 3D cell pack, showing one of the views from src/three/views.js.
 *
 * three.js is loaded only when this is needed, so the page itself stays
 * light; where WebGL is missing a drawing takes its place.
 *
 * - `view` – which view to show; changing it switches smoothly
 * - `pullsApartOnScroll` – the cells part as the pack is scrolled away
 * - `startsWhenNear` – wait until the pack is about to scroll into view
 * - children – a caption, placed inside the figure
 */
function CellScene({
    view = 'hero',
    pullsApartOnScroll = false,
    startsWhenNear = false,
    className = '',
    children
}) {
    const figure = useRef(null)
    const canvas = useRef(null)
    const cluster = useRef(null)
    const wantedView = useRef(view)
    const [status, setStatus] = useState('loading')

    // Create the scene, at once or when it is about to be seen.
    useEffect(() => {
        let cancelled = false
        let created = null
        let waiting = null

        const start = () =>
            import('../three/cellCluster.js')
                .then(({ createCellCluster }) => {
                    if (cancelled) return
                    created = createCellCluster(canvas.current, {
                        view: wantedView.current,
                        reducedMotion: prefersStillness(),
                        onReady: () => setStatus('ready')
                    })
                    cluster.current = created
                })
                .catch(() => {
                    if (!cancelled) setStatus('unavailable')
                })

        if (startsWhenNear) {
            waiting = new IntersectionObserver(
                ([entry]) => {
                    if (!entry.isIntersecting) return
                    waiting.disconnect()
                    start()
                },
                { rootMargin: '600px 0px' }
            )
            waiting.observe(figure.current)
        } else {
            start()
        }

        return () => {
            cancelled = true
            waiting?.disconnect()
            created?.dispose()
            cluster.current = null
        }
    }, [startsWhenNear])

    // Follow the view asked for.
    useEffect(() => {
        wantedView.current = view
        cluster.current?.setView(view)
    }, [view])

    // Pull the cells apart as the pack rises past the middle of the screen.
    useEffect(() => {
        if (!pullsApartOnScroll || prefersStillness()) return undefined

        let scheduled = 0
        const measure = () => {
            scheduled = 0
            const bounds = figure.current.getBoundingClientRect()
            const screen = window.innerHeight
            const risen =
                (screen / 2 - (bounds.top + bounds.height / 2)) / screen
            cluster.current?.setPulledApart((risen - 0.1) / 0.5)
        }
        const onScroll = () => {
            if (!scheduled) scheduled = requestAnimationFrame(measure)
        }

        window.addEventListener('scroll', onScroll, { passive: true })
        window.addEventListener('resize', onScroll)
        return () => {
            window.removeEventListener('scroll', onScroll)
            window.removeEventListener('resize', onScroll)
            cancelAnimationFrame(scheduled)
        }
    }, [pullsApartOnScroll])

    return (
        <figure className={`cell-scene is-${status} ${className}`} ref={figure}>
            <div className="cell-scene-frame">
                {status === 'unavailable' ? (
                    <PackDrawing />
                ) : (
                    <canvas ref={canvas} role="img" aria-label={DESCRIPTION} />
                )}
            </div>
            {children}
        </figure>
    )
}

export default CellScene
