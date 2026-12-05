/**
 * Embers: small glowing points that drift slowly upwards behind the closing
 * section. Plain three.js: one set of points and a short shader that moves
 * them, so nothing is recalculated in JavaScript from frame to frame.
 */

import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    Color,
    MathUtils,
    PerspectiveCamera,
    Points,
    Scene,
    ShaderMaterial,
    WebGLRenderer
} from 'three'

const FIELD_OF_VIEW = 50 // degrees
const NEAREST = 5 // distance of the closest embers from the camera
const FARTHEST = 17
const HALF_ANGLE = Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2))

const vertexShader = /* glsl */ `
    // x: rise per second, y: phase, z: size, w: brightness
    attribute vec4 aCharacter;
    uniform float uTime;
    uniform vec2 uField;
    uniform float uPixelsPerUnit;
    varying float vGlow;

    void main() {
        // Each ember climbs from the bottom of the field to the top, and
        // starts again; "climbed" runs from 0 to 1 on the way.
        float climbed = fract(position.y + uTime * aCharacter.x);
        vec3 place = vec3(
            position.x * uField.x + sin(uTime * 0.35 + aCharacter.y) * 0.4,
            (climbed * 2.0 - 1.0) * uField.y,
            position.z
        );

        vec4 seen = modelViewMatrix * vec4(place, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = aCharacter.z * uPixelsPerUnit / -seen.z;

        // Fades in as it rises and out before it reaches the top.
        float life = smoothstep(0.0, 0.2, climbed) * (1.0 - smoothstep(0.5, 1.0, climbed));
        float flicker = 0.72 + 0.28 * sin(uTime * 1.6 + aCharacter.y * 5.0);
        vGlow = aCharacter.w * life * flicker;
    }
`

const fragmentShader = /* glsl */ `
    uniform vec3 uColour;
    varying float vGlow;

    void main() {
        float fromCentre = length(gl_PointCoord - 0.5);
        float glow = smoothstep(0.5, 0.05, fromCentre) * vGlow;
        gl_FragColor = vec4(uColour, glow);
        #include <colorspace_fragment>
    }
`

/** Spreads the embers through the field; the shader does the moving. */
function createEmberGeometry(count) {
    const places = new Float32Array(count * 3)
    const characters = new Float32Array(count * 4)

    for (let ember = 0; ember < count; ember++) {
        const depth = MathUtils.lerp(NEAREST, FARTHEST, Math.random())
        places[ember * 3] = Math.random() * 2 - 1
        places[ember * 3 + 1] = Math.random()
        places[ember * 3 + 2] = -depth

        // Most embers are small and faint; a few are bright.
        const brightness = 0.3 + 0.7 * Math.pow(Math.random(), 1.8)
        characters[ember * 4] = MathUtils.lerp(0.012, 0.04, Math.random())
        characters[ember * 4 + 1] = Math.random() * Math.PI * 2
        characters[ember * 4 + 2] = MathUtils.lerp(0.05, 0.13, Math.random())
        characters[ember * 4 + 3] = brightness
    }

    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(places, 3))
    geometry.setAttribute('aCharacter', new BufferAttribute(characters, 4))
    return geometry
}

/**
 * Draws the embers on the given canvas, in the page's accent colour.
 * Returns `dispose()`, which stops them and frees everything.
 */
export function createEmbers(canvas, { reducedMotion = false } = {}) {
    const renderer = new WebGLRenderer({
        canvas,
        alpha: true,
        antialias: false
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearAlpha(0)
    renderer.debug.checkShaderErrors = import.meta.env.DEV

    const accent = getComputedStyle(canvas).getPropertyValue('--accent').trim()
    const uniforms = {
        uTime: { value: reducedMotion ? 20 : 0 },
        uField: { value: [1, 1] },
        uPixelsPerUnit: { value: 1 },
        uColour: { value: new Color(accent || '#e4532b') }
    }

    // Fewer embers on a narrow screen.
    const count = canvas.parentElement.clientWidth < 700 ? 80 : 150
    const geometry = createEmberGeometry(count)
    const material = new ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        blending: AdditiveBlending,
        transparent: true,
        depthTest: false,
        depthWrite: false
    })
    const embers = new Points(geometry, material)
    // The shader places the points, so three.js cannot tell where they are.
    embers.frustumCulled = false

    const scene = new Scene()
    scene.add(embers)
    const camera = new PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 40)

    let wantedShiftX = 0
    let wantedShiftY = 0
    let previousTime = 0

    function resize() {
        const holder = canvas.parentElement
        const width = Math.max(1, holder.clientWidth)
        const height = Math.max(1, holder.clientHeight)
        renderer.setSize(width, height, false)
        camera.aspect = width / height
        camera.updateProjectionMatrix()

        // Wide and tall enough to fill the view at the farthest embers.
        uniforms.uField.value = [
            HALF_ANGLE * FARTHEST * camera.aspect * 1.05,
            HALF_ANGLE * FARTHEST * 1.05
        ]
        uniforms.uPixelsPerUnit.value =
            (height * renderer.getPixelRatio()) / (2 * HALF_ANGLE)
    }

    function draw() {
        renderer.render(scene, camera)
    }

    function frame(time) {
        const seconds = Math.min((time - previousTime) / 1000 || 0, 0.05)
        previousTime = time
        uniforms.uTime.value += seconds

        // The view shifts a little with the pointer, which gives depth.
        camera.position.x = MathUtils.damp(
            camera.position.x,
            wantedShiftX,
            2,
            seconds
        )
        camera.position.y = MathUtils.damp(
            camera.position.y,
            wantedShiftY,
            2,
            seconds
        )
        draw()
    }

    function onWindowPointerMove(event) {
        if (event.pointerType !== 'mouse') return
        wantedShiftX = (event.clientX / window.innerWidth - 0.5) * 1.2
        wantedShiftY = (event.clientY / window.innerHeight - 0.5) * -0.6
    }

    const resizeObserver = new ResizeObserver(() => {
        resize()
        draw()
    })
    resizeObserver.observe(canvas.parentElement)
    resize()

    // Only animate while the section is on screen.
    const visibilityObserver = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) {
            previousTime = 0
            renderer.setAnimationLoop(frame)
        } else {
            renderer.setAnimationLoop(null)
        }
    })

    if (reducedMotion) {
        draw()
    } else {
        visibilityObserver.observe(canvas)
        window.addEventListener('pointermove', onWindowPointerMove)
    }

    return {
        dispose() {
            renderer.setAnimationLoop(null)
            resizeObserver.disconnect()
            visibilityObserver.disconnect()
            window.removeEventListener('pointermove', onWindowPointerMove)
            geometry.dispose()
            material.dispose()
            renderer.dispose()
        }
    }
}
