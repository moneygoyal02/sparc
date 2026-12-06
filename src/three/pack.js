/**
 * The cell pack as a three.js scene: its shapes, materials, light and camera.
 *
 * Everything that moves is driven by a few numbers kept in `pose` (how far
 * the cells are spread, whether the mesh lines show, and so on). The views
 * change those numbers; `apply()` turns them into the picture.
 */

import {
    CanvasTexture,
    Color,
    DirectionalLight,
    DoubleSide,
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
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    Scene,
    Shape,
    Vector2
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { createHeatField, createRunaway } from './heat.js'
import { CELL, hexagonalPack } from './layout.js'

export const TRAY_THICKNESS = 0.2
/** Centre of the pack to the centre of a corner cell */
export const PACK_REACH = 2 * CELL.pitch
/** Half the depth of the pack, measured across its rows of cells */
const PACK_HALF_DEPTH = (PACK_REACH * Math.sqrt(3)) / 2 + CELL.radius
/** The tray's margin around the outermost cells */
export const TRAY_ROUNDING = CELL.radius + 0.24
/** How much wider the pack becomes when fully spread */
const SPREAD_GROWTH = 0.42
/** How high each ring of cells rises when the pack is pulled apart */
const LIFT_BY_RING = [1.2, 0.72, 0.3]
/** How far a cell hops when it is checked */
const HOP_HEIGHT = 0.18

/** Colours come from the page's design tokens, so the pack follows the palette. */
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
        line: token('--scene-line', '#15171a'),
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
export function createWrapGeometry() {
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
export function createCapGeometry() {
    const top = CELL.height - 0.012
    const profile = [
        new Vector2(0.325, top),
        new Vector2(0.215, top),
        ...roundedCorner(0.19, top + 0.035, 0.025, 0, Math.PI / 2, 3),
        new Vector2(0, top + 0.06)
    ]
    return new LatheGeometry(profile, 40)
}

/** A coarse skin just outside a cell, drawn as the lines of a model mesh. */
function createMeshLinesGeometry() {
    const radius = CELL.radius + 0.008
    const bands = 5
    const profile = []
    for (let band = 0; band <= bands; band++) {
        profile.push(new Vector2(radius, (CELL.height * band) / bands))
    }
    profile.push(new Vector2(0.3, CELL.height + 0.006))
    return new LatheGeometry(profile, 12)
}

/** A flat tray under the pack: a hexagon with rounded corners. */
export function createTrayGeometry() {
    const outline = new Shape()
    for (let corner = 0; corner < 6; corner++) {
        const angle = (corner * Math.PI) / 3
        outline.absarc(
            Math.cos(angle) * PACK_REACH,
            Math.sin(angle) * PACK_REACH,
            TRAY_ROUNDING,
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
 * Lets a standard material show each cell's temperature. It also darkens the
 * lower part of the cells, where neighbours stand in the light, and hides
 * the heat below the level a cold plate has cooled the cells to.
 */
function addHeatShading(material, palette, uniforms) {
    material.onBeforeCompile = (shader) => {
        shader.uniforms.uWarm = { value: palette.warm }
        shader.uniforms.uHot = { value: palette.hot }
        shader.uniforms.uCooled = uniforms.cooled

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
                vHeight = position.y / ${CELL.height.toFixed(3)};`
            )

        shader.fragmentShader = shader.fragmentShader
            .replace(
                '#include <common>',
                `#include <common>
                uniform vec3 uWarm;
                uniform vec3 uHot;
                uniform float uCooled;
                varying float vHeat;
                varying float vHeight;`
            )
            .replace(
                '#include <color_fragment>',
                `#include <color_fragment>
                diffuseColor.rgb *= mix(0.74, 1.0, smoothstep(0.0, 0.85, vHeight));
                // Only clear warmth is shown: one hot cell, warm neighbours,
                // and the rest of the pack left cool.
                float heat = smoothstep(0.14, 0.55, vHeat);
                heat *= smoothstep(uCooled - 0.16, uCooled + 0.16, vHeight);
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
 * Builds the pack for the given renderer. The canvas is only read for the
 * palette.
 */
export function createPack(renderer, canvas) {
    const palette = readPalette(canvas)
    const cells = hexagonalPack(2)
    const heatField = createHeatField(cells)
    const runaway = createRunaway(cells, heatField)

    /** The numbers the views animate */
    const pose = {
        /** 0 packed tight … 1 spaced apart */
        spread: 0,
        /** 0 standing on the tray … 1 raised, ring by ring */
        lift: 0,
        /** 0 solid … 1 with the lines of a model mesh drawn over the cells */
        mesh: 0,
        /** Height (0 base … 1 top) the cells are cooled up to; below 0 is none */
        cooled: -1,
        /** Where the scan sheet stands across the pack, and how visible it is */
        scan: 0,
        scanShown: 0,
        /** Rotation of the pack, in radians */
        turn: 0,
        /** A slight lean of the whole pack, in radians */
        leanX: 0,
        leanZ: 0,
        /** Height of the camera above the horizon, in degrees */
        elevation: 33
    }
    /** How far each cell is through a hop, 0 to 1 */
    const hop = new Float32Array(cells.length)

    const scene = new Scene()
    const camera = new PerspectiveCamera(24, 1, 1, 90)
    let aspect = 1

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
    // Just wide enough for the pack when it is spread out and lifted: the
    // tighter the fit, the finer the shadows.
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

    // ── Shapes and materials ────────────────────────────────────────────────
    const wrapGeometry = createWrapGeometry()
    const capGeometry = createCapGeometry()
    const meshLinesGeometry = createMeshLinesGeometry()
    const trayGeometry = createTrayGeometry()
    const floorGeometry = new PlaneGeometry(8.6, 8.6)
    // The scan sheet stands on the tray, a little deeper and taller than
    // the cells it crosses.
    const scanHeight = CELL.height + 0.3
    const scanGeometry = new PlaneGeometry(
        2 * (PACK_HALF_DEPTH + 0.25),
        scanHeight
    )
    const floorTexture = createContactShadowTexture()

    const heatAttribute = new InstancedBufferAttribute(
        new Float32Array(cells.length),
        1
    )
    heatAttribute.setUsage(DynamicDrawUsage)
    wrapGeometry.setAttribute('instanceHeat', heatAttribute)

    const uniforms = { cooled: { value: pose.cooled } }
    const wrapMaterial = new MeshStandardMaterial({
        color: palette.cell,
        roughness: 0.58,
        metalness: 0
    })
    addHeatShading(wrapMaterial, palette, uniforms)

    const capMaterial = new MeshStandardMaterial({
        color: palette.cap,
        roughness: 0.34,
        metalness: 0.9
    })
    const meshLinesMaterial = new MeshBasicMaterial({
        color: palette.line,
        wireframe: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false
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
    const scanMaterial = new MeshBasicMaterial({
        color: palette.hot,
        transparent: true,
        opacity: 0,
        side: DoubleSide,
        depthWrite: false,
        toneMapped: false
    })

    const wraps = new InstancedMesh(wrapGeometry, wrapMaterial, cells.length)
    const caps = new InstancedMesh(capGeometry, capMaterial, cells.length)
    const meshLines = new InstancedMesh(
        meshLinesGeometry,
        meshLinesMaterial,
        cells.length
    )
    // The three share one set of positions, written once per frame.
    wraps.instanceMatrix.setUsage(DynamicDrawUsage)
    caps.instanceMatrix = wraps.instanceMatrix
    meshLines.instanceMatrix = wraps.instanceMatrix
    wraps.castShadow = true
    wraps.receiveShadow = true
    caps.receiveShadow = true
    meshLines.visible = false

    const tray = new Mesh(trayGeometry, trayMaterial)
    tray.castShadow = true
    tray.receiveShadow = true

    const scanSheet = new Mesh(scanGeometry, scanMaterial)
    scanSheet.rotation.y = Math.PI / 2
    scanSheet.position.y = scanHeight / 2
    scanSheet.visible = false

    const floor = new Mesh(floorGeometry, floorMaterial)
    floor.rotation.x = -Math.PI / 2
    floor.position.set(0.25, -TRAY_THICKNESS, 0.15)

    const body = new Group()
    body.add(wraps, caps, meshLines, tray, scanSheet)
    const stage = new Group()
    stage.add(body)
    scene.add(stage, floor)

    // ── Turning the pose into the picture ───────────────────────────────────
    const placement = new Matrix4()

    function apply() {
        const growth = 1 + SPREAD_GROWTH * pose.spread

        cells.forEach((cell, index) => {
            const height =
                pose.lift * LIFT_BY_RING[cell.ring] + hop[index] * HOP_HEIGHT
            placement.makeTranslation(cell.x * growth, height, cell.z * growth)
            wraps.setMatrixAt(index, placement)
        })
        wraps.instanceMatrix.needsUpdate = true
        // Keeps pointing at cells exact after they have moved.
        wraps.computeBoundingSphere()

        // The tray and its shadow widen with the pack.
        const trayScale =
            (PACK_REACH * growth + TRAY_ROUNDING) / (PACK_REACH + TRAY_ROUNDING)
        tray.scale.set(trayScale, 1, trayScale)
        floor.scale.set(trayScale, trayScale, 1)

        heatAttribute.array.set(heatField.values)
        heatAttribute.needsUpdate = true
        uniforms.cooled.value = pose.cooled

        meshLines.visible = pose.mesh > 0.01
        meshLinesMaterial.opacity = pose.mesh * 0.26

        scanSheet.visible = pose.scanShown > 0.01
        scanSheet.position.x = pose.scan * growth
        scanMaterial.opacity = pose.scanShown * 0.16

        body.rotation.y = pose.turn
        stage.rotation.x = pose.leanX
        stage.rotation.z = pose.leanZ

        // Step back for a narrow canvas or a spread pack, so it always fits.
        const targetHeight = CELL.height * 0.36 + pose.lift * 0.35
        const elevation = MathUtils.degToRad(pose.elevation)
        const distance =
            (20 * (1 + 0.3 * pose.spread + 0.08 * pose.lift)) /
            Math.min(1, aspect * 1.02)
        camera.position.set(
            0,
            targetHeight + Math.sin(elevation) * distance,
            Math.cos(elevation) * distance
        )
        camera.lookAt(0, targetHeight, 0)
    }

    return {
        scene,
        camera,
        cells,
        heatField,
        runaway,
        pose,
        hop,
        /** The cell bodies, for finding the cell under the pointer */
        wraps,
        /** Half the width of the pack, for effects that cross it */
        reach: PACK_REACH + CELL.radius,
        apply,

        setAspect(value) {
            aspect = value
            camera.aspect = value
            camera.updateProjectionMatrix()
        },

        dispose() {
            for (const geometry of [
                wrapGeometry,
                capGeometry,
                meshLinesGeometry,
                trayGeometry,
                floorGeometry,
                scanGeometry
            ]) {
                geometry.dispose()
            }
            for (const material of [
                wrapMaterial,
                capMaterial,
                meshLinesMaterial,
                trayMaterial,
                floorMaterial,
                scanMaterial
            ]) {
                material.dispose()
            }
            wraps.dispose()
            caps.dispose()
            meshLines.dispose()
            floorTexture.dispose()
            environment.dispose()
        }
    }
}
