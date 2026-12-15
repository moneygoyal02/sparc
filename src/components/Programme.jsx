import {
    programmeDays,
    programmeNotice,
    programmeTimeZone
} from '../data/workshop.js'
import Arrow from './Arrow.jsx'
import Section from './Section.jsx'

function Day({ day, index }) {
    const next = programmeDays[index + 1]
    const jump = next ?? programmeDays[index - 1]

    return (
        <section className="day" id={day.id} data-reveal>
            <header className="day-bar">
                <h3 className="day-heading">
                    <span className="display">{day.title}</span>
                    <span className="label">{day.date}</span>
                </h3>
                {jump && (
                    <a
                        className="link day-jump"
                        href={`#${jump.id}`}
                        rel={next ? 'next' : 'prev'}
                        aria-label={`Jump to ${jump.title}, ${jump.date}`}
                    >
                        {jump.title}
                        <Arrow />
                    </a>
                )}
            </header>
            <ol className="sessions">
                {day.sessions.map((session) => (
                    <li
                        className={`session ${session.isBreak ? 'is-break' : ''}`}
                        key={`${session.time} ${session.title}`}
                    >
                        <div className="session-slot label">
                            <span className="session-time">{session.time}</span>
                            {session.label && (
                                <span className="session-label">
                                    {session.label}
                                </span>
                            )}
                        </div>
                        <div>
                            <h4 className="session-title">{session.title}</h4>
                            {session.speaker && (
                                <p className="session-speaker">
                                    <span>{session.speaker}</span>
                                    {session.affiliation}
                                </p>
                            )}
                        </div>
                    </li>
                ))}
            </ol>
        </section>
    )
}

function Programme() {
    const hasSchedule = programmeDays.length > 0

    return (
        <Section
            id="program"
            number="06"
            label="Programme"
            title={
                <>
                    Programme <em>Schedule</em>
                </>
            }
            lead={hasSchedule && programmeTimeZone}
        >
            {hasSchedule ? (
                <div className="days">
                    {programmeDays.map((day, index) => (
                        <Day day={day} index={index} key={day.id} />
                    ))}
                </div>
            ) : (
                <p className="notice" data-reveal>
                    {programmeNotice}
                </p>
            )}
        </Section>
    )
}

export default Programme
