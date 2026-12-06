import { useCallback, useEffect, useRef, useState } from 'react'
import { lab } from '../data/workshop.js'
import { createChart } from '../lab/chart.js'
import {
    LEGEND_MARKS,
    legendGradient,
    readLabPalette,
    scalePosition
} from '../lab/colours.js'
import {
    CELL_SPEC,
    COOLING,
    FAULT,
    LIMITS,
    REACTION,
    SURROUNDINGS,
    WANTED_SPREAD,
    createPackModel,
    heatMade
} from '../lab/model.js'
import { hexagonalPack } from '../three/layout.js'
import PackMap from './PackMap.jsx'
import Section from './Section.jsx'

/**
 * How many seconds of the model pass in one second on screen. The
 * time-lapse runs at TIME_LAPSE unless a cell would then change by more than
 * SHOWN_RATE kelvin in a second on screen; it slows for as long as one
 * would, though never below SLOWEST_TIME_LAPSE.
 */
const TIME_LAPSE = 120
const SLOWEST_TIME_LAPSE = 15
const SHOWN_RATE = 100
/** Seconds between updates of the figures on the page */
const READ_EVERY = 0.12

const STARTING = { load: 1, cooling: 'air', gap: 2, bms: true }

/** Ready-made experiments: the settings, and whether a cell then fails. */
const SCENARIOS = [
    { name: 'A healthy pack', settings: STARTING, fault: false },
    {
        name: 'A fault, contained',
        settings: { load: 2, cooling: 'plate', gap: 2, bms: true },
        fault: true
    },
    {
        name: 'A fault in a hot pack',
        settings: { load: 1.6, cooling: 'air', gap: 2, bms: false },
        fault: true
    }
]

const prefersStillness = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** 53.4 below a hundred degrees, 812 above. */
const degrees = (temperature) =>
    temperature < 99.95
        ? temperature.toFixed(1)
        : String(Math.round(temperature))

function duration(seconds) {
    const minutes = Math.floor(seconds / 60)
    const hours = Math.floor(minutes / 60)
    return hours > 0 ? `${hours} h ${minutes % 60} min` : `${minutes} min`
}

const cellsBurnt = (count) =>
    count === 1 ? 'One cell has burnt out' : `${count} cells have burnt out`

/** Everything the page shows about the model at one moment. */
function read(model, since, speed) {
    const temperatures = Array.from(model.temperature)
    const lost = temperatures.map((_, index) => model.isLost(index))

    let hottestCell = 0
    let coolest = Infinity
    let burning = 0
    let shorted = -1
    let othersHottest = -Infinity
    let othersPeak = -Infinity
    temperatures.forEach((temperature, index) => {
        if (temperature > temperatures[hottestCell]) hottestCell = index
        if (temperature < coolest) coolest = temperature
        if (model.isBurning(index)) burning++
        if (lost[index]) return
        if (model.hasFault(index)) {
            shorted = index
        } else {
            othersHottest = Math.max(othersHottest, temperature)
            othersPeak = Math.max(othersPeak, model.peak[index])
        }
    })

    return {
        temperatures,
        lost,
        lostCount: model.lostCount,
        hottest: temperatures[hottestCell],
        hottestCell,
        coolest,
        burning,
        shorted,
        othersHottest,
        othersPeak,
        heatIn: model.heatIn,
        heatOut: model.heatOut,
        elapsed: model.time - since,
        speed: Math.round(speed),
        tripped: model.tripped
    }
}

/**
 * What a screen reader is told when the news changes kind. The sentence on
 * the page carries numbers that change many times a second; these do not.
 */
const SPOKEN = {
    lost: 'The pack is lost.',
    burning: 'Thermal runaway.',
    shorted: 'A short circuit is heating a cell.',
    spreading: 'Cells have burnt out and the rest are heating themselves.',
    contained: 'Contained.',
    holding: 'A cell has burnt out. The others are holding.',
    tripped: 'The battery management system stopped the current.',
    'self-heating': 'Far too hot: the cells are heating themselves.',
    'too-hot': 'Too hot.'
}

