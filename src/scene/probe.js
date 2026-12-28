import * as THREE from 'three'
import { PLAIN } from './mirror.js'
import { probe } from './surfaces.js'

// Ultra only. A small all-round picture of the city, taken from above the train, for glass and lacquer to reflect.
// One face is drawn per frame. Three pictures take turns: two fade into each other while the third is drawn.
export function createProbe(renderer, size) {
  const targets = Array.from({ length: 3 }, () => new THREE.WebGLCubeRenderTarget(size, {
    type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  }))
  const rigs = targets.map((target) => {
    const rig = new THREE.CubeCamera(0.5, 320, target)
    rig.coordinateSystem = renderer.coordinateSystem
    rig.updateCoordinateSystem()
    rig.children.forEach((camera) => camera.layers.enable(PLAIN))
    return rig
  })
  let drawing = 0
  let face = 0

  const step = (scene, centre) => {
    const rig = rigs[drawing]
    const { texture } = targets[drawing]
    if (face === 0) {
      rig.position.copy(centre)
      rig.updateMatrixWorld(true)
    }
    const auto = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    // Smaller copies, for rough surfaces, are only made once the last face is in.
    texture.generateMipmaps = face === 5
    renderer.setRenderTarget(targets[drawing], face)
    renderer.render(scene, rig.children[face])
    renderer.setRenderTarget(null)
    texture.generateMipmaps = true
    renderer.shadowMap.autoUpdate = auto
    face++
    probe.fade.value = Math.min(face / 6, 1)
    if (face < 6) return
    face = 0
    // The newest picture fades in over the one before it.
    const before = (drawing + 2) % 3
    probe.from.value = targets[before].texture
    probe.to.value = texture
    probe.at.value.copy(rig.position)
    probe.fade.value = 0
    drawing = (drawing + 1) % 3
  }

  return {
    step,
    // Draw complete pictures at once, at the start and after a jump
    fill(scene, centre) {
      face = 0
      probe.from.value = probe.to.value = null
      for (let i = 0; i < 12; i++) step(scene, centre)
    },
    dispose() {
      probe.from.value = probe.to.value = null
      targets.forEach((t) => t.dispose())
    },
  }
}
