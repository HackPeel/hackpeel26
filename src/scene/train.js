import * as THREE from 'three'
import { assemble, box, cyl, painted, textPlane } from './kit.js'
import { at, elevation, heading } from './path.js'

const L = 4.9
const GAP = 5.25
const W = 1.9

function extrude(points, width, bevel) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: width, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3,
  })
  return g.translate(0, 0, -width / 2).rotateY(Math.PI / 2)
}

const mid = [[-L / 2, 0.45], [L / 2, 0.45], [L / 2, 3], [-L / 2, 3]]
const nose = [
  [-L / 2, 0.45], [L / 2 + 0.75, 0.45], [L / 2 + 0.95, 0.8], [L / 2 + 0.85, 1.3],
  [L / 2 + 0.3, 2.2], [L / 2 - 0.45, 2.85], [L / 2 - 0.9, 3], [-L / 2, 3],
]
const screen = [
  [L / 2 - 0.1, 1.5], [L / 2 + 0.78, 1.5], [L / 2 + 0.32, 2.24], [L / 2 - 0.42, 2.84], [L / 2 - 0.8, 2.84],
]

export function buildTrain() {
  const group = new THREE.Group()
  const glow = new THREE.MeshLambertMaterial({ color: '#16294d', emissive: '#ffd48a', emissiveIntensity: 0 })
  const lamp = new THREE.MeshBasicMaterial({ color: '#fff6d8' })
  const paint = painted()
  const cars = []

  for (let i = 0; i < 5; i++) {
    const car = new THREE.Group()
    const end = i === 0 || i === 4
    const x = W / 2 + 0.13
    const parts = [
      [extrude(end ? nose : mid, W, 0.12), '#ffffff'],
      [box(W + 0.28, 0.5, L), '#2f8fe8', [0, 0.72, 0]],
      [box(W + 0.285, 0.12, L), '#ffc83d', [0, 1.05, 0]],
      [box(1.3, 0.3, 3), '#c9d6e4', [0, 3.24, 0]],
      [box(1.5, 0.4, 1.6), '#25324a', [0, 0.24, 0]],
    ]
    if (i) parts.push([box(1.6, 2.2, 0.5), '#3a465e', [0, 1.75, -GAP / 2]])
    if (i === 2) {
      parts.push([box(0.08, 1.2, 0.08), '#25324a', [0, 3.9, 0.35], [0.6, 0, 0]])
      parts.push([box(1.5, 0.07, 0.12), '#25324a', [0, 4.45, 0]])
    }
    const body = new THREE.Mesh(assemble(parts), paint)
    body.castShadow = body.receiveShadow = true
    car.add(body)

    const panes = []
    for (const side of [-1, 1]) {
      for (const z of [-1.55, 0, 1.55]) {
        panes.push([box(0.04, z ? 1.05 : 1.9, z ? 1.25 : 1.3), '#fff', [side * x, z ? 2.05 : 1.7, z]])
      }
    }
    if (end) panes.push([extrude(screen, W - 0.1, 0.14), '#fff'])
    const windows = new THREE.Mesh(assemble(panes), glow)
    car.add(windows)

    if (end) {
      for (const side of [-0.7, 0.7]) {
        const l = new THREE.Mesh(cyl(0.13, 0.13, 0.12), lamp)
        l.rotation.x = Math.PI / 2
        l.position.set(side, 1.15, -L / 2 - 1.02)
        car.add(l)
      }
    }
    if (i === 1 || i === 3) {
      for (const side of [-1, 1]) {
        const name = textPlane('hack::peel', { w: 1.6, h: 0.42, size: 0.86 })
        name.position.set(side * (x + 0.02), 0.73, 1.6)
        name.rotation.y = (side * Math.PI) / 2
        car.add(name)
      }
    }
    group.add(car)
    cars.push(car)
  }

  return {
    group,
    glow,
    place(d) {
      cars.forEach((car, i) => {
        const cd = d + (2 - i) * GAP
        at(cd, 0, elevation(cd) + 0.12, car.position)
        const pitch = Math.atan((elevation(cd + 1) - elevation(cd - 1)) / 2)
        // The last car faces backwards, so the train has a cab at both ends.
        car.rotation.set(i === 4 ? -pitch : pitch, heading(cd) + (i === 4 ? Math.PI : 0), 0, 'YXZ')
      })
    },
  }
}
