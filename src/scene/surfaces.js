import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Physically based surface textures, drawn on the GPU at start-up so nothing has to be downloaded.
// Each one tiles and packs: red and green = slope, blue = roughness, alpha = shade (0.5 leaves the colour alone).
// The last three are only drawn in Ultra.
const KINDS = ['asphalt', 'concrete', 'turf', 'plaster', 'puddles', 'enamel', 'bark', 'waves']
export const maps = Object.fromEntries(KINDS.map((k) => [k, { value: null }]))

// Whether to build the detailed version of everything. ride.js sets it before the world is made.
export const detail = { ultra: false }

// The city as seen from the train, for glass to reflect. probe.js fills it in.
export const probe = {
  from: { value: null },
  to: { value: null },
  fade: { value: 0 },
  at: { value: new THREE.Vector3() },
}
export const probeCode = `
  uniform samplerCube probeFrom, probeTo; uniform float probeFade; uniform vec3 probeAt;
  float probeOn() { return step(2.0, float(textureSize(probeTo, 0).x)); }
  // normal and toEye in view space. blur: which smaller copy to read.
  vec3 cityAt(vec3 normal, vec3 toEye, float blur) {
    vec3 ray = inverseTransformDirection(reflect(-toEye, normal), viewMatrix);
    // Aim from the picture's centre at what the ray would hit about 45 metres out.
    vec3 here = cameraPosition - (vec4(vViewPosition, 0.0) * viewMatrix).xyz;
    ray = normalize(here - probeAt + ray * 45.0 + ray * distance(here, probeAt));
    return mix(textureLod(probeFrom, ray, blur).rgb, textureLod(probeTo, ray, blur).rgb, probeFade);
  }`

// Shared with every wet surface and the lake. mirror.js fills these in.
export const mirror = {
  map: { value: null },
  matrix: { value: new THREE.Matrix4() },
  road: { value: 0 },
  lake: { value: 0 },
}

