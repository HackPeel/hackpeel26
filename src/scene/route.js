import * as THREE from 'three'
import { SPACING, at, heading } from './path.js'

// The bus route from Brampton Gateway to The Woodlands, as [d, u] corners.
export const STEELES = 18 * SPACING + 26
export const SCHOOL = { d: 690, u: -124.4 }
const LANE = -65.6
// Left off Hurontario onto Steeles, left again to head back south on Erindale Station, then into the driveway.
// The long leg has extra points because the road follows the curve of Hurontario.
const south = Array.from({ length: 6 }, (_, i) => [STEELES + 2.2 + ((SCHOOL.d - STEELES - 2.2) * (i + 1)) / 7, LANE])
const corners = [[824, -15.4], [STEELES + 2.2, -15.4], [STEELES + 2.2, LANE], ...south, [SCHOOL.d, LANE], [SCHOOL.d, SCHOOL.u + 32]]
const RADIUS = 8

// The school faces east, toward its driveway. In its own space x runs north along the front and z points at the road.
export const SCHOOL_TURN = heading(SCHOOL.d) + Math.PI / 2
export const bySchool = (x, y, z) =>
  new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), SCHOOL_TURN).add(at(SCHOOL.d, SCHOOL.u, 0, new THREE.Vector3()))

export function buildRoute() {
  const points = corners.map(([d, u]) => at(d, u, 0, new THREE.Vector3()))
  const curve = new THREE.CurvePath()
  let from = points[0]
  const bends = []
  for (let i = 1; i < points.length; i++) {
    const to = points[i]
    if (i === points.length - 1) {
      curve.add(new THREE.LineCurve3(from, to))
      break
    }
    const turn = to.clone().sub(points[i - 1]).angleTo(points[i + 1].clone().sub(to))
    const a = to.clone().add(points[i - 1].clone().sub(to).setLength(RADIUS))
    const b = to.clone().add(points[i + 1].clone().sub(to).setLength(RADIUS))
    curve.add(new THREE.LineCurve3(from, a))
    curve.add(new THREE.QuadraticBezierCurve3(a, to, b))
    if (turn > 0.5) bends.push(curve.getCurveLengths().at(-1) - RADIUS * 0.8)
    curve.cacheLengths = null
    from = b
  }
  const n = 400
  const spots = curve.getSpacedPoints(n)
  const length = curve.getLength()

  // The bus slows for corners and at both ends. clock[i] is when it reaches spot i.
  const clock = [0]
  for (let i = 1; i <= n; i++) {
    const s = ((i - 0.5) / n) * length
    const bend = Math.min(...bends.map((b) => Math.abs(b - s)))
    const speed = Math.min(0.42 + 0.58 * THREE.MathUtils.smoothstep(bend, 5, 20), 0.12 + s / 16, 0.12 + (length - s) / 16)
    clock.push(clock[i - 1] + 1 / speed)
  }

  const point = (s, target) => {
    const x = (s / length) * n
    // Past either end, carry straight on.
    const i = THREE.MathUtils.clamp(Math.floor(x), 0, n - 1)
    return target.lerpVectors(spots[i], spots[i + 1], x - i)
  }
  return {
    length,
    point,
    // Share of the trip's time (0 to 1) to distance along the route
    distance(t) {
      const goal = THREE.MathUtils.clamp(t, 0, 1) * clock[n]
      let lo = 0
      let hi = n
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1
        if (clock[mid] <= goal) lo = mid
        else hi = mid
      }
      return ((lo + (goal - clock[lo]) / (clock[hi] - clock[lo])) / n) * length
    },
  }
}
