import * as THREE from 'three'
import { stations, stops } from '../line.js'
import { assemble, blocks, box, buildingMaterial, cyl, instances, lambert, painted, random, textPlane } from './kit.js'
import { LENGTH, SPACING, at, elevation, heading, ribbon } from './path.js'

const D = (station, offset = 0) => station * SPACING + offset
const V = (d, u, y) => at(d, u, y, new THREE.Vector3())

export function buildWorld({ lite }) {
  const root = new THREE.Group()
  const night = { value: 0 }
  const moving = []
  const rand = random(4308)
  const pick = (list) => list[Math.floor(rand() * list.length)]
  const range = (a, b) => a + rand() * (b - a)
  const paint = painted()
  const lampGlow = new THREE.MeshBasicMaterial({ color: '#ffffff' })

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
  const ground = add(new THREE.Mesh(box(1000, 3, 1300), lambert('#8cc97f')), { cast: false })
  ground.position.set(0, -1.56, -650 + 18)
  const water = add(new THREE.Mesh(new THREE.PlaneGeometry(1400, 900), lambert('#3fa9d6')), { cast: false })
  water.rotation.x = -Math.PI / 2
  water.position.set(0, -1.1, 460)

  const flat = (y) => () => y
  const strip = (u0, u1, y, color, from = -12, to = LENGTH + 40) =>
    add(new THREE.Mesh(ribbon(from, to, u0, u1, flat(y)), lambert(color)), { cast: false })
  strip(-14, 14, 0.0, '#d9d3c7')
  strip(-10.4, -2.6, 0.04, '#4b5468')
  strip(2.6, 10.4, 0.04, '#4b5468')
  strip(-2.4, 2.4, 0.06, '#b9c4b0')

  const dashes = []
  for (let d = 0; d < LENGTH + 30; d += 5) {
    for (const u of [-6.5, 6.5]) dashes.push({ p: V(d, u, 0.07), r: heading(d) })
  }
  scatter(box(0.14, 0.02, 2), lambert('#f4efe2'), dashes, { cast: false })

  // Track, guideway, piers and overhead wire
  const track = (u0, u1, y, color) =>
    add(new THREE.Mesh(ribbon(-14, LENGTH + 14, u0, u1, (d) => elevation(d) + y, 1.5), lambert(color, { side: THREE.DoubleSide })))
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
  scatter(box(4, 0.8, 2), lambert('#eef1f4'), slabs)
  scatter(box(1.5, 1, 1.5), lambert('#cfd6de'), piers)
  const poles = []
  for (let d = 0; d < LENGTH; d += 23) poles.push({ p: V(d + 11.5, 0, elevation(d + 11.5)), r: heading(d) })
  scatter(assemble([
    [cyl(0.09, 0.12, 5.4, 8), '#3b4458', [-2, 2.7, 0]],
    [box(2.6, 0.08, 0.08), '#3b4458', [-0.8, 4.95, 0]],
  ]), paint, poles)

  // Platforms with name signs
  const platform = assemble([
    [box(2.2, 0.5, 26), '#eae6dc', [3, 0.25, 0]],
    [box(0.22, 0.52, 26), '#ffc83d', [1.98, 0.26, 0]],
    [box(0.12, 2.9, 0.12), '#2b3650', [3.7, 1.9, -5]],
    [box(0.12, 2.9, 0.12), '#2b3650', [3.7, 1.9, 5]],
    [box(2, 0.14, 13), '#2f8fe8', [3.1, 3.4, 0]],
    [box(0.4, 0.4, 3), '#d98d52', [3.6, 0.9, 0]],
  ])
  scatter(platform, paint, stations.map((_, i) => ({ p: V(D(i), 0, elevation(D(i))), r: heading(D(i)) })))
  stations.forEach((name, i) => {
    const options = { w: 5.2, h: 0.95, bg: '#173a8c', size: 0.52, radius: 0.12 }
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
  scatter(box(0.6, 0.12, 0.26).translate(1.4, 5.1, 0), lampGlow, lamps, { cast: false, receive: false })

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
  const roofs = []
  const cream = ['#f6e7cf', '#f2d3b0', '#e88f6f', '#d96b57', '#f7f1e4', '#8fc0cf']
  const glass = ['#7cc4e8', '#5aa3dd', '#8f8be0', '#6f79d8', '#f3f5fa', '#58c5bd', '#f29a86', '#c7d7ee']
  const shed = ['#f3f5f7', '#dbe3ea', '#9ccbe8', '#ffd98a', '#f2a48c']
  const zone = (s) =>
    s < 4.4 ? { h: [2.4, 4], w: [3.6, 5.6], gap: 7.5, c: cream, roof: true, rows: 3 }
      : s < 6.6 ? { h: [5, 17], w: [6, 9], gap: 11, c: cream, rows: 3 }
        : s < 10.4 ? { h: [18, 58], w: [7, 11], gap: 12.5, c: glass, rows: 5 }
          : s < 13 ? { h: [5, 20], w: [7, 11], gap: 13, c: glass, rows: 3 }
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
        const h = range(...z.h) * (z.c === glass ? centre : 1)
        const c = pick(z.c)
        const r = heading(d)
        buildings.push({ p: V(d, u, 0), s: [w, h, l], r, c })
        if (z.roof) roofs.push({ p: V(d, u, h), s: [w * 0.8, 1.7, l * 0.8], r, c: pick(['#b5533f', '#7d5a54', '#516079']) })
        else if (h > 24 && rand() < 0.7) buildings.push({ p: V(d, u, h), s: [w * 0.62, range(3, 7), l * 0.62], r, c })
      }
    }
  }
  // City Centre: a tight cluster behind Square One.
  for (const [o, u, w, h, c] of [
    [22, -66, 9, 62, '#5aa3dd'], [50, -76, 9, 70, '#8f8be0'], [8, -72, 10, 46, '#f29a86'],
    [66, -64, 10, 48, '#58c5bd'], [82, -30, 10, 52, '#7cc4e8'], [84, -48, 9, 64, '#6f79d8'], [30, -84, 11, 58, '#7cc4e8'],
    [104, -24, 9, 44, '#f29a86'], [98, -62, 11, 74, '#c7d7ee'], [-6, -86, 10, 52, '#6f79d8'], [66, -88, 11, 66, '#5aa3dd'],
  ]) buildings.push({ p: V(D(9, o), u, 0), s: [w, h, w], r: heading(D(9, o)), c })

  const unit = box(1, 1, 1).translate(0, 0.5, 0)
  scatter(unit, buildingMaterial(night), buildings)
  scatter(new THREE.ConeGeometry(0.8, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0), lambert('#ffffff'), roofs)

  // Trees
  const trees = []
  const leaf = ['#4fae6a', '#3c9a63', '#79c065', '#a8cf5f', '#f0a35a']
  const tree = (d, u, s = range(0.8, 1.4)) => trees.push({ p: V(d, u, 0), s: [s, s, s], r: rand() * 6, c: pick(leaf) })
  for (let d = 24; d < LENGTH + 30; d += lite ? 15 : 7.5) {
    tree(d, -13.2, range(0.7, 1))
    if (rand() < 0.6) tree(d, range(26, 34))
  }
  for (let i = 0; i < 44; i++) tree(range(-9, 24), pick([-1, 1]) * range(17, 60))
  const crown = mergeCrown()
  scatter(crown, lambert('#ffffff', { flatShading: true }), trees)
  scatter(cyl(0.14, 0.2, 1.5, 6).translate(0, 0.75, 0), lambert('#7a5745'), trees)

  portCredit()
  cooksville()
  cityCentre()
  courtneypark()
  bramptonGateway()
  traffic()
  const sky = clouds()

  function portCredit() {
    const lighthouse = [
      [cyl(3.4, 3.8, 1.2, 8), '#a9b0b8', [0, -0.2, 0]],
      [cyl(1.25, 2.1, 8, 4), '#ffffff', [0, 4.4, 0], [0, Math.PI / 4, 0]],
      [box(2.7, 0.3, 2.7), '#d8412f', [0, 8.5, 0]],
      [cyl(0.8, 0.8, 1.5, 8), '#ffe9a8', [0, 9.4, 0]],
      [cyl(0.1, 1.25, 1, 8), '#d8412f', [0, 10.6, 0]],
      [box(0.9, 1.6, 0.2), '#d8412f', [0, 1.2, -1.75]],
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
      [-118, 14, '#ff6b57', 1.2], [-62, -20, '#ffc83d', 1.4], [-140, 44, '#2f8fe8', 1.3],
      [-96, -46, '#ffffff', 1.6], [-54, -40, '#8c6be0', 1.2], [-74, -58, '#1fa774', 1.3],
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
    const crests = add(instances(box(1, 0.02, 0.12), lambert('#c9efff'), waves), { cast: false })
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
      [box(8.6, 3, 2.3), loco ? '#17683f' : '#ffffff', [0, 1.9, 0]],
      [box(8.62, 0.8, 2.34), '#1f8a50', [0, 0.85, 0]],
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

    const shops = ['#ff8a6b', '#ffd166', '#6cc5b0', '#f7f1e4', '#7fb2ea', '#e2729a']
    shops.forEach((c, i) => {
      const d = D(5, -10 + i * 4.6)
      const h = [4.4, 5.6, 4.2, 6, 4.8, 5.2][i]
      model([
        [box(6, h, 4.4), c, [0, h / 2, 0]],
        [box(6.2, 0.3, 4.5), '#ffffff', [0, h, 0]],
        [box(0.1, 1.7, 3.4), '#2c4258', [3.02, 1.1, 0]],
        [box(1.3, 0.12, 4), shops[(i + 2) % 6], [3.5, 2.3, 0], [0, 0, -0.25]],
        ...[-1.1, 1.1].map((z) => [box(0.1, 1, 0.9), '#2c4258', [3.02, h - 1.2, z]]),
      ], d, -19)
    })
  }

  function floors(count, radius, height, shape, d, u, color, glassColor, sides = 32) {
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
    add(instances(form(height * 0.34, height * 0.17), lambert(color), slab))
    const material = lambert(glassColor, { emissive: '#ffbe62', emissiveIntensity: 0 })
    add(instances(form(height * 0.66, height * 0.67), material, core))
    moving.glass.push(material)
  }

  function cityCentre() {
    moving.glass = []
    // Absolute World, the two twisting towers at Burnhamthorpe
    const twist = (total, phase) => (t) => ({
      sx: 1.32, sz: 0.96, r: phase + total * THREE.MathUtils.smootherstep(t, -0.1, 1.1),
    })
    const step = lite ? 2 : 1
    floors(56 / step, 5.6, 1.12 * step, twist(3.65, 0.4), D(9, 26), -36, '#ffffff', '#7fa6cf')
    floors(50 / step, 5.6, 1.02 * step, twist(3.5, 1.9), D(9, 52), -58, '#ffffff', '#8fa0d8')
    // M City, stacked blocks that shift every few floors
    const stack = (t, i) => {
      const k = Math.floor((i * step) / 7) % 4
      return { sx: 1, sz: 1, dx: [0, 0.9, 0, -0.9][k], dz: [0.9, 0, -0.9, 0][k] }
    }
    floors(60 / step, 5.4, 1.1 * step, stack, D(7.75), -36, '#f6f8fc', '#6c87b8', 4)

    // Square One
    const d = D(9, 45)
    model([
      [box(20, 4.6, 34), '#f7efe2', [0, 2.3, 0]],
      [box(13, 7, 13), '#fbf7ef', [0, 3.5, 7]],
      [box(20.3, 0.5, 34.3), '#ff6b57', [0, 4.6, 0]],
      [cyl(3.4, 3.4, 7.6, 24), '#9ed8ee', [9.6, 3.8, 0]],
      [cyl(3.7, 3.7, 0.4, 24), '#ffffff', [9.6, 7.7, 0]],
      ...[-13, -8, 8, 13].map((z) => [box(0.2, 2.2, 3.6), '#34506e', [10.02, 1.6, z]]),
    ], d, -29)
    const sign = label('Square One', { w: 12, h: 2.3, size: 0.9, fg: '#ffffff', bg: '#ff6b57', radius: 0.1 }, D(9, 42), -21, 15, heading(d) + Math.PI / 6)
    sign.add(new THREE.Mesh(assemble([-4.6, 4.6].map((x) => [box(0.4, 10, 0.4), '#46506a', [x, -5, -0.3]])), paint))

    // Civic Centre clock tower
    model([
      [box(5, 21, 5), '#e2b98a', [0, 10.5, 0]],
      [box(5.4, 0.6, 5.4), '#b9825a', [0, 21, 0]],
      [cyl(0.1, 3.7, 3.4, 4), '#3f8f86', [0, 23, 0], [0, Math.PI / 4, 0]],
      [cyl(1.6, 1.6, 0.2, 24), '#ffffff', [2.55, 17.6, 0], [0, 0, Math.PI / 2]],
      [cyl(1.6, 1.6, 0.2, 24), '#ffffff', [0, 17.6, 2.55], [Math.PI / 2, 0, 0]],
      [box(0.1, 1.2, 0.18), '#22304d', [2.7, 18, 0]],
      [box(0.1, 0.18, 0.9), '#22304d', [2.7, 17.6, -0.4]],
      [box(1.2, 0.18, 0.1), '#22304d', [0.4, 17.6, 2.7]],
      [box(0.18, 1.2, 0.1), '#22304d', [0, 18, 2.7]],
    ], D(9, 73), -19)
  }

  function courtneypark() {
    const sheds = [[-8, -30, 24, '#ffffff', '#2f8fe8'], [22, -28, 20, '#ffe1a3', '#ff6b57'], [48, -34, 26, '#dcecf7', '#8c6be0']]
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
      [box(2.24, 0.5, 6.44), '#ff6b57', [0, 1.3, 0.8]],
      [box(2, 1.9, 1.8), '#2f8fe8', [0, 1.4, -3.5]],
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
      [box(0.18, 2.6, 1.6), '#ff6b57', [0, 1.7, 6.5], [0.35, 0, 0]],
      [cyl(0.42, 0.42, 1.5, 10), '#2f8fe8', [-3, -0.85, 0], [Math.PI / 2, 0, 0]],
      [cyl(0.42, 0.42, 1.5, 10), '#2f8fe8', [3, -0.85, 0], [Math.PI / 2, 0, 0]],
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
      [box(13, 5, 30), '#fff3dc', [0, 2.5, 0]],
      [box(20, 0.5, 34), '#ffc83d', [2.5, 6, 0]],
      [box(5, 11, 5), '#ff6b57', [-1, 5.5, 9]],
      ...[-13, -4, 5, 14].map((z) => [cyl(0.2, 0.2, 6, 8), '#3b4458', [11.3, 3, z]]),
    ], D(18, 3), -30)
    const hall = lambert('#4b7fa8', { emissive: '#ffbe62', emissiveIntensity: 0 })
    moving.glass.push(hall)
    const front = add(new THREE.Mesh(box(0.2, 3, 27), hall))
    front.position.copy(V(D(18, 3), -23.4, 2.2))
    front.rotation.y = heading(D(18, 3))
    label('Brampton Gateway Terminal', { w: 13, h: 1.3, size: 0.8, bg: '#22304d', radius: 0.1 }, D(18, 3), -17.3, 6.9, heading(D(18)) + Math.PI / 2)
    const bus = (c) => [
      [box(2.2, 2.5, 8), c, [0, 1.7, 0]],
      [box(2.24, 0.95, 7.2), '#22364a', [0, 2.1, 0]],
      [box(2, 0.95, 0.1), '#22364a', [0, 2.1, -4.02]],
      [box(2.24, 0.3, 8.04), '#ffffff', [0, 1.1, 0]],
      ...[-2.6, 2.6].map((z) => [cyl(0.5, 0.5, 2.3, 12), '#1c2335', [0, 0.5, z], [0, 0, Math.PI / 2]]),
    ]
    for (const [o, u, c] of [[-10, -15.4, '#2f6fd6'], [2, -15.4, '#d63f4f'], [15, -15.4, '#f08a2c']]) model(bus(c), D(18, o), u)
    model([[box(3, 1.2, 0.5), '#ff6b57', [0, 0.9, 0]], [box(0.3, 1.4, 0.4), '#ffffff', [-1, 0.7, 0]], [box(0.3, 1.4, 0.4), '#ffffff', [1, 0.7, 0]]], LENGTH + 14.6, 0)
  }

  function traffic() {
    const car = assemble([
      [box(1.7, 0.7, 3.7), '#ffffff', [0, 0.65, 0]],
      [box(1.5, 0.62, 1.9), '#33435e', [0, 1.28, 0.2]],
      ...[-1.15, 1.15].map((z) => [cyl(0.34, 0.34, 1.76, 10), '#1c2335', [0, 0.36, z], [0, 0, Math.PI / 2]]),
    ])
    const beams = assemble([
      ...[-0.55, 0.55].map((x) => [box(0.35, 0.18, 0.08), '#fff3c4', [x, 0.72, -1.88]]),
      ...[-0.55, 0.55].map((x) => [box(0.35, 0.18, 0.08), '#ff4a3d', [x, 0.72, 1.88]]),
    ])
    const n = lite ? 26 : 64
    const cars = Array.from({ length: n }, (_, i) => {
      const u = [-8.5, -4.5, 4.5, 8.5][i % 4]
      return { u, d: rand() * LENGTH, v: (u > 0 ? 1 : -1) * range(5, 8) }
    })
    const items = cars.map(({ d, u }) => ({ p: V(d, u, 0), c: pick(['#ff6b57', '#ffffff', '#ffc83d', '#2f8fe8', '#8c6be0', '#dfe5ec', '#1fa774']) }))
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

  function clouds() {
    const puff = (x, y, z, r) => [new THREE.IcosahedronGeometry(r, 1), '#ffffff', [x, y, z]]
    const g = assemble([puff(0, 0, 0, 3), puff(3.2, -0.4, 0.4, 2.3), puff(-3.3, -0.5, 0, 2.2), puff(1.2, 1.3, -0.6, 2), puff(5.6, -0.9, 0, 1.3)])
    const items = []
    for (let i = 0; i < 26; i++) {
      const s = range(1.2, 2.8)
      items.push({ p: new THREE.Vector3(pick([-1, 1]) * range(70, 190), range(38, 74), 160 - i * 44), s: [s * 1.3, s * 0.7, s], r: range(-0.4, 0.4) })
    }
    const material = lambert('#ffffff', { transparent: true })
    const mesh = add(instances(g, material, items), { cast: false, receive: false })
    moving.push((t) => { mesh.position.x = Math.sin(t * 0.02) * 24 })
    return material
  }

  const cold = new THREE.Color('#8b96ad')
  const warm = new THREE.Color('#ffe3a1')
  return {
    root,
    tick: (t) => moving.forEach((f) => f(t)),
    setNight(n) {
      night.value = n
      lampGlow.color.lerpColors(cold, warm, Math.min(n * 2, 1))
      moving.glass.forEach((m) => { m.emissiveIntensity = Math.max(n - 0.2, 0) * 0.62 })
      sky.opacity = 1 - n * 0.75
    },
  }
}

function mergeCrown() {
  const g = assemble([
    [new THREE.IcosahedronGeometry(1.2, 0), '#ffffff', [0, 2.3, 0]],
    [new THREE.IcosahedronGeometry(0.85, 0), '#ffffff', [0.4, 3.2, 0.2]],
  ])
  g.deleteAttribute('color')
  return g
}
