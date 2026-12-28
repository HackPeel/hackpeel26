import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { detail, maps, probe, probeCode } from './surfaces.js'
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'

export function random(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const matte = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra })
export const glass = (color = '#1f6fae', extra) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.08, metalness: 0.55, ...extra })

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
export const painted = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })
export const soft = (w, h, d, r = 0.15) => new RoundedBoxGeometry(w, h, d, 2, r)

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

// Side profile (x forward, y up) swept across a width. Forward becomes -z.
export function profile(shape, width, bevel, steps = 3) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: width, bevelSize: bevel, bevelThickness: bevel, bevelSegments: steps, curveSegments: 10,
  })
  return toCreasedNormals(g.translate(0, 0, -width / 2).rotateY(Math.PI / 2), 0.7)
}

// Facades are drawn in the shader, so one box draws the whole city.
// Each building is a glass curtain wall, a balcony slab block or a punched-window block.
// Warm wall colours (much more red than blue) are drawn as brick.
// lamps: whether some rooms have the lights on
export function buildingMaterial(lamps = true) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8 })
  const { ultra } = detail
  m.userData.rich = true
  m.onBeforeCompile = (shader) => {
    shader.uniforms.plaster = maps.plaster
    if (ultra) Object.assign(shader.uniforms, { probeFrom: probe.from, probeTo: probe.to, probeFade: probe.fade, probeAt: probe.at })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vP; varying vec3 vN; varying float vSeed; varying vec3 vS; varying float vBase; varying vec3 vRay;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vP = position * vS; vN = normal; vBase = instanceMatrix[3].y;
        // The line of sight, turned to match the building
        vec3 sight = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz - cameraPosition;
        vRay = vec3(dot(sight, instanceMatrix[0].xyz) / vS.x, dot(sight, instanceMatrix[1].xyz) / vS.y, dot(sight, instanceMatrix[2].xyz) / vS.z);
        vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.98, 78.23))) * 437.5);`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vP; varying vec3 vN; varying float vSeed; varying vec3 vS; varying float vBase;
        varying vec3 vRay;
        uniform sampler2D plaster;
        ${ultra ? probeCode : ''}
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float band(float f, float a, float b, float w) { return smoothstep(a - w, a + w, f) * (1.0 - smoothstep(b - w, b + w, f)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wall = step(abs(vN.y), 0.5);
        bool alongZ = abs(vN.x) > 0.5;
        float side = alongZ ? vP.z : vP.x;
        float span = alongZ ? vS.z : vS.x;
        float brick = step(diffuseColor.b * 1.9, diffuseColor.r);
        // Stucco and concrete grain
        vec4 skin = texture2D(plaster, (wall > 0.5 ? vec2(side, vP.y) : vP.xz) / 3.1 + vSeed);
        diffuseColor.rgb *= skin.a * 2.0;
        float curtain = step(vSeed, 0.42) * (1.0 - brick);
        float ribbon = step(0.42, vSeed) * step(vSeed, 0.72) * (1.0 - brick);
        float bay = span / max(floor(span / mix(1.5, 1.1, curtain)), 1.0);
        vec2 g = vec2((side + span * 0.5) / bay, vP.y / 1.15);
        vec2 f = fract(g); vec2 w = fwidth(g) * 0.75;
        vec4 edge = curtain > 0.5 ? vec4(0.05, 0.95, 0.07, 0.95) : ribbon > 0.5 ? vec4(-1.0, 2.0, 0.34, 0.98) : vec4(0.2, 0.8, 0.24, 0.82);
        float px = band(f.x, edge.x, edge.y, w.x);
        float py = band(f.y, edge.z, edge.w, w.y);
        float far = smoothstep(0.4, 1.0, max(w.x, w.y));
        float pane = mix(px * py, mix(0.36, 0.72, max(curtain, ribbon * 0.8)), far);
        pane *= wall * step(vP.y, vS.y - 0.5);
        // Shopfronts at street level
        float shop = wall * step(vBase, 0.1) * step(vP.y, 2.3);
        pane = mix(pane, band(f.x, 0.06, 0.94, w.x) * band(vP.y, 0.25, 1.9, 0.04), shop);
        float roll = hash(floor(g) + vSeed * 91.0 + vN.xz * 7.0);
        vec3 tint = mix(vec3(0.07, 0.24, 0.43), vec3(0.18, 0.46, 0.68), roll * 0.7 + vSeed * 0.3);
        tint = mix(tint, vec3(0.72, 0.86, 0.94), step(0.93, roll) * (1.0 - far));
        // Brick courses, stone sills and lintels
        vec2 course = vec2(side / 0.44, vP.y / 0.17);
        course.x += 0.5 * mod(floor(course.y), 2.0);
        vec2 cw = fwidth(course);
        float close = 1.0 - smoothstep(0.25, 0.8, max(cw.x * 0.5, cw.y));
        float mortar = 1.0 - band(fract(course.x), 0.05, 0.95, cw.x * 0.6) * band(fract(course.y), 0.1, 0.9, cw.y * 0.6);
        vec3 clay = diffuseColor.rgb * mix(1.0, 0.78 + 0.44 * hash(floor(course)), close);
        clay = mix(clay, vec3(0.62, 0.56, 0.5), mortar * close * 0.55);
        float stone = band(f.x, 0.13, 0.87, w.x) * (band(f.y, 0.13, 0.24, w.y) + band(f.y, 0.82, 0.92, w.y)) * (1.0 - far) * (1.0 - shop);
        clay = mix(clay, vec3(0.78, 0.74, 0.68), clamp(stone, 0.0, 1.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, clay, brick * wall);
        ${ultra ? `
        // Fine grain up close, and rain marks running down from each sill
        float near = 1.0 - smoothstep(14.0, 50.0, length(vViewPosition));
        vec4 pores = texture2D(plaster, vec2(side, vP.y) / 0.83 + 0.3);
        diffuseColor.rgb *= 1.0 + (pores.a - 0.47) * 0.7 * near * wall;
        float drip = smoothstep(0.45, 0.75, texture2D(plaster, vec2(side / 1.1, vP.y / 19.0) + vSeed).a) * smoothstep(edge.z, 0.0, f.y);
        diffuseColor.rgb *= 1.0 - 0.3 * drip * wall * (1.0 - far);
        // A room behind every window: follow the line of sight in until it meets a wall, the floor or the ceiling.
        float tall = mix(1.15, 2.3, shop);
        vec3 room = vec3(bay, tall, mix(1.7, 3.2, shop));
        vec3 enter = vec3(f.x * bay, mix(f.y * 1.15, vP.y, shop), 0.0);
        vec3 going = vec3(alongZ ? vRay.z : vRay.x, vRay.y, max(-(alongZ ? vRay.x * vN.x : vRay.z * vN.z), 1e-3));
        going.xy += (1.0 - step(1e-4, abs(going.xy))) * 1e-4;
        vec3 hits = (step(0.0, going) * room - enter) / going;
        float reach = min(hits.x, min(hits.y, hits.z));
        vec3 spot = (enter + going * reach) / room;
        float taste = fract(roll * 31.7);
        vec3 decor = mix(vec3(0.62, 0.55, 0.46), mix(vec3(0.42, 0.55, 0.66), vec3(0.75, 0.72, 0.66), step(0.5, taste)), step(0.3, taste));
        // Shelves or desks on the back wall
        if (reach == hits.z) decor *= 0.75 + 0.35 * step(0.45, hash(floor(spot.xy * vec2(5.0, 4.0)) + floor(g))) * step(spot.y, 0.7);
        if (reach == hits.y) decor = going.y > 0.0 ? vec3(0.8) + 1.6 * band(spot.x, 0.35, 0.65, 0.03) * band(spot.z, 0.2, 0.8, 0.03) * step(0.45, roll) : vec3(0.34, 0.26, 0.2);
        decor *= mix(1.0, 0.32, clamp(spot.z, 0.0, 1.0)) * 0.5;
        // Some blinds are down, each to its own height.
        float blind = step(0.62, taste) * step(mix(0.35, 0.85, fract(roll * 7.3)), f.y) * (1.0 - shop);
        decor = mix(decor, vec3(0.74, 0.72, 0.68) * (0.75 + 0.25 * step(0.4, fract(f.y * 14.0))), blind);
        tint = mix(tint * 0.75, decor * vec3(0.72, 0.9, 1.0), 0.72 * (1.0 - far));` : ''}
        // Shade under each window head reads as depth
        float head = smoothstep(edge.w - 0.22, edge.w, f.y) * (1.0 - far) * (1.0 - shop);
        diffuseColor.rgb = mix(diffuseColor.rgb, tint * (1.0 - head * 0.6), pane);
        float lamp = ${lamps ? 'pane' : '0.0'} * step(0.972, roll) * (1.0 - far) * (1.0 - shop);
        // Contact shading at the base
        diffuseColor.rgb *= mix(1.0, mix(0.62, 1.0, smoothstep(0.0, 4.5, vP.y + vBase)), wall);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(skin.b, 0.92 - 0.12 * mortar, brick * wall), 0.05 + roll * 0.08, pane);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (wall > 0.5) {
          vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          // Along the wall, the way side grows
          vec3 along = normalize(cross(up, normal)) * (alongZ ? -sign(vN.x) : sign(vN.z));
          vec2 lean = (skin.rg - 0.5) * 0.7 * (1.0 - pane);
          // Rounded brick edges
          vec2 b = fract(course);
          lean += brick * close * (1.0 - pane) * 0.55 * vec2(smoothstep(0.86, 1.0, b.x) - smoothstep(0.14, 0.0, b.x), smoothstep(0.74, 1.0, b.y) - smoothstep(0.26, 0.0, b.y));
          // Window reveals: the frame turns in toward the glass
          vec2 rim = vec2(band(f.x, edge.x - 0.05, edge.x, w.x) - band(f.x, edge.y, edge.y + 0.05, w.x), band(f.y, edge.z - 0.06, edge.z, w.y) - band(f.y, edge.w, edge.w + 0.05, w.y));
          lean += rim * 0.8 * (1.0 - far) * (1.0 - shop) * (1.0 - pane);
          // No two panes sit perfectly flat, so each reflects a slightly different piece of sky.
          lean += (vec2(roll, fract(roll * 57.0)) - 0.5) * 0.05 * pane * (1.0 - far);
          normal = normalize(normal + along * lean.x + up * lean.y);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.72, 0.38) * lamp * 1.9;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, ${ultra ? '0.0' : '0.62'}, pane);`)
    if (ultra) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
        {
          // Glass reflects the street and sky around it, more so at a glancing angle.
          vec3 toEye = normalize(vViewPosition);
          float graze = pow(1.0 - saturate(dot(toEye, normal)), 5.0);
          float shine = mix(mix(0.3, 0.5, curtain), 0.96, graze) * pane;
          // Towers have a blue coating, which colours what they mirror.
          vec3 coat = mix(vec3(0.8, 0.92, 1.0), mix(vec3(0.3, 0.56, 0.88), vec3(0.42, 0.72, 0.95), vSeed), 1.0 - brick * wall) * mix(1.0, 0.82 + 0.36 * roll, 1.0 - far);
          outgoingLight = mix(outgoingLight, cityAt(normal, toEye, 0.3 + far * 1.5) * mix(coat, vec3(1.0), graze), shine * probeOn());
        }
        #include <opaque_fragment>`)
    }
  }
  m.customProgramCacheKey = () => `facade ${lamps} ${ultra}`
  return m
}

