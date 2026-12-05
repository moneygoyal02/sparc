/**
 * Runs the 3D cell pack on a canvas, with plain three.js: the renderer, the
 * frame loop, and the pointer. The pack itself is built in pack.js and what
 * it does from moment to moment is decided by a view from views.js.
 *
 * Dragging turns the pack. Where the view allows it, pointing at a cell
 * warms it and pressing one sets off a runaway.
 */

import {
    MathUtils,
    NeutralToneMapping,
    PCFShadowMap,
    Raycaster,
    Vector2,
    WebGLRenderer
} from 'three'
import { createPack } from './pack.js'
import { createView } from './views.js'

const { clamp, damp } = MathUtils

/** A press that travels less than this many pixels counts as a click. */
const CLICK_SLOP = 6

/**
 * Draws the pack on the given canvas, showing the named view.
 *
 * Returns `setView(name)` to switch views, `setPulledApart(amount)` to pull
 * the cells apart (0 to 1), and `dispose()` to stop and free everything.
 */
export function createCellCluster(
    canvas,
    { view = 'hero', reducedMotion = false, onReady } = {}
) {
    // ── Renderer ────────────────────────────────────────────────────────────
    const renderer = new WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance'
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearAlpha(0)
    // Shader diagnostics are for development; skipping them starts faster.
    renderer.debug.checkShaderErrors = import.meta.env.DEV
    renderer.toneMapping = NeutralToneMapping
    renderer.shadowMap.enabled = true
    // The filtered kind: plain shadow maps leave ragged edges on the cells.
    renderer.shadowMap.type = PCFShadowMap

    const pack = createPack(renderer, canvas)
    const { pose } = pack

    // ── State ───────────────────────────────────────────────────────────────
    const pointer = new Vector2()
    const raycaster = new Raycaster()
    let viewName = view
    let activeView = createView(viewName, pack)
    let pulledApart = 0
    let pointerOnCanvas = false
    let dragging = false
    let dragX = 0
    let pressedAt = null
    let turnVelocity = activeView.turnSpeed
    let wantedLeanX = 0
    let wantedLeanZ = 0
    let previousTime = 0
    let announced = false

    function resize() {
        const holder = canvas.parentElement
        const width = Math.max(1, holder.clientWidth)
        const height = Math.max(1, holder.clientHeight)
        renderer.setSize(width, height, false)
        pack.setAspect(width / height)
    }

    function findPointedCell() {
        raycaster.setFromCamera(pointer, pack.camera)
        const hit = raycaster.intersectObject(pack.wraps)[0]
        return hit ? hit.instanceId : -1
    }

    /** Moves everything on by the given time. */
    function advance(seconds) {
        const { rest } = activeView

        // The pose eases towards where the view rests; scrolling away from
        // the pack pulls its cells apart on top of that.
        pose.spread = damp(
            pose.spread,
            Math.max(rest.spread, pulledApart * 0.8),
            5,
            seconds
        )
        pose.lift = damp(
            pose.lift,
            Math.max(rest.lift, pulledApart),
            5,
            seconds
        )
        pose.mesh = damp(pose.mesh, rest.mesh, 6, seconds)
        pose.elevation = damp(
            pose.elevation,
            rest.elevation + pulledApart * 12,
            4,
            seconds
        )

        // Turning: a drag sets the speed, which then settles back to a drift.
        if (dragging) {
            turnVelocity = damp(turnVelocity, 0, 12, seconds)
        } else {
            turnVelocity = damp(
                turnVelocity,
                activeView.turnSpeed,
                1.6,
                seconds
            )
            pose.turn += turnVelocity * seconds
        }

        // A slight lean towards the pointer.
        pose.leanX = damp(pose.leanX, wantedLeanX, 3, seconds)
        pose.leanZ = damp(pose.leanZ, wantedLeanZ, 3, seconds)

        // The pack turns under a resting pointer, so the cell is found afresh.
        const warming = activeView.pointerWarms && pointerOnCanvas
        activeView.update(seconds, warming ? findPointedCell() : -1)
        if (activeView.spreadsHeat) pack.heatField.step(seconds)
    }

    function draw() {
        pack.apply()
        renderer.render(pack.scene, pack.camera)
        if (!announced) {
            announced = true
            onReady?.()
        }
    }

    function frame(time) {
        const seconds = Math.min((time - previousTime) / 1000 || 0, 0.05)
        previousTime = time
        advance(seconds)
        draw()
    }

    /** For reduced motion: a single picture taken a few seconds into the view. */
    function drawStill() {
        for (let step = 0; step < 60; step++) advance(0.05)
        pose.turn = 0.35
        draw()
    }

    // ── Pointer ─────────────────────────────────────────────────────────────
    function followPointer(event) {
        const bounds = canvas.getBoundingClientRect()
        pointer.set(
            ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
            -((event.clientY - bounds.top) / bounds.height) * 2 + 1
        )
        pointerOnCanvas = true
    }

    function onPointerMove(event) {
        followPointer(event)
        if (dragging) {
            const moved = (event.clientX - dragX) * 0.008
            dragX = event.clientX
            pose.turn += moved
            turnVelocity = clamp(moved * 60, -4, 4)
        }
    }

    function onPointerDown(event) {
        followPointer(event)
        dragging = true
        dragX = event.clientX
        pressedAt = { x: event.clientX, y: event.clientY }
        canvas.setPointerCapture(event.pointerId)
    }

    function onPointerUp(event) {
        dragging = false
        if (canvas.hasPointerCapture(event.pointerId)) {
            canvas.releasePointerCapture(event.pointerId)
        }

        // A press without a drag is a click on whatever cell is under it.
        const travelled = pressedAt
            ? Math.hypot(
                  event.clientX - pressedAt.x,
                  event.clientY - pressedAt.y
              )
            : Infinity
        pressedAt = null
        if (travelled < CLICK_SLOP && event.type === 'pointerup') {
            const cell = findPointedCell()
            if (cell >= 0) activeView.press?.(cell)
        }

        // A finger, unlike a mouse, is gone once it lifts.
        if (event.pointerType !== 'mouse') pointerOnCanvas = false
    }

    function onPointerLeave() {
        if (!dragging) pointerOnCanvas = false
    }

    function onWindowPointerMove(event) {
        if (event.pointerType !== 'mouse') return
        wantedLeanZ = (event.clientX / window.innerWidth - 0.5) * -0.07
        wantedLeanX = (event.clientY / window.innerHeight - 0.5) * 0.07
    }

    // ── Running ─────────────────────────────────────────────────────────────
    const resizeObserver = new ResizeObserver(() => {
        resize()
        draw()
    })
    resizeObserver.observe(canvas.parentElement)
    resize()

    // Only animate while the canvas is on screen.
    const visibilityObserver = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
            previousTime = 0
            renderer.setAnimationLoop(frame)
        } else {
            renderer.setAnimationLoop(null)
        }
    })

    if (reducedMotion) {
        drawStill()
    } else {
        visibilityObserver.observe(canvas)
        canvas.addEventListener('pointermove', onPointerMove)
        canvas.addEventListener('pointerdown', onPointerDown)
        canvas.addEventListener('pointerup', onPointerUp)
        canvas.addEventListener('pointercancel', onPointerUp)
        canvas.addEventListener('pointerleave', onPointerLeave)
        window.addEventListener('pointermove', onWindowPointerMove)
    }

    return {
        setView(name) {
            if (name === viewName) return
            viewName = name

            // Clear what only the previous view used.
            pack.runaway.stop()
            pack.hop.fill(0)
            pose.cooled = -1
            pose.scanShown = 0
            activeView = createView(name, pack)

            if (reducedMotion) drawStill()
        },

        setPulledApart(amount) {
            pulledApart = clamp(amount, 0, 1)
        },

        dispose() {
            renderer.setAnimationLoop(null)
            resizeObserver.disconnect()
            visibilityObserver.disconnect()
            canvas.removeEventListener('pointermove', onPointerMove)
            canvas.removeEventListener('pointerdown', onPointerDown)
            canvas.removeEventListener('pointerup', onPointerUp)
            canvas.removeEventListener('pointercancel', onPointerUp)
            canvas.removeEventListener('pointerleave', onPointerLeave)
            window.removeEventListener('pointermove', onWindowPointerMove)
            pack.dispose()
            renderer.dispose()
        }
    }
}
