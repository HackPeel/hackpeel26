import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sponsors } from '../content.js'
import { billboard } from './billboard.js'
import { crossStreets, stations, stops } from '../line.js'
import { assemble, blocks, box, buildingMaterial, cyl, glass, grain, instances, matte, painted, profile, random, soft, textPlane, treeCrown } from './kit.js'
import { LENGTH, SPACING, at, elevation, heading, ribbon } from './path.js'
import { SCHOOL } from './route.js'
import { toonWater } from './water.js'
import { buildLife, follow, lit, live } from './life.js'
import { PLAIN } from './mirror.js'
import { surfaced } from './surfaces.js'
import { blow, buildFoliage, leafy } from './foliage.js'
import { buildWoodlands } from './woodlands.js'

const D = (station, offset = 0) => station * SPACING + offset
const V = (d, u, y) => at(d, u, y, new THREE.Vector3())

// Cross streets sit halfway between stations, except where a landmark is in the way.
const HALF = 4.5
const nudged = { 5: 27.7, 9: 12, 18: 26 }
const crossings = stations.map((_, i) => D(i, nudged[i] ?? 23))
const onCrossing = (d, r = 0) => crossings.some((c) => Math.abs(c - d) < HALF + 2 + r)
const SIDE_STREETS = [64, 116, 168]
const SHORE = 18
// Streets stop at the school grounds, west of Erindale Station Rd.
const grounds = [SCHOOL.d - 50, SCHOOL.d + 50]
const atSchool = (d) => d > grounds[0] && d < grounds[1]

