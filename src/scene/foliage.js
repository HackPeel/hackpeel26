import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { crown, random } from './kit.js'

// Grass, wildflowers and shrubs, each drawn as instances of one small mesh.
// The wind is a shader: things lean further the higher they are above the ground.
const wind = { value: 0 }
export const blow = (t) => { wind.value = t }

// reach: plants shrink into the ground before this distance, where they stop being drawn.
export function leafy(sway, extra, reach = 0) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, ...extra })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float wind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 root = instanceMatrix[3].xz;
          float gust = sin(wind * 1.7 + root.x * 0.31 + root.y * 0.23) + 0.5 * sin(wind * 3.9 + root.x * 0.9 + position.x * 2.0);
          transformed.xz += vec2(gust, gust * 0.6) * position.y * ${sway.toFixed(3)};
          ${reach ? `transformed *= 1.0 - smoothstep(${(reach * 0.6).toFixed(1)}, ${reach.toFixed(1)}, distance(root, cameraPosition.xz));` : ''}
        #endif`)
  }
  m.customProgramCacheKey = () => `leafy ${sway} ${reach}`
  return m
}

// A tuft of bent blades. Both faces share an upward normal, so tufts are lit like the ground.
function tuft(blades = 7) {
  const rand = random(21)
  const pos = []
  const col = []
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + rand()
    const out = 0.04 + rand() * 0.16
    const h = 0.34 + rand() * 0.34
    const [x, z] = [Math.cos(a) * out, Math.sin(a) * out]
    const [wx, wz] = [-Math.sin(a) * 0.05, Math.cos(a) * 0.05]
    const [l, r, top] = [[x - wx, 0, z - wz], [x + wx, 0, z + wz], [x * 2.4, h, z * 2.4]]
    pos.push(...l, ...r, ...top, ...r, ...l, ...top)
    for (const v of [0.72, 0.72, 1.2, 0.72, 0.72, 1.2]) col.push(v, v, v)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  return g
}

function blossoms() {
  const g = mergeGeometries([[0, 0.42, 0, 0.1], [0.24, 0.34, 0.1, 0.085], [-0.16, 0.36, 0.2, 0.085], [0.04, 0.3, -0.24, 0.08]]
    .map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r, 0).scale(1, 0.7, 1).translate(x, y, z)))
  g.deleteAttribute('uv')
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3))
  return g
}

const greens = ['#7fc45f', '#6db655', '#93d06a', '#62ab50']
const petals = ['#ffffff', '#ffd45e', '#ff8a78', '#ffa9b4', '#a9dcff']
const shrubs = ['#5fa84f', '#4b9650', '#6aa65a', '#7dba58']

// Collects plants, then draws them all at once.
// Give `patch` a spot and a test for free ground, and it grows a natural-looking clump there.
export function buildFoliage({ V, scatter, lite }) {
  const rand = random(77)
  const range = (a, b) => a + rand() * (b - a)
  const pick = (list) => list[Math.floor(rand() * list.length)]
  const grass = []
  const flowers = []
  const bushes = []
  const put = (list, d, u, s, c) => list.push({ p: V(d, u, 0), s: [s, s * range(0.8, 1.25), s], r: rand() * 6.3, c })

  const patch = (d, u, free) => {
    const spread = range(0.8, 2.6)
    const count = Math.round(range(6, 15) * (lite ? 0.4 : 1))
    const petal = rand() < 0.34 ? pick(petals) : null
    const spot = () => {
      const a = rand() * 6.3
      const r = Math.sqrt(rand()) * spread
      return [d + Math.cos(a) * r, u + Math.sin(a) * r]
    }
    for (let i = 0; i < count; i++) {
      const [x, y] = spot()
      if (free(x, y, 0.35)) put(grass, x, y, range(0.8, 1.5), pick(greens))
    }
    if (petal) {
      for (let i = 0; i < count * 0.6; i++) {
        const [x, y] = spot()
        if (free(x, y, 0.35)) put(flowers, x, y, range(0.8, 1.3), petal)
      }
    }
    if (rand() < 0.3 && free(d, u, 1)) put(bushes, d, u, range(0.7, 1.25), pick(shrubs))
  }
  return {
    // Try n patches across an area
    sow(n, [d0, d1], [u0, u1], free) {
      for (let i = 0; i < n * (lite ? 0.5 : 1); i++) {
        const d = range(d0, d1)
        const u = range(u0, u1)
        if (free(d, u, 0.35)) patch(d, u, free)
      }
    },
    shrub: (d, u, s = range(0.7, 1.1)) => put(bushes, d, u, s, pick(shrubs)),
    draw() {
      const lumps = [[0, 0.5, 0, 0.62], [0.52, 0.36, 0.16, 0.44], [-0.44, 0.38, -0.2, 0.46]]
      const reach = lite ? 90 : 130
      const near = { cast: false, mirrored: false, reach }
      scatter(tuft(lite ? 5 : 7), leafy(0.12, {}, reach), grass, near, 40)
      scatter(blossoms(), leafy(0.12, { roughness: 0.7 }, reach), flowers, near, 40)
      scatter(crown(9, lumps, 1, lite ? 0 : 16, [0, 1.1]), leafy(0.03), bushes, { mirrored: false, reach: 260 })
    },
  }
}