/** Says, in a sentence, what the pack is doing. */
function describe(reading, load) {
    const count = reading.temperatures.length
    const hottest = Math.round(reading.hottest)
    const spread = reading.hottest - reading.coolest

    if (reading.lostCount === count) {
        return {
            kind: 'lost',
            tone: 'alarm',
            text: `The pack is lost: all ${count} cells have burnt out.`
        }
    }
    if (reading.burning > 0) {
        const where =
            reading.burning === 1
                ? `a cell is burning at ${hottest} °C`
                : `${reading.burning} cells are burning, the hottest at ${hottest} °C`
        return {
            kind: 'burning',
            tone: 'alarm',
            text: `Thermal runaway: ${where}.`
        }
    }
    if (reading.shorted >= 0) {
        const cell = reading.shorted
        return {
            kind: 'shorted',
            tone: 'alarm',
            text: `A short circuit is heating cell ${cell + 1}: ${Math.round(reading.temperatures[cell])} °C and climbing.`
        }
    }
    if (reading.lostCount > 0) {
        const others = Math.round(reading.othersHottest)
        if (reading.othersHottest >= LIMITS.selfHeating) {
            return {
                kind: 'spreading',
                tone: 'alarm',
                text: `${cellsBurnt(reading.lostCount)}, and the rest are at ${others} °C: hot enough to heat themselves.`
            }
        }
        if (reading.othersHottest < reading.othersPeak - 2) {
            return {
                kind: 'contained',
                tone: 'ok',
                text: `Contained. ${cellsBurnt(reading.lostCount)}; the others peaked at ${Math.round(reading.othersPeak)} °C and are cooling.`
            }
        }
        return {
            kind: 'holding',
            tone: 'warn',
            text: `${cellsBurnt(reading.lostCount)}. The others are holding: the hottest has reached ${others} °C.`
        }
    }
    if (reading.tripped) {
        return {
            kind: 'tripped',
            tone: 'warn',
            text: `The battery management system stopped the current at ${LIMITS.operating} °C. Lower the load, or cool the pack better.`
        }
    }
    if (reading.hottest >= LIMITS.selfHeating) {
        return {
            kind: 'self-heating',
            tone: 'alarm',
            text: `Far too hot. At ${hottest} °C the cells have begun to heat themselves.`
        }
    }
    if (reading.hottest >= LIMITS.operating) {
        return {
            kind: 'too-hot',
            tone: 'warn',
            text: `Too hot: ${hottest} °C in the hottest cell, above the ${LIMITS.operating} °C limit.`
        }
    }
    if (load === 0) {
        return {
            kind: 'resting',
            tone: 'ok',
            text: `At rest: no current, and ${hottest} °C in the hottest cell.`
        }
    }
    if (spread > WANTED_SPREAD) {
        return {
            kind: 'uneven',
            tone: 'warn',
            text: `Within limits at ${hottest} °C, but ${spread.toFixed(1)} K across the pack is more than the ${WANTED_SPREAD} K usually allowed.`
        }
    }
    return {
        kind: 'ok',
        tone: 'ok',
        text: `Within limits: ${hottest} °C in the hottest cell and ${spread.toFixed(1)} K across the pack.`
    }
}

/** A slider with its name, its value and a line of explanation. */
function Slider({ id, name, value, shown, note, onChange, ...range }) {
    const filled = ((value - range.min) / (range.max - range.min)) * 100
    return (
        <div className="lab-control">
            <div className="lab-control-head">
                <label className="label" htmlFor={id}>
                    {name}
                </label>
                <output htmlFor={id}>{shown}</output>
            </div>
            <input
                id={id}
                type="range"
                value={value}
                style={{ '--filled': `${filled}%` }}
                onChange={(event) => onChange(Number(event.target.value))}
                {...range}
            />
            <p className="lab-control-note">{note}</p>
        </div>
    )
}

