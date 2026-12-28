import * as THREE from 'three'
import { LAST_STATION, TRANSFER, stationAt, tripAt } from '../line.js'
import { buildBus } from './bus.js'
import { SPACING, at, elevation } from './path.js'
import { buildRoute, bySchool } from './route.js'
import { createFinish } from './finish.js'
import { PLAIN, createMirror } from './mirror.js'
import { createProbe } from './probe.js'
import { enrichAll } from './enrich.js'
import { detail, mirror as reflection, paintSurfaces } from './surfaces.js'
import { FOG, HORIZON, buildSky } from './sky.js'
import { buildTrain } from './train.js'
import { walkOff, walkOn } from './walk.js'
import { buildWorld } from './world.js'

const SUN = new THREE.Vector3(52, 62, 26)
// Heights of the two mirrors
const LAKE = -1.1
const STREET = 0.05

// Camera and target offsets from the train at each stop.
const shots = [
  { cam: [19, 12, -29], look: [-15, 4.6, 14] },
  { cam: [23, 11, 23], look: [-24, 6, -9] },
  { cam: [27, 2, 48], look: [-17, 21, -20] },
  { cam: [23, 9, 28], look: [-13, 10, -22] },
  { cam: [24, 11, 25], look: [-19, 6, -3] },
].map((s) => ({ cam: new THREE.Vector3(...s.cam), look: new THREE.Vector3(...s.look) }))

// The view of the school at the end
const arrival = {
  cam: bySchool(20, 8, 53),
  look: bySchool(-8, 4.4, 9),
}

// Quality steps from best to fastest. The device's own speed picks where to start, and it keeps adjusting while the page is open.
// ratio: pixels per CSS pixel. mirror: size of the reflection image. steps: sunbeam samples.
const LADDER = [
  { ratio: 2, samples: 4, mirror: 0.5, steps: 16, bloom: true },
  { ratio: 1.5, samples: 4, mirror: 0.5, steps: 16, bloom: true },
  { ratio: 1.25, samples: 4, mirror: 0.45, steps: 14, bloom: true },
  { ratio: 1, samples: 4, mirror: 0.4, steps: 12, bloom: true },
  { ratio: 1, samples: 2, mirror: 0.3, steps: 10, bloom: true },
  { ratio: 0.85, samples: 2, mirror: 0.3, steps: 8, bloom: true },
  { ratio: 0.85, samples: 2, mirror: 0, steps: 8, bloom: true },
  { ratio: 0.7, samples: 2, mirror: 0, steps: 0, bloom: false },
]
// Ultra keeps every effect and only gives up sharpness, until the last step.
// fine: how many times the picture is halved for the sunbeams. shade: ambient occlusion.
const ULTRA = [
  { ratio: 2, samples: 4, mirror: 0.6, steps: 32, fine: 1, bloom: true, shade: true },
  { ratio: 1.5, samples: 4, mirror: 0.6, steps: 28, fine: 1, bloom: true, shade: true },
  { ratio: 1.25, samples: 4, mirror: 0.5, steps: 24, fine: 1, bloom: true, shade: true },
  { ratio: 1, samples: 4, mirror: 0.5, steps: 20, fine: 1, bloom: true, shade: true },
  { ratio: 0.85, samples: 4, mirror: 0.4, steps: 16, fine: 2, bloom: true, shade: true },
  { ratio: 0.7, samples: 2, mirror: 0.3, steps: 12, fine: 2, bloom: true, shade: false },
]
// Milliseconds a frame may take while choosing. That is over the 16.7 of 60 frames a second, because this timing
// waits for the processor and the graphics chip in turn, and in normal running they overlap.
const BUDGET = 18
// People who pick Ultra want the picture, so it settles for about 30 frames a second.
const ULTRA_BUDGET = 33
// City Centre has the most to draw, so it is the stop used for timing.
const HEAVIEST = 2

const { clamp, lerp, smoothstep } = THREE.MathUtils

