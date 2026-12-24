import * as THREE from 'three'
import { stationAt } from '../line.js'
import { SPACING, at, elevation } from './path.js'
import { buildTrain } from './train.js'
import { buildWorld } from './world.js'

// One day along the line: dawn, midday, sunset, dusk, night.
const times = [
  { top: '#6fb4ea', low: '#ffd0a6', sun: '#ffdcb0', sky: '#d6e6ff', land: '#e9b69a', power: 2.1, fill: 1.9, dir: [46, 44, -50], night: 0.12 },
  { top: '#3a9df0', low: '#c4e9ff', sun: '#fff6e2', sky: '#e4f3ff', land: '#a9c99b', power: 2.8, fill: 2, dir: [40, 70, 34], night: 0 },
  { top: '#5a3d9e', low: '#ff9270', sun: '#ffb27a', sky: '#c3a8f2', land: '#9d6d8c', power: 2, fill: 1.7, dir: [58, 34, 46], night: 0.55 },
  { top: '#1f3385', low: '#a99bec', sun: '#c7b4ff', sky: '#8fa4f5', land: '#5b5f9c', power: 1.2, fill: 1.8, dir: [44, 50, 40], night: 0.8 },
  { top: '#0b1444', low: '#3c4fae', sun: '#a9c2ff', sky: '#7488e0', land: '#3a3f78', power: 1.2, fill: 1.7, dir: [40, 60, 44], night: 1 },
].map((t) => ({
  ...t,
  ...Object.fromEntries(['top', 'low', 'sun', 'sky', 'land'].map((k) => [k, new THREE.Color(t[k])])),
  dir: new THREE.Vector3(...t.dir),
}))

// Camera and target offsets from the train at each stop.
const shots = [
  { cam: [20, 8, -30], look: [-10, 4.5, 12] },
  { cam: [21, 10, 25], look: [-7, 4, -14] },
  { cam: [27, 2, 48], look: [-17, 21, -20] },
  { cam: [23, 9, 28], look: [-13, 10, -22] },
  { cam: [22, 12, 27], look: [-16, 4, -10] },
].map((s) => ({ cam: new THREE.Vector3(...s.cam), look: new THREE.Vector3(...s.look) }))

export function createRide(canvas) {
  const lite = matchMedia('(max-width: 52rem), (pointer: coarse)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = !lite
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog('#ffffff', 70, 330)
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 900)
  const world = buildWorld({ lite })
  const train = buildTrain()
  scene.add(world.root, train.group)

  const fill = new THREE.HemisphereLight()
  const sun = new THREE.DirectionalLight()
  sun.castShadow = !lite
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 85, bottom: -60, near: 1, far: 300 })
  sun.shadow.normalBias = 0.12
  sun.shadow.bias = -0.0004
  scene.add(fill, sun, sun.target)

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(700, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, stars: { value: 0 } },
      vertexShader: 'varying vec3 v; void main() { v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 low; uniform float stars; varying vec3 v;
        float h(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
        void main() {
          vec3 n = normalize(v);
          vec3 c = mix(low, top, smoothstep(0.0, 0.55, n.y));
          vec3 g = n * 70.0; float r = h(floor(g));
          float s = step(0.988, r) * smoothstep(0.28, 0.05, length(fract(g) - 0.5));
          gl_FragColor = vec4(c + s * stars * smoothstep(0.08, 0.35, n.y), 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  )
  dome.frustumCulled = false
  scene.add(dome)

  let time = 6
  let ratio = Math.min(devicePixelRatio, lite ? 1.5 : 2)
  let slow = 0
  const here = new THREE.Vector3()
  const look = new THREE.Vector3()
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }

  function render(p) {
    const i = Math.min(Math.floor(p), 3)
    const f = p - i
    const e = f * f * (3 - 2 * f)
    const d = stationAt(p) * SPACING
    train.place(d)
    at(d, 0, elevation(d), here)

    const a = shots[i]
    const b = shots[i + 1]
    const travel = Math.sin(Math.PI * f)
    camera.position.lerpVectors(a.cam, b.cam, e)
    camera.position.x += travel * 5 + pointer.x * 1.6
    camera.position.y += travel * 5 - pointer.y * 1.1
    camera.position.add(here)
    camera.position.y = Math.max(camera.position.y, 2.4)
    look.lerpVectors(a.look, b.look, e).add(here)
    camera.lookAt(look)

    const A = times[i]
    const B = times[i + 1]
    dome.material.uniforms.top.value.lerpColors(A.top, B.top, f)
    dome.material.uniforms.low.value.lerpColors(A.low, B.low, f)
    scene.fog.color.lerpColors(A.low, B.low, f)
    sun.color.lerpColors(A.sun, B.sun, f)
    sun.intensity = THREE.MathUtils.lerp(A.power, B.power, f)
    fill.color.lerpColors(A.sky, B.sky, f)
    fill.groundColor.lerpColors(A.land, B.land, f)
    fill.intensity = THREE.MathUtils.lerp(A.fill, B.fill, f)
    sun.position.lerpVectors(A.dir, B.dir, f).add(here)
    sun.target.position.copy(here)
    const n = THREE.MathUtils.lerp(A.night, B.night, f)
    dome.material.uniforms.stars.value = Math.max(n - 0.5, 0) * 2
    world.setNight(n)
    train.glow.emissiveIntensity = n * 0.95
    dome.position.copy(camera.position)
    renderer.render(scene, camera)
  }

  return {
    render,
    advance(dt) {
      time += dt
      // Trade resolution for smoothness when frames keep arriving late.
      slow = Math.max(slow + (dt > 0.021 && dt < 0.1 ? 1 : -1), 0)
      if (slow > 24 && ratio > 1) {
        ratio = Math.max(ratio * 0.8, 1)
        slow = 0
        renderer.setPixelRatio(ratio)
      }
      pointer.x += (pointer.tx - pointer.x) * Math.min(dt * 3, 1)
      pointer.y += (pointer.ty - pointer.y) * Math.min(dt * 3, 1)
      world.tick(time)
    },
    point(x, y) {
      pointer.tx = x
      pointer.ty = y
    },
    resize(w, h) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      // Narrow screens get a wider lens so the train still fits.
      camera.fov = THREE.MathUtils.clamp(42 * (1.3 / camera.aspect) ** 0.45, 42, 66)
      // Leave room for the text: scene sits right on wide screens, low on narrow ones.
      if (w > 832) camera.setViewOffset(w, h, -w * 0.17, 0, w, h)
      else camera.setViewOffset(w, h, 0, -h * 0.16, w, h)
      camera.updateProjectionMatrix()
    },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.map?.dispose()
        o.material?.dispose()
      })
      renderer.dispose()
    },
  }
}