/** The heat balance of one cell, set as mathematics, a term to a line. */
function HeatBalance() {
    // Brackets of ordinary size, whatever stands between them
    const bracket = (mark) => <mo stretchy="false">{mark}</mo>
    const neighbour = (
        <msub>
            <mi>T</mi>
            <mi>n</mi>
        </msub>
    )

    return (
        <math
            className="lab-equation"
            display="block"
            aria-label="Mass times specific heat times the rate of change of temperature equals the heat of the current, plus the heat of the cell’s own reaction, plus the heat exchanged with each neighbour by conduction and by radiation, minus the heat taken by the air and the cold plate."
        >
            <mtable displaystyle="true">
                <mtr>
                    <mtd>
                        <mi>m</mi>
                        <mi>c</mi>
                        <mfrac>
                            <mrow>
                                <mi>d</mi>
                                <mi>T</mi>
                            </mrow>
                            <mrow>
                                <mi>d</mi>
                                <mi>t</mi>
                            </mrow>
                        </mfrac>
                    </mtd>
                    <mtd>
                        <mo>=</mo>
                        <msup>
                            <mi>I</mi>
                            <mn>2</mn>
                        </msup>
                        <mi>R</mi>
                        <mo>+</mo>
                        <mi>q</mi>
                        {bracket('(')}
                        <mi>T</mi>
                        {bracket(')')}
                    </mtd>
                </mtr>
                <mtr>
                    <mtd />
                    <mtd>
                        <mo>+</mo>
                        <munder>
                            <mo>∑</mo>
                            <mi>n</mi>
                        </munder>
                        {bracket('[')}
                        <mi>G</mi>
                        {bracket('(')}
                        {neighbour}
                        <mo>−</mo>
                        <mi>T</mi>
                        {bracket(')')}
                        <mo>+</mo>
                        <mi>σ</mi>
                        <mi>ε</mi>
                        <mi>A</mi>
                        <mi>F</mi>
                        {bracket('(')}
                        <msubsup>
                            <mi>T</mi>
                            <mi>n</mi>
                            <mn>4</mn>
                        </msubsup>
                        <mo>−</mo>
                        <msup>
                            <mi>T</mi>
                            <mn>4</mn>
                        </msup>
                        {bracket(')')}
                        {bracket(']')}
                    </mtd>
                </mtr>
                <mtr>
                    <mtd />
                    <mtd>
                        <mo>−</mo>
                        {bracket('(')}
                        <mi>h</mi>
                        <msup>
                            <mi>A</mi>
                            <mo>′</mo>
                        </msup>
                        <mo>+</mo>
                        <msub>
                            <mi>G</mi>
                            <mi>p</mi>
                        </msub>
                        {bracket(')')}
                        {bracket('(')}
                        <mi>T</mi>
                        <mo>−</mo>
                        <msub>
                            <mi>T</mi>
                            <mi>∞</mi>
                        </msub>
                        {bracket(')')}
                    </mtd>
                </mtr>
            </mtable>
        </math>
    )
}

/** The numbers the model is built on, read from the model itself. */
const ASSUMPTIONS = [
    [
        'Cell',
        `21700 format: ${CELL_SPEC.mass * 1000} g, ${CELL_SPEC.specificHeat} J/(kg·K), ${CELL_SPEC.capacity} A·h, ${CELL_SPEC.resistance * 1000} mΩ`
    ],
    ['Air and coolant', `${SURROUNDINGS.temperature} °C`],
    [
        'Cooling',
        `${COOLING.air.coefficient} W/(m²·K) in still air, ${COOLING.fan.coefficient} with a fan; a cold plate takes ${COOLING.plate.plate} W/K from every cell`
    ],
    [
        'Self-heating',
        `one Arrhenius reaction through ${REACTION.slow.rate * 60} K/min at ${REACTION.slow.temperature} °C and ${REACTION.fast.rate} K/s at ${REACTION.fast.temperature} °C`
    ],
    [
        'A failing cell',
        `keeps ${REACTION.energy / 1000} kJ of its heat, enough to reach about 800 °C; a short circuit starts it with ${FAULT.power} W`
    ],
    ['Battery management', `stops the current at ${LIMITS.operating} °C`]
]