const painter = `
  varying vec2 vUv;
  float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  vec2 h22(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  float vn(vec2 p, float per) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(mod(i, per)), h21(mod(i + vec2(1, 0), per)), f.x),
               mix(h21(mod(i + vec2(0, 1), per)), h21(mod(i + vec2(1, 1), per)), f.x), f.y);
  }
  float fbm(vec2 uv, float per, int n) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < n; i++) { s += a * vn(uv * per, per); per *= 2.0; a *= 0.5; }
    return s;
  }
  vec2 cells(vec2 uv, float per) {
    vec2 p = uv * per, i = floor(p), f = fract(p), r = vec2(8.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y);
      float d = length(g + h22(mod(i + g, per)) - f);
      if (d < r.x) r = vec2(d, r.x); else r.y = min(r.y, d);
    }
    return r;
  }
  float vn2(vec2 p, vec2 per) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(mod(i, per)), h21(mod(i + vec2(1, 0), per)), f.x),
               mix(h21(mod(i + vec2(0, 1), per)), h21(mod(i + vec2(1, 1), per)), f.x), f.y);
  }
  // Distance to the nearest point, and a random number that belongs to it
  vec2 grit(vec2 uv, float per) {
    vec2 p = uv * per, i = floor(p), f = fract(p); vec2 r = vec2(8.0, 0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y), c = mod(i + g, per);
      float d = length(g + h22(c) - f);
      if (d < r.x) r = vec2(d, h21(c + 3.7));
    }
    return r;
  }
  // Returns height, roughness and shade.
  #if ULTRA && KIND == 0
    vec3 surface(vec2 uv) {
      vec2 big = grit(uv, 90.0), small = grit(uv + 0.37, 210.0);
      float stone = (1.0 - smoothstep(0.2, 0.62, big.x)) * step(0.35, big.y);
      float sand = 1.0 - smoothstep(0.1, 0.7, small.x);
      float worn = fbm(uv, 5.0, 6);
      vec2 c = cells(uv + 0.05 * vec2(fbm(uv, 7.0, 5), fbm(uv + 0.31, 7.0, 5)), 3.0);
      float line = c.y - c.x, some = smoothstep(0.42, 0.56, vn(uv * 4.0, 4.0));
      float crack = (1.0 - smoothstep(0.002, 0.014, line)) * some;
      // Tar poured over some of the older cracks
      float tar = (1.0 - smoothstep(0.03, 0.042, line + 0.012 * vn(uv * 60.0, 60.0))) * smoothstep(0.62, 0.7, vn(uv * 3.0 + 1.0, 3.0));
      float shade = 0.28 + 0.24 * worn + stone * (big.y - 0.55) * 0.42 + sand * (small.y - 0.4) * 0.16 - 0.2 * crack;
      return vec3((stone * 0.4 + sand * 0.18) * (1.0 - tar) - crack * 1.4 + tar * 0.3, mix(0.76 + 0.18 * worn, 0.38, tar), mix(shade, 0.2, tar));
    }
  #elif ULTRA && KIND == 1
    vec3 surface(vec2 uv) {
      vec2 g = uv * 2.0, e = abs(fract(g) - 0.5);
      float edge = max(e.x, e.y) + 0.004 * vn(uv * 90.0, 90.0);
      float joint = smoothstep(0.484, 0.49, edge), lip = smoothstep(0.468, 0.484, edge);
      float slab = h21(mod(floor(g), 2.0));
      float fine = fbm(uv, 64.0, 4), stain = fbm(uv + 0.17, 5.0, 7);
      vec2 pit = grit(uv, 120.0), chip = grit(uv + 0.21, 46.0);
      float hole = (1.0 - smoothstep(0.08, 0.26, pit.x)) * step(0.72, pit.y);
      float fleck = (1.0 - smoothstep(0.1, 0.32, chip.x)) * step(0.6, chip.y);
      vec2 c = cells(uv + 0.06 * vec2(fbm(uv, 6.0, 5), fbm(uv + 0.4, 6.0, 5)), 2.0);
      float hair = (1.0 - smoothstep(0.001, 0.007, c.y - c.x)) * smoothstep(0.5, 0.62, vn(uv * 5.0 + 2.0, 5.0));
      // Dirt gathers along the joints.
      float dirt = smoothstep(0.38, 0.49, edge) * (0.4 + 0.6 * stain);
      return vec3(fine * 0.4 - hole * 0.8 - hair - lip * 0.35 - joint * 1.6, 0.7 + 0.24 * stain,
        0.36 + 0.06 * slab + 0.17 * stain + 0.08 * fine + fleck * (chip.y - 0.8) * 0.3 - 0.12 * hole - 0.13 * hair - 0.08 * dirt - 0.17 * joint);
    }
  #elif ULTRA && KIND == 2
    vec3 surface(vec2 uv) {
      // Blades lie in two directions, with clover and dry patches between them.
      vec2 bent = 5.0 * vec2(fbm(uv, 13.0, 3), fbm(uv + 0.5, 13.0, 3));
      float a = vn2(uv * vec2(230.0, 70.0) + bent.xy * vec2(3.0, 1.0), vec2(230.0, 70.0));
      float b = vn2(uv * vec2(80.0, 210.0) + bent.yx * vec2(1.0, 3.0), vec2(80.0, 210.0));
      float blade = 0.62 * max(a, b) + 0.38 * fbm(uv, 90.0, 3);
      float clump = fbm(uv + 0.23, 7.0, 6);
      vec2 leaf = grit(uv, 80.0);
      float clover = (1.0 - smoothstep(0.2, 0.42, leaf.x)) * step(0.78, leaf.y);
      return vec3(blade * 1.5 + clump + clover * 0.6, 0.9 - 0.15 * clover, 0.16 + 0.36 * blade * blade + 0.28 * clump + 0.07 * clover);
    }
  #elif ULTRA && KIND == 3
    vec3 surface(vec2 uv) {
      float fine = fbm(uv, 72.0, 4), soft = fbm(uv + 0.4, 5.0, 6);
      // Trowel sweeps, pinholes and rain streaks
      float sweep = vn2(uv * vec2(14.0, 60.0) + 2.0 * vn(uv * 6.0, 6.0), vec2(14.0, 60.0));
      float streak = vn2(uv * vec2(70.0, 3.0), vec2(70.0, 3.0)) * vn2(uv * vec2(19.0, 2.0), vec2(19.0, 2.0));
      vec2 pit = grit(uv, 100.0);
      float hole = (1.0 - smoothstep(0.06, 0.2, pit.x)) * step(0.8, pit.y);
      return vec3(fine * 0.35 + sweep * 0.22 - hole * 0.7, 0.68 + 0.24 * soft, 0.41 + 0.13 * soft + 0.06 * fine + 0.03 * sweep - 0.07 * streak - 0.12 * hole);
    }
  #elif KIND == 5
    vec3 surface(vec2 uv) {
      // Factory paint: faint orange peel, hairline scratches, dust and handled patches
      float peel = vn(uv * 90.0, 90.0), smudge = fbm(uv, 4.0, 6), dust = fbm(uv + 0.3, 40.0, 4);
      float s1 = smoothstep(0.93, 1.0, vn2(uv * vec2(6.0, 330.0) + vec2(0.0, 4.0 * vn(uv * 3.0, 3.0)), vec2(6.0, 330.0)));
      float s2 = smoothstep(0.94, 1.0, vn2(uv * vec2(290.0, 5.0), vec2(290.0, 5.0)));
      float scratch = max(s1, s2);
      return vec3(peel * 0.08 - scratch * 0.3, 0.3 + 0.45 * smudge + 0.2 * scratch, 0.455 + 0.05 * smudge + 0.03 * dust + 0.035 * scratch);
    }
  #elif KIND == 6
    vec3 surface(vec2 uv) {
      float warp = fbm(uv, 5.0, 4);
      float ridge = abs(vn2(uv * vec2(22.0, 4.0) + vec2(2.0 * warp, 0.0), vec2(22.0, 4.0)) * 2.0 - 1.0);
      float fine = fbm(uv, 40.0, 4);
      return vec3(ridge + fine * 0.4, 0.8, 0.22 + 0.34 * smoothstep(0.0, 0.6, ridge) + 0.14 * fine);
    }
  #elif KIND == 7
    vec3 surface(vec2 uv) { return vec3((1.0 - abs(fbm(uv, 6.0, 6) * 2.2 - 1.1)) * 15.0 + fbm(uv + 0.4, 11.0, 5) * 11.0, 0.0, fbm(uv, 6.0, 6)); }
  #elif KIND == 0
    vec3 surface(vec2 uv) {
      float stone = 1.0 - smoothstep(0.1, 0.75, cells(uv, 72.0).x);
      float worn = fbm(uv, 5.0, 4);
      vec2 c = cells(uv + 0.05 * vec2(fbm(uv, 7.0, 4), fbm(uv + 0.31, 7.0, 4)), 3.0);
      float crack = (1.0 - smoothstep(0.004, 0.022, c.y - c.x)) * smoothstep(0.42, 0.56, vn(uv * 4.0, 4.0));
      return vec3(stone * 0.3 - crack * 1.1, 0.8 + 0.14 * worn, 0.34 + 0.22 * worn + 0.12 * stone - 0.16 * crack);
    }
  #elif KIND == 1
    vec3 surface(vec2 uv) {
      vec2 g = uv * 2.0, e = abs(fract(g) - 0.5);
      float joint = smoothstep(0.482, 0.492, max(e.x, e.y));
      float slab = h21(mod(floor(g), 2.0));
      float fine = fbm(uv, 48.0, 3), stain = fbm(uv + 0.17, 5.0, 5);
      return vec3(fine * 0.5 - joint * 1.6, 0.74 + 0.18 * stain, 0.36 + 0.05 * slab + 0.14 * stain + 0.07 * fine - 0.17 * joint);
    }
  #elif KIND == 2
    vec3 surface(vec2 uv) {
      float blade = fbm(uv, 42.0, 3);
      float clump = fbm(uv + 0.23, 7.0, 4);
      return vec3(blade * 1.7 + clump, 0.95, 0.2 + 0.34 * blade + 0.26 * clump);
    }
  #elif KIND == 3
    vec3 surface(vec2 uv) {
      float fine = fbm(uv, 56.0, 3), soft = fbm(uv + 0.4, 5.0, 4);
      return vec3(fine * 0.35, 0.72 + 0.2 * soft, 0.42 + 0.11 * soft + 0.05 * fine);
    }
  #else
    vec3 surface(vec2 uv) { return vec3(0.0, 0.0, fbm(uv, 6.0, 6)); }
  #endif
  void main() {
    vec3 s = surface(vUv);
    float e = 1.0 / SIZE;
    vec2 slope = vec2(s.x - surface(vUv + vec2(e, 0.0)).x, s.x - surface(vUv + vec2(0.0, e)).x);
    #if ULTRA
      // Finer pixels sit closer together, so the same bump gives a smaller step between them.
      slope *= SIZE / 700.0;
    #endif
    gl_FragColor = vec4(clamp(slope * 0.9, -0.5, 0.5) + 0.5, s.y, s.z);
  }`

