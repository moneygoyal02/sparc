import { about } from '../data/workshop.js'
import Section from './Section.jsx'

function About() {
    const [opening, ...paragraphs] = about.paragraphs

    return (
        <Section
            id="about"
            number="01"
            label="About"
            title={
                <>
                    About the <em>Workshop</em>
                </>
            }
        >
            <div className="prose" data-reveal>
                <p className="prose-opening">{opening}</p>
                {paragraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                ))}
            </div>

            <figure className="campus" data-reveal>
                <img
                    src={about.campusPhoto.src}
                    alt={about.campusPhoto.alt}
                    width="1100"
                    height="551"
                    loading="lazy"
                    decoding="async"
                />
            </figure>

            <div className="columns">
                {about.institutions.map((institution, index) => (
                    <article
                        className="column"
                        key={institution.title}
                        data-reveal
                        style={{ '--reveal-delay': `${index * 0.08}s` }}
                    >
                        <h3 className="column-title">{institution.title}</h3>
                        <p>{institution.text}</p>
                    </article>
                ))}
            </div>
        </Section>
    )
}

export default About