export function buildWorld({ lite, sun }) {
  const root = new THREE.Group()
  const moving = []
  const rand = random(4308)
  const pick = (list) => list[Math.floor(rand() * list.length)]
  const range = (a, b) => a + rand() * (b - a)
  const paint = painted()
  const pane = glass()
  const parkedCars = []
  const culled = []
  // Wet asphalt, its painted lines, and dry paving
  const asphalt = (color) => surfaced(matte(color), 'asphalt', { tile: 4.6, bump: 0.7, wet: 1 })
  const paving = (color, wet = 0.6) => surfaced(matte(color), 'concrete', { tile: 5, wet })

  // from, reach: the distances from the camera, measured to the middle, between which the object is drawn. mirrored: whether it shows in reflections.
  const add = (object, { cast = true, receive = true, reach, from = 0, mirrored = true } = {}) => {
    object.castShadow = cast
    object.receiveShadow = receive
    if (!mirrored) object.layers.set(PLAIN)
    if (reach || from) {
      if (!object.boundingSphere) object.computeBoundingSphere()
      culled.push({ object, centre: object.boundingSphere.center, from, reach: reach ?? Infinity })
    }
    root.add(object)
    return object
  }
  const scatter = (geometry, material, items, flags, size) =>
    blocks(geometry, material, items, size).forEach((mesh) => add(mesh, flags))
  // Full detail up close, a simpler stand-in further off
  const layered = (near, far, material, items, swap, flags) => {
    scatter(near, material, items, { ...flags, reach: swap }, 40)
    scatter(far, material, items, { ...flags, from: swap }, 40)
  }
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
  const ground = add(new THREE.Mesh(box(1000, 3, 1300), surfaced(matte('#7abf63', { roughness: 1, map: grain('30 70 20', [70, 90]) }), 'turf', { tile: 5 })), { cast: false, mirrored: false })
  ground.position.set(0, -1.56, -650 + 18)
  const lake = toonWater(SHORE, sun)
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 900), lake)
  moving.push((t) => { lake.uniforms.time.value = t })
  water.rotation.x = -Math.PI / 2
  water.position.set(0, -1.1, 460)
  water.layers.set(PLAIN)
  root.add(water)
  const shoreline = add(new THREE.Mesh(assemble([
    [box(1000, 1.5, 1.4), '#dfe5ea', [0, -0.6, SHORE]],
    [box(1000, 0.04, 3.4), '#e4dccd', [0, -0.03, SHORE - 5]],
  ]), paint), { cast: false })
  shoreline.frustumCulled = false

  const flat = (y) => () => y
  const strip = (u0, u1, y, color, from = -12, to = LENGTH + 40, finish = asphalt) =>
    add(new THREE.Mesh(ribbon(from, to, u0, u1, flat(y)), finish(color)), { cast: false, mirrored: false })
  strip(-14, 14, 0.0, '#e6eef3', undefined, undefined, paving)
  strip(-10.4, -2.6, 0.04, '#46566b')
  strip(2.6, 10.4, 0.04, '#46566b')
  strip(-2.4, 2.4, 0.06, '#b4c6d4', undefined, undefined, paving)
  // Curbs break at every cross street.
  const curbs = []
  const edges = [-12, ...crossings.flatMap((c) => [c - HALF, c + HALF]), LENGTH + 40]
  for (let i = 0; i < edges.length; i += 2) {
    for (const u of [-10.7, -2.6, 2.3, 10.4]) curbs.push(ribbon(edges[i], edges[i + 1], u, u + 0.3, flat(0.1)))
  }
  add(new THREE.Mesh(mergeGeometries(curbs), matte('#f2f6fa')), { cast: false, mirrored: false })

  const dashes = []
  for (let d = 0; d < LENGTH + 30; d += 5) {
    if (!onCrossing(d, 4)) for (const u of [-6.5, 6.5]) dashes.push({ p: V(d, u, 0.07), r: heading(d) })
  }
  scatter(box(0.14, 0.02, 2), asphalt('#fff8ea'), dashes, { cast: false, mirrored: false, reach: 260 })

  intersections()

  // Track, guideway, piers and overhead wire
  const track = (u0, u1, y, color) =>
    add(new THREE.Mesh(ribbon(-14, LENGTH + 14, u0, u1, (d) => elevation(d) + y, 1.5), matte(color, { side: THREE.DoubleSide })))
  track(-1.7, 1.7, 0.09, '#dfe4ea')
  track(-0.8, -0.66, 0.14, '#5b6472')
  track(0.66, 0.8, 0.14, '#5b6472')
  const wire = track(-0.03, 0.03, 4.62, '#3b5570')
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
    [cyl(0.09, 0.12, 5.4, 8), '#3b5570', [-2, 2.7, 0]],
    [box(2.6, 0.08, 0.08), '#3b5570', [-0.8, 4.95, 0]],
  ]), paint, poles)

  // Platforms with name signs
  const platform = assemble([
    [box(2.2, 0.5, 26), '#e6ecf2', [3, 0.25, 0]],
    [box(0.24, 0.52, 26), '#7fd0ff', [1.98, 0.26, 0]],
    ...[-5.4, 0, 5.4].map((z) => [cyl(0.08, 0.08, 2.9, 10), '#0f4a80', [3.75, 1.9, z]]),
    [soft(2.3, 0.16, 13.4, 0.07), '#ffffff', [3.05, 3.42, 0]],
    [box(2.34, 0.05, 13.44), '#7fd0ff', [3.05, 3.33, 0]],
    [soft(0.5, 0.1, 3, 0.04), '#c08f5f', [3.45, 0.98, 2.6]],
    [box(0.08, 0.5, 2.6), '#0f4a80', [3.45, 0.7, 2.6]],
    [soft(0.6, 1.7, 0.5, 0.06), '#0f4a80', [3.6, 1.35, -8]],
    [box(0.62, 0.4, 0.3), '#7fd0ff', [3.58, 1.75, -8]],
  ])
  const screens = assemble([-2.7, 2.7].map((z) => [box(0.05, 1.9, 4.6), '#fff', [3.8, 1.75, z]]))
  scatter(screens, matte('#bfe9f7', { transparent: true, opacity: 0.38, roughness: 0.05 }), stations.map((_, i) => ({ p: V(D(i), 0, elevation(D(i))), r: heading(D(i)) })))
  scatter(platform, paint, stations.map((_, i) => ({ p: V(D(i), 0, elevation(D(i))), r: heading(D(i)) })))
  stations.forEach((name, i) => {
    const options = { w: 5.2, h: 0.95, bg: '#0f4a80', size: 0.52, radius: 0.12 }
    const y = elevation(D(i)) + 4.1
    label(name, options, D(i, -6.6), 3.1, y, heading(D(i)))
    label(name, options, D(i, 6.6), 3.1, y, heading(D(i)) + Math.PI)
  })

  // Street lamps
  const lamps = []
  for (let d = 6; d < LENGTH; d += lite ? 23 : 15) {
    if (onCrossing(d, 1)) continue
    // No east-side lamps near the featured stops, where they would stand in front of the camera.
    const open = stops.some((s) => Math.abs(D(s.at) - d) < 44)
    for (const u of open ? [-12] : [-12, 12]) lamps.push({ p: V(d, u, 0), r: heading(d) + (u > 0 ? Math.PI : 0) })
  }
  scatter(assemble([
    [cyl(0.07, 0.1, 5.2, 6), '#3f6080', [0, 2.6, 0]],
    [box(1.6, 0.08, 0.1), '#3f6080', [0.8, 5.2, 0]],
  ]), paint, lamps)
  scatter(box(0.6, 0.12, 0.26).translate(1.4, 5.1, 0), lit('#fff0cf', 2.1), lamps, { cast: false, receive: false, reach: 300 })

  // Keep-out zones for hand-built scenes: [from, to, uMin, uMax]
  const reserved = [
    [-40, 24, -32, 60],
    [-60, 1, -300, 300],
    [D(5, -13), D(5, 30), -34, 34],
    [D(5, 14), D(5, 26), -200, 200],
    [D(9, -10), D(9, 80), -58, -14],
    [D(7.3), D(8.35), -48, -14],
    [D(14, -20), D(14, 60), -48, -14],
    [D(18, -26), D(18, 34), -46, -14],
    [...grounds, -200, -69],
  ]
  const taken = []
  const blocked = (d, u, ru, rd = ru) =>
    onCrossing(d, rd)
    || SIDE_STREETS.some((k) => Math.abs(Math.abs(u) - k) < 4 + ru && !(k === 64 && midtown(d)))
    || reserved.some(([a, b, c, e]) => d + rd > a && d - rd < b && u + ru > c && u - ru < e)
    || taken.some((t) => Math.abs(t.d - d) < t.rd + rd && Math.abs(t.u - u) < t.ru + ru)
  const claim = (d, u, ru, rd = ru) => taken.push({ d, u, ru, rd })
  // The towers of City Centre cover the first side street.
  function midtown(d) { return d > D(6.4) && d < D(11) }

  // City fabric. Each zone says how tall and how colourful its buildings are.
  const buildings = []
  const plant = []
  const masts = []
  const roofs = []
  const ledges = []
  const rails = []
  const cornices = []
  const awnings = []
  const storeSigns = new Map()
  const brick = ['#a4553f', '#8e4a3a', '#b76a4b', '#c58a62', '#7b4338', '#d0a27a', '#9c6b52']
  const cream = ['#ffffff', '#eff8ff', '#f4ead9', '#cbe6f8', '#fff3e2', '#c2e2f7']
  const tower = ['#ffffff', '#f2f9ff', '#d8ecfa', '#b5dcf5', '#8cc8f0', '#cfe6f5', '#fff3e2']
  const shed = ['#ffffff', '#e8f5ff', '#bfe0f5', '#f2f9ff']
  const zone = (s) =>
    s < 4.4 ? { h: [2.4, 4], w: [3.6, 5.6], gap: 7.5, c: cream, roof: true, rows: 3 }
      : s < 6.6 ? { h: [5, 17], w: [6, 9], gap: 11, c: cream, rows: 3 }
        : s < 10.4 ? { h: [18, 58], w: [7, 11], gap: 12.5, c: tower, rows: 5 }
          : s < 13 ? { h: [5, 20], w: [7, 11], gap: 13, c: tower, rows: 3 }
            : s < 15.6 ? { h: [3.5, 5.5], w: [14, 20], gap: 24, c: shed, rows: 2 }
              : { h: [4, 15], w: [6, 10], gap: 12, c: cream, rows: 3 }
  cooksvilleBlocks()
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row++) {
      let d = 4
      while (d < LENGTH + 70) {
        const z = zone(d / SPACING)
        const s = d / SPACING
        const flats = rand() < (s < 4.4 ? 0.14 : s < 6.6 ? 0.75 : s < 10.4 ? 0.12 : s < 13 || s > 15.6 ? 0.5 : 0)
        const w = flats ? range(7, 9) : range(...z.w)
        const l = flats ? range(8, 14) : range(...z.w)
        // The camera rides on the east side, so that corridor stays clear.
        const u = side * ((side > 0 ? 38 : 19) + row * (z.gap + 2) + range(0, 4))
        if (row >= z.rows || (lite && row > 2) || blocked(d, u, w / 2 + 1, l / 2 + 0.6)) {
          d += 3
          continue
        }
        claim(d, u, w / 2 + 1, l / 2 + 0.6)
        if (flats) {
          apartment(d, u, w, l, s < 4.4 ? 4 : Math.round(range(4, s < 10.4 ? 15 : 11)))
          d += l + range(1.5, 5)
          continue
        }
        const centre = 1 - Math.min(Math.abs(d / SPACING - 9) / 3, 1) * 0.45
        const h = range(...z.h) * (z.c === tower ? centre : 1)
        const c = pick(z.c)
        const r = heading(d)
        buildings.push({ p: V(d, u, 0), s: [w, h, l], r, c })
        if (z.roof) roofs.push({ p: V(d, u, h), s: [w * 0.8, 1.7, l * 0.8], r, c: pick(['#4f9fd6', '#1f6aa8', '#dd7659']) })
        else dress(d, u, w, l, h, r, c)
        d += Math.max(z.gap * range(0.85, 1.2), l + 1.5)
      }
    }
  }
  // Place a part relative to a building: x points at the road, z runs along it.
  function part(d, u, r, x, y, z) {
    return new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), r).add(V(d, u, 0))
  }

  // Apartment blocks in five shapes, mostly brick. One storey is 1.15 high.
  function apartment(d, u, w, l, storeys, wall = rand() < 0.78 ? pick(brick) : pick(cream)) {
    const r = heading(d) + (u > 0 ? Math.PI : 0)
    const tall = storeys > 7
    const shape = pick(tall ? ['slab', 'slab', 'stepped', 'split'] : ['walkup', 'walkup', 'court', 'split'])
    const block = (x, z, bw, bl, floors, c = wall, base = 0) => {
      const h = floors * 1.15 + 0.5
      buildings.push({ p: part(d, u, r, x, base, z), s: [bw, h, bl], r, c })
      cornices.push({ p: part(d, u, r, x, base + h, z), s: [bw + 0.4, 0.3, bl + 0.4], r, c: c === wall ? '#efe9df' : '#ffffff' })
      return base + h
    }
    const balconies = (x, z, floors, width) => {
      for (let i = 2; i < floors; i++) {
        ledges.push({ p: part(d, u, r, x, i * 1.15, z), s: [1.1, 0.12, width], r })
        rails.push({ p: part(d, u, r, x + 0.5, i * 1.15 + 0.12, z), s: [0.06, 0.48, width], r })
      }
    }
    let top
    if (shape === 'slab') {
      top = block(0, 0, w, l, storeys)
      for (const z of l > 10 ? [-l * 0.27, l * 0.27] : [0]) balconies(w / 2 + 0.5, z, storeys, l * 0.32)
    } else if (shape === 'stepped') {
      const low = Math.round(storeys * 0.55)
      block(0, 0, w, l, low)
      top = block(-w * 0.1, -l * 0.08, w * 0.76, l * 0.72, storeys - low, pick(['#ffffff', '#d8ecfa', wall]), low * 1.15 + 0.5)
      balconies(w / 2 + 0.5, 0, low, l * 0.4)
    } else if (shape === 'split') {
      // Two halves in different materials
      top = block(0, -l * 0.25, w, l * 0.5, storeys)
      block(-w * 0.06, l * 0.25, w * 0.88, l * 0.5, Math.max(storeys - 2, 2), pick(brick))
      balconies(w / 2 + 0.5, -l * 0.25, storeys, l * 0.28)
    } else if (shape === 'court') {
      // Two wings around a front court
      top = block(-w * 0.25, 0, w * 0.5, l, storeys)
      for (const z of [-1, 1]) block(w * 0.25, z * l * 0.35, w * 0.5, l * 0.3, storeys)
    } else {
      top = block(0, 0, w, l, storeys)
      awnings.push({ p: part(d, u, r, w / 2 + 0.5, 2, 0), s: [1, 1, 0.5], r, c: pick(['#0f4a80', '#2f8fe0', '#2f7fc0']) })
    }
    plant.push({ p: part(d, u, r, -w * 0.15, top, shape === 'split' ? -l * 0.25 : 0), s: [w * 0.3, 1.2, l * 0.2], r })
  }

  // A store with flats above it, a sign band and an awning
  function store(d, u, name, storeys, wall, l = 5.4) {
    const r = heading(d) + (u > 0 ? Math.PI : 0)
    const w = 7
    const h = 2.3 + storeys * 1.15
    buildings.push({ p: V(d, u, 0), s: [w, h, l], r, c: wall })
    cornices.push({ p: V(d, u, h), s: [w + 0.4, 0.35, l + 0.1], r, c: pick(['#ffffff', '#efe9df', '#0f4a80']) })
    awnings.push({ p: part(d, u, r, w / 2 + 0.55, 1.75, 0), s: [1, 1, l / 5.4], r, c: pick(['#ff6a55', '#0f4a80', '#2f8fe0', '#ffffff', '#a4553f']) })
    if (!storeSigns.has(name)) storeSigns.set(name, [])
    storeSigns.get(name).push({ p: part(d, u, r, w / 2 + 0.08, 2.62, 0), r: r + Math.PI / 2 })
    claim(d, u, w / 2 + 0.4, l / 2)
  }

  // Cooksville: a main street of stores with apartment blocks packed in behind
  function cooksvilleBlocks() {
    const names = ['Bakery', 'Books', 'Pharmacy', 'Pizza', 'Barber', 'Café', 'Grocer', 'Flowers', 'Records', 'Noodles', 'Shoes', 'Hardware', 'Roti', 'Tailor', 'Bubble Tea', 'Laundry']
    let n = 0
    const street = (from, to, u) => {
      for (let d = D(5, from); d <= D(5, to); d += 5.5) {
        store(d, u, names[n % names.length], pick([1, 2, 2, 3]), n % 4 === 3 ? pick(cream) : pick(brick))
        n++
      }
    }
    street(-13, 10, -18.6)
    street(-60, -33, -18.6)
    street(38, 60, -18.6)
    street(-60, -33, 38)
    street(-13, 10, 38)
    street(38, 60, 38)
    const flats = (d, u, w, l, storeys, wall) => {
      claim(D(5, d), u, w / 2 + 1, l / 2 + 0.4)
      apartment(D(5, d), u, w, l, storeys, wall)
    }
    for (const u of [-31, -43.5, -55, 50]) {
      for (const [d, l] of [[-55, 11], [-39, 13], [-9, 12], [6, 13], [41, 11], [55, 13]]) {
        flats(d + range(-0.6, 0.6), u, range(7.5, 9), l, Math.round(range(5, 9) + (Math.abs(u) - 25) * 0.16), rand() < 0.82 ? pick(brick) : undefined)
      }
    }
  }

  // Setbacks, podiums and rooftop plant
  function dress(d, u, w, l, h, r, c) {
    if (h > 22) {
      buildings.push({ p: V(d, u, 0), s: [w + 2.6, 4.6, l + 2.6], r, c: '#eff8ff' })
      if (rand() < 0.6) buildings.push({ p: V(d, u, h), s: [w * 0.72, range(3, 8), l * 0.72], r, c })
      if (rand() < 0.3) masts.push({ p: V(d, u, h), r })
    }
    plant.push({ p: V(d + l * 0.18, u + w * 0.1, h), s: [w * 0.34, 1.1, l * 0.26], r })
  }
  // City Centre: a tight cluster behind Square One.
  for (const [o, u, w, h, c] of [
    [22, -66, 9, 62, '#d8ecfa'], [50, -76, 9, 70, '#ffffff'], [0, -72, 10, 46, '#b5dcf5'],
    [59.5, -68, 8, 48, '#f2f9ff'], [82, -30, 10, 52, '#8cc8f0'], [84, -48, 9, 64, '#ffffff'], [30, -84, 11, 58, '#8cc8f0'],
    [104, -24, 9, 44, '#d8ecfa'], [98, -62, 11, 74, '#b5dcf5'], [-6, -86, 10, 52, '#ffffff'], [57, -92, 11, 66, '#cfe6f5'],
    [118, -42, 11, 60, '#f2f9ff'], [112, -80, 12, 68, '#d8ecfa'],
  ]) {
    const r = heading(D(9, o))
    buildings.push({ p: V(D(9, o), u, 0), s: [w, h, w], r, c })
    claim(D(9, o), u, w / 2 + 2)
    dress(D(9, o), u, w, w, h, r, c)
  }

  const unit = box(1, 1, 1).translate(0, 0.5, 0)
  scatter(new THREE.ConeGeometry(0.8, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0), matte('#ffffff'), roofs)

  scatter(assemble([[cyl(0.06, 0.16, 9, 6), '#dfe7ef', [0, 4.5, 0]]]), paint, masts)

  // Trees
  const trees = []
  // Mostly green, with a few trees in May blossom
  const leaf = ['#5fa84f', '#4b9650', '#7dba58', '#6aa65a', '#5fa84f', '#4b9650', '#7dba58', '#6aa65a', '#ffa9b4']
  const tree = (d, u, s = range(0.8, 1.4)) => !onCrossing(d, 1) && trees.push({ p: V(d, u, 0), s: [s, s, s], r: rand() * 6, c: pick(leaf) })
  for (let d = 24; d < LENGTH + 30; d += lite ? 15 : 7.5) {
    // The bus bay takes the west sidewalk at Brampton Gateway.
    if (d < 806 || d > 852) tree(d, -13.2, range(0.7, 1))
    if (rand() < 0.6) tree(d, range(26, 34))
  }
  for (let i = 0; i < 44; i++) tree(range(-9, 24), pick([-1, 1]) * range(17, 60))
  const leaves = leafy(0.008)
  const loose = lite ? 0 : 26
  moving.push(blow)
  const crowns = [3, 8].map((seed) => [treeCrown(seed, false, loose), treeCrown(seed, false, 0, 1)])
  crowns.forEach((c, k) => layered(...c, leaves, trees.filter((_, i) => i % 2 !== k), 85))
  scatter(cyl(0.14, 0.2, 1.5, 6).translate(0, 0.75, 0), matte('#7a5745', { userData: { grain: 'bark' } }), trees)

  neighbourhoods()
  scatter(unit, matte('#b8cbda'), plant)
  scatter(unit, matte('#ffffff'), cornices)
  scatter(unit, matte('#eef2f6'), ledges)
  scatter(unit, matte('#9fc6dd', { roughness: 0.15 }), rails, { cast: false })
  scatter(assemble([-2.25, -1.35, -0.45, 0.45, 1.35, 2.25].map((z, i) => [
    box(1.3, 0.1, 0.9), i % 2 ? '#ffffff' : '#cfe6f5', [0, 0, z], [0, 0, -0.35],
  ])), paint, awnings)
  storeSigns.forEach((spots, name) => {
    const plate = textPlane(name, { w: 4.4, h: 0.72, bg: '#0f4a80', size: 0.62, radius: 0.15, res: 512, font: '#px "Dela Gothic One"' })
    scatter(plate.geometry, plate.material, spots, { cast: false, receive: false })
  })
  portCredit()
  cooksville()
  cityCentre()
  courtneypark()
  bramptonGateway()
  buildLife({ V, add, scatter, paint, buildings, crossing: onCrossing, lite })
  moving.push(live)
  const foliage = buildFoliage({ V, scatter, lite })
  const open = (d, u, r) => !blocked(d, u, r)
  buildWoodlands({ V, layered, crowns, asphalt, paving, add, model, label, scatter, strip, paint, leaf, foliage, open, crossings, lite })
  // Greenery in every gap between buildings, thickest beside the line, and in the lakeside park
  for (const side of [-1, 1]) {
    foliage.sow(900, [2, LENGTH + 30], [side * 14.6, side * 38], open)
    foliage.sow(lite ? 0 : 900, [2, LENGTH + 60], [side * 38, side * 110], open)
    foliage.sow(130, [-10.5, 16], [side * 15.5, side * 62], (d, u) => Math.abs(u) > 14.6)
  }
  foliage.draw()
  traffic()

  function intersections() {
    const r = (d) => heading(d)
    // 400 wide, or from the school's side of Erindale Station Rd eastward
    const spots = crossings.map((d) => (atSchool(d) ? { p: V(d, 69.5, 0), s: [261 / 400, 1, 1], r: r(d) } : { p: V(d, 0, 0), r: r(d) }))
    // Sidewalk, asphalt and side streets
    scatter(box(400, 0.03, HALF * 2 + 4).translate(0, 0, 0), paving('#e6eef3'), spots, { cast: false, mirrored: false })
    scatter(box(400, 0.03, HALF * 2).translate(0, 0.058, 0), asphalt('#46566b'), spots, { cast: false, mirrored: false })
    for (const k of SIDE_STREETS) {
      for (const side of [-1, 1]) {
        const before = Math.max(...crossings.filter((c) => c < grounds[0]))
        const after = Math.min(...crossings.filter((c) => c > grounds[1]))
        const runs = k === 64 ? [[2, D(6.4)], [D(11), LENGTH + 60]] : side < 0 ? [[2, before], [after, LENGTH + 60]] : [[2, LENGTH + 60]]
        for (const [a, b] of runs) strip(side * k - 3, side * k + 3, 0.05, '#4f6076', a, b)
      }
    }

    const bars = []
    const lines = []
    const stopBars = []
    crossings.forEach((d) => {
      for (const side of [-1, 1]) {
        for (let u = 3.3; u < 10; u += 1.15) for (const e of [-1, 1]) bars.push({ p: V(d + e * (HALF + 2), side * u, 0.075), r: r(d) })
        for (let o = -3.6; o < 4; o += 1.15) bars.push({ p: V(d + o, side * 12.4, 0.085), r: r(d) + Math.PI / 2 })
        for (let u = 17; u < (side < 0 && atSchool(d) ? 58 : 190); u += 5) lines.push({ p: V(d, side * u, 0.085), r: r(d) + Math.PI / 2 })
        stopBars.push({ p: V(d - side * (HALF + 4.4), side * 6.5, 0.075), r: r(d) })
      }
    })
    const white = asphalt('#ffffff')
    const mark = { cast: false, mirrored: false, reach: 260 }
    scatter(box(0.6, 0.02, 3), white, bars, mark)
    scatter(box(0.14, 0.02, 2), white, lines, mark)
    scatter(box(7.2, 0.02, 0.45), white, stopBars, mark)

    // Signals. Hurontario has the green, so cross traffic waits.
    const masts = []
    const corners = []
    crossings.forEach((d, i) => {
      masts.push({ p: V(d + HALF + 3.4, -11.6, 0), r: r(d) })
      // The camera looks across the east corner next to each stop, so that one stays clear.
      const inShot = stops.some((s) => Math.abs(D(s.at) - d) < 32 && (d < D(s.at) || s.at === 0))
      if (!inShot) masts.push({ p: V(d - HALF - 3.4, 11.6, 0), r: r(d) + Math.PI })
      corners.push({ i, p: V(d - HALF - 1.4, -13, 0), r: r(d) })
      if (!inShot) corners.push({ i, p: V(d + HALF + 1.4, 13, 0), r: r(d) })
    })
    const dark = '#0f4a80'
    const head = (x, y, z, turn) => [
      [soft(0.62, 1.7, 0.42, 0.1), dark, [x, y, z]],
      ...[0.5, 0, -0.5].map((o, k) => [
        cyl(0.18, 0.18, 0.06, 14), turn ? ['#ff4d4d', '#244a6b', '#244a6b'][k] : ['#244a6b', '#244a6b', '#38e08a'][k],
        turn ? [x + 0.33, y + o, z] : [x, y + o, z + 0.23], turn ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0],
      ]),
    ]
    scatter(assemble([
      [cyl(0.13, 0.19, 6.4, 10), '#55728f', [0, 3.2, 0]],
      [box(8, 0.16, 0.16), '#55728f', [3.9, 6.1, 0]],
      ...head(3.4, 5.6, 0.1),
      ...head(7.2, 5.6, 0.1),
      ...head(0.1, 3.7, 0, true),
      [soft(0.4, 0.9, 0.5, 0.08), dark, [0, 1.3, 0.1]],
    ]), paint, masts)
    // The lamp that is on, just in front of its lens
    const bulb = new THREE.MeshBasicMaterial({ vertexColors: true })
    bulb.color.setScalar(3)
    scatter(assemble([
      ...[3.4, 7.2].map((x) => [cyl(0.17, 0.17, 0.03, 14), '#38ff9a', [x, 5.1, 0.35], [Math.PI / 2, 0, 0]]),
      [cyl(0.17, 0.17, 0.03, 14), '#ff3b36', [0.45, 4.2, 0], [0, 0, Math.PI / 2]],
    ]), bulb, masts, { cast: false, receive: false })

    // Street name blades: on the signal arm and on corner posts
    const blade = { h: 0.86, bg: '#2f8fe0', edge: '#ffffff', size: 0.56, radius: 0.18, res: 512 }
    const faces = (p, turn) => [0, Math.PI].map((flip) => {
      const o = new THREE.Vector3(0, 0, 0.09).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn + flip)
      return { p: p.clone().add(o), r: turn + flip }
    })
    const main = []
    crossings.forEach((d, i) => {
      const spots = []
      for (const m of masts) {
        if (Math.abs(-m.p.z - d) > 14) continue
        const p = new THREE.Vector3(5.3, 5.3, 0.12).applyAxisAngle(new THREE.Vector3(0, 1, 0), m.r).add(m.p)
        spots.push(...faces(p, m.r))
      }
      for (const c of corners.filter((c) => c.i === i)) {
        spots.push(...faces(c.p.clone().setY(3.5), c.r))
        main.push(...faces(c.p.clone().setY(4.4), c.r + Math.PI / 2))
      }
      const plate = textPlane(crossStreets[i], { ...blade, w: 3.3 })
      add(instances(plate.geometry, plate.material, spots), { cast: false, receive: false })
    })
    const plate = textPlane('Hurontario St', { ...blade, w: 3.3 })
    scatter(plate.geometry, plate.material, main, { cast: false, receive: false })
    scatter(cyl(0.07, 0.07, 4.9, 8).translate(0, 2.45, 0), matte('#8a98a8'), corners)

    // Speed limit signs between crossings
    const limit = textPlane('MAXIMUM\n60', { w: 1.1, h: 1.35, bg: '#ffffff', fg: dark, edge: dark, size: 0.4, radius: 0.08, res: 256 })
    const limits = stations.flatMap((_, i) => (i % 2 ? [] : [V(D(i, -9), -11.8, 0)])).map((p) => ({ p, r: 0 }))
    scatter(cyl(0.05, 0.05, 2.6, 6).translate(0, 1.3, 0), matte('#8a98a8'), limits)
    scatter(limit.geometry, limit.material, limits.map(({ p }) => ({ p: p.clone().add(new THREE.Vector3(0, 2.6, 0.07)), r: 0 })), { cast: false })
  }

  // Everything behind the first rows: houses, low towers, parks, ponds and a treeline.
  function neighbourhoods() {
    const pitches = []
    const ponds = []
    const lots = []
    const homes = []
    const caps = []
    const blocksOut = []
    const pools = []
    const green = []
    stations.forEach((_, i) => {
      for (const u of [-142, -90, 90, 142]) {
        const d = D(i, i === 5 ? -4 : 0)
        const roll = rand()
        if (roll > 0.62 || blocked(d, u, 13, 12)) continue
        claim(d, u, 13, 12)
        const spot = { p: V(d, u, 0), r: heading(d) }
        if (roll < 0.26) pitches.push(spot)
        else if (roll < 0.42) ponds.push(spot)
        else lots.push(spot)
        for (let k = 0; k < 9; k++) green.push([d + pick([-1, 1]) * range(12.5, 15), u + range(-14, 14)])
      }
    })
    for (const side of [-1, 1]) {
      for (const u0 of [36, 49, 73, 86, 99, 109, 125, 138, 151, 161, 178, 191]) {
        if (lite && (side > 0 || u0 > 140)) continue
        let d = 4
        while (d < LENGTH + 90) {
          const s = d / SPACING
          const u = side * (u0 + range(-1.2, 1.2))
          const urban = s > 6 && s < 12.5 && u0 < 160
          let w = urban ? range(6, 10) : range(4.6, 6.4)
          const flats = rand() < (urban ? 0.45 : s < 6 ? 0.2 : 0.11)
          const l = flats ? range(9, 14) : urban ? range(6, 10) : range(4.6, 6.4)
          if (flats) w = Math.max(w, 7)
          if (blocked(d, u, w / 2 + 0.8, l / 2 + 0.6)) {
            d += 3
            continue
          }
          claim(d, u, w / 2 + 0.8, l / 2 + 0.6)
          const r = heading(d)
          if (rand() < 0.14) {
            for (let k = 0; k < 3; k++) green.push([d + range(-3, 3), u + range(-3, 3)])
          } else if (flats) {
            apartment(d, u, w, l, Math.round(range(3, urban ? 16 : 10)))
          } else if (urban) {
            blocksOut.push({ p: V(d, u, 0), s: [w, range(6, 30) * (1.25 - u0 / 260), l], r, c: pick(tower) })
          } else {
            const h = range(2.6, 4.2)
            homes.push({ p: V(d, u, 0), s: [w, h, l], r, c: pick(cream) })
            caps.push({ p: V(d, u, h), s: [w * 0.8, 1.9, l * 0.8], r, c: pick(['#4f9fd6', '#1f6aa8', '#dd7659', '#86c6ee']) })
            if (rand() < 0.22) pools.push({ p: V(d, u + side * (w / 2 + 2.2), 0), s: [2, 1, 3], r })
            if (rand() < 0.5) green.push([d + l / 2 + 1.2, u + range(-2, 2)])
          }
          d += l + range(1.6, urban ? 6 : 3.4)
        }
      }
    }
    const quiet = { cast: false, reach: 340 }
    const facade = buildingMaterial()
    scatter(unit, facade, homes, { cast: false })
    scatter(unit, facade, blocksOut)
    scatter(unit, facade, buildings)
    scatter(new THREE.ConeGeometry(0.8, 1, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0), matte('#ffffff'), caps, quiet)
    scatter(box(1.2, 0.06, 1.15), matte('#ffffff'), pools, quiet)
    scatter(box(1, 0.1, 1), matte('#35d8f8', { roughness: 0.2 }), pools, quiet)

    const chalk = '#ffffff'
    scatter(assemble([
      [box(23, 0.06, 21), '#86cc5e', [0, 0, 0]],
      ...[-9, -3, 3, 9].map((x) => [box(3, 0.07, 21), '#78bf54', [x, 0.01, 0]]),
      ...[-9.5, 9.5].map((z) => [box(21, 0.02, 0.25), chalk, [0, 0.06, z]]),
      ...[-10.5, 0, 10.5].map((x) => [box(0.25, 0.02, 19), chalk, [x, 0.06, 0]]),
      [new THREE.RingGeometry(2.6, 2.85, 32).rotateX(-Math.PI / 2), chalk, [0, 0.075, 0]],
      ...[-10.5, 10.5].flatMap((x) => [
        ...[-1.6, 1.6].map((z) => [box(0.14, 1.6, 0.14), chalk, [x, 0.8, z]]),
        [box(0.14, 0.14, 3.3), chalk, [x, 1.6, 0]],
      ]),
    ]), paint, pitches, quiet)
    scatter(assemble([
      [cyl(1, 1, 0.08, 36).scale(12, 1, 9.5), '#e4dccd', [0, 0, 0]],
      [cyl(1, 1, 0.1, 36).scale(11, 1, 8.5), '#ffffff', [0, 0.01, 0]],
      [cyl(1, 1, 0.12, 36).scale(10.5, 1, 8), '#35d8f8', [0, 0.02, 0]],
      [cyl(1, 1, 0.13, 36).scale(6, 1, 4.4), '#92edff', [1, 0.025, -0.6]],
    ]), paint, ponds, quiet)
    scatter(assemble([
      [box(24, 0.06, 21), '#4f6076', [0, 0.02, 0]],
      ...[-7, 0, 7].flatMap((z) => Array.from({ length: 9 }, (_, k) => [box(0.12, 0.02, 4), chalk, [k * 2.6 - 10.4, 0.06, z]])),
    ]), paint, lots, quiet)
    lots.forEach(({ p, r }) => {
      for (const z of [-7, 0, 7]) {
        for (let k = 0; k < 8; k++) {
          if (rand() < 0.4) continue
          parkedCars.push({ p: new THREE.Vector3(k * 2.6 - 9.1, 0.05, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), r).add(p), r })
        }
      }
    })

    // Lakeside park, then bushes and a treeline that closes the horizon
    for (let i = 0; i < 60; i++) green.push([range(-10, 1), pick([-1, 1]) * range(34, 190)])
    for (const [d, u] of [[-9, -20], [-4, -27], [3, -19], [9, -25], [-10, -33], [14, -20], [-8, 19], [-3, 27], [-10, 31]]) green.push([d, u])
    const plants = green.filter(([d, u]) => !onCrossing(d, 0.5) && !SIDE_STREETS.some((k) => Math.abs(Math.abs(u) - k) < 4.5))
      .map(([d, u]) => ({ p: V(d, u, 0), s: Array(3).fill(range(0.8, 1.5)), r: rand() * 6, c: pick(leaf) }))
    layered(treeCrown(5, true, loose), treeCrown(5, true, 0, 0), leaves, plants, 130, quiet)
    scatter(cyl(0.14, 0.2, 1.5, 5).translate(0, 0.75, 0), matte('#7a5745', { userData: { grain: 'bark' } }), plants, quiet)
    const woods = []
    for (let d = -8; d < LENGTH + 210; d += lite ? 14 : 8) {
      for (const side of [-1, 1]) for (const u of [206, 222]) woods.push({ p: V(d, side * (u + range(-5, 5)), -1), s: [range(8, 12), range(5, 9), range(7, 11)], c: pick(leaf.slice(0, 4)) })
    }
    for (let x = -200; x <= 200; x += 9) {
      for (const d of [118, 134]) woods.push({ p: V(LENGTH + d, x, -1), s: [range(8, 12), range(5, 10), range(7, 11)], c: pick(leaf.slice(0, 4)) })
    }
    scatter(new THREE.IcosahedronGeometry(1, 2), matte('#ffffff', { roughness: 1 }), woods, quiet)
  }

  function portCredit() {
    const lighthouse = [
      [cyl(3.4, 3.8, 1.2, 8), '#a9b0b8', [0, -0.2, 0]],
      [cyl(1.25, 2.1, 8, 4), '#ffffff', [0, 4.4, 0], [0, Math.PI / 4, 0]],
      [box(2.7, 0.3, 2.7), '#ff6a55', [0, 8.5, 0]],
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [box(0.08, 1.5, 0.08), '#ffffff', [Math.cos(i * Math.PI / 4) * 0.8, 9.4, Math.sin(i * Math.PI / 4) * 0.8]]),
      [cyl(0.1, 1.25, 1, 8), '#ff6a55', [0, 10.6, 0]],
      [box(0.9, 1.6, 0.2), '#ff6a55', [0, 1.2, -1.75]],
    ]
    model(lighthouse, -26, -12, -0.6)
    const lantern = add(new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), lit('#ffe2a0', 4)), { cast: false, receive: false })
    lantern.position.copy(V(-26, -12, 9.4))
    moving.push((t) => lantern.material.color.set('#ffe2a0').multiplyScalar(2.2 + 2.4 * Math.max(Math.sin(t * 1.1), 0) ** 6))
    const moored = marina()
    const sail = (color) => {
      const s = new THREE.Shape([[0, 0], [2.4, 0], [0, 5.4]].map(([x, y]) => new THREE.Vector2(x, y)))
      const jib = new THREE.Shape([[-0.25, 0], [-1.6, 0], [-0.25, 4.4]].map(([x, y]) => new THREE.Vector2(x, y)))
      const e = { depth: 0.06, bevelEnabled: false }
      return assemble([
        [new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(2.5, 0.9, 0.85), '#ffffff', [0, 0.6, 0]],
        [box(4.4, 0.1, 1.3), '#c98f5c', [0, 0.6, 0]],
        [cyl(0.05, 0.05, 6.4, 6), '#3f6080', [0, 3.6, 0]],
        [new THREE.ExtrudeGeometry(s, e), color, [0.12, 1.1, 0]],
        [new THREE.ExtrudeGeometry(jib, e), '#ffffff', [0, 1.1, 0]],
      ])
    }
    const boats = [
      [-118, 14, '#ff6a55', 1.2], [-84, -14, '#7fd0ff', 1.4], [-140, 44, '#2f8fe0', 1.3],
      [-96, -46, '#ffffff', 1.6], [-60, -62, '#0f4a80', 1.2], [-104, -72, '#ffffff', 1.3],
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
    // Foam rings where things meet the water
    const rings = [[-26, -12, 4.4, 4.4], ...moored, ...boats.map(([d, u, , k]) => [d, u, 3 * k, 1.5 * k])]
      .map(([d, u, a, b]) => {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true }))
        ring.position.copy(V(d, u, -1.04))
        root.add(ring)
        return { ring, a, b, x: ring.position.x }
      })
    moving.push((t) => rings.forEach(({ ring, a, b, x }, i) => {
      const k = (t * 0.3 + i * 0.37) % 1
      ring.scale.set(a * (0.85 + k * 0.5), 1, b * (0.85 + k * 0.5))
      ring.material.opacity = Math.min(k * 5, 1) * (1 - k)
      // Only boats under sail drift.
      const k0 = i - 1 - moored.length
      if (k0 >= 0) ring.position.x = x + Math.sin(t * 0.07 + k0) * 5
    }))
  }

  // The harbour dock: a long pier with finger docks, moored boats and a pavilion at the end.
  // Returns [d, u, length, width] for a foam ring around each boat.
  function marina() {
    const u0 = -39
    const d0 = -43
    const wood = '#c99b6d'
    const dark = '#a87c52'
    const fingers = [-10, 1, 12]
    const planks = []
    for (let z = -25.5; z < 26; z += 1.5) planks.push([box(4, 0.03, 0.08), dark, [0, 0.17, z]])
    const piles = []
    for (let z = -25; z <= 25; z += 6.25) for (const x of [-2.1, 2.1]) piles.push([x, z])
    fingers.forEach((z) => { for (const x of [-12.6, -7, 7, 12.6]) piles.push([x, z + 0.9]) })
    for (const x of [-5.6, 5.6]) for (const z of [22, 31]) piles.push([x, z])
    const lamps = [-19, -4.5, 6.5, 18].flatMap((z, i) => {
      const x = i % 2 ? 1.75 : -1.75
      return [[cyl(0.05, 0.07, 2.6, 8), '#3f6080', [x, 1.45, z]], [new THREE.SphereGeometry(0.2, 12, 8), '#ffffff', [x, 2.85, z]]]
    })
    model([
      [box(4.2, 0.3, 52), wood, [0, 0, 0]],
      ...planks,
      ...fingers.flatMap((z) => [-1, 1].map((k) => [box(11, 0.26, 1.5), wood, [k * 7.5, -0.05, z]])),
      ...piles.flatMap(([x, z]) => [[cyl(0.17, 0.17, 2.6, 8), dark, [x, -0.6, z]], [cyl(0.2, 0.2, 0.12, 8), '#ffffff', [x, 0.75, z]]]),
      ...lamps,
      // Pavilion
      [box(12, 0.3, 10), wood, [0, 0.02, 26.5]],
      ...[-4.2, 4.2].flatMap((x) => [23.2, 29.8].map((z) => [box(0.24, 3, 0.24), '#ffffff', [x, 1.6, z]])),
      [new THREE.ConeGeometry(7.4, 2.4, 4).rotateY(Math.PI / 4).scale(1, 1, 0.82), '#7fd0ff', [0, 4.3, 26.5]],
      [box(10.6, 0.2, 8.8), '#ffffff', [0, 3.1, 26.5]],
      ...[-2.4, 2.4].map((x) => [soft(2, 0.14, 0.6, 0.05), dark, [x, 0.75, 27.5]]),
      ...[-2.4, 2.4].map((x) => [box(1.6, 0.5, 0.2), '#3f6080', [x, 0.45, 27.5]]),
      // Life ring
      [new THREE.TorusGeometry(0.34, 0.1, 8, 20), '#ff6a55', [0, 1.6, 23.1]],
    ], d0, u0)

    const hull = (l, c) => {
      const s = new THREE.Shape()
      s.moveTo(-0.9, -l / 2)
      s.lineTo(0.9, -l / 2)
      s.lineTo(1, l * 0.1)
      s.quadraticCurveTo(0.8, l * 0.36, 0, l / 2)
      s.quadraticCurveTo(-0.8, l * 0.36, -1, l * 0.1)
      return [new THREE.ExtrudeGeometry(s, { depth: 0.8, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2), c, [0, -0.15, 0]]
    }
    const yacht = (c) => assemble([
      hull(6.4, c),
      [box(1.7, 0.08, 5), '#ffffff', [0, 0.67, 0.5]],
      [soft(1.1, 0.45, 2, 0.12), '#ffffff', [0, 0.9, -0.2]],
      [cyl(0.05, 0.06, 7.4, 6), '#dfe7ef', [0, 4.3, -0.9]],
      [cyl(0.12, 0.12, 2.8, 8), '#2f8fe0', [0, 1.65, 0.6], [Math.PI / 2, 0, 0]],
    ])
    const runabout = (c) => assemble([
      hull(5, c),
      [box(1.6, 0.08, 3.4), wood, [0, 0.67, 0.6]],
      [soft(1.5, 0.5, 0.14, 0.05), '#163f63', [0, 0.95, -0.7], [-0.4, 0, 0]],
      ...[0.2, 1.4].map((z) => [soft(1.3, 0.4, 0.5, 0.08), '#ffffff', [0, 0.85, z]]),
    ])
    const kinds = [yacht('#ffffff'), runabout('#7fd0ff'), yacht('#2f8fe0'), runabout('#ffffff'), yacht('#7fd0ff'), runabout('#ff6a55')]
    const spots = fingers.flatMap((z, i) => [-9.6, -5, 5, 9.6].map((x, j) => ({ x, z: z - 3.8, kind: kinds[(i * 4 + j) % kinds.length] })))
      .filter((_, i) => i !== 6)
    const turn = heading(d0)
    return spots.map(({ x, z, kind }, i) => {
      const boat = add(new THREE.Mesh(kind, paint))
      boat.position.copy(new THREE.Vector3(x, -0.95, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn).add(V(d0, u0, 0)))
      const y = boat.position.y
      boat.rotation.y = turn
      moving.push((t) => {
        boat.position.y = y + Math.sin(t * 1.1 + i * 1.7) * 0.05
        boat.rotation.z = Math.sin(t * 0.9 + i * 2.3) * 0.03
      })
      return [d0 - z, u0 + x, 1.7, 4]
    })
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
      [soft(8.6, 3, 2.3, 0.3), loco ? '#0f4a80' : '#ffffff', [0, 1.9, 0]],
      [box(8.62, 0.8, 2.34), '#2f8fe0', [0, 0.85, 0]],
      [box(7.4, 0.55, 2.36), '#163f63', [0, 1.75, 0]],
      ...(loco ? [] : [[box(5.4, 0.55, 2.36), '#163f63', [0, 2.75, 0]]]),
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

    // Planters and café umbrellas on the sidewalk
    const spots = [-11, -5, 1, 7].map((o) => ({ p: V(D(5, o), -13.1, 0), r: 0 }))
    scatter(assemble([
      [cyl(0.05, 0.05, 2, 6), '#3f6080', [0, 1, 0]],
      [new THREE.ConeGeometry(1.1, 0.5, 8), '#ff6a55', [0, 2.1, 0]],
      [cyl(0.5, 0.5, 0.06, 12), '#ffffff', [0, 0.75, 0]],
      ...[-0.8, 0.8].map((z) => [soft(0.4, 0.45, 0.4, 0.06), '#0f4a80', [0, 0.23, z]]),
    ]), paint, spots)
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
      [box(20, 4.6, 34), '#f2f9ff', [0, 2.3, 0]],
      [box(13, 7, 13), '#ffffff', [0, 3.5, 7]],
      [box(20.3, 0.5, 34.3), '#0f4a80', [0, 4.6, 0]],
      [cyl(3.4, 3.4, 7.6, 24), '#9ed8ee', [9.6, 3.8, 0]],
      [cyl(3.7, 3.7, 0.4, 24), '#ffffff', [9.6, 7.7, 0]],
      ...[-13, -8, 8, 13].map((z) => [box(0.2, 2.2, 3.6), '#1f6aa8', [10.02, 1.6, z]]),
    ], d, -29)
    const sign = label('Square One', { w: 12, h: 2.3, size: 0.9, fg: '#ffffff', bg: '#0f4a80', radius: 0.1 }, D(9, 42), -21, 15, heading(d) + Math.PI / 6)
    sign.add(new THREE.Mesh(assemble([-4.6, 4.6].map((x) => [box(0.4, 10, 0.4), '#3f6080', [x, -5, -0.3]])), paint))

    // Civic Centre clock tower
    model([
      [box(5, 21, 5), '#e4dccd', [0, 10.5, 0]],
      [box(5.4, 0.6, 5.4), '#c9bda8', [0, 21, 0]],
      [cyl(0.1, 3.7, 3.4, 4), '#2f7fc0', [0, 23, 0], [0, Math.PI / 4, 0]],
      [cyl(1.6, 1.6, 0.2, 24), '#ffffff', [2.55, 17.6, 0], [0, 0, Math.PI / 2]],
      [cyl(1.6, 1.6, 0.2, 24), '#ffffff', [0, 17.6, 2.55], [Math.PI / 2, 0, 0]],
      [box(0.1, 1.2, 0.18), '#0f4a80', [2.7, 18, 0]],
      [box(0.1, 0.18, 0.9), '#0f4a80', [2.7, 17.6, -0.4]],
      [box(1.2, 0.18, 0.1), '#0f4a80', [0.4, 17.6, 2.7]],
      [box(0.18, 1.2, 0.1), '#0f4a80', [0, 18, 2.7]],
    ], D(9, 78), -19)
  }

  function courtneypark() {
    const sheds = [[-8, -30, 24, '#ffffff', '#2f8fe0'], [42, -29, 22, '#e8f5ff', '#0f4a80']]
    sheds.forEach(([o, u, w, c, band]) => {
      model([
        [box(w, 6, 22), c, [0, 3, 0]],
        [box(w + 0.2, 0.9, 22.2), band, [0, 5.2, 0]],
        ...[-8, -4, 0, 4, 8].map((z) => [box(0.2, 2.6, 2.4), '#55728f', [w / 2 + 0.05, 1.5, z]]),
        ...[-6, 0, 6].map((x) => [box(2, 0.8, 2), '#b7c2cf', [x, 6.4, 4]]),
      ], D(14, o), u)
    })
    const truck = assemble([
      [box(2.2, 2.5, 6.4), '#ffffff', [0, 1.9, 0.8]],
      [box(2.24, 0.5, 6.44), '#0f4a80', [0, 1.3, 0.8]],
      [box(2, 1.9, 1.8), '#2f8fe0', [0, 1.4, -3.5]],
      [box(1.9, 0.5, 8.4), '#28324a', [0, 0.45, 0]],
    ])
    const parked = [-14, -6, 36, 45].map((o) => ({ p: V(D(14, o), -15.2 - (o > 10 ? 0.5 : 0), 0), r: Math.PI / 2 + heading(D(14)) }))
    add(instances(truck, paint, parked))

    const plane = assemble([
      [cyl(0.95, 0.95, 9, 14), '#ffffff', [0, 0, 0], [Math.PI / 2, 0, 0]],
      [new THREE.SphereGeometry(0.95, 14, 10).scale(1, 1, 1.7), '#ffffff', [0, 0, -4.5]],
      [cyl(0.25, 0.95, 3, 14), '#ffffff', [0, 0.15, 6], [Math.PI / 2, 0, 0]],
      [box(13, 0.16, 1.9), '#dfe7f2', [0, -0.3, 0.4]],
      [box(5, 0.14, 1.1), '#dfe7f2', [0, 0.35, 6.4]],
      [box(0.18, 2.6, 1.6), '#0f4a80', [0, 1.7, 6.5], [0.35, 0, 0]],
      [cyl(0.42, 0.42, 1.5, 10), '#2f8fe0', [-3, -0.85, 0], [Math.PI / 2, 0, 0]],
      [cyl(0.42, 0.42, 1.5, 10), '#2f8fe0', [3, -0.85, 0], [Math.PI / 2, 0, 0]],
      [box(1.94, 0.18, 8), '#1f6aa8', [0, 0.25, -0.4]],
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

  // Brampton Gateway: the terminal carries the sponsors' names, and the bus leaves from its bay
  function bramptonGateway() {
    const d = D(18, 3)
    const r = heading(d)
    strip(-19, -12.4, 0.075, '#4f6076', 810, 851)
    model([
      [box(13, 5, 30), '#ffffff', [0, 2.5, 0]],
      [box(20, 0.5, 34), '#7fd0ff', [2.5, 6, 0]],
      [box(20.1, 0.14, 34.1), '#0f4a80', [2.5, 5.72, 0]],
      ...[-13, -4, 5, 14].map((z) => [cyl(0.2, 0.2, 6, 8), '#3b5570', [9.8, 3, z]]),
      ...[-9, 0, 9].map((z) => [soft(0.6, 0.5, 3, 0.08), '#ff6a55', [8, 0.5, z]]),
    ], d, -30)
    const front = add(new THREE.Mesh(box(0.2, 3, 27), pane))
    front.position.copy(V(d, -23.4, 2.2))
    front.rotation.y = r
    label('Brampton Gateway Terminal', { w: 13, h: 1.2, size: 0.72, bg: '#0f4a80', radius: 0.1 }, d, -17.3, 6.5, r + Math.PI / 2)

    // One board per tier, stacked two by two over the roof
    const turn = r + Math.PI / 2 - 0.42
    const wide = 12.2
    sponsors.forEach((tier, i) => {
      const top = i < 2
      const high = top ? 6.4 : 5.2
      const face = billboard(tier, wide, high)
      face.position.copy(V(d + 1.2, -21, top ? 16.3 : 9.9))
      face.rotation.y = turn
      // Side by side on one plane, so neither covers the other
      face.translateX((i % 2 ? 0.5 : -0.5) * (wide + 0.7))
      root.add(face)
      const legs = top ? 1 : 1.6
      const frame = add(new THREE.Mesh(assemble([
        [soft(wide + 0.6, high + 0.6, 0.5, 0.2), '#ffffff', [0, 0, -0.3]],
        ...[-4, 4].map((x) => [box(0.35, legs, 0.35), '#3f6080', [x, -(high + legs) / 2, -0.4]]),
      ]), paint))
      frame.position.copy(face.position)
      frame.rotation.y = turn
    })
    // A second bus waits behind ours.
    model([
      [soft(2.4, 2.6, 8.4, 0.22), '#ffffff', [0, 1.8, 0]],
      [box(2.44, 1, 7.6), '#163f63', [0, 2.2, 0]],
      [box(2.1, 1.1, 0.1), '#163f63', [0, 2.15, -4.2]],
      [box(2.44, 0.2, 8), '#ff6a55', [0, 1.15, 0]],
      ...[-2.6, 2.6].map((z) => [cyl(0.5, 0.5, 2.5, 12), '#16222e', [0, 0.5, z], [0, 0, Math.PI / 2]]),
    ], 813.4, -15.4)
    model([[box(3, 1.2, 0.5), '#0f4a80', [0, 0.9, 0]], [box(0.3, 1.4, 0.4), '#ffffff', [-1, 0.7, 0]], [box(0.3, 1.4, 0.4), '#ffffff', [1, 0.7, 0]]], LENGTH + 14.6, 0)
  }

  function traffic() {
    const line = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
    const hull = line([[-1.8, 0.42], [1.8, 0.42], [1.86, 0.72], [1.7, 0.9], [0.85, 1.02], [-1.75, 1.04], [-1.86, 0.8]])
    const cabin = line([[0.8, 1.02], [0.2, 1.5], [-1, 1.52], [-1.6, 1.04]])
    const roof = line([[0.14, 1.5], [-0.95, 1.52], [-0.98, 1.58], [0.08, 1.57]])
    const wheels = [-1.12, 1.12].map((z) => [cyl(0.34, 0.34, 1.78, 14), '#161d29', [0, 0.36, z], [0, 0, Math.PI / 2]])
    const car = assemble([
      [profile(hull, 1.5, 0.1, 2), '#ffffff'],
      [profile(cabin, 1.24, 0.07, 1), '#12304a'],
      [profile(roof, 1.16, 0.06, 1), '#ffffff'],
      ...wheels,
    ])
    const beams = assemble([
      ...[-0.55, 0.55].map((x) => [box(0.36, 0.12, 0.08), '#ffffff', [x, 0.76, -1.95]]),
      ...[-0.55, 0.55].map((x) => [box(0.36, 0.12, 0.08), '#c8323c', [x, 0.82, 1.94]]),
    ])
    const paints = ['#ffffff', '#ffffff', '#d3e2ee', '#0f4a80', '#2f8fe0', '#ff6a55', '#ffb81f', '#8aa6bd']
    // Cars waiting at the red light on each cross street
    crossings.forEach((d) => {
      for (const side of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          // Our bus turns left through the front spot on Steeles.
          const busTurn = side < 0 && k === 0 && d === crossings.at(-1)
          if (rand() < 0.45 || busTurn) continue
          const u = side * (16.4 + k * 5)
          parkedCars.push({ p: V(d + side * 2.2, u, 0.04), r: heading(d) + side * Math.PI / 2 })
        }
      }
    })
    scatter(car, paint, parkedCars.map((c) => ({ ...c, c: pick(paints) })), { cast: !lite })
    const n = lite ? 26 : 64
    const cars = Array.from({ length: n }, (_, i) => {
      const u = [-8.5, -4.5, 4.5, 8.5][i % 4]
      // Every car in a lane holds the same speed and gap, so none overlap.
      const gap = (LENGTH + 36) / Math.ceil(n / 4)
      return { u, d: (Math.floor(i / 4) + rand() * 0.6) * gap, v: [-7, -5.5, 5.5, 7][i % 4] }
    })
    const items = cars.map(({ d, u }) => ({ p: V(d, u, 0), c: pick(paints) }))
    const bodies = add(instances(car, paint, items))
    const lights = add(instances(beams, new THREE.MeshBasicMaterial({ vertexColors: true }), items.map(({ p }) => ({ p }))), { cast: false, receive: false })
    lights.material.color.setScalar(2.8)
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

  return {
    root,
    tick: (t) => moving.forEach((f) => f(t)),
    // Skip detail too far from the camera to see
    follow,
    cull(eye, scale) {
      for (const { object, centre, from, reach } of culled) {
        const away = centre.distanceTo(eye) / scale
        object.visible = away >= from && away < reach
      }
    },
  }
}