// Soft mottled grey used to break up large flat surfaces
export function grain(low, repeat, size = 256) {
  const rand = random(11)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const x = canvas.getContext('2d')
  x.fillStyle = '#fff'
  x.fillRect(0, 0, size, size)
  for (let i = 0; i < 900; i++) {
    const r = 2 + rand() * 16
    const px = rand() * size
    const py = rand() * size
    x.fillStyle = `rgb(${low} / ${0.02 + rand() * 0.035})`
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      x.beginPath()
      x.arc(px + ox, py + oy, r, 0, 7)
      x.fill()
    }
  }
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(...repeat)
  t.anisotropy = 8
  return t
}

// Leafy lumps, dark underneath and light on top, with loose leaves standing off the surface.
// lumps: [x, y, z, radius]. shade: the heights where the light starts and ends.
export function crown(seed, lumps, detail, leaves, shade) {
  const rand = random(seed)
  const parts = lumps.map(([x, y, z, r]) => {
    const b = mergeVertices(new THREE.IcosahedronGeometry(r, detail).deleteAttribute('uv').deleteAttribute('normal'))
    const p = b.attributes.position
    for (let i = 0; i < p.count; i++) {
      const k = 1 + (rand() - 0.5) * 0.2
      p.setXYZ(i, p.getX(i) * k + x, p.getY(i) * k * 0.94 + y, p.getZ(i) * k + z)
    }
    b.computeVertexNormals()
    return b
  })
  if (leaves) parts.push(looseLeaves(rand, lumps, leaves))
  const g = mergeGeometries(parts)
  const p = g.attributes.position
  const colors = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const v = 0.5 + 0.55 * THREE.MathUtils.smoothstep(p.getY(i), ...shade) + (rand() - 0.5) * 0.1
    colors.fill(v, i * 3, i * 3 + 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return g
}

// Kite-shaped leaves with the normal of the lump below them, so they blend into its shading.
function looseLeaves(rand, lumps, perLump) {
  const pos = []
  const nor = []
  const index = []
  const n = new THREE.Vector3()
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()
  const q = new THREE.Vector3()
  for (const [x, y, z, r] of lumps) {
    for (let i = 0; i < perLump; i++) {
      n.set(rand() - 0.5, rand() - 0.35, rand() - 0.5).normalize()
      c.copy(n).multiplyScalar(r * 0.97).add(q.set(x, y, z))
      // Leaves inside another lump would never show.
      if (lumps.some(([lx, ly, lz, lr]) => c.distanceTo(q.set(lx, ly, lz)) < lr * 0.9)) continue
      a.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(n).normalize()
      b.crossVectors(n, a).addScaledVector(n, 0.7).normalize()
      const l = 0.2 + rand() * 0.14
      const k = pos.length / 3
      for (const [s, t] of [[0, 0], [0.42, 0.5], [0, 1], [-0.42, 0.5]]) {
        pos.push(...q.copy(c).addScaledVector(a, s * l).addScaledVector(b, t * l).toArray())
        nor.push(...n.toArray())
      }
      index.push(k, k + 1, k + 2, k, k + 2, k + 3, k, k + 2, k + 1, k, k + 3, k + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(index)
  return g
}

export function treeCrown(seed, far, leaves = 0, detail = far ? 1 : 2) {
  const lumps = [[0, 2.5, 0, 1.15], [0.75, 2.2, 0.2, 0.8], [-0.65, 2.3, 0.4, 0.8], [0.1, 2.2, -0.75, 0.82], [0.1, 3.4, 0.05, 0.85], [-0.35, 3, -0.4, 0.7]].slice(0, far ? 2 : 6)
  return crown(seed, lumps, detail, leaves, [1.3, 4])
}

export function textPlane(text, { w, h, bg, fg = '#ffffff', size = 0.56, radius = 0, res = 1024, font = '700 #px "Space Grotesk Variable"', edge }) {
  const canvas = document.createElement('canvas')
  canvas.width = res
  canvas.height = Math.round((res * h) / w)
  const x = canvas.getContext('2d')
  if (bg) {
    x.fillStyle = bg
    x.beginPath()
    x.roundRect(0, 0, canvas.width, canvas.height, radius * canvas.height)
    x.fill()
  }
  if (edge) {
    x.strokeStyle = edge
    x.lineWidth = canvas.height * 0.06
    x.beginPath()
    x.roundRect(x.lineWidth, x.lineWidth, canvas.width - 2 * x.lineWidth, canvas.height - 2 * x.lineWidth, radius * canvas.height * 0.7)
    x.stroke()
  }
  x.fillStyle = fg
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  const lines = text.split('\n')
  let px = canvas.height * size
  const setFont = () => { x.font = `${font.replace('#', px)}, sans-serif` }
  setFont()
  const over = Math.max(...lines.map((l) => x.measureText(l).width)) / (canvas.width * 0.9)
  if (over > 1) {
    px /= over
    setFont()
  }
  lines.forEach((l, i) => x.fillText(l, canvas.width / 2, canvas.height * (0.02 + 0.5 + ((i + 0.5) / lines.length - 0.5) * 0.88)))
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }),
  )
}