/**
 * The thermal lab: a live model of the pack that the visitor operates.
 * The model is in src/lab/model.js and knows nothing of the page; this
 * component runs it, shows it, and puts the controls in the visitor's hands.
 */
function ThermalLab() {
    const [model] = useState(() => createPackModel(hexagonalPack(2), STARTING))
    const [palette] = useState(() => readLabPalette(document.documentElement))
    const [settings, setSettings] = useState(STARTING)
    const [running, setRunning] = useState(() => !prefersStillness())
    const [reading, setReading] = useState(() => read(model, 0, TIME_LAPSE))
    const [pointed, setPointed] = useState(-1)
    /** 'loading' until the 3D pack is drawn, then 'ready'; 'flat' without WebGL */
    const [stage, setStage] = useState('loading')

    const labElement = useRef(null)
    const stageElement = useRef(null)
    const packCanvas = useRef(null)
    const chartCanvas = useRef(null)
    const scene = useRef(null)
    const chart = useRef(null)
    const isRunning = useRef(running)
    /** The model time at which the clock on the page was last set to zero */
    const since = useRef(0)

    useEffect(() => {
        isRunning.current = running
    }, [running])

    const showNow = useCallback(() => {
        setReading(read(model, since.current, TIME_LAPSE))
    }, [model])

    const startFault = useCallback(
        (cell) => {
            let target = cell
            if (typeof target !== 'number') {
                // With no cell chosen, the fault starts in the hottest cell
                // that is still whole: in an even pack, the middle one.
                const middle = model.cells.findIndex((each) => each.ring === 0)
                const order = [middle, ...model.cells.keys()]
                target = -1
                for (const index of order) {
                    if (model.isLost(index) || model.hasFault(index)) continue
                    const hotter =
                        target < 0 ||
                        model.temperature[index] >
                            model.temperature[target] + 0.01
                    if (hotter) target = index
                }
                if (target < 0) return
            }
            model.startFault(target)
            setRunning(true)
        },
        [model]
    )

    // ── The model's clock, the picture and the chart ────────────────────────
    useEffect(() => {
        const styles = getComputedStyle(stageElement.current)
        const token = (name) => styles.getPropertyValue(name).trim()
        const drawing = createChart(chartCanvas.current, {
            font: token('--font-mono'),
            colours: {
                grid: token('--night-line'),
                text: token('--on-night-muted'),
                hot: token('--accent-on-night'),
                cool: token('--on-night-soft'),
                band: `color-mix(in srgb, ${token('--accent-on-night')} 14%, transparent)`
            }
        })
        chart.current = drawing

        const view = {
            get temperature() {
                return model.temperature
            },
            get gap() {
                return model.settings.gap
            },
            get cooling() {
                return model.settings.cooling
            },
            isLost: model.isLost,
            isBurning: model.isBurning
        }

        let frame = 0
        let previous = 0
        let speed = TIME_LAPSE
        let sinceRead = 0
        let packInSight = true

        const tick = (now) => {
            frame = requestAnimationFrame(tick)
            const seconds = previous
                ? Math.min((now - previous) / 1000, 0.05)
                : 0
            previous = now

            if (isRunning.current) {
                // The time-lapse slows at once when something happens fast,
                // and picks up again gradually.
                const wanted = Math.max(
                    SLOWEST_TIME_LAPSE,
                    Math.min(TIME_LAPSE, SHOWN_RATE / model.fastestChange)
                )
                speed =
                    wanted < speed
                        ? wanted
                        : speed +
                          (wanted - speed) * (1 - Math.exp(-seconds * 3))
                model.advance(seconds * speed)

                let hottest = -Infinity
                let coolest = Infinity
                for (const temperature of model.temperature) {
                    if (temperature > hottest) hottest = temperature
                    if (temperature < coolest) coolest = temperature
                }
                drawing.add(model.time - since.current, hottest, coolest)
            }

            if (packInSight) scene.current?.draw(view, seconds)
            drawing.draw()

            sinceRead += seconds
            if (sinceRead >= READ_EVERY) {
                sinceRead = 0
                setReading(read(model, since.current, speed))
            }
        }

        // Nothing runs while the lab is off screen, and the pack is not
        // drawn while it alone is: on a phone the figures and the chart are
        // a screen further down, and they have to keep moving.
        const watching = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                if (entry.target === stageElement.current) {
                    packInSight = entry.isIntersecting
                } else if (entry.isIntersecting && !frame) {
                    previous = 0
                    frame = requestAnimationFrame(tick)
                } else if (!entry.isIntersecting && frame) {
                    cancelAnimationFrame(frame)
                    frame = 0
                }
            }
        })
        watching.observe(labElement.current)
        watching.observe(stageElement.current)

        const resizing = new ResizeObserver(() => {
            drawing.resize()
            drawing.draw()
        })
        resizing.observe(chartCanvas.current)

        return () => {
            cancelAnimationFrame(frame)
            watching.disconnect()
            resizing.disconnect()
            chart.current = null
        }
    }, [model])

    // ── The 3D pack, loaded when the lab is about to be seen ────────────────
    useEffect(() => {
        let cancelled = false
        let created = null

        const waiting = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting) return
                waiting.disconnect()
                import('../three/labScene.js')
                    .then(({ createLabScene }) => {
                        if (cancelled) return
                        created = createLabScene(packCanvas.current, {
                            palette,
                            reducedMotion: prefersStillness(),
                            onPick: startFault,
                            onHover: setPointed,
                            onReady: () => setStage('ready')
                        })
                        scene.current = created
                    })
                    .catch(() => {
                        // No WebGL: the pack is drawn flat instead.
                        if (!cancelled) setStage('flat')
                    })
            },
            { rootMargin: '600px 0px' }
        )
        waiting.observe(stageElement.current)

        return () => {
            cancelled = true
            waiting.disconnect()
            created?.dispose()
            scene.current = null
        }
    }, [palette, startFault])

    // ── What the controls do ────────────────────────────────────────────────
    const change = (changes) => {
        model.set(changes)
        setSettings((current) => ({ ...current, ...changes }))
    }

    const restart = () => {
        model.reset()
        since.current = 0
        chart.current?.clear()
        showNow()
    }

    const skipAhead = () => {
        model.settle()
        chart.current?.clear()
        showNow()
    }

    const play = (scenario) => {
        model.set(scenario.settings)
        setSettings(scenario.settings)
        model.reset()
        // The pack is shown as it is once it has settled under this load.
        model.settle()
        since.current = model.time
        chart.current?.clear()
        if (scenario.fault) startFault()
        setRunning(true)
        showNow()
    }

    const status = describe(reading, settings.load)
    const current = settings.load * CELL_SPEC.capacity
    const cooling = COOLING[settings.cooling]
    const pointedCell = pointed >= 0 ? pointed : reading.hottestCell

    return (
        <Section
            id="lab"
            number="03"
            label="Thermal lab"
            tone="night"
            title={
                <>
                    Run the pack <em>yourself</em>
                </>
            }
            lead={lab.lead}
            wide={
                <div className="lab" data-reveal ref={labElement}>
                    <div className={`lab-stage is-${stage}`} ref={stageElement}>
                        {stage === 'flat' ? (
                            <PackMap
                                reading={reading}
                                gap={settings.gap}
                                palette={palette}
                                onPick={startFault}
                                onPoint={setPointed}
                            />
                        ) : (
                            <canvas
                                ref={packCanvas}
                                role="img"
                                aria-label="The cell pack, each cell coloured by its temperature"
                            />
                        )}

                        <p className="label lab-clock">
                            {duration(reading.elapsed)}
                            <span>
                                {running
                                    ? `time-lapse ×${reading.speed}`
                                    : 'paused'}
                            </span>
                        </p>

                        <p className="label lab-pointed">
                            {pointed >= 0 ? `Cell ${pointed + 1}` : 'Hottest'}
                            <span>
                                {degrees(reading.temperatures[pointedCell])} °C
                            </span>
                        </p>

                        <div className="lab-legend" aria-hidden="true">
                            <div
                                className="lab-legend-scale"
                                style={{ background: legendGradient(palette) }}
                            />
                            <div className="lab-legend-marks label">
                                {LEGEND_MARKS.map((mark) => (
                                    <span
                                        key={mark}
                                        style={{
                                            left: `${scalePosition(mark) * 100}%`
                                        }}
                                    >
                                        {mark}
                                    </span>
                                ))}
                                <span className="lab-legend-unit">°C</span>
                            </div>
                        </div>

                        <p className="label lab-hint">
                            <span className="hint-for-mouse">
                                Click a cell to start a fault in it
                            </span>
                            <span className="hint-for-touch">
                                Tap a cell to start a fault in it
                            </span>
                        </p>
                    </div>

                    <div className="lab-controls">
                        <Slider
                            id="lab-load"
                            name="Load"
                            min={0}
                            max={3}
                            step={0.1}
                            value={settings.load}
                            shown={`${settings.load.toFixed(1)} C`}
                            note={`${current.toFixed(1)} A through every cell, ${heatMade(settings.load).toFixed(1)} W of heat in each`}
                            onChange={(load) => change({ load })}
                        />

                        <div
                            className="lab-control"
                            role="radiogroup"
                            aria-labelledby="lab-cooling"
                        >
                            <p className="label" id="lab-cooling">
                                Cooling
                            </p>
                            <div className="lab-choices">
                                {Object.entries(COOLING).map(
                                    ([key, option]) => (
                                        <label className="lab-choice" key={key}>
                                            <input
                                                type="radio"
                                                name="lab-cooling"
                                                value={key}
                                                checked={
                                                    settings.cooling === key
                                                }
                                                onChange={() =>
                                                    change({ cooling: key })
                                                }
                                            />
                                            <span>{option.name}</span>
                                        </label>
                                    )
                                )}
                            </div>
                            <p className="lab-control-note">
                                {cooling.plate > 0
                                    ? `A plate at ${SURROUNDINGS.temperature} °C takes ${cooling.plate} W/K from every cell`
                                    : `${cooling.coefficient} W/(m²·K) to air at ${SURROUNDINGS.temperature} °C`}
                            </p>
                        </div>

                        <Slider
                            id="lab-gap"
                            name="Spacing"
                            min={0.5}
                            max={8}
                            step={0.5}
                            value={settings.gap}
                            shown={`${settings.gap.toFixed(1)} mm`}
                            note="The gap between one cell and the next"
                            onChange={(gap) => change({ gap })}
                        />

                        <label className="lab-switch">
                            <input
                                type="checkbox"
                                checked={settings.bms}
                                onChange={(event) =>
                                    change({ bms: event.target.checked })
                                }
                            />
                            <span className="lab-switch-track" aria-hidden />
                            <span className="lab-switch-name">
                                <span className="label">
                                    Battery management
                                </span>
                                <span className="lab-control-note">
                                    Stops the current at {LIMITS.operating} °C
                                </span>
                            </span>
                        </label>

                        <div className="lab-actions">
                            <button
                                className="button button-accent"
                                type="button"
                                onClick={startFault}
                            >
                                Start a fault
                            </button>
                            <button
                                className="button button-outline"
                                type="button"
                                onClick={restart}
                            >
                                Reset
                            </button>
                        </div>
                        <div className="lab-more">
                            <button
                                type="button"
                                onClick={() => setRunning(!running)}
                            >
                                {running ? 'Pause' : 'Run'}
                            </button>
                            <button type="button" onClick={skipAhead}>
                                Skip to a steady state
                            </button>
                        </div>
                    </div>

                    <p className={`lab-status is-${status.tone}`}>
                        {status.text}
                    </p>
                    <p className="visually-hidden" role="status">
                        {SPOKEN[status.kind] ?? ''}
                    </p>

                    <dl className="lab-readings">
                        <div
                            className={
                                reading.hottest >= LIMITS.operating
                                    ? 'is-over'
                                    : ''
                            }
                        >
                            <dt className="label">Hottest cell</dt>
                            <dd>{degrees(reading.hottest)} °C</dd>
                        </div>
                        <div>
                            <dt className="label">Across the pack</dt>
                            <dd>
                                {degrees(reading.hottest - reading.coolest)} K
                            </dd>
                        </div>
                        <div>
                            <dt className="label">Heat made</dt>
                            <dd>{Math.round(reading.heatIn)} W</dd>
                        </div>
                        <div>
                            <dt className="label">Heat removed</dt>
                            <dd>{Math.round(reading.heatOut)} W</dd>
                        </div>
                        <div>
                            <dt className="label">Cells lost</dt>
                            <dd>
                                {reading.lostCount} of{' '}
                                {reading.temperatures.length}
                            </dd>
                        </div>
                    </dl>

                    <figure className="lab-chart">
                        <figcaption className="label">
                            <span className="lab-key is-hot">Hottest cell</span>
                            <span className="lab-key is-cool">
                                Coolest cell
                            </span>
                            <span className="lab-key is-limit">
                                {LIMITS.operating} °C limit
                            </span>
                        </figcaption>
                        <canvas
                            ref={chartCanvas}
                            role="img"
                            aria-label="The temperatures of the hottest and the coolest cell over time"
                        />
                    </figure>

                    <details className="lab-notes">
                        <summary>{lab.notes.title}</summary>
                        <div className="lab-notes-body">
                            <div className="prose">
                                <p>{lab.notes.how}</p>
                                <HeatBalance />
                                <p className="lab-equation-key">
                                    <math>
                                        <mi>G</mi>
                                    </math>{' '}
                                    is the conduction through the air of a gap,{' '}
                                    <math>
                                        <mi>F</mi>
                                    </math>{' '}
                                    the share of a cell’s radiation that lands
                                    on its neighbour,{' '}
                                    <math>
                                        <msup>
                                            <mi>A</mi>
                                            <mo>′</mo>
                                        </msup>
                                    </math>{' '}
                                    the surface the air can reach, and{' '}
                                    <math>
                                        <msub>
                                            <mi>G</mi>
                                            <mi>p</mi>
                                        </msub>
                                    </math>{' '}
                                    what the cold plate takes.
                                </p>
                                <p>{lab.notes.leftOut}</p>
                            </div>
                            <dl className="lab-assumptions">
                                {ASSUMPTIONS.map(([name, value]) => (
                                    <div key={name}>
                                        <dt className="label">{name}</dt>
                                        <dd>{value}</dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    </details>
                </div>
            }
        >
            <div className="lab-scenarios" data-reveal>
                <p className="label">Or watch one</p>
                <div className="lab-scenario-list">
                    {SCENARIOS.map((scenario) => (
                        <button
                            className="lab-scenario"
                            type="button"
                            key={scenario.name}
                            onClick={() => play(scenario)}
                        >
                            {scenario.name}
                        </button>
                    ))}
                </div>
            </div>
        </Section>
    )
}

export default ThermalLab