export function createRide(canvas, { ultra = false } = {}) {
  detail.ultra = ultra
  const lite = matchMedia('(max-width: 52rem), (pointer: coarse)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.NeutralToneMapping
  const shadows = !lite || ultra
  renderer.shadowMap.enabled = shadows
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  const sky = buildSky(renderer, SUN, lite ? 768 : 1536)
  scene.background = sky.background
  scene.environment = sky.environment
  scene.environmentIntensity = 0.75
  scene.fog = new THREE.Fog(HORIZON, ...FOG)
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 900)
  camera.layers.enable(PLAIN)
  const wipeSurfaces = paintSurfaces(renderer, ultra ? (lite ? 1024 : 2048) : lite ? 256 : 512)
  const world = buildWorld({ lite, sun: SUN })
  const train = buildTrain()
  const bus = buildBus()
  const route = buildRoute()
  scene.add(world.root, train.group, bus.group)
  if (ultra) enrichAll(scene)

  const sun = new THREE.DirectionalLight('#fff3df', 3)
  sun.castShadow = shadows
  sun.shadow.mapSize.setScalar(ultra && !lite ? 4096 : 2048)
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 85, bottom: -60, near: 1, far: 300 })
  sun.shadow.normalBias = 0.1
  sun.shadow.bias = -0.0004
  scene.add(sun, sun.target)
  const finish = createFinish(renderer, sun, SUN, ultra)
  const probe = ultra ? createProbe(renderer, lite ? 128 : 256) : null
  const mirror = createMirror(renderer)

  // Skip steps sharper than the screen. Phones keep to 1.5 pixels per CSS pixel.
  const sharpest = Math.min(devicePixelRatio, lite ? 1.5 : 2)
  const ladder = (ultra ? ULTRA : LADDER).filter((q, i) => q.ratio <= sharpest || i > 2)
  const budget = ultra ? ULTRA_BUDGET : BUDGET
  let level = 0
  let time = 6
  let late = 0
  let frames = 0
  let spent = 0
  let rest = 0
  let smooth = 0
  let best = 0
  let trial = null
  let playing = false
  let turn = 0
  const here = new THREE.Vector3()
  const look = new THREE.Vector3()
  const from = new THREE.Vector3()
  const above = new THREE.Vector3()
  const eye = new THREE.Vector3()
  const gaze = new THREE.Vector3()
  const bend = new THREE.Vector3()
  const anchor = new THREE.Vector3()
  const seen = new THREE.Vector3(0, 1e4, 0)
  const size = { w: 1, h: 1, fov: 42 }
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }

  const fit = () => {
    const { w, h } = size
    const q = ladder[level]
    renderer.setPixelRatio(Math.min(q.ratio, sharpest))
    renderer.setSize(w, h, false)
    const { width, height } = renderer.domElement
    finish.resize(width, height, q.samples, q.fine)
    if (q.mirror) mirror.resize(width * q.mirror, height * q.mirror)
  }

  // Every 90 frames, trade quality for smoothness if many arrived late, or try a step up after a long smooth stretch.
  // Some devices cap the frame rate, to save power for example. There, lower quality gains nothing, so it is put back.
  const govern = (dt) => {
    if (!dt || rest-- > 0) return
    frames++
    spent += dt
    if (dt > (ultra ? 0.038 : 0.021)) late++
    if (frames < 90) return
    const pace = spent / frames
    const slow = late > 20
    // Under a cap every frame is late, by the same amount. An overloaded device only misses some.
    const capped = late > 86
    frames = late = spent = 0
    smooth = slow ? 0 : smooth + 1
    // After a smooth minute, whatever slowed things down has likely passed.
    if (smooth > 40) best = 0
    if (trial && capped && pace > trial.pace * 0.9) {
      level = trial.level
      trial = null
      rest = 1800
      fit()
      return
    }
    trial = null
    if (slow && level < ladder.length - 1) {
      // Do not climb straight back to a step that proved too slow.
      best = level + 1
      trial = capped ? { level, pace } : null
      level = Math.min(level + (capped ? 2 : 1), ladder.length - 1)
      fit()
    } else if (smooth >= 4 && level > best) {
      smooth = 0
      level--
      fit()
    }
  }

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

  // Eye position and a point to look at, for a share t of a walk
  const stroll = (walk, t) => {
    walk.at(t, eye, gaze)
    gaze.multiplyScalar(14).add(eye)
    bus.group.localToWorld(eye)
    bus.group.localToWorld(gaze)
  }
  // One curve between a and c that bends over b
  const arc = (a, b, c, k) => camera.position.copy(a).multiplyScalar((1 - k) ** 2).addScaledVector(b, 2 * k * (1 - k)).addScaledVector(c, k * k)

  // Come down to the sidewalk, walk aboard, ride up front, walk off, then step back to see the school.
  const road = (f) => {
    const { approach, on, drive, off, reveal } = tripAt(f)
    const doors = 1 - smoothstep(on, 0.86, 1) + smoothstep(off, 0, 0.12)
    bus.place(route, route.distance(drive), doors)
    if (approach === 0) return 0
    here.lerp(bus.group.position, smoothstep(approach, 0, 1))
    if (approach < 1) {
      const k = smoothstep(approach, 0, 1)
      stroll(walkOn, 0)
      from.copy(camera.position)
      arc(from, above.copy(eye).setY(8), eye, k)
      look.lerp(gaze, k)
      return k
    }
    if (off === 0) {
      stroll(walkOn, on)
      camera.position.copy(eye)
      // While driving, turn a little into corners.
      route.point(route.distance(drive) + 13, bend).setY(1.95)
      look.copy(gaze).lerp(bend, 0.3 * smoothstep(on, 0.8, 1))
      return 1
    }
    stroll(walkOff, off)
    const k = smoothstep(reveal, 0, 1)
    arc(eye, above.copy(eye).setY(7), arrival.cam, k)
    route.point(route.length + 13, bend).setY(1.95)
    look.copy(gaze).lerp(bend, 0.3 * (1 - smoothstep(off, 0, 0.2))).lerp(arrival.look, k)
    return 1 - k
  }

  const ride = {
    warm: () => finish.warm(scene, camera),
    // Time a few frames at each step until one is quick enough. Runs before the scene is shown.
    async tune() {
      const gl = renderer.getContext()
      const pixel = new Uint8Array(4)
      const time = () => {
        const start = performance.now()
        // Two frames, because some work alternates between them
        for (let i = 0; i < 2; i++) {
          playing = true
          ride.render(HEAVIEST)
        }
        // Reading a pixel back waits for the GPU to finish.
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
        return (performance.now() - start) / 2
      }
      time()
      while (level < ladder.length - 1) {
        time()
        // One look is enough when it is far too slow.
        const first = time()
        const cost = first > budget * 1.7 ? first : Math.min(first, time(), time())
        if (cost < budget) break
        level = Math.min(level + (cost > budget * 2 ? 2 : 1), ladder.length - 1)
        fit()
        await new Promise((done) => setTimeout(done))
      }
    },
    render(p) {
      const d = Math.min(stationAt(p), LAST_STATION) * SPACING
      train.place(d)
      world.follow(bus.group.position.z < 0 && p > TRANSFER ? -bus.group.position.z : d)
      at(d, 0, elevation(d), here)
      rail(Math.min(p, TRANSFER))
      const inside = road(clamp(p - TRANSFER, 0, 1))
      const sway = 1 - inside * 0.94
      camera.position.x += pointer.x * 1.6 * sway
      camera.position.y = Math.max(camera.position.y - pointer.y * 1.1 * sway, 1.6)
      lens(smoothstep(inside, 0.5, 1))
      camera.lookAt(look)
      // Move the shadow in whole steps, so its edges hold still while the train moves.
      anchor.copy(here).divideScalar(4).round().multiplyScalar(4)
      sun.position.copy(SUN).multiplyScalar(1.5).add(anchor)
      sun.target.position.copy(anchor)
      scene.backgroundRotation.y = time * 0.002
      camera.updateMatrixWorld()
      const q = ladder[level]
      // The lake reflects at Port Credit and the wet streets everywhere else. One plane at a time.
      const lake = 1 - smoothstep(d, 8, 16)
      const street = smoothstep(d, 16, 26)
      reflection.lake.value = q.mirror ? lake : 0
      reflection.road.value = q.mirror ? street : 0
      // While moving, reflections and shadows take turns: each is one frame old at most.
      const share = playing && level > 0
      turn = 1 - turn
      const moved = playing
      playing = false
      renderer.shadowMap.autoUpdate = shadows && (!share || turn === 0)
      if (q.mirror && lake + street > 0 && (!share || turn === 1)) {
        world.cull(camera.position, 0.6)
        mirror.render(scene, camera, lake > 0 ? LAKE : STREET)
      }
      if (probe) {
        // Above the roof of the train or bus, so neither blocks the view
        above.copy(here).y += 7
        const jumped = seen.distanceTo(above) > 60
        world.cull(above, 0.5)
        if (jumped) probe.fill(scene, above)
        else if (moved || turn === 0) probe.step(scene, above)
        seen.copy(above)
      }
      world.cull(camera.position, 1)
      finish.render(scene, camera, q, time)
    },
    // stalled: the browser held frames back, as it does for a covered window. That says nothing about speed.
    advance(dt, stalled = false) {
      time += dt
      playing = true
      if (!stalled) govern(dt)
      pointer.x += (pointer.tx - pointer.x) * Math.min(dt * 3, 1)
      pointer.y += (pointer.ty - pointer.y) * Math.min(dt * 3, 1)
      world.tick(time)
    },
    point(x, y) {
      pointer.tx = x
      pointer.ty = y
    },
    resize(w, h) {
      // Narrow screens get a wider lens so the train still fits.
      Object.assign(size, { w, h, fov: clamp(42 * (1.3 / (w / h)) ** 0.45, 42, 66) })
      fit()
    },
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose()
        o.material?.map?.dispose()
        o.material?.normalMap?.dispose()
        o.material?.dispose()
      })
      sky.dispose()
      finish.dispose()
      mirror.dispose()
      probe?.dispose()
      wipeSurfaces()
      renderer.dispose()
    },
  }
  return ride
}
