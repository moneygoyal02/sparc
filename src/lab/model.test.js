/**
 * Checks on the thermal model. Run with `npm test`.
 */

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { hexagonalPack } from '../three/layout.js'
import {
    CELL_SPEC,
    COOLING,
    HEAT_CAPACITY,
    LIMITS,
    REACTION,
    SURROUNDINGS,
    createPackModel,
    gapConductance,
    heatMade,
    selfHeatingRate,
    viewFactor
} from './model.js'

const pack = (settings) => createPackModel(hexagonalPack(2), settings)
const middleOf = (model) => model.cells.findIndex((cell) => cell.ring === 0)
const hottest = (model) => Math.max(...model.temperature)
const coolest = (model) => Math.min(...model.temperature)
const ambient = SURROUNDINGS.temperature

/** Whether two numbers agree to within the given fraction. */
function assertClose(actual, expected, fraction, message) {
    const allowed = Math.abs(expected) * fraction
    assert.ok(
        Math.abs(actual - expected) <= allowed,
        `${message}: ${actual} is not within ${fraction * 100}% of ${expected}`
    )
}

describe('the formulas', () => {
    it('gives the heat of a 2 C load', () => {
        // 10 A through 30 mΩ
        assertClose(heatMade(2), 3, 1e-9, 'heat made')
    })

    it('fits self-heating to its two milestones', () => {
        assertClose(
            selfHeatingRate(REACTION.slow.temperature),
            REACTION.slow.rate,
            1e-9,
            'slow milestone'
        )
        assertClose(
            selfHeatingRate(REACTION.fast.temperature),
            REACTION.fast.rate,
            1e-9,
            'fast milestone'
        )
        // Less than a thousandth of a kelvin an hour
        assert.ok(selfHeatingRate(25) < 3e-7, 'negligible at room temperature')
        assert.equal(selfHeatingRate(900), REACTION.fastestRate)
    })

    it('has the known view factor for cylinders that touch', () => {
        // (π/2 − 1)/π
        assertClose(viewFactor(1e-9), 0.18169, 1e-3, 'touching cylinders')
    })

    it('moves less heat across a wider gap', () => {
        assert.ok(gapConductance(0.001) > gapConductance(0.004))
        assert.ok(viewFactor(0.001) > viewFactor(0.004))
    })
})

describe('one cell on its own', () => {
    it('settles where the heat made equals the heat lost to the air', () => {
        const model = createPackModel([{ neighbours: [] }], {
            load: 1,
            cooling: 'air',
            bms: false
        })
        model.settle(24)

        const area =
            Math.PI * CELL_SPEC.diameter * CELL_SPEC.length +
            (2 * Math.PI * CELL_SPEC.diameter ** 2) / 4
        const expected =
            ambient + heatMade(1) / (COOLING.air.coefficient * area)
        assertClose(model.temperature[0], expected, 2e-3, 'steady temperature')
    })

    it('warms at I²R/mc before it has lost any heat', () => {
        const model = createPackModel([{ neighbours: [] }], { load: 2 })
        model.step(0.1)
        assertClose(
            model.temperature[0] - ambient,
            (heatMade(2) * 0.1) / HEAT_CAPACITY,
            1e-4,
            'first step'
        )
    })
})

describe('the pack under load', () => {
    it('conserves energy', () => {
        const model = pack({ load: 1.5, cooling: 'fan', bms: false })
        model.advance(1800)

        let stored = 0
        for (const temperature of model.temperature) {
            stored += HEAT_CAPACITY * (temperature - ambient)
        }
        assertClose(
            stored,
            model.energyIn - model.energyOut,
            1e-3,
            'heat stored'
        )
    })

    it('keeps like cells at like temperatures', () => {
        const model = pack({ load: 1, cooling: 'air' })
        model.advance(3600)

        const byKind = new Map()
        model.cells.forEach((cell, index) => {
            const kind = `${cell.ring}/${cell.neighbours.length}`
            if (!byKind.has(kind)) byKind.set(kind, [])
            byKind.get(kind).push(model.temperature[index])
        })
        for (const [kind, temperatures] of byKind) {
            const spread = Math.max(...temperatures) - Math.min(...temperatures)
            assert.ok(spread < 1e-6, `cells of kind ${kind} differ`)
        }
    })

    it('runs warmest in the middle', () => {
        const model = pack({ load: 1, cooling: 'air' })
        model.settle()
        const middle = middleOf(model)
        assert.equal(model.temperature[middle], hottest(model))
        assert.ok(hottest(model) - coolest(model) > 1)
    })

    it('is cooler and more even on a cold plate than in still air', () => {
        const inAir = pack({ load: 1, cooling: 'air' })
        const onPlate = pack({ load: 1, cooling: 'plate' })
        inAir.settle()
        onPlate.settle()

        assert.ok(hottest(onPlate) < hottest(inAir))
        assert.ok(
            hottest(onPlate) - coolest(onPlate) <
                hottest(inAir) - coolest(inAir)
        )
    })

    it('is cooler with the cells further apart', () => {
        const tight = pack({ load: 1, cooling: 'air', gap: 1 })
        const spaced = pack({ load: 1, cooling: 'air', gap: 6 })
        tight.settle()
        spaced.settle()
        assert.ok(hottest(spaced) < hottest(tight))
    })
})

describe('the battery management system', () => {
    it('stops the current at the operating limit', () => {
        const model = pack({ load: 3, cooling: 'air', bms: true })
        model.advance(3600)
        assert.ok(model.tripped)
        assert.ok(Math.max(...model.peak) < LIMITS.operating + 5)
        assert.equal(model.lostCount, 0)
    })

    it('is re-armed when the settings change', () => {
        const model = pack({ load: 3, cooling: 'air', bms: true })
        model.advance(3600)
        model.set({ cooling: 'plate' })
        assert.equal(model.tripped, false)
    })

    it('lets an overloaded pack destroy itself when switched off', () => {
        const model = pack({ load: 3, cooling: 'air', bms: false })
        model.advance(3600)
        assert.equal(model.lostCount, model.cells.length)
    })
})

describe('a fault in one cell', () => {
    it('releases the cell’s heat and peaks near 800 °C', () => {
        const model = pack({ load: 1, cooling: 'plate' })
        model.settle()
        const middle = middleOf(model)
        model.startFault(middle)
        model.advance(600)

        assert.ok(model.isLost(middle))
        assert.ok(model.peak[middle] > 700 && model.peak[middle] < 850)
    })

    it('stays in that cell when the pack is cooled', () => {
        const model = pack({ load: 2, cooling: 'plate' })
        model.settle()
        model.startFault(middleOf(model))
        model.advance(2 * 3600)

        assert.equal(model.lostCount, 1)
        const others = [...model.peak].filter(
            (_, index) => index !== middleOf(model)
        )
        assert.ok(Math.max(...others) < LIMITS.selfHeating)
    })

    it('takes the whole pack when the pack is already hot', () => {
        const model = pack({ load: 1.6, cooling: 'air', bms: false })
        model.settle()
        assert.equal(model.lostCount, 0, 'whole before the fault')
        assert.ok(hottest(model) > 90)

        model.startFault(middleOf(model))
        model.advance(2 * 3600)
        assert.equal(model.lostCount, model.cells.length)
    })
})
