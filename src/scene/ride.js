import * as THREE from 'three'
import { stationAt } from '../line.js'
import { SPACING, at, elevation } from './path.js'
import { FOG, HORIZON, buildSky } from './sky.js'
import { buildTrain } from './train.js'
import { buildWorld } from './world.js'

const SUN = new THREE.Vector3(52, 62, 26)

// Camera and target offsets from the train at each stop.
const shots = [
  { cam: [20, 8, -30], look: [-10, 4.5, 12] },
  { cam: [23, 11, 23], look: [-24, 6, -9] },
  { cam: [27, 2, 48], look: [-17, 21, -20] },
  { cam: [23, 9, 28], look: [-13, 10, -22] },
  { cam: [24, 8, 24], look: [-28, 7.5, 2] },
  { cam: [22, 12, 27], look: [-16, 4, -10] },
].map((s) => ({ cam: new THREE.Vector3(...s.cam), look: new THREE.Vector3(...s.look) }))

export function createRide(canvas) {
  const lite = matchMedia('(max-width: 52rem), (pointer: coarse)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = !lite
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  const sky = buildSky(renderer, SUN, lite ? 768 : 1536)
  scene.background = sky.background
  scene.environment = sky.environment
  scene.environmentIntensity = 0.75
  scene.fog = new THREE.Fog(HORIZON, ...FOG)
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 900)
  const world = buildWorld({ lite })
  const train = buildTrain()
  scene.add(world.root, train.group)

  const sun = new THREE.DirectionalLight('#fff3df', 3)
  sun.castShadow = !lite
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 85, bottom: -60, near: 1, far: 300 })
  sun.shadow.normalBias = 0.1
  sun.shadow.bias = -0.0004
  scene.add(sun, sun.target)

  let time = 6
  let ratio = Math.min(devicePixelRatio, lite ? 1.5 : 2)
  let slow = 0
  const here = new THREE.Vector3()
  const look = new THREE.Vector3()
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }

  return {
    render(p) {
      const i = Math.min(Math.floor(p), shots.length - 2)
      const f = p - i
      const e = f * f * (3 - 2 * f)
      const d = stationAt(p) * SPACING
      train.place(d)
      at(d, 0, elevation(d), here)
      const travel = Math.sin(Math.PI * f)
      camera.position.lerpVectors(shots[i].cam, shots[i + 1].cam, e)
      camera.position.x += travel * 5 + pointer.x * 1.6
      camera.position.y += travel * 5 - pointer.y * 1.1
      camera.position.add(here)
      camera.position.y = Math.max(camera.position.y, 2.4)
      look.lerpVectors(shots[i].look, shots[i + 1].look, e).add(here)
      camera.lookAt(look)
      sun.position.copy(SUN).multiplyScalar(1.5).add(here)
      sun.target.position.copy(here)
      scene.backgroundRotation.y = time * 0.002
      renderer.render(scene, camera)
    },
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
        o.material?.normalMap?.dispose()
        o.material?.dispose()
      })
      sky.dispose()
      renderer.dispose()
    },
  }
}
