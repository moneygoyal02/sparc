/**
 * The hero's 3D object: a pack of cylindrical cells, drawn with plain three.js.
 *
 * It turns slowly. Now and then a cell warms up, the heat spreads to the cells
 * it touches and fades again — the subject of the workshop in one picture.
 * Pointing at a cell warms it; dragging turns the pack.
 */

import {
    CanvasTexture,
    Color,
    DirectionalLight,
    DynamicDrawUsage,
    ExtrudeGeometry,
    Group,
    InstancedBufferAttribute,
    InstancedMesh,
    LatheGeometry,
    MathUtils,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    NeutralToneMapping,
    PCFSoftShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    Raycaster,
    Scene,
    Shape,
    Vector2,
    WebGLRenderer
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { createHeatField } from './heat.js'
import { CELL, hexagonalPack } from './layout.js'

const TRAY_THICKNESS = 0.2
const TURN_SPEED = 0.11 // radians per second when left alone
const HEATING = 7 // heat per second, under the pointer or during a pulse
const PULSE_LENGTH = 3.4 // seconds
const PULSE_HELD = 0.3 // part of a pulse already played when the page opens

/** How strongly a pulse heats over its life: a quick rise, then a slow fall. */
function pulseStrength(progress) {
    const rise = Math.min(1, progress / 0.12)
    const fall = 1 - MathUtils.smoothstep(progress, 0.4, 1)
    return rise * fall
}

/** Colours come from the page's design tokens, so the object follows the palette. */
function readPalette(element) {
    const styles = getComputedStyle(element)
    const token = (name, fallback) =>
        new Color(styles.getPropertyValue(name).trim() || fallback)

    return {
        cell: token('--scene-cell', '#f1eee7'),
        cap: token('--scene-cap', '#cfcbc2'),
        tray: token('--scene-tray', '#dedad0'),
        warm: token('--scene-warm', '#f3b98f'),
        hot: token('--scene-hot', '#e4532b'),
        shadow: token('--scene-shadow', '#2a2620')
    }
}

/** Points on a quarter-round, for the rounded edges of the turned profiles. */
function roundedCorner(
    centreX,
    centreY,
    radius,
    fromAngle,
    toAngle,
    steps = 5
) {
    const points = []
    for (let step = 0; step <= steps; step++) {
        const angle = fromAngle + ((toAngle - fromAngle) * step) / steps
        points.push(
            new Vector2(
                centreX + Math.cos(angle) * radius,
                centreY + Math.sin(angle) * radius
            )
        )
    }
    return points
}

/** The wrapped body of a cell: rounded base, crimp groove, rounded shoulder. */
function createWrapGeometry() {
    const { radius, height } = CELL
    const profile = [
        new Vector2(0, 0),
        ...roundedCorner(radius - 0.06, 0.06, 0.06, -Math.PI / 2, 0),
        new Vector2(radius, height - 0.46),
        new Vector2(radius - 0.034, height - 0.42),
        new Vector2(radius - 0.034, height - 0.36),
        new Vector2(radius, height - 0.32),
        ...roundedCorner(radius - 0.07, height - 0.07, 0.07, 0, Math.PI / 2),
        new Vector2(0.31, height)
    ]
    return new LatheGeometry(profile, 56)
}

/** The metal top of a cell with its raised terminal. */
function createCapGeometry() {
    const top = CELL.height - 0.012
    const profile = [
        new Vector2(0.325, top),
        new Vector2(0.215, top),
        ...roundedCorner(0.19, top + 0.035, 0.025, 0, Math.PI / 2, 3),
        new Vector2(0, top + 0.06)
    ]
    return new LatheGeometry(profile, 40)
}

/** A flat tray under the pack: a hexagon with rounded corners. */
function createTrayGeometry() {
    const cornerDistance = 2 * CELL.pitch
    const rounding = CELL.radius + 0.24
    const outline = new Shape()

    for (let corner = 0; corner < 6; corner++) {
        const angle = (corner * Math.PI) / 3
        outline.absarc(
            Math.cos(angle) * cornerDistance,
            Math.sin(angle) * cornerDistance,
            rounding,
            angle - Math.PI / 6,
            angle + Math.PI / 6,
            false
        )
    }
    outline.closePath()

    const bevel = 0.04
    const geometry = new ExtrudeGeometry(outline, {
        depth: TRAY_THICKNESS - 2 * bevel,
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel,
        bevelSegments: 3,
        curveSegments: 10
    })
    // Lay it flat, with its top face at floor level.
    geometry.rotateX(-Math.PI / 2)
    geometry.translate(0, -(TRAY_THICKNESS - bevel), 0)
    return geometry
}

/** A soft round shadow that sits the pack on the page. */
function createContactShadowTexture() {
    const size = 256
    const drawing = document.createElement('canvas')
    drawing.width = size
    drawing.height = size

    const context = drawing.getContext('2d')
    const middle = size / 2
    const fade = context.createRadialGradient(
        middle,
        middle,
        0,
        middle,
        middle,
        middle
    )
    fade.addColorStop(0, 'rgba(255, 255, 255, 0.36)')
    fade.addColorStop(0.55, 'rgba(255, 255, 255, 0.32)')
    fade.addColorStop(0.72, 'rgba(255, 255, 255, 0.14)')
    fade.addColorStop(0.86, 'rgba(255, 255, 255, 0.04)')
    fade.addColorStop(1, 'rgba(255, 255, 255, 0)')
    context.fillStyle = fade
    context.fillRect(0, 0, size, size)

    return new CanvasTexture(drawing)
}

/**
 * Lets a standard material show each cell's temperature, and darkens the
 * lower part of the cells, where neighbours stand in the light.
 */
function addHeatShading(material, warmColour, hotColour) {
    material.onBeforeCompile = (shader) => {
        shader.uniforms.uWarm = { value: warmColour }
        shader.uniforms.uHot = { value: hotColour }
        shader.uniforms.uCellHeight = { value: CELL.height }

        shader.vertexShader = shader.vertexShader
            .replace(
                '#include <common>',
                `#include <common>
                attribute float instanceHeat;
                varying float vHeat;
                varying float vHeight;`
            )
            .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                vHeat = instanceHeat;
                vHeight = position.y;`
            )

        shader.fragmentShader = shader.fragmentShader
            .replace(
                '#include <common>',
                `#include <common>
                uniform vec3 uWarm;
                uniform vec3 uHot;
                uniform float uCellHeight;
                varying float vHeat;
                varying float vHeight;`
            )
            .replace(
                '#include <color_fragment>',
                `#include <color_fragment>
                float lift = smoothstep(0.0, 0.85, vHeight / uCellHeight);
                diffuseColor.rgb *= mix(0.74, 1.0, lift);
                // Only clear warmth is shown: one hot cell, warm neighbours,
                // and the rest of the pack left cool.
                float heat = smoothstep(0.14, 0.55, vHeat);
                vec3 glow = mix(uWarm, uHot, smoothstep(0.3, 0.95, heat));
                diffuseColor.rgb = mix(diffuseColor.rgb, glow, heat * 0.94);`
            )
            .replace(
                '#include <emissivemap_fragment>',
                `#include <emissivemap_fragment>
                totalEmissiveRadiance += glow * heat * 0.22;`
            )
    }
}

/**
 * Draws the cell cluster on the given canvas.
 * Returns `dispose()`, which stops it and frees everything it created.
 */
export function createCellCluster(
    canvas,
    { reducedMotion = false, onReady } = {}
) {
    const palette = readPalette(canvas)
    const cells = hexagonalPack(2)
    const heatField = createHeatField(cells)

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
    renderer.shadowMap.type = PCFSoftShadowMap

    const scene = new Scene()
    const camera = new PerspectiveCamera(24, 1, 1, 80)

    // Soft, even studio light from a generated room: no image files needed.
    const environmentBuilder = new PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    const environment = environmentBuilder.fromScene(room, 0.04)
    scene.environment = environment.texture
    scene.environmentIntensity = 0.5
    room.dispose()
    environmentBuilder.dispose()

    // The key light comes from the side, which is what gives cylinders form.
    const keyLight = new DirectionalLight(0xffffff, 2.6)
    keyLight.position.set(-7, 8.5, -1.5)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(2048, 2048)
    keyLight.shadow.camera.left = -6
    keyLight.shadow.camera.right = 6
    keyLight.shadow.camera.top = 6
    keyLight.shadow.camera.bottom = -6
    keyLight.shadow.camera.near = 1
    keyLight.shadow.camera.far = 30
    keyLight.shadow.bias = -0.0004
    keyLight.shadow.normalBias = 0.03
    scene.add(keyLight)

    // ── The pack ────────────────────────────────────────────────────────────
    const wrapGeometry = createWrapGeometry()
    const capGeometry = createCapGeometry()
    const trayGeometry = createTrayGeometry()
    const floorGeometry = new PlaneGeometry(8.6, 8.6)
    const floorTexture = createContactShadowTexture()

    const heatAttribute = new InstancedBufferAttribute(
        new Float32Array(cells.length),
        1
    )
    heatAttribute.setUsage(DynamicDrawUsage)
    wrapGeometry.setAttribute('instanceHeat', heatAttribute)

    const wrapMaterial = new MeshStandardMaterial({
        color: palette.cell,
        roughness: 0.58,
        metalness: 0
    })
    addHeatShading(wrapMaterial, palette.warm, palette.hot)

    const capMaterial = new MeshStandardMaterial({
        color: palette.cap,
        roughness: 0.34,
        metalness: 0.9
    })
    const trayMaterial = new MeshStandardMaterial({
        color: palette.tray,
        roughness: 0.78,
        metalness: 0
    })
    const floorMaterial = new MeshBasicMaterial({
        map: floorTexture,
        color: palette.shadow,
        transparent: true,
        depthWrite: false,
        toneMapped: false
    })

    const wraps = new InstancedMesh(wrapGeometry, wrapMaterial, cells.length)
    const caps = new InstancedMesh(capGeometry, capMaterial, cells.length)
    const placement = new Matrix4()
    cells.forEach((cell, index) => {
        placement.makeTranslation(cell.x, 0, cell.z)
        wraps.setMatrixAt(index, placement)
        caps.setMatrixAt(index, placement)
    })
    wraps.castShadow = true
    wraps.receiveShadow = true
    caps.receiveShadow = true

    const tray = new Mesh(trayGeometry, trayMaterial)
    tray.castShadow = true
    tray.receiveShadow = true

    const floor = new Mesh(floorGeometry, floorMaterial)
    floor.rotation.x = -Math.PI / 2
    floor.position.set(0.25, -TRAY_THICKNESS, 0.15)

    const pack = new Group()
    pack.add(wraps, caps, tray)
    const stage = new Group()
    stage.add(pack)
    scene.add(stage, floor)

    // ── Framing ─────────────────────────────────────────────────────────────
    const target = { x: 0, y: CELL.height * 0.36, z: 0 }
    const elevation = MathUtils.degToRad(33)

    function resize() {
        const holder = canvas.parentElement
        const width = Math.max(1, holder.clientWidth)
        const height = Math.max(1, holder.clientHeight)
        renderer.setSize(width, height, false)
        camera.aspect = width / height

        // Move back on narrow canvases so the pack always fits.
        const distance = 20 / Math.min(1, camera.aspect * 1.02)
        camera.position.set(
            target.x,
            target.y + Math.sin(elevation) * distance,
            target.z + Math.cos(elevation) * distance
        )
        camera.lookAt(target.x, target.y, target.z)
        camera.updateProjectionMatrix()
    }

    // ── State ───────────────────────────────────────────────────────────────
    const pointer = new Vector2()
    const raycaster = new Raycaster()
    let pointerOnCanvas = false
    let dragging = false
    let dragX = 0
    let turnVelocity = TURN_SPEED
    let tiltX = 0
    let tiltZ = 0
    let wantedTiltX = 0
    let wantedTiltZ = 0
    let previousTime = 0
    let announced = false

    // The page opens part-way through a pulse in the middle cell, so the
    // first thing seen is a warm pack rather than a cold one.
    const centreCell = cells.findIndex((cell) => cell.ring === 0)
    let pulse = { cell: centreCell, age: PULSE_HELD * PULSE_LENGTH }
    let untilNextPulse = PULSE_LENGTH * (1 - PULSE_HELD)
    for (let warmed = 0; warmed < pulse.age; warmed += 0.04) {
        heatField.warm(centreCell, HEATING * 0.04)
        heatField.step(0.04)
    }

    function showHeat() {
        heatAttribute.array.set(heatField.values)
        heatAttribute.needsUpdate = true
    }

    function draw() {
        showHeat()
        renderer.render(scene, camera)
        if (!announced) {
            announced = true
            onReady?.()
        }
    }

    function frame(time) {
        const seconds = Math.min((time - previousTime) / 1000 || 0, 0.05)
        previousTime = time

        // Turning: a drag sets the speed, which then settles back to a drift.
        if (dragging) {
            turnVelocity = MathUtils.damp(turnVelocity, 0, 12, seconds)
        } else {
            turnVelocity = MathUtils.damp(
                turnVelocity,
                TURN_SPEED,
                1.6,
                seconds
            )
            pack.rotation.y += turnVelocity * seconds
        }

        // A slight lean towards the pointer.
        tiltX = MathUtils.damp(tiltX, wantedTiltX, 3, seconds)
        tiltZ = MathUtils.damp(tiltZ, wantedTiltZ, 3, seconds)
        stage.rotation.x = tiltX
        stage.rotation.z = tiltZ

        // Heat: from the pointer, or from an occasional pulse of its own.
        // The pack turns under a resting pointer, so the cell is found afresh.
        const pointedCell = pointerOnCanvas ? findPointedCell() : -1
        if (pointedCell >= 0) {
            heatField.warm(pointedCell, HEATING * seconds)
        } else {
            untilNextPulse -= seconds
            if (untilNextPulse <= 0) {
                pulse = {
                    cell: Math.floor(Math.random() * cells.length),
                    age: 0
                }
                // The next cell starts to warm as this one finishes fading.
                untilNextPulse = PULSE_LENGTH * 0.85 + Math.random()
            }
        }
        if (pulse.age < PULSE_LENGTH) {
            const strength = pulseStrength(pulse.age / PULSE_LENGTH)
            heatField.warm(pulse.cell, HEATING * strength * seconds)
            pulse.age += seconds
        }
        heatField.step(seconds)

        draw()
    }

    // ── Pointer ─────────────────────────────────────────────────────────────
    function findPointedCell() {
        raycaster.setFromCamera(pointer, camera)
        const hit = raycaster.intersectObject(wraps)[0]
        return hit ? hit.instanceId : -1
    }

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
            pack.rotation.y += moved
            turnVelocity = MathUtils.clamp(moved * 60, -4, 4)
        }
    }

    function onPointerDown(event) {
        followPointer(event)
        dragging = true
        dragX = event.clientX
        canvas.setPointerCapture(event.pointerId)
    }

    function onPointerUp(event) {
        dragging = false
        // A finger, unlike a mouse, is gone once it lifts.
        if (event.pointerType !== 'mouse') pointerOnCanvas = false
        if (canvas.hasPointerCapture(event.pointerId)) {
            canvas.releasePointerCapture(event.pointerId)
        }
    }

    function onPointerLeave() {
        if (!dragging) pointerOnCanvas = false
    }

    function onWindowPointerMove(event) {
        if (event.pointerType !== 'mouse') return
        wantedTiltZ = (event.clientX / window.innerWidth - 0.5) * -0.07
        wantedTiltX = (event.clientY / window.innerHeight - 0.5) * 0.07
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
        if (reducedMotion) return
        if (entry.isIntersecting) {
            previousTime = 0
            renderer.setAnimationLoop(frame)
        } else {
            renderer.setAnimationLoop(null)
        }
    })

    if (reducedMotion) {
        pack.rotation.y = 0.35
        draw()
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

            for (const geometry of [
                wrapGeometry,
                capGeometry,
                trayGeometry,
                floorGeometry
            ]) {
                geometry.dispose()
            }
            for (const material of [
                wrapMaterial,
                capMaterial,
                trayMaterial,
                floorMaterial
            ]) {
                material.dispose()
            }
            wraps.dispose()
            caps.dispose()
            floorTexture.dispose()
            environment.dispose()
            renderer.dispose()
        }
    }
}
