import * as THREE from 'three'
import { assemble, box, buildingMaterial, cyl, glass, instances, random, soft, treeCrown, matte } from './kit.js'
import { SCHOOL, STEELES } from './route.js'
import { heading } from './path.js'

// The Woodlands Secondary School and the road that leads to it.
// In the model x runs east along the front and z points south, toward the bus loop.
export function buildWoodlands({ V, add, model, label, scatter, strip, paint, leaf, lite }) {
  const { d, u } = SCHOOL
  const r = heading(d)
  const rand = random(3225)
  const range = (a, b) => a + rand() * (b - a)
  const front = 7

  // Road, driveway and bus loop
  const road = '#524d68'
  strip(-67, -61, 0.05, road, 880, 962)
  strip(-61, -60.2, 0.07, '#ebe4dc', 862, 962)
  strip(-67.8, -67, 0.07, '#ebe4dc', 862, 906)
  model([
    [box(48, 0.05, 9), road, [0, 0.05, 0]],
  ], 912.6, -84)
  model([
    [box(24, 0.04, 36), '#ebe4dc', [0, 0.05, 0]],
    [box(15, 0.05, 32), road, [0, 0.07, -0.5]],
    ...[-5.4, 0, 5.4].map((z) => [box(0.16, 0.02, 3), '#ffffff', [3.2, 0.11, z]]),
    ...Array.from({ length: 11 }, (_, i) => [box(0.6, 0.02, 2.4), '#ffffff', [i * 1.3 - 6.5, 0.11, -13.6]]),
  ], 926, u)
  // Walk from the loop to the doors
  model([[box(16, 0.06, 16), '#ebe4dc', [0, 0.04, 0]]], 950, u)

  // Brick wings. The mesh is doubled in size so storeys match the bus.
  const school = new THREE.Group()
  const at = (x, z, w, h, l, c, y = 0.24) => ({ p: new THREE.Vector3(x / 2, y / 2, z / 2), s: [w / 2, h / 2, l / 2], c })
  const wings = [
    at(-19.5, 0, 27, 7.9, 14, '#a4553f'),
    at(19.5, 0, 27, 7.9, 14, '#a4553f'),
    at(0, -1.5, 12, 10.2, 13, '#8e4a3a'),
    at(-40, -2, 14, 10.4, 20, '#b76a4b'),
    at(38, -5, 10, 5.6, 18, '#b76a4b'),
  ]
  const walls = instances(box(1, 1, 1).translate(0, 0.5, 0), buildingMaterial(), wings)
  walls.scale.setScalar(2)
  walls.castShadow = walls.receiveShadow = true
  school.add(walls)
  const trim = new THREE.Mesh(assemble([
    ...wings.map(({ p, s }) => [box(s[0] * 2 + 0.5, 0.45, s[2] * 2 + 0.5), '#fff3e2', [p.x * 2, (p.y + s[1]) * 2, p.z * 2]]),
    // Entrance frame, canopy and posts
    [box(11, 0.5, 2.6), '#fff3e2', [0, 7.6, front - 0.6]],
    ...[-5.3, 5.3].map((x) => [box(0.5, 7.5, 2.6), '#fff3e2', [x, 3.75, front - 0.6]]),
    ...[-2.7, 0, 2.7].map((x) => [box(0.14, 7.2, 0.14), '#fff3e2', [x, 3.6, front + 0.62]]),
    [box(10.4, 0.14, 0.14), '#fff3e2', [0, 5.6, front + 0.62]],
    [soft(15, 0.5, 6, 0.12), '#ffb81f', [0, 3.6, front + 3.2]],
    [box(15.1, 0.14, 6.1), '#21164f', [0, 3.34, front + 3.2]],
    ...[-6.6, 6.6].map((x) => [cyl(0.16, 0.16, 3.4, 12), '#21164f', [x, 1.7, front + 5.6]]),
    ...[-1.35, 1.35].map((x) => [box(0.08, 2.4, 0.1), '#21164f', [x, 1.25, front + 0.72]]),
    // Rooftop units
    ...[-26, -14, 15, 27].map((x) => [box(3, 1.1, 3), '#c4bbd4', [x, 8.7, -1]]),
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
  const lobby = new THREE.Mesh(box(10.4, 7.2, 1.6), glass('#3b3f8c'))
  lobby.position.set(0, 3.7, front - 0.3)
  school.add(lobby)
  school.position.copy(V(d, u, 0))
  school.rotation.y = r
  add(school)
  const place = (x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), r).add(school.position)

  const name = label('The Woodlands Secondary School', { w: 14.4, h: 1.25, size: 0.62, bg: '#21164f', radius: 0.12, font: '#px "Dela Gothic One"' }, d, u, 0, r)
  name.position.copy(place(0, 4.6, front + 5.9))

  // Flowers, trees and a corner sign
  const blooms = []
  for (const x of [-15.5, 15.5]) {
    for (let i = 0; i < (lite ? 26 : 60); i++) {
      const s = range(0.16, 0.3)
      blooms.push({ p: place(x + range(-6, 6), 0.62, front + 2.4 + range(-0.6, 0.6)), s: [s, s, s], c: ['#ff6a55', '#ffb81f', '#ffffff', '#ffa9b4', '#5fa84f'][Math.floor(rand() * 5)] })
    }
  }
  scatter(new THREE.IcosahedronGeometry(1, 1), matte('#ffffff'), blooms, { cast: false })

  const trees = []
  const tree = (dd, uu, s = range(0.9, 1.5)) => trees.push({ p: V(dd, uu, 0), s: [s, s, s], r: rand() * 6, c: leaf[Math.floor(rand() * leaf.length)] })
  for (const [dd, uu] of [[947, -118], [941, -126], [932, -117], [948, -80], [940, -73], [929, -78], [921, -72], [951, -132], [905, -98], [904, -110], [905, -88], [918, -124]]) tree(dd, uu)
  for (let dd = 868; dd < 958; dd += 9) {
    tree(dd, -57.6)
    if (dd < 902) tree(dd, -70.4)
  }
  for (let i = 0; i < 40; i++) tree(range(985, 1004), range(-190, -20), range(1.3, 2.2))
  for (let i = 0; i < 26; i++) tree(range(925, 985), range(-190, -152), range(1.2, 2))
  for (let i = 0; i < 22; i++) tree(range(922, 985), range(-52, -20), range(1.1, 1.9))
  const foliage = matte('#ffffff', { vertexColors: true, roughness: 0.95 })
  scatter(treeCrown(3), foliage, trees)
  scatter(cyl(0.14, 0.2, 1.5, 6).translate(0, 0.75, 0), matte('#7a5745'), trees)

  const post = 903
  model([[soft(0.5, 2.6, 6.6, 0.15), '#a4553f', [0, 1.2, 0]], [box(0.7, 0.3, 7), '#fff3e2', [0, 2.6, 0]]], post, -71, 0, Math.PI / 2 - 0.35)
  const face = label('The Woodlands\nSecondary School', { w: 5.8, h: 1.7, size: 0.32, bg: '#21164f', radius: 0.06, font: '#px "Dela Gothic One"' }, post, -71, 1.45, heading(post) - 0.35 + Math.PI)
  face.rotation.y = heading(post) - 0.35
  face.position.add(new THREE.Vector3(0, 0, 0.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), face.rotation.y))
  model([[cyl(0.07, 0.07, 4.2, 8), '#5d5680', [0, 2.1, 0]]], STEELES + 7, -58.6)
  label('Erindale Station Rd', { w: 4, h: 0.86, bg: '#5a41c9', edge: '#ffffff', size: 0.5, radius: 0.18, res: 512 }, STEELES + 7, -58.6, 4, heading(STEELES) + 0.6).translateZ(0.1)
}
