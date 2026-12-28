import * as THREE from 'three'
import { assemble, box, buildingMaterial, cyl, glass, instances, random, soft, matte } from './kit.js'
import { leafy } from './foliage.js'
import { SCHOOL, SCHOOL_TURN, STEELES, bySchool } from './route.js'
import { heading } from './path.js'

// The Woodlands Secondary School and the road that leads to it.
// In the model x runs north along the front and z points east, toward the bus loop and the road.
export function buildWoodlands({ V, layered, crowns, asphalt, paving, add, model, label, scatter, strip, paint, leaf, foliage, open, crossings, lite }) {
  const { d, u } = SCHOOL
  const r = SCHOOL_TURN
  const rand = random(3225)
  const range = (a, b) => a + rand() * (b - a)
  const front = 7

  // Road, driveway and bus loop
  const road = '#4f6076'
  // The road itself is one of the city's side streets. Its sidewalks break at every cross street.
  const near = crossings.filter((c) => c > d - 80 && c <= STEELES)
  const walk = (u0, u1, breaks) => {
    for (let i = 0; i < breaks.length - 1; i++) strip(u0, u1, 0.07, '#e6eef3', breaks[i][1], breaks[i + 1][0], paving)
  }
  const gaps = near.map((c) => [c - 4.5, c + 4.5])
  walk(-61, -60.2, gaps)
  walk(-67.8, -67, [...gaps.filter(([a]) => Math.abs(a - d) > 50), [d - 12, d + 12]].sort((a, b) => a[0] - b[0]))
  const lay = (parts, material) => {
    const mesh = add(new THREE.Mesh(assemble(parts), material), { cast: false, mirrored: false })
    material.vertexColors = true
    mesh.position.copy(V(d, u, 0))
    mesh.rotation.y = r
  }
  lay([
    [box(24, 0.04, 34.6), '#e6eef3', [0, 0.05, 39.3]],
    // Walk from the loop to the doors
    [box(16, 0.06, 16), '#e6eef3', [0, 0.04, 16]],
  ], paving('#ffffff'))
  lay([
    [box(15, 0.05, 34.6), road, [0, 0.07, 40.9]],
    ...[34, 39.4, 44.8, 50.2].map((z) => [box(0.16, 0.02, 3), '#ffffff', [3.2, 0.11, z]]),
    ...Array.from({ length: 11 }, (_, i) => [box(0.6, 0.02, 2.4), '#ffffff', [i * 1.3 - 6.5, 0.11, 26.4]]),
  ], asphalt('#ffffff'))

  // Two-storey brick wings. The facade shader draws storeys 1.15 high, so the mesh is scaled up to 3 per storey.
  const K = 2.6
  const tall = 7.3
  const school = new THREE.Group()
  const at = (x, z, w, h, l, c, y = 0.3) => ({ p: new THREE.Vector3(x / K, y / K, z / K), s: [w / K, h / K, l / K], c })
  const wings = [
    at(-19.5, 0, 27, tall, 14, '#a4553f'),
    at(19.5, 0, 27, tall, 14, '#a4553f'),
    at(0, -1.5, 12, 7.9, 13, '#8e4a3a'),
    at(-40, -2, 14, 7.7, 20, '#b76a4b'),
    at(38, -5, 10, 7.7, 18, '#b76a4b'),
  ]
  const walls = instances(box(1, 1, 1).translate(0, 0.5, 0), buildingMaterial(false), wings)
  walls.scale.setScalar(K)
  walls.castShadow = walls.receiveShadow = true
  school.add(walls)
  const trim = new THREE.Mesh(assemble([
    ...wings.map(({ p, s }) => [box(s[0] * K + 0.5, 0.45, s[2] * K + 0.5), '#fff3e2', [p.x * K, (p.y + s[1]) * K, p.z * K]]),
    // Entrance frame, canopy and posts
    [box(11, 0.5, 2.6), '#fff3e2', [0, 7.1, front - 0.6]],
    ...[-5.3, 5.3].map((x) => [box(0.5, 7, 2.6), '#fff3e2', [x, 3.5, front - 0.6]]),
    ...[-2.7, 0, 2.7].map((x) => [box(0.14, 6.7, 0.14), '#fff3e2', [x, 3.35, front + 0.62]]),
    [box(10.4, 0.14, 0.14), '#fff3e2', [0, 5.6, front + 0.62]],
    [soft(15, 0.5, 6, 0.12), '#7fd0ff', [0, 3.6, front + 3.2]],
    [box(15.1, 0.14, 6.1), '#0f4a80', [0, 3.34, front + 3.2]],
    ...[-6.6, 6.6].map((x) => [cyl(0.16, 0.16, 3.4, 12), '#0f4a80', [x, 1.7, front + 5.6]]),
    ...[-1.35, 1.35].map((x) => [box(0.08, 2.4, 0.1), '#0f4a80', [x, 1.25, front + 0.72]]),
    // Rooftop units
    ...[-26, -14, 15, 27].map((x) => [box(3, 1.1, 3), '#b8cbda', [x, 8.2, -1]]),
    // Flower beds
    ...[-15.5, 15.5].map((x) => [soft(13, 0.5, 2, 0.15), '#fff3e2', [x, 0.2, front + 2.4]]),
    ...[-15.5, 15.5].map((x) => [box(12.4, 0.1, 1.5), '#6b4a3a', [x, 0.44, front + 2.4]]),
    // Flagpole
    [cyl(0.07, 0.1, 11, 8), '#ffffff', [8.4, 5.5, front + 9]],
    ...[[-0.95, '#e5383b'], [0.95, '#e5383b'], [0, '#ffffff']].map(([x, c]) => [box(x ? 0.65 : 1.25, 1.5, 0.05), c, [10.1 + x, 10, front + 9]]),
    [new THREE.OctahedronGeometry(0.42).scale(1, 1.1, 0.12), '#e5383b', [10.1, 10, front + 9]],
  ]), paint)
  trim.castShadow = trim.receiveShadow = true
  school.add(trim)
  const lobby = new THREE.Mesh(box(10.4, 6.7, 1.6), glass('#4aa3dc'))
  lobby.position.set(0, 3.45, front - 0.3)
  school.add(lobby)
  school.position.copy(V(d, u, 0))
  school.rotation.y = r
  add(school)
  const name = label('The Woodlands Secondary School', { w: 14.4, h: 1.25, size: 0.62, bg: '#0f4a80', radius: 0.12, font: '#px "Dela Gothic One"' }, d, u, 0, r)
  name.position.copy(bySchool(0, 4.6, front + 5.9))

  // Flowers, trees and a corner sign
  const blooms = []
  for (const x of [-15.5, 15.5]) {
    for (let i = 0; i < (lite ? 26 : 60); i++) {
      const s = range(0.16, 0.3)
      blooms.push({ p: bySchool(x + range(-6, 6), 0.62, front + 2.4 + range(-0.6, 0.6)), s: [s, s, s], c: ['#ff6a55', '#ffb81f', '#ffffff', '#ffa9b4', '#5fa84f'][Math.floor(rand() * 5)] })
    }
  }
  scatter(new THREE.IcosahedronGeometry(1, 1), matte('#ffffff'), blooms, { cast: false })

  const trees = []
  const tree = (dd, uu, s = range(0.9, 1.5)) => plantAt(V(dd, uu, 0), s)
  const plantAt = (p, s) => trees.push({ p, s: [s, s, s], r: rand() * 6, c: leaf[Math.floor(rand() * leaf.length)] })
  const yard = [[-20, 19], [-28, 25], [-19, 34], [18, 18], [25, 26], [21, 36], [27, 45], [-34, 15], [-26, 46]]
  for (const [x, z] of yard) plantAt(bySchool(x, 0, z), range(0.9, 1.5))
  for (let dd = d - 60; dd < STEELES - 8; dd += 9) {
    for (const uu of [-57.6, -70.4]) if (open(dd, uu, 1.6)) tree(dd, uu)
  }
  for (let i = 0; i < 46; i++) tree(range(d - 50, d + 50), range(-196, -146), range(1.2, 2))
  layered(...crowns[0], leafy(0.008), trees, 85)

  // Free ground around the school: off the building, the beds, the loop and the walk
  const lawn = (dd, uu, pad) => {
    const x = Math.abs(dd - d)
    const z = uu - u
    return !(x < 48 + pad && z < front + 4 + pad && z > -14) && !(x < 12.8 + pad && z > 0) && z < 55.6 - pad
  }
  foliage.sow(170, [d - 50, d + 46], [u + 11, u + 56], lawn)
  foliage.sow(160, [d - 60, STEELES - 6], [-59.6, -54], open)
  foliage.sow(160, [d - 60, STEELES - 6], [-74, -68.4], (dd, uu, pad) => open(dd, uu, pad) && Math.abs(dd - d) > 12.8 + pad)
  for (const side of [-1, 1]) {
    for (let x = 23; x < 34; x += 1.5) foliage.shrub(d + side * x, u + front + 1.6)
  }
  scatter(cyl(0.14, 0.2, 1.5, 6).translate(0, 0.75, 0), matte('#7a5745', { userData: { grain: 'bark' } }), trees)

  // The sign faces buses coming down from Steeles.
  const post = d + 24
  const turn = heading(post) + Math.PI - 0.35
  model([[soft(0.5, 2.6, 6.6, 0.15), '#a4553f', [0, 1.2, 0]], [box(0.7, 0.3, 7), '#fff3e2', [0, 2.6, 0]]], post, -71, 0, Math.PI / 2 - 0.35)
  label('The Woodlands\nSecondary School', { w: 5.8, h: 1.7, size: 0.32, bg: '#0f4a80', radius: 0.06, font: '#px "Dela Gothic One"' }, post, -71, 1.45, turn).translateZ(0.3)

  // Street signs at the two turns of the trip
  const street = (text, dd, uu, face) => {
    model([[cyl(0.07, 0.07, 4.2, 8), '#55728f', [0, 2.1, 0]]], dd, uu)
    label(text, { w: 4, h: 0.86, bg: '#2f8fe0', edge: '#ffffff', size: 0.5, radius: 0.18, res: 512 }, dd, uu, 4, heading(dd) + face).translateZ(0.1)
  }
  street('Erindale Station Rd', STEELES - 7, -69.4, Math.PI / 2)
  const dundas = Math.min(...crossings.filter((c) => c > d + 50))
  street('Dundas St W', dundas - 6.4, -69.4, Math.PI)
}
