import * as THREE from 'three'
import { mirror } from './surfaces.js'

// Meshes on this layer show up in the main view but not in reflections:
// the reflecting ground itself, and detail too small to make out in a puddle.
export const PLAIN = 1

// Planar reflections. The city is drawn a second time from below a level plane,
// and wet roads or the lake look the result up by screen position.
export function createMirror(renderer) {
  const target = new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  })
  mirror.map.value = target.texture
  const camera = new THREE.PerspectiveCamera()
  const target3 = new THREE.Vector3()
  const plane = new THREE.Plane()
  const clip = new THREE.Vector4()
  const q = new THREE.Vector4()
  const UP = new THREE.Vector3(0, 1, 0)
  const point = new THREE.Vector3()

  return {
    resize: (w, h) => target.setSize(Math.max(Math.round(w), 4), Math.max(Math.round(h), 4)),
    render(scene, view, level) {
      // Move the viewer to the other side of the plane, upside down.
      view.updateMatrixWorld()
      camera.position.setFromMatrixPosition(view.matrixWorld)
      view.getWorldDirection(target3).add(camera.position)
      camera.position.y = 2 * level - camera.position.y
      target3.y = 2 * level - target3.y
      camera.up.set(0, 1, 0).transformDirection(view.matrixWorld).reflect(UP)
      camera.lookAt(target3)
      camera.far = view.far
      camera.updateMatrixWorld()
      camera.projectionMatrix.copy(view.projectionMatrix)
      const e = camera.projectionMatrix.elements
      // The image is flipped left to right, so the off-centre framing flips too.
      e[8] *= -1
      mirror.matrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
        .multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)

      // Lean the near plane onto the water line so nothing below it is drawn (Lengyel's oblique clipping).
      plane.setFromNormalAndCoplanarPoint(UP, point.set(0, level, 0)).applyMatrix4(camera.matrixWorldInverse)
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
      q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14])
      clip.multiplyScalar(2 / clip.dot(q))
      e[2] = clip.x
      e[6] = clip.y
      e[10] = clip.z + 1
      e[14] = clip.w
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()

      // Shadows are reused from the frame before.
      const auto = renderer.shadowMap.autoUpdate
      renderer.shadowMap.autoUpdate = false
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      renderer.shadowMap.autoUpdate = auto
    },
    dispose: () => target.dispose(),
  }
}
