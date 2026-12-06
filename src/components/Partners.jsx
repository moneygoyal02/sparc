import { collaborators, host } from '../data/workshop.js'
import Logo from './Logo.jsx'

/**
 * Who organizes the workshop and who collaborates on it. Its supporters are
 * shown in the hero.
 */
function Partners() {
    return (
        <section className="partners" aria-label="Organizing institutions">
            <div className="container">
                <div className="partners-row" data-reveal>
                    <div className="partner-group">
                        <p className="label">Organized by</p>
                        <div className="partner-host">
                            <img
                                src={host.logo}
                                alt={host.logoAlt}
                                loading="lazy"
                                decoding="async"
                            />
                            <p>
                                <strong>{host.department}</strong>
                                <span>{host.institute}</span>
                            </p>
                        </div>
                    </div>

                    <div className="partner-group">
                        <p className="label">In collaboration with</p>
                        <div className="partner-logos">
                            {collaborators.map((collaborator) => (
                                <Logo
                                    key={collaborator.name}
                                    {...collaborator}
                                />
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    )
}

export default Partners
