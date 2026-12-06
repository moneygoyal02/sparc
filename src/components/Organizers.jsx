import { committee, organizers, patrons } from '../data/workshop.js'
import Person from './Person.jsx'
import Section from './Section.jsx'

const leadership = [...patrons, ...organizers]

function Organizers() {
    return (
        <Section
            id="organizers"
            number="04"
            label="Organizers"
            title={
                <>
                    Patrons &amp; <em>Organizers</em>
                </>
            }
        >
            <ul className="people">
                {leadership.map((person, index) => (
                    <Person
                        key={person.name}
                        person={person}
                        delay={index * 0.06}
                    />
                ))}
            </ul>

            <div className="aside-row" data-reveal>
                <h3 className="label">Organizing Committee</h3>
                <ul className="committee">
                    {committee.map((member) => (
                        <li key={member}>{member}</li>
                    ))}
                </ul>
            </div>
        </Section>
    )
}

export default Organizers
