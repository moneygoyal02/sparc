/**
 * The thermal lab's picture: the same cell pack as elsewhere on the site,
 * standing on ink and coloured by the temperatures of the thermal model in
 * src/lab/model.js. Cells that fail glow, throw sparks and are left charred;
 * air streams through the pack while the fan runs, and the tray turns to
 * bare metal when it is a cold plate.
 *
 * It only draws. The lab decides when: it calls `draw(view, seconds)` once
 * a frame, where `view` gives the temperatures and the settings to show.
 */

import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    CanvasTexture,
    Color,
    DirectionalLight,
    DynamicDrawUsage,
    Group,
    InstancedBufferAttribute,
    InstancedMesh,
    MathUtils,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    NeutralToneMapping,
    PCFShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    Points,
    PointsMaterial,
    Raycaster,
    Scene,
    Sprite,
    SpriteMaterial,
    SRGBColorSpace,
    Vector2,
    WebGLRenderer
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { glowAt, temperatureColour } from '../lab/colours.js'
import { CELL_SPEC } from '../lab/model.js'
import { CELL, hexagonalPack } from './layout.js'
import {
    PACK_REACH,
    TRAY_ROUNDING,
    TRAY_THICKNESS,
    createCapGeometry,
    createTrayGeometry,
    createWrapGeometry
} from './pack.js'

const { clamp, damp, degToRad, lerp } = MathUtils

/** A press that travels less than this many pixels counts as a click. */
const CLICK_SLOP = 6
/** How fast the pack turns when left alone, radians a second */
const DRIFT = 0.09
/** Height of the camera above the horizon, degrees */
const ELEVATION = 32
const MOST_SPARKS = 420
/** Streaks of air shown crossing the pack while the fan runs */
const AIR_STREAKS = 46
/** How far to either side of the pack a streak travels */
const AIR_TRAVEL = 5.4

/** A soft round dot, white in the middle, for halos, pools and sparks. */
function createGlowTexture() {
    const size = 128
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
    fade.addColorStop(0, 'rgba(255, 255, 255, 1)')
    fade.addColorStop(0.25, 'rgba(255, 255, 255, 0.55)')
    fade.addColorStop(0.6, 'rgba(255, 255, 255, 0.14)')
    fade.addColorStop(1, 'rgba(255, 255, 255, 0)')
    context.fillStyle = fade
    context.fillRect(0, 0, size, size)
    return new CanvasTexture(drawing)
}

/**
 * Lets a standard material glow cell by cell: each instance carries the
 * light it gives off. `shaded` also darkens the foot of the cells, where
 * their neighbours stand in the light.
 */
