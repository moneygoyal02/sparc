import { credit, host, investigators, workshop } from '../data/workshop.js'

function Footer() {
    return (
        <footer className="site-footer on-night">
            <div className="container">
                <div className="footer-columns">
                    <div className="footer-brand">
                        <p className="footer-brand-name">
                            <img
                                src={host.logo}
                                alt={host.logoAlt}
                                loading="lazy"
                                decoding="async"
                            />
                            {workshop.name}
                        </p>
                        <p>
                            {workshop.titleStart} {workshop.titleEnd}:{' '}
                            {workshop.subtitle}
                        </p>
                        <p>{workshop.dates}</p>
                    </div>

                    <div className="footer-column">
                        <h2 className="label">Contact</h2>
                        <p>{host.department}</p>
                        <p>{host.institute}</p>
                        <p>{host.address}</p>
                        <p>
                            <a
                                href={host.website}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                www.nitj.ac.in
                            </a>
                        </p>
                    </div>

                    {investigators.map((investigator) => (
                        <div
                            className="footer-column"
                            key={investigator.heading}
                        >
                            <h2 className="label">{investigator.heading}</h2>
                            <p>
                                <strong>{investigator.name}</strong>
                            </p>
                            <p>{investigator.position}</p>
                            <p>
                                Email:{' '}
                                <a href={`mailto:${investigator.email}`}>
                                    {investigator.email}
                                </a>
                            </p>
                            <p>Phone: {investigator.phone}</p>
                        </div>
                    ))}
                </div>

                <div className="footer-credit">
                    <p>
                        Developed by <strong>{credit.name}</strong>
                        <span>{credit.detail}</span>
                    </p>
                    <ul className="footer-links">
                        {credit.links.map((link) => (
                            <li key={link.label}>
                                <a
                                    href={link.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={
                                        link.spoken ??
                                        `${credit.name} on ${link.label}`
                                    }
                                >
                                    {link.label}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </footer>
    )
}

export default Footer
