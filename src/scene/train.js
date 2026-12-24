import * as THREE from 'three'
import { assemble, box, cyl, glass, painted, profile, soft } from './kit.js'
import { at, elevation, heading } from './path.js'

const L = 4.9
const GAP = 5.25
const W = 1.8
const B = 0.2
const NAVY = '#0b1f3a'
const CYAN = '#00d9ff'

function middle() {
  const s = new THREE.Shape()
  s.moveTo(-L / 2 + B, 0.62)
  s.lineTo(L / 2 - B, 0.62)
  s.lineTo(L / 2 - B, 2.92)
  s.lineTo(-L / 2 + B, 2.92)
  return s
}

function nose() {
  const s = new THREE.Shape()
  s.moveTo(-L / 2 + B, 0.62)
  s.lineTo(L / 2 + 0.7, 0.62)
  s.bezierCurveTo(L / 2 + 1.1, 0.7, L / 2 + 1.05, 1.25, L / 2 + 0.8, 1.6)
  s.bezierCurveTo(L / 2 + 0.45, 2.2, L / 2, 2.9, L / 2 - 1, 2.92)
  s.lineTo(-L / 2 + B, 2.92)
  return s
}

// The windshield follows the nose curve just outside the body.
function windshield() {
  const s = new THREE.Shape()
  s.moveTo(L / 2 - 0.4, 1.62)
  s.lineTo(L / 2 + 0.79, 1.62)
  s.bezierCurveTo(L / 2 + 0.45, 2.2, L / 2, 2.88, L / 2 - 0.9, 2.9)
  return s
}

export function buildTrain(logo) {
  const group = new THREE.Group()
  const paint = painted()
  paint.roughness = 0.28
  const pane = glass('#0d2238', { roughness: 0.05 })
  const lamp = new THREE.MeshBasicMaterial({ color: '#ffffff' })
  const texture = new THREE.Texture(logo)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  const decal = new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false })
  const cars = []

  for (let i = 0; i < 5; i++) {
    const car = new THREE.Group()
    const end = i === 0 || i === 4
    const x = W / 2 + B
    const parts = [
      [profile(end ? nose() : middle(), W, B, 5), '#ffffff'],
      [box(2 * x + 0.02, 0.62, L - 0.1), NAVY, [0, 0.86, 0]],
      [box(2 * x + 0.03, 0.07, L - 0.1), CYAN, [0, 1.21, 0]],
      [soft(1.5, 0.42, 3.4, 0.14), '#e4ebf2', [0, 3.28, 0]],
      [soft(1.1, 0.3, 0.9, 0.1), '#b8c6d4', [0, 3.5, -0.9]],
      [box(1.5, 0.34, 2.2), '#1a2536', [0, 0.32, 0]],
    ]
    for (const z of [-0.7, 0.7]) {
      parts.push([cyl(0.3, 0.3, 1.5, 16), '#5d6b7c', [0, 0.31, z], [0, 0, Math.PI / 2]])
    }
    for (const side of [-1, 1]) {
      // Door frames
      for (const z of [-0.68, 0, 0.68]) parts.push([box(0.03, 2.05, 0.05), '#c4d1de', [side * (x + 0.012), 1.75, z]])
    }
    if (i) parts.push([soft(1.8, 2.3, 0.7, 0.1), '#2a3648', [0, 1.75, -GAP / 2]])
    if (i === 2) {
      parts.push([box(0.07, 1.25, 0.07), '#1a2536', [0, 3.95, 0.3], [0.7, 0, 0]])
      parts.push([box(0.07, 0.9, 0.07), '#1a2536', [0, 4.15, 0.35], [-0.8, 0, 0]])
      parts.push([box(1.5, 0.06, 0.14), '#1a2536', [0, 4.46, 0.05]])
    }
    const body = new THREE.Mesh(assemble(parts), paint)
    body.castShadow = body.receiveShadow = true
    car.add(body)

    const panes = []
    for (const side of [-1, 1]) {
      panes.push([box(0.03, 1.02, 1.55), '#fff', [side * x, 2.12, -1.5]])
      panes.push([box(0.03, 1.02, 1.55), '#fff', [side * x, 2.12, 1.5]])
      for (const z of [-0.34, 0.34]) panes.push([box(0.03, 1.7, 0.52), '#fff', [side * x, 1.85, z]])
    }
    if (end) panes.push([profile(windshield(), W - 0.36, 0.235, 5), '#fff'])
    const windows = new THREE.Mesh(assemble(panes), pane)
    car.add(windows)

    if (end) {
      for (const side of [-0.62, 0.62]) {
        const l = new THREE.Mesh(soft(0.42, 0.13, 0.14, 0.05), lamp)
        l.position.set(side, 1.32, -L / 2 - 1.08)
        car.add(l)
      }
    }
    for (const side of [-1, 1]) {
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.43), decal)
      mark.position.set(side * (x + 0.03), 0.87, i === 4 ? -1.55 : 1.55)
      mark.rotation.y = (side * Math.PI) / 2
      car.add(mark)
    }
    group.add(car)
    cars.push(car)
  }

  return {
    group,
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
