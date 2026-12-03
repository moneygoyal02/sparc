import { audience, topics } from '../data/workshop.js'
import Section from './Section.jsx'

function Topics() {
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
            <ol className="topics">
                {topics.map((topic, index) => (
                    <li
                        className="topic"
                        key={topic.title}
                        data-reveal
                        style={{ '--reveal-delay': `${(index % 2) * 0.08}s` }}
                    >
                        <span className="label topic-number" aria-hidden="true">
                            {String(index + 1).padStart(2, '0')}
                        </span>
                        <div>
                            <h3 className="topic-title">{topic.title}</h3>
                            <p>{topic.text}</p>
                        </div>
                    </li>
                ))}
            </ol>

            <div className="aside-row" data-reveal>
                <h3 className="label">Target Audience</h3>
                <p>{audience}</p>
            </div>
        </Section>
    )
}

export default Topics
