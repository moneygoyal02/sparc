import { useEffect, useState } from 'react'

/**
 * Which of the given sections is currently being read: the one crossing a
 * line a little above the middle of the screen.
 */
export function useActiveSection(sectionIds) {
    const [active, setActive] = useState(null)

    useEffect(() => {
        const sections = sectionIds
            .map((id) => document.getElementById(id))
            .filter(Boolean)

        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        setActive(entry.target.id)
                    } else {
                        setActive((current) =>
                            current === entry.target.id ? null : current
                        )
                    }
                }
            },
            { rootMargin: '-40% 0px -59% 0px' }
        )

        sections.forEach((section) => observer.observe(section))
        return () => observer.disconnect()
    }, [sectionIds])

    return active
}
