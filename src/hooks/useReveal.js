import { useLayoutEffect } from 'react'

/**
 * Eases in every element marked `data-reveal` the first time it is scrolled
 * into view. Skipped for visitors who prefer reduced motion.
 */
export function useReveal() {
    // A layout effect, so nothing is painted before it has been hidden.
    useLayoutEffect(() => {
        const prefersStillness = window.matchMedia(
            '(prefers-reduced-motion: reduce)'
        ).matches
        if (prefersStillness) return undefined

        const root = document.documentElement
        root.classList.add('reveal-ready')

        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (!entry.isIntersecting) continue
                    entry.target.classList.add('is-visible')
                    observer.unobserve(entry.target)
                }
            },
            { rootMargin: '0px 0px -6% 0px' }
        )

        document
            .querySelectorAll('[data-reveal]')
            .forEach((element) => observer.observe(element))

        return () => {
            observer.disconnect()
            root.classList.remove('reveal-ready')
        }
    }, [])
}
