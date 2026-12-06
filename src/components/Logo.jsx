/**
 * An institution's logo, cut to its artwork: the logo files carry empty
 * margins, and `ratio` is the artwork's width over its height. Its height is
 * set by the place it is shown in.
 *
 * Logos on the first screen pass `loading="eager"`.
 */
function Logo({ name, logo, ratio, loading = 'lazy' }) {
    return (
        <img
            className="logo"
            src={logo}
            alt={name}
            style={{ aspectRatio: ratio }}
            loading={loading}
            decoding="async"
        />
    )
}

export default Logo
