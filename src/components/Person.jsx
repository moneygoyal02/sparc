import Portrait from './Portrait.jsx'

/**
 * One person: portrait, role, name and a few lines about them.
 * Used for patrons, organizers and speakers alike.
 */
function Person({ person, delay = 0 }) {
    const role = person.role ?? person.type
    const lines = person.lines ?? [person.designation, person.affiliation]

    return (
        <li
            className="person"
            data-reveal
            style={{ '--reveal-delay': `${delay}s` }}
        >
            <Portrait photo={person.photo} name={person.name} />
            <p className="label person-role">{role}</p>
            <h3 className="person-name">{person.name}</h3>
            <p className="person-lines">
                {lines.map((line) => (
                    <span key={line}>{line}</span>
                ))}
            </p>
        </li>
    )
}

export default Person
