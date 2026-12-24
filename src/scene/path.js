import * as THREE from 'three'

// Distance d runs north along Hurontario. Offset u runs east. North is -z.
export const SPACING = 46
export const LENGTH = 18 * SPACING

const smooth = THREE.MathUtils.smoothstep
const curveX = (d) => 9 * Math.sin(d * 0.0137)
const slopeX = (d) => 9 * 0.0137 * Math.cos(d * 0.0137)

// The guideway rises over Highway 403 and into City Centre.
export const elevation = (d) =>
  5.5 * smooth(d, 7.4 * SPACING, 8.5 * SPACING) * (1 - smooth(d, 9.8 * SPACING, 11 * SPACING))

export const heading = (d) => -Math.atan(slopeX(d))

export function at(d, u = 0, y = 0, target = new THREE.Vector3()) {
  const a = heading(d)
  return target.set(curveX(d) + u * Math.cos(a), y, -d - u * Math.sin(a))
}

export function ribbon(from, to, u0, u1, yOf, step = 3) {
  const pos = []
  const index = []
  const n = Math.ceil((to - from) / step)
  const p = new THREE.Vector3()
  for (let i = 0; i <= n; i++) {
    const d = from + ((to - from) * i) / n
    at(d, u0, yOf(d), p)
    pos.push(p.x, p.y, p.z)
    at(d, u1, yOf(d), p)
    pos.push(p.x, p.y, p.z)
    if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
