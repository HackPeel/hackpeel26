import * as THREE from 'three'
import { assemble, box, cyl, painted, soft, textPlane } from './kit.js'

const INK = '#21164f'
const GOLD = '#ffb81f'
const CORAL = '#ff6a55'
const TRIM = '#3a3160'
const SIDE = 1.25
const FRONT = -4.6
const BACK = 4.6
const LED = '900 #px "Doto Variable"'

// Seat of the rider, just behind the driver, and a spot on the curb by the front door
export const SEAT = new THREE.Vector3(0.42, 2.2, -2.15)
export const CURB = new THREE.Vector3(4.6, 2.2, -5.4)

// A hollow bus: the camera rides inside, so the cabin is modelled too. Forward is -z, the door is on +x.
export function buildBus() {
  const group = new THREE.Group()
  const paint = painted()
  const mesh = (parts, material = paint) => {
    const m = new THREE.Mesh(assemble(parts), material)
    m.castShadow = m.receiveShadow = true
    group.add(m)
    return m
  }
  const long = BACK - FRONT
  const doorBack = -2.75
  const parts = [
    [box(2 * SIDE, 0.14, long), '#8d84a8', [0, 0.52, 0]],
    [soft(2 * SIDE + 0.1, 0.2, long + 0.1, 0.08), '#ffffff', [0, 3.16, 0]],
    [soft(1.6, 0.26, 2.6, 0.1), '#e3dcf2', [0, 3.36, 1.6]],
    // Left wall, right wall behind the door, back wall
    [box(0.08, 1.05, long), GOLD, [-SIDE, 0.95, 0]],
    [box(0.08, 1.05, BACK - doorBack), GOLD, [SIDE, 0.95, (BACK + doorBack) / 2]],
    [box(0.1, 0.22, long), INK, [-SIDE, 0.62, 0]],
    [box(0.1, 0.22, BACK - doorBack), INK, [SIDE, 0.62, (BACK + doorBack) / 2]],
    [box(2 * SIDE, 1.35, 0.08), GOLD, [0, 1.1, BACK]],
    // Band above the windows
    ...[-SIDE, SIDE].map((x) => [box(0.08, 0.36, long), GOLD, [x, 2.92, 0]]),
    [box(2 * SIDE, 0.36, 0.08), GOLD, [0, 2.92, BACK]],
    // Front: bumper, nose, corner posts and sign box
    [soft(2 * SIDE + 0.1, 0.3, 0.3, 0.08), INK, [0, 0.55, FRONT - 0.05]],
    [box(2 * SIDE, 0.72, 0.1), GOLD, [0, 0.98, FRONT]],
    ...[-SIDE + 0.03, SIDE - 0.03].map((x) => [box(0.12, 1.5, 0.12), GOLD, [x, 2.05, FRONT + 0.02]]),
    [box(2 * SIDE, 0.42, 0.24), INK, [0, 2.9, FRONT + 0.08]],
    // Window posts
    ...[-SIDE, SIDE].flatMap((x) => [doorBack, -1, 0.85, 2.7, BACK - 0.06].map((z) => [box(0.08, 1.35, 0.12), GOLD, [x, 2.1, z]])),
    // Cabin: dash, instrument hood, rider rail and grab poles
    [soft(2.36, 0.62, 0.62, 0.1), TRIM, [0, 1.1, FRONT + 0.42]],
    [soft(0.8, 0.22, 0.34, 0.08), INK, [-0.62, 1.44, FRONT + 0.55]],
    [box(0.5, 0.03, 0.2), '#46e0c4', [-0.62, 1.5, FRONT + 0.735], [1.1, 0, 0]],
    [soft(0.3, 0.52, 0.26, 0.05), INK, [0.36, 1.5, FRONT + 0.72]],
    [box(0.2, 0.16, 0.02), '#46e0c4', [0.36, 1.64, FRONT + 0.86]],
    [cyl(0.025, 0.025, 2.5, 8), CORAL, [-0.18, 1.82, -1.4]],
    ...[-0.75, 0.95].map((x) => [cyl(0.02, 0.02, 6.6, 8), CORAL, [x, 2.8, 1.1], [Math.PI / 2, 0, 0]]),
    // Driver
    [soft(0.62, 0.2, 0.56, 0.08), CORAL, [-0.62, 1.1, -3.1]],
    [soft(0.58, 0.86, 0.16, 0.07), CORAL, [-0.62, 1.55, -2.8]],
    [soft(0.5, 0.66, 0.3, 0.12), '#e2dcf0', [-0.62, 1.55, -3.05]],
    [cyl(0.07, 0.08, 0.14, 10), '#a8704e', [-0.62, 1.92, -3.05]],
    [new THREE.SphereGeometry(0.17, 18, 14), '#a8704e', [-0.62, 2.1, -3.07]],
    [new THREE.SphereGeometry(0.185, 18, 10, 0, 7, 0, Math.PI / 2), INK, [-0.62, 2.13, -3.07]],
    [soft(0.26, 0.03, 0.2, 0.01), INK, [-0.62, 2.15, -3.28]],
    ...[-0.24, 0.24].map((x) => [soft(0.12, 0.13, 0.6, 0.05), '#e2dcf0', [-0.62 + x, 1.58, -3.34], [0.05, 0, 0]]),
    // Seats
    ...[-0.7, 0.75].flatMap((x) => [-0.55, 0.65, 1.85, 3.05].flatMap((z) => [
      [soft(0.86, 0.14, 0.5, 0.05), '#5a41c9', [x, 1.0, z]],
      [soft(0.86, 0.72, 0.12, 0.05), '#5a41c9', [x, 1.35, z + 0.26]],
      [box(0.1, 0.4, 0.3), TRIM, [x, 0.76, z]],
    ])),
    // Wheels, mirrors and lamps
    ...[-2.1, 2.7].flatMap((z) => [-1.08, 1.08].flatMap((x) => [
      [cyl(0.5, 0.5, 0.36, 18), '#1c1930', [x, 0.5, z], [0, 0, Math.PI / 2]],
      [cyl(0.24, 0.24, 0.4, 12), '#d8d2e4', [x, 0.5, z], [0, 0, Math.PI / 2]],
    ])),
    ...[-1, 1].flatMap((k) => [
      [box(0.4, 0.05, 0.05), INK, [k * 1.42, 2.62, FRONT - 0.15]],
      [soft(0.2, 0.5, 0.12, 0.05), INK, [k * 1.6, 2.36, FRONT - 0.15]],
      [soft(0.42, 0.2, 0.08, 0.04), '#ffffff', [k * 0.9, 0.95, FRONT - 0.06]],
      [box(0.3, 0.16, 0.05), CORAL, [k * 0.95, 0.95, BACK + 0.05]],
    ]),
  ]
  mesh(parts)

  const clear = new THREE.MeshStandardMaterial({ color: '#cfe4ff', transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false })
  const panes = mesh([
    [box(0.02, 1.32, long), '#fff', [-SIDE, 2.1, 0]],
    [box(0.02, 1.32, BACK - doorBack), '#fff', [SIDE, 2.1, (BACK + doorBack) / 2]],
    [box(2 * SIDE, 1.0, 0.02), '#fff', [0, 2.25, BACK]],
  ], clear)
  panes.castShadow = false

  // Two door leaves that slide open
  const doors = [-1, 1].map((k) => {
    const m = mesh([
      [box(0.05, 0.6, 0.84), GOLD, [0, 0.9, 0]],
      [box(0.05, 0.1, 0.84), GOLD, [0, 2.7, 0]],
      ...[-0.38, 0.38].map((z) => [box(0.05, 1.6, 0.08), GOLD, [0, 1.95, z]]),
    ])
    m.position.x = SIDE
    return { m, k }
  })
  const wheel = mesh([
    [new THREE.TorusGeometry(0.29, 0.028, 10, 32), INK],
    [box(0.54, 0.05, 0.03), INK],
    [box(0.05, 0.28, 0.03), INK, [0, -0.14, 0]],
    [cyl(0.07, 0.07, 0.04, 14), GOLD, [0, 0, 0], [Math.PI / 2, 0, 0]],
  ])
  wheel.position.set(-0.62, 1.52, -3.66)
  wheel.rotation.order = 'XYZ'

  const sign = (text, w, h, x, y, z, r) => {
    const plane = textPlane(text, { w, h, bg: '#120b30', fg: GOLD, size: 0.8, radius: 0.1, font: LED })
    plane.position.set(x, y, z)
    plane.rotation.y = r
    group.add(plane)
  }
  sign('The Woodlands', 2.1, 0.32, 0, 2.9, FRONT - 0.05, Math.PI)
  sign('Next stop: The Woodlands', 2.1, 0.24, 0, 2.88, FRONT + 0.215, 0)
  sign('The Woodlands', 1.9, 0.28, SIDE + 0.05, 2.92, -1.6, Math.PI / 2)

  const back = new THREE.Vector3()
  const fore = new THREE.Vector3()
  const ahead = new THREE.Vector3()
  return {
    group,
    // s: distance along the route, open: how far the doors are open (0 to 1)
    place(route, s, open) {
      route.point(s, group.position)
      route.point(s - 2.4, back)
      route.point(s + 2.4, fore)
      const angle = Math.atan2(back.x - fore.x, back.z - fore.z)
      group.rotation.y = angle
      group.position.y = 0.06 + Math.sin(s * 0.7) * 0.012
      route.point(s + 7, ahead).sub(fore)
      const turn = Math.atan2(-ahead.x, -ahead.z) - angle
      wheel.rotation.set(-0.5, 0, Math.atan2(Math.sin(turn), Math.cos(turn)) * 2.2)
      for (const { m, k } of doors) m.position.z = -3.66 + k * (0.43 + open * 0.46)
      group.updateMatrixWorld()
    },
  }
}
