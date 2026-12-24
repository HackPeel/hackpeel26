import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function random(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, ...extra })

// Merge coloured primitives into one vertex-coloured geometry.
// Each part: [geometry, color, [x, y, z], [rx, ry, rz]]
export function assemble(parts) {
  const c = new THREE.Color()
  return mergeGeometries(
    parts.map(([geometry, color, p = [0, 0, 0], r = [0, 0, 0]]) => {
      const g = geometry.index ? geometry.toNonIndexed() : geometry
      g.deleteAttribute('uv')
      g.rotateX(r[0]).rotateY(r[1]).rotateZ(r[2]).translate(...p)
      c.set(color)
      const n = g.attributes.position.count
      const colors = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) c.toArray(colors, i * 3)
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
      return g
    }),
  )
}

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d)
export const cyl = (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, s)
export const painted = () => new THREE.MeshLambertMaterial({ vertexColors: true })

// items: { p: Vector3, s: [x, y, z], r: number, c: color }
export function instances(geometry, material, items) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length)
  const o = new THREE.Object3D()
  const c = new THREE.Color()
  items.forEach((it, i) => {
    o.position.copy(it.p)
    o.scale.set(...(it.s ?? [1, 1, 1]))
    o.rotation.y = it.r ?? 0
    o.updateMatrix()
    mesh.setMatrixAt(i, o.matrix)
    if (it.c) mesh.setColorAt(i, c.set(it.c))
  })
  return mesh
}

// Split a long list into blocks along the line, so blocks out of view are skipped.
export function blocks(geometry, material, items, size = 140) {
  const groups = new Map()
  for (const it of items) {
    const key = Math.floor(it.p.z / size)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(it)
  }
  return [...groups.values()].map((list) => instances(geometry, material, list))
}

// Buildings get their windows in the shader, so one box geometry draws the whole city.
export function buildingMaterial(night) {
  const m = new THREE.MeshLambertMaterial()
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = night
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vP; varying vec3 vN; varying float vSeed; varying float vH;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vP = position * sc; vN = normal; vH = sc.y;
        vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.98, 78.23))) * 437.5);`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight; varying vec3 vP; varying vec3 vN; varying float vSeed; varying float vH;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float side = abs(vN.x) > 0.5 ? vP.z : vP.x;
        vec2 g = vec2(side / mix(0.9, 1.5, vSeed), vP.y / 1.05);
        vec2 f = fract(g); vec2 w = fwidth(g);
        vec2 e = smoothstep(vec2(0.14, 0.24) - w, vec2(0.14, 0.24) + w, f)
               * (1.0 - smoothstep(vec2(0.86, 0.82) - w, vec2(0.86, 0.82) + w, f));
        float pane = mix(e.x * e.y, 0.42, smoothstep(0.35, 0.9, max(w.x, w.y)));
        pane *= step(abs(vN.y), 0.5) * step(vP.y, vH - 0.7) * step(0.9, vP.y);
        float roll = hash(floor(g) + vSeed * 91.0 + vN.xz * 7.0);
        float lit = step(1.0 - uNight * 0.62, roll);
        vec3 warm = mix(vec3(1.0, 0.72, 0.32), vec3(1.0, 0.9, 0.66), hash(floor(g) + 3.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.55, 0.72), pane * 0.8);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += warm * pane * lit * smoothstep(0.0, 0.5, uNight);`)
  }
  return m
}

export function textPlane(text, { w, h, bg, fg = '#ffffff', size = 0.56, radius = 0 }) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = Math.round((1024 * h) / w)
  const x = canvas.getContext('2d')
  if (bg) {
    x.fillStyle = bg
    x.beginPath()
    x.roundRect(0, 0, canvas.width, canvas.height, radius * canvas.height)
    x.fill()
  }
  x.fillStyle = fg
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  let px = canvas.height * size
  x.font = `700 ${px}px "Space Grotesk Variable", sans-serif`
  const over = x.measureText(text).width / (canvas.width * 0.9)
  if (over > 1) x.font = `700 ${(px /= over)}px "Space Grotesk Variable", sans-serif`
  x.fillText(text, canvas.width / 2, canvas.height * 0.52)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, transparent: true }),
  )
}
