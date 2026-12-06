/**
 * The lab's chart: the hottest and the coolest cell against time, drawn on
 * a 2D canvas. The band between the two lines is the spread across the pack.
 */

import { LIMITS } from './model.js'

/** Seconds of model time the chart looks back over */
const WINDOW = 2 * 3600
/** Seconds of model time the chart spans when there is still little to show */
const SHORTEST_SPAN = 30 * 60
/** A sample is kept after this many seconds, or sooner if things move fast */
const SAMPLE_EVERY = 20
const SAMPLE_ON_CHANGE = 2 // K

const COOLEST_SHOWN = 20 // °C, the foot of the chart
const PADDING = { top: 12, right: 14, bottom: 24, left: 46 }

/** The smallest of 1, 2, 5, 10, 20… that is at least the given value. */
function roundStep(value) {
    const magnitude = 10 ** Math.floor(Math.log10(value))
    const leading = value / magnitude
    if (leading <= 1) return magnitude
    if (leading <= 2) return 2 * magnitude
    if (leading <= 5) return 5 * magnitude
    return 10 * magnitude
}

function timeLabel(seconds) {
    const minutes = Math.round(seconds / 60)
    if (minutes < 60) return `${minutes} min`
    const hours = Math.floor(minutes / 60)
    const rest = minutes % 60
    return rest === 0 ? `${hours} h` : `${hours} h ${rest}`
}

/**
 * Draws on the given canvas. `colours` gives `grid`, `text`, `hot`, `cool`
 * and `band` as CSS colours; `font` is the CSS font family for the labels.
 */
export function createChart(canvas, { colours, font }) {
    const context = canvas.getContext('2d')
    /** [time, hottest, coolest] */
    let samples = []
    let width = 1
    let height = 1
    let top = 80

    function resize() {
        const ratio = Math.min(window.devicePixelRatio || 1, 2)
        width = Math.max(1, canvas.clientWidth)
        height = Math.max(1, canvas.clientHeight)
        canvas.width = Math.round(width * ratio)
        canvas.height = Math.round(height * ratio)
        context.setTransform(ratio, 0, 0, ratio, 0, 0)
    }

    function add(time, hottest, coolest) {
        const last = samples[samples.length - 1]
        const due =
            !last ||
            time - last[0] >= SAMPLE_EVERY ||
            Math.abs(hottest - last[1]) >= SAMPLE_ON_CHANGE
        if (due) {
            samples.push([time, hottest, coolest])
        } else {
            // Until the next sample is due, the newest point follows the model.
            samples[samples.length - 1] = [last[0], hottest, coolest]
        }
        while (samples.length > 2 && samples[0][0] < time - WINDOW) {
            samples.shift()
        }
    }

    function draw() {
        context.clearRect(0, 0, width, height)
        if (samples.length === 0) return

        const left = PADDING.left
        const right = width - PADDING.right
        const foot = height - PADDING.bottom
        const head = PADDING.top

        // ── What the axes span ──────────────────────────────────────────
        // From the minute the first sample falls in
        const start = Math.floor(samples[0][0] / 60) * 60
        const latest = samples[samples.length - 1][0]
        const end = Math.max(latest, start + SHORTEST_SPAN)

        let hottestShown = 0
        for (const sample of samples) {
            if (sample[1] > hottestShown) hottestShown = sample[1]
        }
        const wantedTop = Math.max(LIMITS.operating + 15, hottestShown * 1.12)
        // The scale eases to its new height instead of jumping.
        top += (wantedTop - top) * 0.12
        if (Math.abs(wantedTop - top) < 0.05) top = wantedTop

        const across = (time) =>
            left + ((time - start) / (end - start)) * (right - left)
        const up = (temperature) =>
            foot -
            ((temperature - COOLEST_SHOWN) / (top - COOLEST_SHOWN)) *
                (foot - head)

        context.font = `500 10.5px ${font}`
        context.textBaseline = 'middle'
        context.lineJoin = 'round'

        // ── Temperature lines and labels ────────────────────────────────
        const temperatureStep = roundStep((top - COOLEST_SHOWN) / 4.4)
        context.strokeStyle = colours.grid
        context.fillStyle = colours.text
        context.lineWidth = 1
        context.textAlign = 'right'
        for (
            let temperature =
                Math.ceil(COOLEST_SHOWN / temperatureStep) * temperatureStep;
            temperature <= top;
            temperature += temperatureStep
        ) {
            const y = Math.round(up(temperature)) + 0.5
            context.beginPath()
            context.moveTo(left, y)
            context.lineTo(right, y)
            context.stroke()
            context.fillText(`${temperature} °C`, left - 8, y)
        }

        // ── Time labels ─────────────────────────────────────────────────
        const timeStep = roundStep((end - start) / 60 / 4.5) * 60
        context.textAlign = 'center'
        context.textBaseline = 'alphabetic'
        for (
            let time = Math.ceil(start / timeStep) * timeStep;
            time <= end;
            time += timeStep
        ) {
            const x = across(time)
            if (x > right - 18) continue
            context.fillText(
                timeLabel(time),
                Math.max(x, left + 14),
                height - 5
            )
        }

        // ── The operating limit ─────────────────────────────────────────
        const limit = Math.round(up(LIMITS.operating)) + 0.5
        context.save()
        context.strokeStyle = colours.hot
        context.globalAlpha = 0.55
        context.setLineDash([3, 4])
        context.beginPath()
        context.moveTo(left, limit)
        context.lineTo(right, limit)
        context.stroke()
        context.restore()

        // ── The band between coolest and hottest ────────────────────────
        context.beginPath()
        samples.forEach(([time, hottest], index) => {
            const x = across(time)
            const y = up(hottest)
            if (index === 0) context.moveTo(x, y)
            else context.lineTo(x, y)
        })
        for (let index = samples.length - 1; index >= 0; index--) {
            context.lineTo(across(samples[index][0]), up(samples[index][2]))
        }
        context.closePath()
        context.fillStyle = colours.band
        context.fill()

        const trace = (column, colour, lineWidth) => {
            context.beginPath()
            samples.forEach((sample, index) => {
                const x = across(sample[0])
                const y = up(sample[column])
                if (index === 0) context.moveTo(x, y)
                else context.lineTo(x, y)
            })
            context.strokeStyle = colour
            context.lineWidth = lineWidth
            context.stroke()
        }
        trace(2, colours.cool, 1)
        trace(1, colours.hot, 1.75)

        // The newest reading of the hottest cell
        const newest = samples[samples.length - 1]
        context.beginPath()
        context.arc(across(newest[0]), up(newest[1]), 3, 0, Math.PI * 2)
        context.fillStyle = colours.hot
        context.fill()
    }

    resize()

    return {
        add,
        draw,
        resize,
        clear() {
            samples = []
            top = LIMITS.operating + 20
        }
    }
}
