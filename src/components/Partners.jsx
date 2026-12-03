import { collaborators, host, supporters } from '../data/workshop.js'

/** A logo cut to its artwork: `ratio` is the artwork's width over its height. */
function Logo({ name, logo, ratio, size }) {
    return (
        <img
            className={`partner-logo is-${size}`}
            src={logo}
            alt={name}
            style={{ aspectRatio: ratio }}
            loading="lazy"
            decoding="async"
        />
    )
}

/** Who supports, organizes and collaborates on the workshop. */
function Partners() {
    return (
        <section className="partners" aria-label="Organizing institutions">
            <div className="container">
                <div className="partners-row" data-reveal>
                    <div className="partner-group">
                        <p className="label">Supported by</p>
                        <div className="partner-logos">
                            {supporters.map((supporter) => (
                                <Logo
                                    key={supporter.name}
                                    size="tall"
                                    {...supporter}
                                />
                            ))}
                        </div>
                    </div>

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
                                    size="wide"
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