function addGlow(material, shaded) {
    material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
            .replace(
                '#include <common>',
                `#include <common>
                attribute vec3 instanceGlow;
                varying vec3 vGlow;
                varying float vHeight;`
            )
            .replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                vGlow = instanceGlow;
                vHeight = position.y / ${CELL.height.toFixed(3)};`
            )

        shader.fragmentShader = shader.fragmentShader
            .replace(
                '#include <common>',
                `#include <common>
                varying vec3 vGlow;
                varying float vHeight;`
            )
            .replace(
                '#include <color_fragment>',
                shaded
                    ? `#include <color_fragment>
                diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(0.0, 0.85, vHeight));`
                    : '#include <color_fragment>'
            )
            .replace(
                '#include <emissivemap_fragment>',
                `#include <emissivemap_fragment>
                totalEmissiveRadiance += vGlow;`
            )
    }
}

/**
 * Draws the lab's pack on the given canvas.
 *
 * - `palette` – the colours, from `readLabPalette`
 * - `onPick(cell)` – a cell was clicked
 * - `onHover(cell)` – the pointer is over a cell, or over none (−1)
 * - `onReady()` – the first frame has been drawn
 */
export function createLabScene(
    canvas,
    { palette, reducedMotion = false, onPick, onHover, onReady } = {}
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
    renderer.debug.checkShaderErrors = import.meta.env.DEV
    renderer.toneMapping = NeutralToneMapping
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFShadowMap

    const cells = hexagonalPack(2)
    const scene = new Scene()
    const camera = new PerspectiveCamera(24, 1, 1, 90)
    let aspect = 1

    // A dim studio: the cells are lit enough to read as cells, and whatever
    // glows stands out against them.
    const environmentBuilder = new PMREMGenerator(renderer)
    const room = new RoomEnvironment()
    const environment = environmentBuilder.fromScene(room, 0.04)
    scene.environment = environment.texture
    scene.environmentIntensity = 0.32
    room.dispose()
    environmentBuilder.dispose()

    const keyLight = new DirectionalLight(0xffffff, 2.3)
    keyLight.position.set(-7, 8.5, -1.5)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(2048, 2048)
    keyLight.shadow.camera.left = -4.4
    keyLight.shadow.camera.right = 4.4
    keyLight.shadow.camera.top = 5.8
    keyLight.shadow.camera.bottom = -3.6
    keyLight.shadow.camera.near = 1
    keyLight.shadow.camera.far = 30
    keyLight.shadow.bias = -0.0004
    keyLight.shadow.normalBias = 0.03
    keyLight.shadow.radius = 3
    scene.add(keyLight)

    // ── Colours ─────────────────────────────────────────────────────────────
    const colourOf = (triplet) =>
        new Color().setRGB(triplet[0], triplet[1], triplet[2], SRGBColorSpace)
    const trayColour = colourOf(palette.tray)
    const plateColour = colourOf(palette.cap)
    const hotColour = colourOf(palette.hot)
    const glowColour = colourOf(palette.glow)
    const whiteHotColour = colourOf(palette.whiteHot)
    const scratch = new Color()

    // ── Shapes and materials ────────────────────────────────────────────────
    const wrapGeometry = createWrapGeometry()
    const capGeometry = createCapGeometry()
    const trayGeometry = createTrayGeometry()
    const poolGeometry = new PlaneGeometry(1, 1)
    const glowTexture = createGlowTexture()

    const glowAttribute = new InstancedBufferAttribute(
        new Float32Array(cells.length * 3),
        3
    )
    glowAttribute.setUsage(DynamicDrawUsage)
    wrapGeometry.setAttribute('instanceGlow', glowAttribute)
    capGeometry.setAttribute('instanceGlow', glowAttribute)

    const wrapMaterial = new MeshStandardMaterial({
        roughness: 0.58,
        metalness: 0
    })
    addGlow(wrapMaterial, true)
    const capMaterial = new MeshStandardMaterial({
        roughness: 0.34,
        metalness: 0.9
    })
    addGlow(capMaterial, false)
    const trayMaterial = new MeshStandardMaterial({
        color: trayColour,
        roughness: 0.8,
        metalness: 0.1
    })

    const wraps = new InstancedMesh(wrapGeometry, wrapMaterial, cells.length)
    const caps = new InstancedMesh(capGeometry, capMaterial, cells.length)
    wraps.instanceMatrix.setUsage(DynamicDrawUsage)
    caps.instanceMatrix = wraps.instanceMatrix
    wraps.castShadow = true
    wraps.receiveShadow = true
    caps.receiveShadow = true

    const capColour = colourOf(palette.cap)
    cells.forEach((cell, index) => {
        wraps.setColorAt(index, scratch.set(0xffffff))
        caps.setColorAt(index, capColour)
    })
    wraps.instanceColor.setUsage(DynamicDrawUsage)
    caps.instanceColor.setUsage(DynamicDrawUsage)

    const tray = new Mesh(trayGeometry, trayMaterial)
    tray.castShadow = true
    tray.receiveShadow = true

    // A faint pool of light under the pack sits it on the ink; a second one
    // is the light that burning cells throw on the floor.
    const lightPool = new Mesh(
        poolGeometry,
        new MeshBasicMaterial({
            map: glowTexture,
            color: colourOf(palette.light),
            transparent: true,
            opacity: 0.085,
            depthWrite: false,
            toneMapped: false
        })
    )
    const firePool = new Mesh(
        poolGeometry,
        new MeshBasicMaterial({
            map: glowTexture,
            color: hotColour,
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
            toneMapped: false
        })
    )
    for (const pool of [lightPool, firePool]) {
        pool.rotation.x = -Math.PI / 2
        pool.position.y = -TRAY_THICKNESS - 0.02
    }
    lightPool.scale.setScalar(13)

    // A halo round each cell that glows
    const halos = cells.map(() => {
        const halo = new Sprite(
            new SpriteMaterial({
                map: glowTexture,
                color: glowColour,
                transparent: true,
                opacity: 0,
                blending: AdditiveBlending,
                depthWrite: false,
                toneMapped: false
            })
        )
        halo.scale.set(CELL.radius * 6.4, CELL.height * 2, 1)
        halo.visible = false
        return halo
    })

    // Sparks from the cells that are venting
    const sparkPlaces = new Float32Array(MOST_SPARKS * 3)
    const sparkColours = new Float32Array(MOST_SPARKS * 3)
    const sparkGeometry = new BufferGeometry()
    sparkGeometry.setAttribute(
        'position',
        new BufferAttribute(sparkPlaces, 3).setUsage(DynamicDrawUsage)
    )
    sparkGeometry.setAttribute(
        'color',
        new BufferAttribute(sparkColours, 3).setUsage(DynamicDrawUsage)
    )
    const sparkMaterial = new PointsMaterial({
        map: glowTexture,
        size: 0.17,
        vertexColors: true,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false
    })
    const sparkCloud = new Points(sparkGeometry, sparkMaterial)
    sparkCloud.frustumCulled = false
    const sparks = Array.from({ length: MOST_SPARKS }, () => ({
        age: 1,
        life: 1,
        speedX: 0,
        speedY: 0,
        speedZ: 0
    }))
    let nextSpark = 0
    const sparksOwed = new Float32Array(cells.length)

    // Air drawn through the pack by the fan: soft streaks that lie flat and
    // cross it from one side to the other
    const streakGeometry = new PlaneGeometry(1, 1)
    streakGeometry.rotateX(-Math.PI / 2)
    const streakMaterial = new MeshBasicMaterial({
        map: glowTexture,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false
    })
    const streaks = new InstancedMesh(
        streakGeometry,
        streakMaterial,
        AIR_STREAKS
    )
    streaks.instanceMatrix.setUsage(DynamicDrawUsage)
    streaks.frustumCulled = false
    streaks.visible = false
    const airColour = colourOf(palette.light)
    const startStreak = (streak, x) => {
        streak.x = x
        streak.y = 0.3 + Math.random() * (CELL.height + 0.1)
        streak.z = (Math.random() * 2 - 1) * 3.4
        streak.length = 0.9 + Math.random() * 1.1
        streak.speed = 4.5 + Math.random() * 3
        return streak
    }
    const air = Array.from({ length: AIR_STREAKS }, () =>
        startStreak({}, (Math.random() * 2 - 1) * AIR_TRAVEL)
    )
    air.forEach((streak, index) => streaks.setColorAt(index, scratch.set(0)))
    streaks.instanceColor.setUsage(DynamicDrawUsage)

    const body = new Group()
    body.add(wraps, caps, tray, ...halos, sparkCloud)
    scene.add(body, lightPool, firePool, streaks)

    // ── State ───────────────────────────────────────────────────────────────
    const pointer = new Vector2()
    const raycaster = new Raycaster()
    const placement = new Matrix4()
    let turn = 0.5
    let turnVelocity = reducedMotion ? 0 : DRIFT
    let growth = 1
    let plate = 0
    let fan = 0
    let dragging = false
    let dragX = 0
    let pressedAt = null
    let pointerMoved = false
    let pointerOnCanvas = false
    let hovered = -1
    let announced = false
    let lastView = null

    /** How much wider than drawn the pack is for a gap in millimetres. */
    const growthFor = (gap) =>
        (1 + gap / (CELL_SPEC.diameter * 1000)) /
        (CELL.pitch / (2 * CELL.radius))

    function resize() {
        const holder = canvas.parentElement
        const width = Math.max(1, holder.clientWidth)
        const height = Math.max(1, holder.clientHeight)
        renderer.setSize(width, height, false)
        aspect = width / height
        camera.aspect = aspect
        camera.updateProjectionMatrix()
    }

    function findPointedCell() {
        raycaster.setFromCamera(pointer, camera)
        const hit = raycaster.intersectObject(wraps)[0]
        return hit ? hit.instanceId : -1
    }

    function launchSpark(cell) {
        const spark = sparks[nextSpark]
        const place = nextSpark * 3
        nextSpark = (nextSpark + 1) % MOST_SPARKS

        const angle = Math.random() * Math.PI * 2
        const reach = Math.sqrt(Math.random()) * CELL.radius * 0.55
        sparkPlaces[place] = cell.x * growth + Math.cos(angle) * reach
        sparkPlaces[place + 1] = CELL.height + 0.05
        sparkPlaces[place + 2] = cell.z * growth + Math.sin(angle) * reach

        const sideways = 0.5 + Math.random() * 1.5
        spark.speedX = Math.cos(angle) * sideways
        spark.speedZ = Math.sin(angle) * sideways
        spark.speedY = 3 + Math.random() * 4.5
        spark.age = 0
        spark.life = 0.5 + Math.random() * 0.9
    }

    function moveSparks(seconds) {
        for (let index = 0; index < MOST_SPARKS; index++) {
            const spark = sparks[index]
            const place = index * 3
            if (spark.age >= spark.life) {
                sparkColours[place] = 0
                sparkColours[place + 1] = 0
                sparkColours[place + 2] = 0
                continue
            }
            spark.age += seconds
            spark.speedY -= 5.5 * seconds
            sparkPlaces[place] += spark.speedX * seconds
            sparkPlaces[place + 1] += spark.speedY * seconds
            sparkPlaces[place + 2] += spark.speedZ * seconds

            // White-hot as it leaves, then the colour of the fire, then gone.
            const spent = Math.min(1, spark.age / spark.life)
            scratch.lerpColors(whiteHotColour, hotColour, Math.sqrt(spent))
            const fade = (1 - spent) ** 1.4
            sparkColours[place] = scratch.r * fade
            sparkColours[place + 1] = scratch.g * fade
            sparkColours[place + 2] = scratch.b * fade
        }
        sparkGeometry.attributes.position.needsUpdate = true
        sparkGeometry.attributes.color.needsUpdate = true
    }

    function moveAir(seconds) {
        streaks.visible = fan > 0.01
        if (!streaks.visible) return

        air.forEach((streak, index) => {
            streak.x += streak.speed * seconds
            if (streak.x > AIR_TRAVEL) startStreak(streak, -AIR_TRAVEL)

            // Faint where it comes into sight and where it leaves
            const travelled = (streak.x + AIR_TRAVEL) / (2 * AIR_TRAVEL)
            const strength = Math.sin(Math.PI * travelled) * fan * 0.4
            placement
                .makeScale(streak.length, 1, 0.1)
                .setPosition(streak.x, streak.y, streak.z)
            streaks.setMatrixAt(index, placement)
            streaks.setColorAt(
                index,
                scratch.copy(airColour).multiplyScalar(strength)
            )
        })
        streaks.instanceMatrix.needsUpdate = true
        streaks.instanceColor.needsUpdate = true
    }

    /** Draws one frame of the given view, `seconds` after the last. */
    function draw(view, seconds = 0) {
        lastView = view

        // ── Movement ────────────────────────────────────────────────────
        if (!dragging) {
            turnVelocity = damp(
                turnVelocity,
                reducedMotion ? 0 : DRIFT,
                1.6,
                seconds
            )
            turn += turnVelocity * seconds
        }
        growth = damp(growth, growthFor(view.gap), 5, seconds)
        plate = damp(plate, view.cooling === 'plate' ? 1 : 0, 4, seconds)

        // ── Cells ───────────────────────────────────────────────────────
        let fire = 0
        cells.forEach((cell, index) => {
            const temperature = view.temperature[index]
            const lost = view.isLost(index)
            const x = cell.x * growth
            const z = cell.z * growth
            placement.makeTranslation(x, 0, z)
            wraps.setMatrixAt(index, placement)

            const colour = temperatureColour(temperature, palette, lost)
            scratch.setRGB(colour[0], colour[1], colour[2], SRGBColorSpace)
            wraps.setColorAt(index, scratch)

            // What the cell gives off of itself: nothing until it is far
            // too hot, then the red of the fire, then white.
            const glow = glowAt(temperature)
            const warmth = clamp((temperature - 70) / 80, 0, 1) * 0.1
            const strength = warmth + glow * glow * 2.6
            const place = index * 3
            glowAttribute.array[place] = scratch.r * strength
            glowAttribute.array[place + 1] = scratch.g * strength
            glowAttribute.array[place + 2] = scratch.b * strength

            // The metal cap takes on the colour of a cell that glows.
            caps.setColorAt(index, scratch.lerpColors(capColour, scratch, glow))

            const halo = halos[index]
            halo.visible = glow > 0.02
            if (halo.visible) {
                halo.position.set(x, CELL.height * 0.52, z)
                halo.material.opacity = glow * 0.5
                halo.material.color.lerpColors(hotColour, glowColour, glow)
            }
            fire += glow

            // Sparks: a jet while the cell burns, a few while it stays hot.
            if (!reducedMotion) {
                const rate = view.isBurning(index)
                    ? 150
                    : lost
                      ? clamp((temperature - 380) / 400, 0, 1) * 26
                      : 0
                sparksOwed[index] += rate * seconds
                while (sparksOwed[index] >= 1) {
                    launchSpark(cell)
                    sparksOwed[index] -= 1
                }
            }
        })
        wraps.instanceMatrix.needsUpdate = true
        wraps.instanceColor.needsUpdate = true
        caps.instanceColor.needsUpdate = true
        glowAttribute.needsUpdate = true
        wraps.computeBoundingSphere()
        if (!reducedMotion) {
            moveSparks(seconds)
            fan = damp(fan, view.cooling === 'fan' ? 1 : 0, 3, seconds)
            moveAir(seconds)
        }

        // ── Tray and floor ──────────────────────────────────────────────
        const trayScale =
            (PACK_REACH * growth + TRAY_ROUNDING) / (PACK_REACH + TRAY_ROUNDING)
        tray.scale.set(trayScale, 1, trayScale)
        // A cold plate is bare metal; without one the tray is dull.
        trayMaterial.color.lerpColors(trayColour, plateColour, plate)
        trayMaterial.metalness = lerp(0.1, 0.85, plate)
        trayMaterial.roughness = lerp(0.8, 0.36, plate)

        const burning = clamp(fire / 5, 0, 1)
        firePool.material.opacity = Math.min(0.5, fire * 0.16)
        firePool.scale.setScalar(lerp(7, 15, burning) * trayScale)

        body.rotation.y = turn

        // ── Camera ──────────────────────────────────────────────────────
        // Steps back for a narrow canvas or a spread pack, so it always fits,
        // and leaves room above the cells for the sparks.
        const spread = (growth - 1) / 0.42
        const elevation = degToRad(ELEVATION)
        const distance =
            (21.5 * (1 + 0.3 * spread)) / Math.min(1, aspect * 1.02)
        const target = CELL.height * 0.44
        camera.position.set(
            0,
            target + Math.sin(elevation) * distance,
            Math.cos(elevation) * distance
        )
        camera.lookAt(0, target, 0)

        // ── Pointer ─────────────────────────────────────────────────────
        if (pointerMoved && !dragging) {
            pointerMoved = false
            const pointed = pointerOnCanvas ? findPointedCell() : -1
            if (pointed !== hovered) {
                hovered = pointed
                canvas.style.cursor = pointed >= 0 ? 'pointer' : ''
                onHover?.(pointed)
            }
        }

        renderer.render(scene, camera)
        if (!announced) {
            announced = true
            onReady?.()
        }
    }

    // ── Pointer ─────────────────────────────────────────────────────────────
    function followPointer(event) {
        const bounds = canvas.getBoundingClientRect()
        pointer.set(
            ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
            -((event.clientY - bounds.top) / bounds.height) * 2 + 1
        )
        pointerOnCanvas = true
        pointerMoved = true
    }

    function onPointerMove(event) {
        followPointer(event)
        if (dragging) {
            const moved = (event.clientX - dragX) * 0.008
            dragX = event.clientX
            turn += moved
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
        const travelled = pressedAt
            ? Math.hypot(
                  event.clientX - pressedAt.x,
                  event.clientY - pressedAt.y
              )
            : Infinity
        pressedAt = null
        if (travelled < CLICK_SLOP && event.type === 'pointerup') {
            const cell = findPointedCell()
            if (cell >= 0) onPick?.(cell)
        }
        if (event.pointerType !== 'mouse') {
            pointerOnCanvas = false
            pointerMoved = true
        }
    }

    function onPointerLeave() {
        if (dragging) return
        pointerOnCanvas = false
        pointerMoved = true
    }

    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerUp)
    canvas.addEventListener('pointerleave', onPointerLeave)

    const resizeObserver = new ResizeObserver(() => {
        resize()
        if (lastView) draw(lastView, 0)
    })
    resizeObserver.observe(canvas.parentElement)
    resize()

    return {
        draw,

        dispose() {
            resizeObserver.disconnect()
            canvas.removeEventListener('pointermove', onPointerMove)
            canvas.removeEventListener('pointerdown', onPointerDown)
            canvas.removeEventListener('pointerup', onPointerUp)
            canvas.removeEventListener('pointercancel', onPointerUp)
            canvas.removeEventListener('pointerleave', onPointerLeave)
            for (const geometry of [
                wrapGeometry,
                capGeometry,
                trayGeometry,
                poolGeometry,
                sparkGeometry,
                streakGeometry
            ]) {
                geometry.dispose()
            }
            for (const material of [
                wrapMaterial,
                capMaterial,
                trayMaterial,
                lightPool.material,
                firePool.material,
                sparkMaterial,
                streakMaterial,
                ...halos.map((halo) => halo.material)
            ]) {
                material.dispose()
            }
            wraps.dispose()
            caps.dispose()
            streaks.dispose()
            glowTexture.dispose()
            environment.dispose()
            renderer.dispose()
        }
    }
}
