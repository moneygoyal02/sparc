import {
    internationalExperts,
    nationalExperts,
    speakersLead
} from '../data/workshop.js'
import Person from './Person.jsx'
import Portrait from './Portrait.jsx'
import Section from './Section.jsx'

function Speakers() {
    return (
        <Section
            id="speakers"
            number="05"
            label="Speakers"
            title={
                <>
                    Distinguished International <em>Experts</em>
                </>
            }
            lead={speakersLead}
        >
            <ul className="experts">
                {internationalExperts.map((expert) => (
                    <li className="expert" key={expert.name} data-reveal>
                        <Portrait photo={expert.photo} name={expert.name} />
                        <div className="expert-identity">
                            <p className="label person-role">{expert.type}</p>
                            <h3 className="display expert-name">
                                {expert.name}
                            </h3>
                            <p className="expert-designation">
                                {expert.designation}
                            </p>
                            <p className="expert-affiliation">
                                {expert.affiliation}
                            </p>
                        </div>
                        <p className="expert-bio">{expert.bio}</p>
                    </li>
                ))}
            </ul>

            <h3 className="label group-label">National Experts</h3>
            <ul className="people">
                {nationalExperts.map((person, index) => (
                    <Person
                        key={person.name}
                        person={person}
                        delay={(index % 4) * 0.06}
                    />
                ))}
            </ul>
        </Section>
    )
}

export default Speakers
