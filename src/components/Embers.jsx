import { useEffect, useRef } from 'react'

/**
 * A drift of glowing points behind a dark section, drawn with three.js.
 * It starts only when the section is about to scroll into view, and is
 * simply absent where WebGL is not available.
 */
function Embers() {
    const canvas = useRef(null)

    useEffect(() => {
        let cancelled = false
        let embers = null
        const reducedMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)'
        ).matches

        const waiting = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return
                waiting.disconnect()
                import('../three/embers.js')
                    .then(({ createEmbers }) => {
                        if (cancelled) return
                        embers = createEmbers(canvas.current, { reducedMotion })
                    })
                    .catch(() => {
                        // No WebGL: the section stays as it is, without embers.
                    })
            },
            { rootMargin: '600px 0px' }
        )
        waiting.observe(canvas.current)

        return () => {
            cancelled = true
            waiting.disconnect()
            embers?.dispose()
        }
    }, [])

    return <canvas className="embers" ref={canvas} aria-hidden="true" />
}

export default Embers
