import { useEffect, useRef, useState } from 'react'
import { audience, topics } from '../data/workshop.js'
import CellScene from './CellScene.jsx'
import Section from './Section.jsx'

/** How long each picture stays when the visitor leaves the list alone */
const SHOWN_FOR = 6500 // milliseconds
/** How long after the visitor's own choice the pictures move on again */
const LEFT_ALONE_AFTER = 9000 // milliseconds

const twoDigits = (number) => String(number).padStart(2, '0')

/**
 * The workshop topics beside the 3D pack, which illustrates the chosen one.
 * Pointing at a topic, focusing it or tapping it chooses it; left alone, the
 * pictures move through the topics by themselves.
 */
function Topics() {
    const [active, setActive] = useState(0)
    const layout = useRef(null)
    const visitor = useRef({ pointing: false, choseAt: -Infinity })

    useEffect(() => {
        const prefersStillness = window.matchMedia(
            '(prefers-reduced-motion: reduce)'
        ).matches
        if (prefersStillness) return undefined

        let onScreen = false
        const observer = new IntersectionObserver(([entry]) => {
            onScreen = entry.isIntersecting
        })
        observer.observe(layout.current)

        const timer = setInterval(() => {
            const { pointing, choseAt } = visitor.current
            const leftAlone = performance.now() - choseAt > LEFT_ALONE_AFTER
            if (onScreen && !pointing && leftAlone) {
                setActive((current) => (current + 1) % topics.length)
            }
        }, SHOWN_FOR)

        return () => {
            observer.disconnect()
            clearInterval(timer)
        }
    }, [])

    const choose = (index) => {
        visitor.current.choseAt = performance.now()
        setActive(index)
    }

    return (
        <Section
            id="details"
            number="02"
            label="Topics"
            title={
                <>
                    Workshop <em>Contents</em>
                </>
            }
        >
            <div className="topics-layout" ref={layout} data-reveal>
                <ol
                    className="topics"
                    onPointerEnter={() => {
                        visitor.current.pointing = true
                    }}
                    onPointerLeave={() => {
                        visitor.current.pointing = false
                    }}
                >
                    {topics.map((topic, index) => (
                        <li
                            className={`topic ${index === active ? 'is-active' : ''}`}
                            key={topic.title}
                            tabIndex={0}
                            aria-current={index === active ? 'true' : undefined}
                            onPointerEnter={() => choose(index)}
                            onFocus={() => choose(index)}
                            onClick={() => choose(index)}
                        >
                            <span
                                className="label topic-number"
                                aria-hidden="true"
                            >
                                {twoDigits(index + 1)}
                            </span>
                            <div>
                                <h3 className="topic-title">{topic.title}</h3>
                                <p>{topic.text}</p>
                            </div>
                        </li>
                    ))}
                </ol>

                <CellScene
                    className="topic-figure"
                    view={topics[active].view}
                    startsWhenNear
                >
                    <figcaption className="topic-figure-caption">
                        <span className="label">
                            {twoDigits(active + 1)} / {twoDigits(topics.length)}
                        </span>
                        <span>{topics[active].picture}</span>
                    </figcaption>
                </CellScene>
            </div>

            <div className="aside-row" data-reveal>
                <h3 className="label">Target Audience</h3>
                <p>{audience}</p>
            </div>
        </Section>
    )
}

export default Topics
