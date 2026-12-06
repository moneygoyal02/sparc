import { Fragment } from 'react'
import { facts, supporters, workshop } from '../data/workshop.js'
import Arrow from './Arrow.jsx'
import CellScene from './CellScene.jsx'
import Logo from './Logo.jsx'

/** Keeps a hyphenated word such as “Next-Generation” on one line. */
function withWholeWords(text) {
    return text.split(' ').map((word, index) => (
        <Fragment key={word}>
            {index > 0 && ' '}
            {word.includes('-') ? <span className="nowrap">{word}</span> : word}
        </Fragment>
    ))
}

function Hero() {
    return (
        <section className="hero" id="home">
            <div className="container hero-layout">
                <p className="label hero-kicker">{workshop.kicker}</p>

                <div className="hero-copy">
                    <h1>
                        <span className="display hero-title">
                            {workshop.titleStart}{' '}
                            <em>{withWholeWords(workshop.titleEnd)}</em>
                            <span className="visually-hidden">:</span>
                        </span>{' '}
                        <span className="hero-subtitle">
                            {workshop.subtitle}
                        </span>
                    </h1>

                    <div className="hero-actions">
                        <a className="button" href="#registration">
                            Register now
                            <Arrow />
                        </a>
                        <a className="link" href="#details">
                            Explore the topics
                        </a>
                    </div>
                </div>

                <div className="hero-supporters">
                    <p className="label" id="hero-supporters-label">
                        Supported by
                    </p>
                    <ul aria-labelledby="hero-supporters-label">
                        {supporters.map((supporter) => (
                            <li key={supporter.name}>
                                <Logo {...supporter} loading="eager" />
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="hero-visual">
                    <CellScene view="hero" pullsApartOnScroll>
                        <figcaption className="label cell-scene-hint">
                            <span className="hint-for-mouse">
                                Point to warm a cell · click to set off a
                                runaway
                            </span>
                            <span className="hint-for-touch">
                                Tap a cell to set off a thermal runaway
                            </span>
                        </figcaption>
                    </CellScene>
                </div>
            </div>

            <div className="container">
                <dl className="facts">
                    {facts.map((fact) => (
                        <div
                            className={`fact ${fact.highlight ? 'is-highlight' : ''}`}
                            key={fact.label}
                        >
                            <dt className="label">{fact.label}</dt>
                            <dd>{fact.value}</dd>
                        </div>
                    ))}
                </dl>
            </div>
        </section>
    )
}

export default Hero
