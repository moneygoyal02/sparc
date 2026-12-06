/**
 * How the thermal lab shows temperature: one scale, shared by the 3D pack,
 * the flat drawing shown without WebGL, and the legend beside them.
 *
 * Colours are [red, green, blue], each 0 to 1. The palette comes from the
 * page's design tokens; see `readLabPalette`.
 */

/** The temperatures the scale runs between, °C */
export const SCALE = Object.freeze({ from: 25, to: 800 })

/** The temperatures marked on the legend, °C */
export const LEGEND_MARKS = Object.freeze([25, 60, 200, 800])

/**
 * Where a temperature stands on the scale, 0 to 1. The scale is
 * logarithmic, so that both a pack running a few degrees warm and a cell at
 * 800 °C can be read from it.
 */
export function scalePosition(temperature) {
    const position =
        Math.log(Math.max(temperature, SCALE.from) / SCALE.from) /
        Math.log(SCALE.to / SCALE.from)
    return Math.min(1, position)
}

const mix = (from, to, amount) => [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount
]

/** The colours of a whole cell as it gets hotter: [temperature, colour]. */
function stopsOf(palette) {
    return [
        [30, palette.cell],
        [45, mix(palette.cell, palette.warm, 0.6)],
        [60, palette.warm],
        [100, mix(palette.warm, palette.hot, 0.5)],
        [150, palette.hot],
        [400, palette.glow],
        [800, palette.whiteHot]
    ]
}

/** A burnt-out cell is charred until it is hot enough to glow. */
function burntStopsOf(palette) {
    return [
        [150, palette.char],
        [300, mix(palette.char, palette.hot, 0.85)],
        [450, palette.glow],
        [800, palette.whiteHot]
    ]
}

function colourAt(stops, temperature) {
    if (temperature <= stops[0][0]) return stops[0][1]
    for (let index = 1; index < stops.length; index++) {
        const [upper, colour] = stops[index]
        if (temperature > upper) continue
        const [lower, before] = stops[index - 1]
        const amount =
            (scalePosition(temperature) - scalePosition(lower)) /
            (scalePosition(upper) - scalePosition(lower))
        return mix(before, colour, amount)
    }
    return stops[stops.length - 1][1]
}

/** The colour of a cell at this temperature (°C). */
export function temperatureColour(temperature, palette, burnt = false) {
    return colourAt(
        burnt ? burntStopsOf(palette) : stopsOf(palette),
        temperature
    )
}

/** How strongly a cell at this temperature glows of itself, 0 to 1. */
export function glowAt(temperature) {
    const amount = (temperature - 150) / (600 - 150)
    return Math.min(1, Math.max(0, amount))
}

const toCss = ([red, green, blue]) =>
    `rgb(${Math.round(red * 255)} ${Math.round(green * 255)} ${Math.round(blue * 255)})`

/** The same colour, written for a style sheet. */
export function temperatureCss(temperature, palette, burnt = false) {
    return toCss(temperatureColour(temperature, palette, burnt))
}

/** The whole scale as a CSS gradient, for the legend. */
export function legendGradient(palette) {
    const stops = stopsOf(palette).map(
        ([temperature, colour]) =>
            `${toCss(colour)} ${(scalePosition(temperature) * 100).toFixed(1)}%`
    )
    return `linear-gradient(to right, ${stops.join(', ')})`
}

/** Turns a CSS colour such as `#f1eee7` into [red, green, blue]. */
function parseColour(value, fallback) {
    const hex = (value || fallback).trim().replace('#', '')
    const full =
        hex.length === 3
            ? hex
                  .split('')
                  .map((digit) => digit + digit)
                  .join('')
            : hex
    const number = Number.parseInt(full, 16)
    if (Number.isNaN(number) || full.length !== 6) {
        return parseColour(fallback, fallback)
    }
    return [
        ((number >> 16) & 255) / 255,
        ((number >> 8) & 255) / 255,
        (number & 255) / 255
    ]
}

/** Reads the lab's colours from the design tokens that apply to an element. */
export function readLabPalette(element) {
    const styles = getComputedStyle(element)
    const token = (name, fallback) =>
        parseColour(styles.getPropertyValue(name), fallback)

    return {
        cell: token('--scene-cell', '#f1eee7'),
        cap: token('--scene-cap', '#cfcbc2'),
        tray: token('--scene-night-tray', '#33363b'),
        warm: token('--scene-warm', '#f3b98f'),
        hot: token('--scene-hot', '#e4532b'),
        glow: token('--scene-glow', '#ffa64d'),
        whiteHot: token('--scene-white-hot', '#fff0d2'),
        char: token('--scene-char', '#2b2927'),
        light: token('--on-night', '#f4f2ec')
    }
}
