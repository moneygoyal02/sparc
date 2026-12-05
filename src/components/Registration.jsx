import { registration, workshop } from '../data/workshop.js'
import Arrow from './Arrow.jsx'
import Embers from './Embers.jsx'
import Section from './Section.jsx'

function Registration() {
    const { capacity, deadline, feeGroups, accommodation } = registration

    return (
        <Section
            id="registration"
            number="06"
            label="Registration"
            tone="night"
            backdrop={<Embers />}
            title={
                <>
                    Registration &amp; <em>Accommodation</em>
                </>
            }
        >
            <div className="registration">
                <div className="registration-main" data-reveal>
                    <p className="registration-capacity">
                        {capacity.before}
                        <strong>{capacity.strong}</strong>
                        {capacity.after}
                    </p>

                    <p className="label deadline-label">
                        Registration Deadline
                    </p>
                    <p className="display deadline-date">{deadline}</p>

                    <a
                        className="button button-accent"
                        href={workshop.registrationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        Register Here
                        <Arrow />
                    </a>
                </div>

                <div className="registration-details" data-reveal>
                    <h3 className="label">Registration Fee</h3>
                    <div className="fee-groups">
                        {feeGroups.map((group) => (
                            <div className="fee-group" key={group.title}>
                                <h4>{group.title}</h4>
                                <dl>
                                    {group.fees.map(([who, amount]) => (
                                        <div className="fee" key={who}>
                                            <dt>{who}</dt>
                                            <dd>{amount}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </div>
                        ))}
                    </div>

                    <h3 className="label">Accommodation</h3>
                    <p className="accommodation">{accommodation}</p>
                </div>
            </div>
        </Section>
    )
}

export default Registration
