import * as THREE from 'three'
import { assemble, box, cyl, glass, matte, random, soft } from './kit.js'
import { LENGTH, SPACING, elevation, heading } from './path.js'
import { bySchool } from './route.js'

// The small things that make the city look lived in. Rules place them and each kind is one instanced mesh.
// People and birds move entirely on the GPU: every instance holds a few numbers and the shader does the rest.
const clock = { value: 0 }
export const live = (t) => { clock.value = t }
// Distance along the line that the walkers stay around
const centre = { value: 0 }
export const follow = (d) => { centre.value = d }
const WINDOW = 270

// Bright enough to glow. See the threshold in finish.js.
export const lit = (color, power = 2.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) })

const attribute = (list, size) => new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), size)

// Adds code to the vertex stage of a material and to the depth pass that casts its shadow.
function moved(mesh, head, body) {
  const patch = (shader) => {
    Object.assign(shader.uniforms, { clock, centre })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float clock, centre;\n${head}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${body}`)
  }
  mesh.material.onBeforeCompile = patch
  mesh.material.customProgramCacheKey = () => head + body
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial()
  mesh.customDepthMaterial.onBeforeCompile = patch
  mesh.customDepthMaterial.customProgramCacheKey = () => head + body
  mesh.frustumCulled = false
  return mesh
}

function personGeometry() {
  // [geometry, part, swing, position]. part: 0 skin, 1 top, 2 trousers, 3 hair, 4 bag. swing: which way the limb goes first.
  const parts = [
    [new THREE.CapsuleGeometry(0.17, 0.34, 2, 8).scale(1.12, 1, 0.8), 1, 0, [0, 1.16, 0]],
    [new THREE.SphereGeometry(0.125, 9, 6), 0, 0, [0, 1.62, 0]],
    [new THREE.SphereGeometry(0.14, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.55), 3, 0, [0, 1.645, 0.018]],
    [cyl(0.05, 0.05, 0.1, 5), 0, 0, [0, 1.48, 0]],
    [new THREE.CapsuleGeometry(0.12, 0.26, 1, 6), 4, 0, [0, 1.2, 0.17]],
    ...[-1, 1].flatMap((k) => [
      [new THREE.CapsuleGeometry(0.075, 0.62, 1, 6), 2, k, [k * 0.09, 0.46, 0]],
      [box(0.11, 0.08, 0.24), 3, k, [k * 0.09, 0.04, -0.05]],
      [new THREE.CapsuleGeometry(0.05, 0.42, 1, 5), 1, -k * 0.7, [k * 0.235, 1.13, 0]],
      [new THREE.SphereGeometry(0.052, 5, 3), 0, -k * 0.7, [k * 0.235, 0.85, 0]],
    ]),
  ]
  const g = assemble(parts.map(([shape, , , p]) => [shape, '#fff', p]))
  const limb = parts.flatMap(([shape, part, swing]) => Array(shape.index ? shape.index.count : shape.attributes.position.count).fill([part, swing]).flat())
  g.setAttribute('limb', new THREE.Float32BufferAttribute(limb, 2))
  return g
}

const tops = ['#ff6a55', '#2f8fe0', '#0f4a80', '#ffb81f', '#ffffff', '#7fd0ff', '#4b9650', '#c94f7c', '#6d5bd0', '#38424f', '#e8dcc6']
const bottoms = ['#22344d', '#2d3546', '#5b6b80', '#b59c78', '#39465a', '#16222e']
const skins = ['#f1c9a5', '#d9a47a', '#a8704e', '#7d4e34', '#553322', '#e3b48c']
const hairs = ['#1b1512', '#2c1d15', '#5a3a22', '#1b1512', '#8a5a2e', '#0f4a80']

export function buildLife({ V, add, scatter, paint, buildings, crossing, lite }) {
  const rand = random(9051)
  const range = (a, b) => a + rand() * (b - a)
  const pick = (list) => list[Math.floor(rand() * list.length)]

  people()
  birds()
  rooftops()
  sidewalks()

  function people() {
    const c = new THREE.Color()
    let group
    const person = (spot, trip) => group.push({ spot, trip, look: [skins, tops, bottoms, hairs].map((list) => c.set(pick(list)).toArray()) })
    // Each sidewalk goes one way at one speed, so nobody walks through anybody.
    // The west side ends before the bus bay, where the camera itself walks.
    // Only the stretch around the train is populated: whoever leaves one end of it returns at the other, out of sight.
    group = []
    for (const [u, v, end] of [[-12.42, 1.35, 796], [12.44, -1.25, LENGTH + 20]]) {
      const n = Math.round(WINDOW / (lite ? 18 : 8))
      for (let i = 0; i < n; i++) {
        const d = ((i + rand() * 0.75) / n) * WINDOW
        person([0, 0, 0, 0], [d, u, v, end])
        // Some walk in pairs.
        if (rand() < 0.3) person([0, 0, 0, 0], [d + 0.75, u, v, end])
      }
    }
    crowd(group)
    const stand = (p, facing) => person([p.x, p.y, p.z, facing], [rand() * 90, 0, 0, 0])
    // Waiting on the platforms
    for (let i = 0; i <= 18; i++) {
      const d = i * SPACING
      group = []
      for (let k = 0; k < (lite ? 2 : 5); k++) stand(V(d + range(-1, 1) + (k - 2) * 2.3, range(2.5, 3.1), elevation(d) + 0.5), heading(d) + Math.PI / 2 + range(-0.5, 0.5))
      crowd(group, V(d, 2.8, elevation(d) + 1.4), 9)
    }
    // Students arriving at The Woodlands, chatting in twos and threes
    group = []
    for (const [x, z] of [[-5.2, 12.5], [4.6, 11.5], [-4.5, 18.5], [5.6, 17.8], [0.4, 14.6], [-10.5, 24.5], [10.5, 24.5]]) {
      const n = 2 + Math.floor(rand() * 2)
      const turn = rand() * 6
      for (let k = 0; k < n; k++) {
        const a = turn + (k / n) * Math.PI * 2
        stand(bySchool(x + Math.cos(a) * 0.6, 0.08, z + Math.sin(a) * 0.6), Math.PI / 2 - a + heading(690) + Math.PI / 2)
      }
    }
    crowd(group, bySchool(0, 1, 18), 16)
  }

  // One mesh for a group of people. Walkers have no fixed place, so only standing groups get a centre to cull by.
  function crowd(group, middle, radius) {
    const spots = group.map((g) => g.spot)
    const geometry = personGeometry()
    geometry.setAttribute('spot', attribute(spots, 4))
    geometry.setAttribute('trip', attribute(group.map((g) => g.trip), 4))
    ;['skin', 'top', 'legs', 'hair'].forEach((name, i) => geometry.setAttribute(name, attribute(group.map((g) => g.look[i]), 3)))
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), spots.length)
    const one = new THREE.Matrix4()
    spots.forEach((_, i) => mesh.setMatrixAt(i, one))
    if (middle) mesh.boundingSphere = new THREE.Sphere(middle, radius)
    add(moved(mesh, `
      attribute vec2 limb; attribute vec4 spot, trip; attribute vec3 skin, top, legs, hair;
      vec3 turned(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }
      // Same line as path.js
      float along() { return centre + mod(trip.x + trip.z * clock - centre, ${WINDOW.toFixed(1)}) - ${(WINDOW / 2).toFixed(1)}; }
      float facing() {
        if (trip.w == 0.0) return spot.w + sin(clock * 0.4 + trip.x) * 0.25;
        return -atan(9.0 * 0.0137 * cos(along() * 0.0137)) + (trip.z < 0.0 ? PI : 0.0);
      }`, `
      float pace = trip.w == 0.0 ? 0.0 : 1.0;
      float beat = clock * 5.2 + trip.x * 9.0;
      float hinge = limb.x == 1.0 || limb.x == 0.0 ? 1.36 : 0.86;
      float angle = limb.y * (pace * 0.55 * sin(beat) + (1.0 - pace) * 0.05 * sin(clock + trip.x));
      transformed.yz = vec2(hinge, 0.0) + mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * (transformed.yz - vec2(hinge, 0.0));
      transformed.y += pace * 0.03 * abs(cos(beat));
      transformed = turned(transformed * (0.92 + 0.14 * fract(trip.x * 7.7)), facing());
      if (pace > 0.0) {
        float d = along(), a = -atan(9.0 * 0.0137 * cos(d * 0.0137));
        // Shrink away at both ends of the walk instead of popping
        transformed *= smoothstep(2.0, 4.0, d) * smoothstep(0.0, 2.0, trip.w - d) * smoothstep(0.0, 8.0, ${(WINDOW / 2).toFixed(1)} - abs(d - centre));
        transformed += vec3(9.0 * sin(d * 0.0137) + trip.y * cos(a), 0.05, -d - trip.y * sin(a));
      } else transformed += spot.xyz;`), { cast: !lite, reach: middle && 170 })
    mesh.frustumCulled = Boolean(middle)
    const base = mesh.material.onBeforeCompile
    mesh.material.onBeforeCompile = (shader) => {
      base(shader)
      shader.vertexShader = shader.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = turned(objectNormal, facing());')
        .replace('#include <color_vertex>', `#include <color_vertex>
          vColor.rgb = limb.x < 0.5 ? skin : limb.x < 1.5 ? top : limb.x < 2.5 ? legs : limb.x < 3.5 ? hair : top.zxy * 0.6;`)
    }
  }

  // Gulls circling over the harbour, and a few over the city
  function birds() {
    const wing = (k) => [0, 0, -0.16, k * 0.62, 0, 0.02, 0, 0, 0.16, k * 0.62, 0, 0.02, k * 1.2, 0, 0.2, 0, 0, 0.16]
    const geometry = new THREE.BufferGeometry()
    const pos = [...wing(1), ...wing(-1), 0, 0, -0.42, 0.07, 0, 0.1, -0.07, 0, 0.1, 0.07, 0, 0.1, 0, 0, 0.42, -0.07, 0, 0.1]
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    const rings = []
    const flock = (d, u, y, n) => {
      const p = V(d, u, y)
      for (let i = 0; i < n; i++) rings.push([p.x + range(-9, 9), y + range(-3, 3), p.z + range(-9, 9), range(9, 24)])
    }
    flock(-48, -20, 13, 16)
    flock(-70, 30, 17, 12)
    flock(5 * SPACING + 30, -40, 24, 9)
    flock(9 * SPACING + 20, -20, 34, 14)
    flock(690, -110, 19, 10)
    geometry.setAttribute('ring', attribute(rings, 4))
    const mesh = new THREE.InstancedMesh(geometry, matte('#ffffff', { side: THREE.DoubleSide }), rings.length)
    const one = new THREE.Matrix4()
    rings.forEach((_, i) => mesh.setMatrixAt(i, one))
    add(moved(mesh, 'attribute vec4 ring;', `
      float id = float(gl_InstanceID);
      float turn = clock * (5.5 / ring.w) + id * 2.4;
      // Flap for a while, then glide
      float flap = sin(clock * 9.0 + id * 1.7) * smoothstep(-0.2, 0.5, sin(clock * 0.6 + id));
      transformed.y += abs(position.x) * (0.18 + 0.55 * flap);
      transformed.y += position.x * 0.3;
      float c = cos(turn), s = sin(turn);
      transformed = vec3(transformed.x * c + transformed.z * s, transformed.y, transformed.z * c - transformed.x * s);
      transformed += ring.xyz + vec3(-c * ring.w, sin(clock * 0.5 + id) * 0.8, s * ring.w);`), { cast: false, receive: false })
  }

  // Machinery, solar panels, tanks and warning lights on every flat roof
  function rooftops() {
    const units = []
    const vents = []
    const panels = []
    const tanks = []
    const beacons = []
    const cell = (v) => Math.floor(v / 24)
    const near = new Map()
    for (const b of buildings) {
      const key = `${cell(b.p.x)} ${cell(b.p.z)}`
      if (!near.has(key)) near.set(key, [])
      near.get(key).push(b)
    }
    // Is this spot under a taller part of the building?
    const covered = (p) => {
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        for (const b of near.get(`${cell(p.x) + i} ${cell(p.z) + j}`) ?? []) {
          if (b.p.y + b.s[1] > p.y + 0.4 && Math.abs(b.p.x - p.x) < b.s[0] / 2 + 0.9 && Math.abs(b.p.z - p.z) < b.s[2] / 2 + 0.9) return true
        }
      }
      return false
    }
    const Y = new THREE.Vector3(0, 1, 0)
    for (const { p, s, r } of buildings) {
      const [w, h, l] = s
      const top = p.y + h
      // Houses have pitched roofs.
      if (h < 5 || w < 4) continue
      const on = (x, z) => new THREE.Vector3(x * w, h, z * l).applyAxisAngle(Y, r).add(p)
      for (const x of [-0.3, 0.3]) for (const z of [-0.34, 0, 0.34]) {
        const roll = rand()
        const at = on(x + range(-0.04, 0.04), z + range(-0.03, 0.03))
        if (roll > (lite ? 0.35 : 0.72) || covered(at)) continue
        if (roll < 0.26) units.push({ p: at, r: r + (rand() < 0.5 ? 0 : Math.PI / 2) })
        else if (roll < 0.42) vents.push({ p: at, r: rand() * 6 })
        else if (roll < 0.64) panels.push({ p: at, r })
        else if (top < 26) tanks.push({ p: at, r, s: Array(3).fill(range(0.75, 1.05)) })
      }
      if (top > 40) for (const [x, z] of [[-0.47, -0.47], [0.47, 0.47]]) {
        const at = on(x, z)
        if (!covered(at)) beacons.push({ p: at, r })
      }
    }
    const small = { cast: false, reach: 170, mirrored: false }
    scatter(assemble([
      [box(1.3, 0.75, 0.95), '#d5dee6', [0, 0.45, 0]],
      [cyl(0.34, 0.34, 0.05, 10), '#3b4a59', [0.24, 0.84, 0]],
      [cyl(0.09, 0.09, 0.08, 8), '#d5dee6', [0.24, 0.86, 0]],
      ...[0, 1, 2, 3].map((i) => [box(0.02, 0.05, 0.8), '#8796a5', [-0.6 + i * 0.14, 0.82, 0]]),
      [box(1.2, 0.1, 0.8), '#6b7a89', [0, 0.05, 0]],
    ]), paint, units, small)
    scatter(assemble([
      [cyl(0.1, 0.1, 0.9, 8), '#b7c4d0', [0, 0.45, 0]], [new THREE.SphereGeometry(0.2, 7, 4), '#dfe7ef', [0, 0.95, 0]],
      [cyl(0.07, 0.07, 0.6, 8), '#8796a5', [0.5, 0.3, 0.2]], [cyl(0.13, 0.13, 0.06, 8), '#8796a5', [0.5, 0.62, 0.2]],
    ]), paint, vents, small)
    const tilt = [0, 0, 0.42]
    scatter(assemble([-0.95, 0, 0.95].map((z) => [box(1.3, 0.05, 0.88), '#ffffff', [0, 0.42, z], tilt])), glass('#123c78', { roughness: 0.12 }), panels, small)
    scatter(assemble([
      [cyl(0.85, 0.85, 1.5, 14), '#a8764a', [0, 1.75, 0]], [new THREE.ConeGeometry(0.98, 0.6, 14), '#5f7487', [0, 2.8, 0]],
      ...[1.25, 1.75, 2.25].map((y) => [cyl(0.87, 0.87, 0.05, 14), '#4a5866', [0, y, 0]]),
      ...[-0.5, 0.5].flatMap((x) => [-0.5, 0.5].map((z) => [box(0.09, 1, 0.09), '#4a5866', [x, 0.5, z]])),
    ]), paint, tanks, { reach: 220 })
    const blink = lit('#ff3b30', 3.2)
    blink.onBeforeCompile = (shader) => {
      shader.uniforms.clock = clock
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float clock; varying float vBlink;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlink = 0.25 + 0.75 * smoothstep(0.1, 0.7, sin(clock * 2.2 + instanceMatrix[3].x));')
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBlink;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vBlink;')
    }
    scatter(new THREE.SphereGeometry(0.3, 7, 5).translate(0, 0.35, 0), blink, beacons, { cast: false, receive: false })
  }

  // Benches, bins, bike racks, hydrants and planters between the street trees
  function sidewalks() {
    const kinds = {
      bench: [], bin: [], rack: [], hydrant: [], planter: [],
    }
    const names = Object.keys(kinds)
    let last = ''
    for (let d = 27.75; d < LENGTH; d += lite ? 15 : 7.5) {
      for (const side of [-1, 1]) {
        // Café tables and the bus bay already use the west side here.
        const busy = side < 0 && ((d > 5 * SPACING - 16 && d < 5 * SPACING + 12) || (d > 796 && d < 860))
        if (busy || crossing(d, 1.4) || rand() < 0.25) continue
        const name = pick(names.filter((n) => n !== last))
        last = name
        kinds[name].push({ p: V(d, side * 13.45, 0.02), r: heading(d) + (side > 0 ? Math.PI : 0) })
      }
    }
    const small = { reach: 120, mirrored: false }
    const steel = '#55728f'
    scatter(assemble([
      ...[-0.16, 0, 0.16].map((x) => [box(0.13, 0.05, 1.9), '#c08f5f', [x, 0.48, 0]]),
      ...[0.66, 0.84].map((y) => [box(0.05, 0.13, 1.9), '#c08f5f', [-0.26, y, 0]]),
      ...[-0.75, 0.75].flatMap((z) => [[box(0.42, 0.46, 0.06), steel, [0, 0.23, z]], [box(0.05, 0.5, 0.06), steel, [-0.22, 0.68, z]]]),
    ]), paint, kinds.bench, small)
    scatter(assemble([
      [cyl(0.26, 0.22, 0.85, 14), '#0f4a80', [0, 0.43, 0]], [cyl(0.29, 0.29, 0.07, 14), '#7fd0ff', [0, 0.88, 0]],
      [cyl(0.26, 0.22, 0.85, 14), '#2f8fe0', [0, 0.43, 0.62]], [cyl(0.29, 0.29, 0.07, 14), '#ffffff', [0, 0.88, 0.62]],
    ]), paint, kinds.bin, small)
    const ring = (y, z) => new THREE.TorusGeometry(0.31, 0.025, 6, 18).rotateY(Math.PI / 2).translate(0, y, z)
    const bike = (x, c) => [
      ...[-0.5, 0.5].map((z) => [ring(0.34, z), '#1a2536', [x, 0, 0]]),
      [cyl(0.022, 0.022, 0.62, 6), c, [x, 0.62, -0.05], [Math.PI / 2, 0, 0]],
      [cyl(0.022, 0.022, 0.6, 6), c, [x, 0.48, -0.2], [0.75, 0, 0]],
      [cyl(0.022, 0.022, 0.56, 6), c, [x, 0.52, 0.22], [-0.45, 0, 0]],
      [cyl(0.022, 0.022, 0.6, 6), c, [x, 0.6, -0.42], [0.25, 0, 0]],
      [box(0.09, 0.05, 0.24), '#1a2536', [x, 0.82, 0.32]],
      [box(0.46, 0.035, 0.035), '#1a2536', [x, 0.9, -0.36]],
    ]
    scatter(assemble([
      ...bike(-0.3, '#ff6a55'), ...bike(0.32, '#38a5ee'),
      ...[-0.1, 0.52].map((x) => [new THREE.TorusGeometry(0.32, 0.03, 6, 14, Math.PI).rotateY(Math.PI / 2), steel, [x - 0.02, 0.45, 0]]),
    ]), paint, kinds.rack, small)
    scatter(assemble([
      [cyl(0.13, 0.15, 0.6, 12), '#ff6a55', [0, 0.3, 0]], [new THREE.SphereGeometry(0.14, 12, 8), '#ffffff', [0, 0.6, 0]],
      [cyl(0.06, 0.06, 0.42, 10), '#ffffff', [0, 0.42, 0], [Math.PI / 2, 0, 0]], [cyl(0.19, 0.19, 0.05, 12), '#ffffff', [0, 0.05, 0]],
    ]), paint, kinds.hydrant, small)
    const bloom = random(5)
    scatter(assemble([
      [soft(0.7, 0.5, 1.7, 0.08), '#dfe7ee', [0, 0.25, 0]], [box(0.56, 0.05, 1.56), '#5b3f30', [0, 0.49, 0]],
      ...Array.from({ length: 22 }, () => [new THREE.IcosahedronGeometry(0.09 + bloom() * 0.08, 0), ['#5fa84f', '#4b9650', '#5fa84f', '#ff8a78', '#ffd45e', '#ffa9b4', '#ffffff'][Math.floor(bloom() * 7)],
        [(bloom() - 0.5) * 0.5, 0.55 + bloom() * 0.2, (bloom() - 0.5) * 1.45]]),
    ]), paint, kinds.planter, small)
  }
}
