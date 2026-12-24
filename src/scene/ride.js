import * as THREE from 'three'
import { LAST_STATION, TRANSFER, stationAt } from '../line.js'
import { CURB, SEAT, buildBus } from './bus.js'
import { SPACING, at, elevation } from './path.js'
import { SCHOOL, buildRoute } from './route.js'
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
  { cam: [24, 11, 25], look: [-19, 6, -3] },
].map((s) => ({ cam: new THREE.Vector3(...s.cam), look: new THREE.Vector3(...s.look) }))

// The view of the school at the end
const arrival = {
  cam: at(913, SCHOOL.u + 20, 8, new THREE.Vector3()),
  look: at(957, SCHOOL.u - 8, 5, new THREE.Vector3()),
}
// Shares of the last leg spent boarding and driving. The rest is getting off.
const BOARD = 0.2
const DRIVE = 0.68

const { clamp, lerp, smoothstep } = THREE.MathUtils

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
  const bus = buildBus()
  const route = buildRoute()
  scene.add(world.root, train.group, bus.group)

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
  const seat = new THREE.Vector3()
  const curb = new THREE.Vector3()
  const ahead = new THREE.Vector3()
  const bend = new THREE.Vector3()
  const size = { w: 1, h: 1, fov: 42 }
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }

  // inside: 0 outdoors, 1 in the bus seat
  const lens = (inside) => {
    const { w, h, fov } = size
    camera.aspect = w / h
    camera.fov = lerp(fov, Math.max(fov, 60), inside)
    camera.near = lerp(0.5, 0.12, inside)
    // Leave room for the text: scene sits right on wide screens, low on narrow ones.
    const room = 1 - inside
    if (w > 832) camera.setViewOffset(w, h, -w * 0.17 * room, 0, w, h)
    else camera.setViewOffset(w, h, 0, -h * 0.16 * room, w, h)
    camera.updateProjectionMatrix()
  }

  const rail = (p) => {
    const i = Math.min(Math.floor(p), shots.length - 1)
    const next = Math.min(i + 1, shots.length - 1)
    const f = p - i
    const e = f * f * (3 - 2 * f)
    const travel = Math.sin(Math.PI * f)
    camera.position.lerpVectors(shots[i].cam, shots[next].cam, e)
    camera.position.x += travel * 5
    camera.position.y += travel * 5
    camera.position.add(here)
    look.lerpVectors(shots[i].look, shots[next].look, e).add(here)
  }

  // Board at the terminal, ride in the front seat, get off at the school.
  const road = (f) => {
    const on = smoothstep(f, 0, BOARD)
    const off = smoothstep(f, BOARD + DRIVE, 1)
    const s = route.distance((f - BOARD) / DRIVE)
    bus.place(route, s, 1 - smoothstep(f, BOARD * 0.8, BOARD) + smoothstep(f, BOARD + DRIVE, BOARD + DRIVE + 0.02))
    bus.group.localToWorld(seat.copy(SEAT))
    bus.group.localToWorld(curb.copy(CURB))
    // Look ahead through the windshield, turning a little into corners.
    bus.group.localToWorld(ahead.set(0.1, 1.95, -14))
    route.point(s + 13, bend).setY(1.95)
    ahead.lerp(bend, 0.3)
    // One curve in and one out, each bending through the front door
    const swing = (k, out) => {
      const a = (1 - k) ** 2
      const b = 2 * k * (1 - k)
      camera.position.copy(out).multiplyScalar(a).addScaledVector(curb, b).addScaledVector(seat, k * k)
    }
    if (off > 0) {
      swing(1 - off, arrival.cam)
      look.lerpVectors(ahead, arrival.look, off)
    } else {
      swing(on, camera.position.clone())
      look.lerp(ahead, on)
    }
    here.lerp(bus.group.position, on)
    return on * (1 - off)
  }

  return {
    render(p) {
      const d = Math.min(stationAt(p), LAST_STATION) * SPACING
      train.place(d)
      at(d, 0, elevation(d), here)
      rail(Math.min(p, TRANSFER))
      const inside = road(clamp(p - TRANSFER, 0, 1))
      const sway = 1 - inside * 0.94
      camera.position.x += pointer.x * 1.6 * sway
      camera.position.y = Math.max(camera.position.y - pointer.y * 1.1 * sway, 2)
      lens(smoothstep(inside, 0.5, 1))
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
      // Narrow screens get a wider lens so the train still fits.
      Object.assign(size, { w, h, fov: clamp(42 * (1.3 / (w / h)) ** 0.45, 42, 66) })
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
