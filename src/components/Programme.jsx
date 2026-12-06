import { programmeDays, programmeNotice } from '../data/workshop.js'
import Section from './Section.jsx'

function Day({ day }) {
    return (
        <section className="day" data-reveal>
            <h3 className="day-heading">
                <span className="display">{day.title}</span>
                <span className="label">{day.date}</span>
            </h3>
            <ol className="sessions">
                {day.sessions.map((session) => (
                    <li
                        className={`session ${session.isBreak ? 'is-break' : ''}`}
                        key={`${session.time} ${session.title}`}
                    >
                        <span className="label session-time">
                            {session.time}
                        </span>
                        <div>
                            {session.label && (
                                <p className="label session-label">
                                    {session.label}
                                </p>
                            )}
                            <h4 className="session-title">{session.title}</h4>
                            {session.speaker && (
                                <p className="session-speaker">
                                    {session.speaker}
                                    {session.affiliation &&
                                        `, ${session.affiliation}`}
                                </p>
                            )}
                        </div>
                    </li>
                ))}
            </ol>
        </section>
    )
}

/** The schedule, or a notice until it has been entered in the data file. */
function Programme() {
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
        >
            {programmeDays.length === 0 ? (
                <p className="notice" data-reveal>
                    {programmeNotice}
                </p>
            ) : (
                <div className="days">
                    {programmeDays.map((day) => (
                        <Day day={day} key={day.title} />
                    ))}
                </div>
            )}
        </Section>
    )
}

export default Programme
