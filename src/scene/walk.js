import * as THREE from 'three'

// Walks on and off the bus, in the bus's own space: forward is -z, the front door is on +x.
const EYE = 1.72
const ABOARD = 2.24
const v = (x, y, z) => new THREE.Vector3(x, y, z)
const { smoothstep } = THREE.MathUtils

// Metres per second. An ordinary walking pace.
const PACE = 1.4
const STRIDE = 0.75

// points: the way the feet go. gaze: [share of the walk, direction] pairs to look along.
function walk(points, gaze) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
  const length = curve.getLength()
  return {
    seconds: length / PACE,
    at(t, position, direction) {
      curve.getPointAt(t, position)
      // A small bob with each step, still at both ends
      const settle = smoothstep(t, 0, 0.08) * (1 - smoothstep(t, 0.88, 1))
      position.y += Math.abs(Math.sin((t * length * Math.PI) / STRIDE)) * 0.035 * settle
      direction.copy(gaze[0][1])
      for (let i = 1; i < gaze.length; i++) direction.lerp(gaze[i][1], smoothstep(t, gaze[i - 1][0], gaze[i][0]))
      direction.normalize()
    },
  }
}

const FORWARD = v(-0.02, -0.03, -1)

// Along the sidewalk, up the step and to a spot beside the driver
export const walkOn = walk(
  [v(3.1, EYE, 3.4), v(3.1, EYE, 0.6), v(3.05, EYE, -1.9), v(2.5, EYE, -3.3), v(1.75, EYE + 0.05, -3.66), v(1.1, ABOARD - 0.08, -3.6), v(0.6, ABOARD, -3), v(0.42, ABOARD, -2.15)],
  [[0.3, v(-0.32, -0.02, -1)], [0.62, v(-1, 0.02, -0.25)], [0.7, v(-1, 0.02, -0.3)], [1, FORWARD]],
)

// Back out of the door and onto the curb, facing the school
export const walkOff = walk(
  [v(0.42, ABOARD, -2.15), v(0.65, ABOARD, -3), v(1.15, ABOARD - 0.08, -3.6), v(1.8, EYE + 0.05, -3.7), v(2.9, EYE, -4.3)],
  [[0.05, FORWARD], [0.4, v(1, -0.12, -0.55)], [0.6, v(1, -0.05, -0.8)], [1, v(0.05, 0.05, -1)]],
)
