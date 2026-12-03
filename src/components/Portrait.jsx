import { useState } from 'react'

const TITLES = /^(prof|dr|mr|mrs|ms|er)\.?$/i

function initialsOf(name) {
    return name
        .split(' ')
        .filter((part) => part && !TITLES.test(part))
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
}

/**
 * A person's photo, framed on the face as described in the data file.
 * Falls back to initials if the image file is missing.
 */
function Portrait({ photo, name }) {
    const [missing, setMissing] = useState(false)

    return (
        <div className="portrait">
            {missing ? (
                <span className="portrait-initials" aria-hidden="true">
                    {initialsOf(name)}
                </span>
            ) : (
                <img
                    src={photo.src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    style={{
                        objectPosition: photo.focus,
                        transformOrigin: photo.focus,
                        transform:
                            photo.zoom === 1
                                ? undefined
                                : `scale(${photo.zoom})`
                    }}
                    onError={() => setMissing(true)}
                />
            )}
        </div>
    )
}

export default Portrait
