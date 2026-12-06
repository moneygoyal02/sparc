/**
 * The frame every section shares: a rule, a numbered label in the margin,
 * then the title, an optional lead, and the content. A `backdrop` is drawn
 * behind all of it; `wide` content follows it across the full width.
 */
function Section({
    id,
    number,
    label,
    title,
    lead,
    tone,
    backdrop,
    wide,
    children
}) {
    return (
        <section
            id={id}
            className={`section ${tone === 'night' ? 'on-night' : ''}`}
            aria-labelledby={`${id}-title`}
        >
            {backdrop}
            <div className="container">
                <div className="section-layout">
                    <p className="label section-label">
                        <span className="section-number">{number}</span>
                        {label}
                    </p>

                    <div className="section-body">
                        <header className="section-head" data-reveal>
                            <h2
                                className="display section-title"
                                id={`${id}-title`}
                            >
                                {title}
                            </h2>
                            {lead && <p className="section-lead">{lead}</p>}
                        </header>
                        {children}
                    </div>
                </div>
                {wide}
            </div>
        </section>
    )
}

export default Section