export function paintSurfaces(renderer, size) {
  const quad = new FullScreenQuad()
  const targets = KINDS.slice(0, detail.ultra ? 8 : 5).map((kind, i) => {
    const target = new THREE.WebGLRenderTarget(size, size, {
      depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: Math.min(detail.ultra ? 16 : 8, renderer.capabilities.getMaxAnisotropy()),
    })
    quad.material = new THREE.ShaderMaterial({
      defines: { KIND: i, SIZE: size.toFixed(1), ULTRA: detail.ultra ? 1 : 0 },
      blending: THREE.NoBlending,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: painter,
    })
    renderer.setRenderTarget(target)
    quad.render(renderer)
    quad.material.dispose()
    maps[kind].value = target.texture
    return target
  })
  renderer.setRenderTarget(null)
  quad.dispose()
  return () => targets.forEach((t) => t.dispose())
}

// Lays a texture over flat ground by world position, so neighbouring meshes line up.
// tile: metres per repeat. wet: 0 to 1, how much rain has pooled on it.
export function surfaced(material, kind, { tile = 6, bump = 1, wet = 0 } = {}) {
  const { ultra } = detail
  material.userData.rich = true
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      pbrMap: maps[kind], poolMap: maps.puddles,
      mirrorMap: mirror.map, mirrorMatrix: mirror.matrix, mirrorOn: mirror.road,
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying float vUp;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 lay = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          lay = instanceMatrix * lay;
        #endif
        vW = (modelMatrix * lay).xyz;
        vUp = objectNormal.y;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vW; varying float vUp;
        uniform sampler2D pbrMap, poolMap, mirrorMap; uniform mat4 mirrorMatrix; uniform float mirrorOn;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 pbr = texture2D(pbrMap, vW.xz / ${tile.toFixed(2)});
        ${ultra ? `
        // The same texture again, much finer, for the ground right by the viewer
        float close = 1.0 - smoothstep(9.0, 42.0, length(vViewPosition));
        vec4 fine = texture2D(pbrMap, vW.zx / ${(tile * 0.27).toFixed(3)} + 0.13);
        ${kind === 'concrete' ? 'fine = vec4(0.5, 0.5, 0.8, 0.5);' : ''}
        pbr.a += (fine.a - 0.4) * 0.35 * close;` : ''}
        float broad = texture2D(poolMap, vW.zx / 61.0 + 0.37).a;
        diffuseColor.rgb *= pbr.a * 2.0 * (0.86 + 0.28 * broad);
        float pool = 0.0, damp = 0.0;
        ${wet ? `
        float hollow = texture2D(poolMap, vW.xz / 37.0).a + (pbr.a - 0.5) * 0.06;
        damp = smoothstep(0.46, 0.64, hollow) * ${wet.toFixed(2)};
        pool = smoothstep(0.622, 0.645, hollow) * ${wet.toFixed(2)};
        diffuseColor.rgb *= 1.0 - 0.42 * damp;` : ''}`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = mix(mix(pbr.b, 0.42, damp), 0.04, pool);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 slope = (pbr.rg - 0.5) * ${(bump * 1.6).toFixed(2)} * (1.0 - pool);
        ${ultra ? 'slope = slope * 1.25 + (fine.rg - 0.5) * 0.7 * close * (1.0 - pool);' : ''}
        if (vUp > 0.9) normal = normalize((viewMatrix * vec4(slope.x, 1.0, slope.y, 0.0)).xyz);`)
      .replace('#include <opaque_fragment>', `
        ${wet ? `
        vec4 seen = mirrorMatrix * vec4(vW.x, 0.05, vW.z, 1.0);
        vec3 image = textureLod(mirrorMap, seen.xy / seen.w + slope * 0.04, roughnessFactor * 6.0).rgb;
        float graze = pow(1.0 - saturate(dot(normalize(vViewPosition), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz))), 3.0);
        float shine = mix(0.35 * damp * graze, 0.16 + 0.8 * graze, pool) * step(0.9, vUp);
        outgoingLight = mix(outgoingLight, image, shine * mirrorOn);` : ''}
        #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => `surface ${kind} ${tile} ${bump} ${wet} ${ultra}`
  return material
}
