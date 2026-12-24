import * as THREE from 'three'
import { stations, stops } from '../line.js'
import { assemble, blocks, box, buildingMaterial, cyl, glass, grain, instances, matte, painted, profile, random, ripples, soft, textPlane, treeCrown } from './kit.js'
import { LENGTH, SPACING, at, elevation, heading, ribbon } from './path.js'

const D = (station, offset = 0) => station * SPACING + offset
const V = (d, u, y) => at(d, u, y, new THREE.Vector3())

export function buildWorld({ lite }) {
  const root = new THREE.Group()
  const moving = []
  const rand = random(4308)
  const pick = (list) => list[Math.floor(rand() * list.length)]
  const range = (a, b) => a + rand() * (b - a)
  const paint = painted()
  const pane = glass()

  const add = (object, { cast = true, receive = true } = {}) => {
    object.castShadow = cast
    object.receiveShadow = receive
    root.add(object)
    return object
  }
  const scatter = (geometry, material, items, flags) =>
    blocks(geometry, material, items).forEach((mesh) => add(mesh, flags))
  const model = (parts, d, u, y = 0, r = 0) => {
    const mesh = add(new THREE.Mesh(assemble(parts), paint))
    mesh.position.copy(V(d, u, y))
    mesh.rotation.y = heading(d) + r
    return mesh
  }
  const label = (text, options, d, u, y, r = 0) => {
    const mesh = textPlane(text, options)
    mesh.position.copy(V(d, u, y))
    mesh.rotation.y = r
    root.add(mesh)
    return mesh
  }

  // Ground, lake and road
  const ground = add(new THREE.Mesh(box(1000, 3, 1300), matte('#6fae5c', { roughness: 1, map: grain('30 70 20', [70, 90]) })), { cast: false })
  ground.position.set(0, -1.56, -650 + 18)
  const swell = ripples()
  swell.repeat.set(60, 40)
  const water = add(new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 900),
    new THREE.MeshStandardMaterial({ color: '#0f6ea6', roughness: 0.14, metalness: 0.25, normalMap: swell, normalScale: new THREE.Vector2(0.55, 0.55) }),
  ), { cast: false })
  moving.push((t) => swell.offset.set(t * 0.012, t * 0.007))
  water.rotation.x = -Math.PI / 2
  water.position.set(0, -1.1, 460)

  const flat = (y) => () => y
  const strip = (u0, u1, y, color, from = -12, to = LENGTH + 40) =>
    add(new THREE.Mesh(ribbon(from, to, u0, u1, flat(y)), matte(color)), { cast: false })
  strip(-14, 14, 0.0, '#dddcd6')
  strip(-10.4, -2.6, 0.04, '#414b59')
  strip(2.6, 10.4, 0.04, '#414b59')
  strip(-2.4, 2.4, 0.06, '#aab7c4')
  for (const u of [-10.7, -2.6, 2.3, 10.4]) strip(u, u + 0.3, 0.1, '#f2f6fa')

  const dashes = []
  for (let d = 0; d < LENGTH + 30; d += 5) {
    for (const u of [-6.5, 6.5]) dashes.push({ p: V(d, u, 0.07), r: heading(d) })
  }
  scatter(box(0.14, 0.02, 2), matte('#f4efe2'), dashes, { cast: false })

  const zebra = []
  for (let i = 0; i < stations.length; i++) {
    for (const side of [-1, 1]) {
      for (let u = 3.3; u < 10; u += 1.15) zebra.push({ p: V(D(i, 16.5), side * u, 0.075), r: heading(D(i, 16.5)) })
    }
  }
  scatter(box(0.6, 0.02, 3), matte('#ffffff'), zebra, { cast: false })

  // Track, guideway, piers and overhead wire
  const track = (u0, u1, y, color) =>
    add(new THREE.Mesh(ribbon(-14, LENGTH + 14, u0, u1, (d) => elevation(d) + y, 1.5), matte(color, { side: THREE.DoubleSide })))
  track(-1.7, 1.7, 0.09, '#dfe4ea')
  track(-0.8, -0.66, 0.14, '#5b6472')
  track(0.66, 0.8, 0.14, '#5b6472')
  const wire = track(-0.03, 0.03, 4.62, '#3b4458')
  wire.castShadow = false
  const slabs = []
  const piers = []
  for (let d = 7.4 * SPACING; d < 11 * SPACING; d += 2) {
    const e = elevation(d)
    if (e < 0.3) continue
    slabs.push({ p: V(d, 0, e - 0.4), s: [1, 1, 1.06], r: heading(d) })
    if (d % 10 < 2 && e > 1) piers.push({ p: V(d, 0, (e - 0.4) / 2), s: [1, e - 0.4, 1], r: heading(d) })
  }
  scatter(box(4, 0.8, 2), matte('#eef1f4'), slabs)
  scatter(box(1.5, 1, 1.5), matte('#cfd6de'), piers)
  const poles = []
  for (let d = 0; d < LENGTH; d += 23) poles.push({ p: V(d + 11.5, 0, elevation(d + 11.5)), r: heading(d) })
  scatter(assemble([
    [cyl(0.09, 0.12, 5.4, 8), '#3b4458', [-2, 2.7, 0]],
    [box(2.6, 0.08, 0.08), '#3b4458', [-0.8, 4.95, 0]],
  ]), paint, poles)

  // Platforms with name signs
  const platform = assemble([
    [box(2.2, 0.5, 26), '#e6ecf2', [3, 0.25, 0]],
    [box(0.24, 0.52, 26), '#00d9ff', [1.98, 0.26, 0]],
    ...[-5.4, 0, 5.4].map((z) => [cyl(0.08, 0.08, 2.9, 10), '#0b1f3a', [3.75, 1.9, z]]),
    [soft(2.3, 0.16, 13.4, 0.07), '#ffffff', [3.05, 3.42, 0]],
    [box(2.34, 0.05, 13.44), '#00d9ff', [3.05, 3.33, 0]],
    [soft(0.5, 0.1, 3, 0.04), '#c08f5f', [3.45, 0.98, 2.6]],
    [box(0.08, 0.5, 2.6), '#0b1f3a', [3.45, 0.7, 2.6]],
    [soft(0.6, 1.7, 0.5, 0.06), '#0b1f3a', [3.6, 1.35, -8]],
    [box(0.62, 0.4, 0.3), '#00d9ff', [3.58, 1.75, -8]],
  ])
  const screens = assemble([-2.7, 2.7].map((z) => [box(0.05, 1.9, 4.6), '#fff', [3.8, 1.75, z]]))
  scatter(screens, matte('#bfe9f7', { transparent: true, opacity: 0.38, roughness: 0.05 }), stations.map((_, i) => ({ p: V(D(i), 0, elevation(D(i))), r: heading(D(i)) })))
  scatter(platform, paint, stations.map((_, i) => ({ p: V(D(i), 0, elevation(D(i))), r: heading(D(i)) })))
  stations.forEach((name, i) => {
    const options = { w: 5.2, h: 0.95, bg: '#0b1f3a', size: 0.52, radius: 0.12 }
    const y = elevation(D(i)) + 4.1
    label(name, options, D(i, -6.6), 3.1, y, heading(D(i)))
    label(name, options, D(i, 6.6), 3.1, y, heading(D(i)) + Math.PI)
  })

  // Street lamps
  const lamps = []
  for (let d = 6; d < LENGTH; d += lite ? 23 : 15) {
    // No east-side lamps near the featured stops, where they would stand in front of the camera.
    const open = stops.some((s) => Math.abs(D(s.at) - d) < 44)
    for (const u of open ? [-12] : [-12, 12]) lamps.push({ p: V(d, u, 0), r: heading(d) + (u > 0 ? Math.PI : 0) })
  }
  scatter(assemble([
    [cyl(0.07, 0.1, 5.2, 6), '#46506a', [0, 2.6, 0]],
    [box(1.6, 0.08, 0.1), '#46506a', [0.8, 5.2, 0]],
  ]), paint, lamps)
  scatter(box(0.6, 0.12, 0.26).translate(1.4, 5.1, 0), matte('#ffffff'), lamps, { cast: false, receive: false })

  // Keep-out zones for hand-built scenes: [from, to, uMin, uMax]
  const reserved = [
    [-40, 24, -80, 60],
    [D(5, -13), D(5, 30), -34, 34],
    [D(5, 14), D(5, 26), -200, 200],
    [D(9, -10), D(9, 80), -58, -14],
    [D(7.3), D(8.35), -48, -14],
    [D(14, -20), D(14, 60), -70, -14],
    [D(18, -26), D(18, 34), -46, -14],
  ]
  const blocked = (d, u, r) =>
    reserved.some(([a, b, c, e]) => d + r > a && d - r < b && u + r > c && u - r < e)

  // City fabric. Each zone says how tall and how colourful its buildings are.
  const buildings = []
  const plant = []
  const masts = []
  const roofs = []
  const cream = ['#ffffff', '#e8eef4', '#d3dfea', '#bcd0e2', '#f4f1ea', '#a9c4db']
  const tower = ['#ffffff', '#eef3f8', '#d6e2ee', '#b9cfe4', '#7fa8cc', '#c9d6e2', '#f4f1ea']
  const shed = ['#ffffff', '#e3edf6', '#c6d8e8', '#eef3f8']
  const zone = (s) =>
    s < 4.4 ? { h: [2.4, 4], w: [3.6, 5.6], gap: 7.5, c: cream, roof: true, rows: 3 }
      : s < 6.6 ? { h: [5, 17], w: [6, 9], gap: 11, c: cream, rows: 3 }
        : s < 10.4 ? { h: [18, 58], w: [7, 11], gap: 12.5, c: tower, rows: 5 }
          : s < 13 ? { h: [5, 20], w: [7, 11], gap: 13, c: tower, rows: 3 }
            : s < 15.6 ? { h: [3.5, 5.5], w: [14, 20], gap: 24, c: shed, rows: 2 }
              : { h: [4, 15], w: [6, 10], gap: 12, c: cream, rows: 3 }
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      let d = 26
      while (d < LENGTH + 70) {
        const z = zone(d / SPACING)
        const step = z.gap * range(0.85, 1.3)
        d += step
        if (row >= z.rows || (lite && row > 2) || rand() < 0.08) continue
        const w = range(...z.w)
        const l = range(...z.w)
        // The camera rides on the east side, so that corridor stays clear.
        const u = side * ((side > 0 ? 38 : 19) + row * (z.gap + 2) + range(0, 4))
        if (blocked(d, u, w * 0.7)) continue
        const centre = 1 - Math.min(Math.abs(d / SPACING - 9) / 3, 1) * 0.45
        const h = range(...z.h) * (z.c === tower ? centre : 1)
        const c = pick(z.c)
        const r = heading(d)
        buildings.push({ p: V(d, u, 0), s: [w, h, l], r, c })
        if (z.roof) roofs.push({ p: V(d, u, h), s: [w * 0.8, 1.7, l * 0.8], r, c: pick(['#24405f', '#3a5877', '#4d6780']) })
        else dress(d, u, w, l, h, r, c)
      }
    }
  }
  // Setbacks, podiums and rooftop plant
  function dress(d, u, w, l, h, r, c) {
    if (h > 22) {
      buildings.push({ p: V(d, u, 0), s: [w + 2.6, 4.6, l + 2.6], r, c: '#e8eef4' })
      if (rand() < 0.6) buildings.push({ p: V(d, u, h), s: [w * 0.72, range(3, 8), l * 0.72], r, c })
      if (rand() < 0.3) masts.push({ p: V(d, u, h), r })
    }
    plant.push({ p: V(d + l * 0.18, u + w * 0.1, h), s: [w * 0.34, 1.1, l * 0.26], r })
  }
  // City Centre: a tight cluster behind Square One.
  for (const [o, u, w, h, c] of [
    [22, -66, 9, 62, '#d6e2ee'], [50, -76, 9, 70, '#ffffff'], [8, -72, 10, 46, '#b9cfe4'],
    [66, -64, 10, 48, '#eef3f8'], [82, -30, 10, 52, '#7fa8cc'], [84, -48, 9, 64, '#ffffff'], [30, -84, 11, 58, '#7fa8cc'],
    [104, -24, 9, 44, '#d6e2ee'], [98, -62, 11, 74, '#b9cfe4'], [-6, -86, 10, 52, '#ffffff'], [66, -88, 11, 66, '#c9d6e2'],
    [118, -42, 11, 60, '#eef3f8'], [112, -80, 12, 68, '#d6e2ee'],
  ]) {
    const r = heading(D(9, o))
    buildings.push({ p: V(D(9, o), u, 0), s: [w, h, w], r, c })
    dress(D(9, o), u, w, w, h, r, c)
  }

  const unit = box(1, 1, 1).translate(0, 0.5, 0)
  scatter(unit, buildingMaterial(), buildings)
  scatter(new THREE.ConeGeometry(0.8, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0), matte('#ffffff'), roofs)

  scatter(unit, matte('#aebccb'), plant)
  scatter(assemble([[cyl(0.06, 0.16, 9, 6), '#dfe7ef', [0, 4.5, 0]]]), paint, masts)

  // Trees
  const trees = []
  const leaf = ['#5fa84f', '#4b9650', '#7dba58', '#6aa65a']
  const tree = (d, u, s = range(0.8, 1.4)) => trees.push({ p: V(d, u, 0), s: [s, s, s], r: rand() * 6, c: pick(leaf) })
  for (let d = 24; d < LENGTH + 30; d += lite ? 15 : 7.5) {
    tree(d, -13.2, range(0.7, 1))
    if (rand() < 0.6) tree(d, range(26, 34))
  }
  for (let i = 0; i < 44; i++) tree(range(-9, 24), pick([-1, 1]) * range(17, 60))
  const foliage = matte('#ffffff', { vertexColors: true, roughness: 0.95 })
  scatter(treeCrown(3), foliage, trees.filter((_, i) => i % 2))
  scatter(treeCrown(8), foliage, trees.filter((_, i) => !(i % 2)))
  scatter(cyl(0.14, 0.2, 1.5, 6).translate(0, 0.75, 0), matte('#7a5745'), trees)

  portCredit()
  cooksville()
  cityCentre()
  courtneypark()
  bramptonGateway()
  traffic()

  function portCredit() {
    const lighthouse = [
      [cyl(3.4, 3.8, 1.2, 8), '#a9b0b8', [0, -0.2, 0]],
      [cyl(1.25, 2.1, 8, 4), '#ffffff', [0, 4.4, 0], [0, Math.PI / 4, 0]],
      [box(2.7, 0.3, 2.7), '#12407a', [0, 8.5, 0]],
      [cyl(0.8, 0.8, 1.5, 8), '#bfeeff', [0, 9.4, 0]],
      [cyl(0.1, 1.25, 1, 8), '#12407a', [0, 10.6, 0]],
      [box(0.9, 1.6, 0.2), '#12407a', [0, 1.2, -1.75]],
    ]
    model(lighthouse, -26, -12, -0.6)
    model([[box(3, 0.7, 26), '#b98b62', [0, 0, 0]], [box(12, 0.7, 2.6), '#b98b62', [6, 0, 12]]], -28, -17, -0.7)
    const sail = (color) => {
      const s = new THREE.Shape([[0, 0], [2.4, 0], [0, 5.4]].map(([x, y]) => new THREE.Vector2(x, y)))
      const jib = new THREE.Shape([[-0.25, 0], [-1.6, 0], [-0.25, 4.4]].map(([x, y]) => new THREE.Vector2(x, y)))
      const e = { depth: 0.06, bevelEnabled: false }
      return assemble([
        [new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(2.5, 0.9, 0.85), '#ffffff', [0, 0.6, 0]],
        [box(4.4, 0.1, 1.3), '#c98f5c', [0, 0.6, 0]],
        [cyl(0.05, 0.05, 6.4, 6), '#46506a', [0, 3.6, 0]],
        [new THREE.ExtrudeGeometry(s, e), color, [0.12, 1.1, 0]],
        [new THREE.ExtrudeGeometry(jib, e), '#ffffff', [0, 1.1, 0]],
      ])
    }
    const boats = [
      [-118, 14, '#00c4ea', 1.2], [-62, -20, '#00d9ff', 1.4], [-140, 44, '#1668b8', 1.3],
      [-96, -46, '#ffffff', 1.6], [-54, -40, '#0b1f3a', 1.2], [-74, -58, '#ffffff', 1.3],
    ]
    boats.forEach(([d, u, c, s], i) => {
      const mesh = add(new THREE.Mesh(sail(c), paint))
      mesh.position.copy(V(d, u, -1.1))
      mesh.scale.setScalar(s)
      const x0 = mesh.position.x
      moving.push((t) => {
        mesh.position.x = x0 + Math.sin(t * 0.07 + i) * 5
        mesh.position.y = -1.15 + Math.sin(t * 0.9 + i * 2) * 0.12
        mesh.rotation.z = Math.sin(t * 0.8 + i) * 0.045
      })
    })
    const waves = []
    for (let i = 0; i < 90; i++) waves.push({ p: V(range(-150, -21), range(-90, 90), -1.04), s: [range(1, 4), 1, 1] })
    const crests = add(instances(box(1, 0.02, 0.12), matte('#e6f7ff'), waves), { cast: false })
    moving.push((t) => { crests.position.x = Math.sin(t * 0.25) * 1.6 })
  }

  function cooksville() {
    // GO line crossing over Hurontario
    const d0 = D(5, 20)
    model([
      [box(180, 0.9, 5), '#c4ccd6', [0, 6.6, 0]],
      [box(180, 0.7, 0.2), '#8c97a8', [0, 7.3, 2.4]],
      ...[-60, -44, -28, -14, 14, 28, 44, 60].map((x) => [box(1.6, 6.4, 4), '#aab4c1', [x, 3.2, 0]]),
    ], d0, 0)
    const coach = (loco) => assemble([
      [soft(8.6, 3, 2.3, 0.3), loco ? '#0b1f3a' : '#ffffff', [0, 1.9, 0]],
      [box(8.62, 0.8, 2.34), '#1668b8', [0, 0.85, 0]],
      [box(7.4, 0.55, 2.36), '#22364a', [0, 1.75, 0]],
      ...(loco ? [] : [[box(5.4, 0.55, 2.36), '#22364a', [0, 2.75, 0]]]),
      [box(7.4, 0.4, 1.6), '#2d3546', [0, 0.25, 0]],
    ])
    const go = new THREE.Group()
    for (let i = 0; i < 7; i++) {
      const car = new THREE.Mesh(coach(i === 0), paint)
      car.position.x = i * 9.1
      car.castShadow = true
      go.add(car)
    }
    const base = V(d0, 0, 7.05)
    go.position.copy(base)
    go.rotation.y = heading(d0)
    root.add(go)
    moving.push((t) => { go.position.x = base.x + 92 - ((t * 11 + 105) % 260) })

    const shops = ['#ffffff', '#bcd0e2', '#e8eef4', '#7fa8cc', '#f4f1ea', '#d3dfea']
    shops.forEach((c, i) => {
      const d = D(5, -10 + i * 4.6)
      const h = [4.4, 5.6, 4.2, 6, 4.8, 5.2][i]
      model([
        [box(6, h, 4.4), c, [0, h / 2, 0]],
        [box(6.2, 0.3, 4.5), '#ffffff', [0, h, 0]],
        [box(0.1, 1.7, 3.4), '#2c4258', [3.02, 1.1, 0]],
        [box(1.3, 0.12, 4), i % 2 ? '#0b1f3a' : '#00c4ea', [3.5, 2.3, 0], [0, 0, -0.25]],
        ...[-1.1, 1.1].map((z) => [box(0.1, 1, 0.9), '#2c4258', [3.02, h - 1.2, z]]),
      ], d, -19)
    })
  }

  function floors(count, radius, height, shape, d, u, color, glassColor, sides = 40) {
    const slab = []
    const core = []
    for (let i = 0; i < count; i++) {
      const { sx, sz, r = 0, dx = 0, dz = 0 } = shape(i / count, i)
      const p = V(d, u, i * height)
      p.x += dx
      p.z += dz
      slab.push({ p, s: [sx * radius, 1, sz * radius], r })
      core.push({ p, s: [sx * radius * 0.9, 1, sz * radius * 0.9], r, c: rand() < 0.5 ? '#ffffff' : '#b9c4d8' })
    }
    const form = (h, y) => {
      const g = sides === 4 ? box(1.6, h, 1.6) : cyl(1, 1, h, sides)
      return g.translate(0, y, 0)
    }
    add(instances(form(height * 0.34, height * 0.17), matte(color), slab))
    add(instances(form(height * 0.66, height * 0.67), glass(glassColor, { metalness: 0.4 }), core))
  }

  function cityCentre() {
    // Absolute World, the two twisting towers at Burnhamthorpe
    const twist = (total, phase) => (t) => ({
      sx: 1.32, sz: 0.96, r: phase + total * THREE.MathUtils.smootherstep(t, -0.1, 1.1),
    })
    const step = lite ? 2 : 1
    floors(56 / step, 5.6, 1.12 * step, twist(3.65, 0.4), D(9, 26), -36, '#ffffff', '#4f86b5')
    floors(50 / step, 5.6, 1.02 * step, twist(3.5, 1.9), D(9, 52), -58, '#ffffff', '#3f74a6')
    // M City, stacked blocks that shift every few floors
    const stack = (t, i) => {
      const k = Math.floor((i * step) / 7) % 4
      return { sx: 1, sz: 1, dx: [0, 0.9, 0, -0.9][k], dz: [0.9, 0, -0.9, 0][k] }
    }
    floors(60 / step, 5.4, 1.1 * step, stack, D(7.75), -36, '#f6f8fc', '#6c87b8', 4)

    // Square One
    const d = D(9, 45)
    model([
      [box(20, 4.6, 34), '#eef3f8', [0, 2.3, 0]],
      [box(13, 7, 13), '#ffffff', [0, 3.5, 7]],
      [box(20.3, 0.5, 34.3), '#0b1f3a', [0, 4.6, 0]],
      [cyl(3.4, 3.4, 7.6, 24), '#9ed8ee', [9.6, 3.8, 0]],
      [cyl(3.7, 3.7, 0.4, 24), '#ffffff', [9.6, 7.7, 0]],
      ...[-13, -8, 8, 13].map((z) => [box(0.2, 2.2, 3.6), '#34506e', [10.02, 1.6, z]]),
    ], d, -29)
    const sign = label('Square One', { w: 12, h: 2.3, size: 0.9, fg: '#ffffff', bg: '#0b1f3a', radius: 0.1 }, D(9, 42), -21, 15, heading(d) + Math.PI / 6)
    sign.add(new THREE.Mesh(assemble([-4.6, 4.6].map((x) => [box(0.4, 10, 0.4), '#46506a', [x, -5, -0.3]])), paint))

    // Civic Centre clock tower
    model([
      [box(5, 21, 5), '#e4dccd', [0, 10.5, 0]],
      [box(5.4, 0.6, 5.4), '#c9bda8', [0, 21, 0]],
      [cyl(0.1, 3.7, 3.4, 4), '#2f5f86', [0, 23, 0], [0, Math.PI / 4, 0]],
      [cyl(1.6, 1.6, 0.2, 24), '#ffffff', [2.55, 17.6, 0], [0, 0, Math.PI / 2]],
      [cyl(1.6, 1.6, 0.2, 24), '#ffffff', [0, 17.6, 2.55], [Math.PI / 2, 0, 0]],
      [box(0.1, 1.2, 0.18), '#0b1f3a', [2.7, 18, 0]],
      [box(0.1, 0.18, 0.9), '#0b1f3a', [2.7, 17.6, -0.4]],
      [box(1.2, 0.18, 0.1), '#0b1f3a', [0.4, 17.6, 2.7]],
      [box(0.18, 1.2, 0.1), '#0b1f3a', [0, 18, 2.7]],
    ], D(9, 73), -19)
  }

  function courtneypark() {
    const sheds = [[-8, -30, 24, '#ffffff', '#1668b8'], [22, -28, 20, '#e3edf6', '#0b1f3a'], [48, -34, 26, '#dcecf7', '#1668b8']]
    sheds.forEach(([o, u, w, c, band]) => {
      model([
        [box(w, 6, 22), c, [0, 3, 0]],
        [box(w + 0.2, 0.9, 22.2), band, [0, 5.2, 0]],
        ...[-8, -4, 0, 4, 8].map((z) => [box(0.2, 2.6, 2.4), '#5c6b82', [w / 2 + 0.05, 1.5, z]]),
        ...[-6, 0, 6].map((x) => [box(2, 0.8, 2), '#b7c2cf', [x, 6.4, 4]]),
      ], D(14, o), u)
    })
    const truck = assemble([
      [box(2.2, 2.5, 6.4), '#ffffff', [0, 1.9, 0.8]],
      [box(2.24, 0.5, 6.44), '#0b1f3a', [0, 1.3, 0.8]],
      [box(2, 1.9, 1.8), '#1668b8', [0, 1.4, -3.5]],
      [box(1.9, 0.5, 8.4), '#28324a', [0, 0.45, 0]],
    ])
    const parked = [-14, -6, 18, 27].map((o) => ({ p: V(D(14, o), -15.2 - (o > 10 ? 0.5 : 0), 0), r: Math.PI / 2 + heading(D(14)) }))
    add(instances(truck, paint, parked))

    const plane = assemble([
      [cyl(0.95, 0.95, 9, 14), '#ffffff', [0, 0, 0], [Math.PI / 2, 0, 0]],
      [new THREE.SphereGeometry(0.95, 14, 10).scale(1, 1, 1.7), '#ffffff', [0, 0, -4.5]],
      [cyl(0.25, 0.95, 3, 14), '#ffffff', [0, 0.15, 6], [Math.PI / 2, 0, 0]],
      [box(13, 0.16, 1.9), '#dfe7f2', [0, -0.3, 0.4]],
      [box(5, 0.14, 1.1), '#dfe7f2', [0, 0.35, 6.4]],
      [box(0.18, 2.6, 1.6), '#0b1f3a', [0, 1.7, 6.5], [0.35, 0, 0]],
      [cyl(0.42, 0.42, 1.5, 10), '#1668b8', [-3, -0.85, 0], [Math.PI / 2, 0, 0]],
      [cyl(0.42, 0.42, 1.5, 10), '#1668b8', [3, -0.85, 0], [Math.PI / 2, 0, 0]],
      [box(1.94, 0.18, 8), '#33507a', [0, 0.25, -0.4]],
    ])
    // Final approach to Pearson, just east of the line
    for (let i = 0; i < 3; i++) {
      const mesh = add(new THREE.Mesh(plane, paint))
      mesh.scale.setScalar(1.35)
      mesh.rotation.set(0.05, -Math.PI / 2 - 0.25, 0, 'YXZ')
      moving.push((t) => {
        const k = ((t * 0.035 + i / 3 + 0.12) % 1)
        mesh.position.copy(V(D(14, 58), 0, 0))
        mesh.position.x += -150 + k * 300
        mesh.position.z += 40 - k * 76
        mesh.position.y = 42 - k * 24
      })
    }
  }

  function bramptonGateway() {
    model([
      [box(13, 5, 30), '#ffffff', [0, 2.5, 0]],
      [box(20, 0.5, 34), '#00d9ff', [2.5, 6, 0]],
      [box(5, 11, 5), '#0b1f3a', [-1, 5.5, 9]],
      ...[-13, -4, 5, 14].map((z) => [cyl(0.2, 0.2, 6, 8), '#3b4458', [11.3, 3, z]]),
    ], D(18, 3), -30)
    const front = add(new THREE.Mesh(box(0.2, 3, 27), pane))
    front.position.copy(V(D(18, 3), -23.4, 2.2))
    front.rotation.y = heading(D(18, 3))
    label('Brampton Gateway Terminal', { w: 13, h: 1.3, size: 0.8, bg: '#0b1f3a', radius: 0.1 }, D(18, 3), -17.3, 6.9, heading(D(18)) + Math.PI / 2)
    const bus = (c) => [
      [soft(2.2, 2.5, 8, 0.22), c, [0, 1.7, 0]],
      [box(2.24, 0.95, 7.2), '#22364a', [0, 2.1, 0]],
      [box(2, 0.95, 0.1), '#22364a', [0, 2.1, -4.02]],
      [box(2.24, 0.18, 7.6), c === '#ffffff' ? '#00d9ff' : '#ffffff', [0, 1.1, 0]],
      ...[-2.6, 2.6].map((z) => [cyl(0.5, 0.5, 2.3, 12), '#1c2335', [0, 0.5, z], [0, 0, Math.PI / 2]]),
    ]
    for (const [o, u, c] of [[-10, -15.4, '#1668b8'], [2, -15.4, '#ffffff'], [15, -15.4, '#00c4ea']]) model(bus(c), D(18, o), u)
    model([[box(3, 1.2, 0.5), '#0b1f3a', [0, 0.9, 0]], [box(0.3, 1.4, 0.4), '#ffffff', [-1, 0.7, 0]], [box(0.3, 1.4, 0.4), '#ffffff', [1, 0.7, 0]]], LENGTH + 14.6, 0)
  }

  function traffic() {
    const line = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
    const hull = line([[-1.8, 0.42], [1.8, 0.42], [1.86, 0.72], [1.7, 0.9], [0.85, 1.02], [-1.75, 1.04], [-1.86, 0.8]])
    const cabin = line([[0.8, 1.02], [0.2, 1.5], [-1, 1.52], [-1.6, 1.04]])
    const roof = line([[0.14, 1.5], [-0.95, 1.52], [-0.98, 1.58], [0.08, 1.57]])
    const wheels = [-1.12, 1.12].map((z) => [cyl(0.34, 0.34, 1.78, 14), '#161d29', [0, 0.36, z], [0, 0, Math.PI / 2]])
    const car = assemble([
      [profile(hull, 1.5, 0.1, 2), '#ffffff'],
      [profile(cabin, 1.24, 0.07, 1), '#17283d'],
      [profile(roof, 1.16, 0.06, 1), '#ffffff'],
      ...wheels,
    ])
    const beams = assemble([
      ...[-0.55, 0.55].map((x) => [box(0.36, 0.12, 0.08), '#ffffff', [x, 0.76, -1.95]]),
      ...[-0.55, 0.55].map((x) => [box(0.36, 0.12, 0.08), '#c8323c', [x, 0.82, 1.94]]),
    ])
    const n = lite ? 26 : 64
    const cars = Array.from({ length: n }, (_, i) => {
      const u = [-8.5, -4.5, 4.5, 8.5][i % 4]
      // Every car in a lane holds the same speed and gap, so none overlap.
      const gap = (LENGTH + 36) / Math.ceil(n / 4)
      return { u, d: (Math.floor(i / 4) + rand() * 0.6) * gap, v: [-7, -5.5, 5.5, 7][i % 4] }
    })
    const items = cars.map(({ d, u }) => ({ p: V(d, u, 0), c: pick(['#ffffff', '#ffffff', '#c9d3dd', '#0b1f3a', '#1668b8', '#00c4ea', '#8596a8']) }))
    const bodies = add(instances(car, paint, items))
    const lights = add(instances(beams, new THREE.MeshBasicMaterial({ vertexColors: true }), items.map(({ p }) => ({ p }))), { cast: false, receive: false })
    bodies.frustumCulled = lights.frustumCulled = false
    const o = new THREE.Object3D()
    moving.push((t) => {
      cars.forEach((c, i) => {
        const d = THREE.MathUtils.euclideanModulo(c.d + c.v * t, LENGTH + 36)
        at(d, c.u, 0.04, o.position)
        o.rotation.y = heading(d) + (c.v < 0 ? Math.PI : 0)
        o.updateMatrix()
        bodies.setMatrixAt(i, o.matrix)
        lights.setMatrixAt(i, o.matrix)
      })
      bodies.instanceMatrix.needsUpdate = lights.instanceMatrix.needsUpdate = true
    })
  }

  return { root, tick: (t) => moving.forEach((f) => f(t)) }
}
