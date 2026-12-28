import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const LEVELS = 5
const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'

const pass = (uniforms, fragmentShader, extra) => new THREE.ShaderMaterial({
  uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
  vertexShader, fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false, ...extra,
})

// Everything between the 3D scene and the screen: sunbeams, glow and colour grading.
// The scene is drawn in high dynamic range, so lamps can be brighter than white.
export function createFinish(renderer, sun, direction, ultra = false) {
  const quad = new FullScreenQuad()
  const hdr = { type: THREE.HalfFloatType, depthBuffer: false }
  const scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })
  scene.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType)
  const glow = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, hdr))
  const beams = new THREE.WebGLRenderTarget(4, 4, hdr)
  const softBeams = new THREE.WebGLRenderTarget(4, 4, hdr)
  const shade = new THREE.WebGLRenderTarget(4, 4, hdr)
  const softShade = new THREE.WebGLRenderTarget(4, 4, hdr)
  const all = [scene, ...glow, beams, softBeams, shade, softShade]

  // March through the air from the eye. Air the sun reaches glows, air in a building's shadow stays dark.
  const march = pass({
    depth: scene.depthTexture, shadow: null, shadowMatrix: new THREE.Matrix4(), back: new THREE.Matrix4(),
    eye: new THREE.Vector3(), sun: direction.clone().normalize(), steps: 16, time: 0,
  }, `
    varying vec2 vUv;
    uniform highp sampler2D depth; uniform highp sampler2DShadow shadow;
    uniform mat4 shadowMatrix, back; uniform vec3 eye, sun; uniform int steps; uniform float time;
    float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
    // Drifting banks of thicker and thinner air
    float bank(vec3 p) {
      vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    void main() {
      vec4 p = back * vec4(vec3(vUv, texture2D(depth, vUv).r) * 2.0 - 1.0, 1.0);
      vec3 ray = p.xyz / p.w - eye;
      float reach = length(ray);
      ray /= reach;
      // Open sky keeps its own colour, so march only a little way toward it.
      float open = step(0.99999, texture2D(depth, vUv).r);
      reach = min(reach, 130.0);
      // A 4 by 4 pattern of starting points, evened out by the blur that follows
      ivec2 c = ivec2(gl_FragCoord.xy) & 3;
      float start = (float(((c.x ^ c.y) & 1) * 8 + (c.y & 1) * 4 + (((c.x ^ c.y) >> 1) & 1) * 2 + ((c.y >> 1) & 1)) + 0.5) / 16.0;
      float size = reach / float(steps), light = 0.0, full = 0.0, clear = 1.0;
      for (int i = 0; i < steps; i++) {
        vec3 at = eye + ray * (float(i) + start) * size;
        float mist = ${ultra ? '0.0042 * (0.3 + 1.4 * bank(at * 0.085 + vec3(time * 0.12, 0.0, time * 0.07)))' : '0.0034'} * exp(-max(at.y, 0.0) * 0.022) * size;
        vec3 s = (shadowMatrix * vec4(at, 1.0)).xyz;
        bool inside = all(greaterThan(s, vec3(0.0))) && all(lessThan(s, vec3(1.0)));
        light += clear * mist * (inside ? texture(shadow, s) : 1.0);
        full += clear * mist;
        clear *= 1.0 - mist;
      }
      ${ultra ? '// Deepen the shaded air, so the shafts stand out without adding haze.\n      light = max(light - 0.34 * full, 0.0) * 1.5;' : ''}
      float k = dot(ray, sun);
      float toward = ${ultra ? '0.5 + 0.4 * k * k + 2.4 * pow(max(k, 0.0), 5.0)' : '0.62 + 0.38 * k * k + 1.5 * pow(max(k, 0.0), 6.0)'};
      gl_FragColor = vec4(light * toward * (1.0 - 0.75 * open), mix(clear, 1.0, 0.5 + 0.5 * open), 0.0, 1.0);
    }`)
  const smooth = pass({ map: beams.texture, depth: scene.depthTexture, near: 0.5, far: 900 }, `
    varying vec2 vUv; uniform sampler2D map; uniform highp sampler2D depth; uniform float near, far;
    float away(vec2 uv) { float z = texture2D(depth, uv).r * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
    void main() {
      vec2 px = 1.0 / vec2(textureSize(map, 0));
      float here = away(vUv), total = 0.0; vec2 sum = vec2(0.0);
      for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
        vec2 uv = vUv + (vec2(x, y) - 1.5) * px;
        float w = 1.0 / (0.05 + abs(away(uv) - here) / here);
        sum += texture2D(map, uv).rg * w; total += w;
      }
      gl_FragColor = vec4(sum / total, 0.0, 1.0);
    }`)

  // Ambient occlusion: corners, and the ground under cars and people, get less light from the sky.
  const occlude = pass({ depth: scene.depthTexture, back: new THREE.Matrix4(), fit: new THREE.Vector2(), near: 0.5, far: 900 }, `
    varying vec2 vUv; uniform highp sampler2D depth; uniform mat4 back; uniform vec2 fit; uniform float near, far;
    vec3 spot(vec2 uv) { vec4 p = back * vec4(vec3(uv, texture2D(depth, uv).r) * 2.0 - 1.0, 1.0); return p.xyz / p.w; }
    void main() {
      vec3 p = spot(vUv);
      float away = -p.z;
      if (away > 170.0) { gl_FragColor = vec4(1.0); return; }
      vec2 px = 1.0 / vec2(textureSize(depth, 0));
      // The flatter of the two neighbours on each axis, so edges do not bend the normal
      vec3 r = spot(vUv + vec2(px.x, 0.0)) - p, l = p - spot(vUv - vec2(px.x, 0.0));
      vec3 u = spot(vUv + vec2(0.0, px.y)) - p, d = p - spot(vUv - vec2(0.0, px.y));
      vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
      ivec2 c = ivec2(gl_FragCoord.xy) & 3;
      float spin = (float(((c.x ^ c.y) & 1) * 8 + (c.y & 1) * 4 + (((c.x ^ c.y) >> 1) & 1) * 2 + ((c.y >> 1) & 1)) + 0.5) / 16.0;
      float wide = 1.3 + away * 0.012, dark = 0.0;
      for (int i = 0; i < 12; i++) {
        float k = (float(i) + spin) / 12.0, a = (float(i) + spin) * 2.4;
        vec3 v = spot(vUv + vec2(cos(a), sin(a)) * k * wide * fit / away) - p;
        float gap = length(v);
        dark += max(dot(v, n) / (gap + 1e-3) - 0.12, 0.0) * smoothstep(wide * 1.6, wide * 0.4, gap);
      }
      gl_FragColor = vec4(mix(clamp(1.0 - dark / 12.0 * 2.1, 0.25, 1.0), 1.0, smoothstep(70.0, 170.0, away)), 0.0, 0.0, 1.0);
    }`)

  // Keep only what is brighter than sunlit white, then spread it over ever smaller copies.
  const down = pass({ map: null, first: true }, `
    varying vec2 vUv; uniform sampler2D map; uniform bool first;
    vec4 take(vec2 uv) {
      vec3 c = texture2D(map, uv).rgb;
      if (!first) return vec4(c, 1.0);
      c = min(c, vec3(12.0));
      float b = max(c.r, max(c.g, c.b));
      c *= smoothstep(1.7, 2.5, b);
      return vec4(c, 1.0) / (1.0 + b);
    }
    void main() {
      vec2 px = 1.0 / vec2(textureSize(map, 0));
      vec4 s = take(vUv) * 4.0;
      for (int y = -1; y <= 1; y += 2) for (int x = -1; x <= 1; x += 2) s += take(vUv + vec2(x, y) * px * 1.5);
      gl_FragColor = vec4(s.rgb / max(s.a, 1e-4), 1.0);
    }`)
  const up = pass({ map: null }, `
    varying vec2 vUv; uniform sampler2D map;
    void main() {
      vec2 px = 1.0 / vec2(textureSize(map, 0));
      vec3 s = texture2D(map, vUv).rgb * 4.0;
      for (int i = -1; i <= 1; i += 2) s += 2.0 * (texture2D(map, vUv + vec2(i, 0) * px).rgb + texture2D(map, vUv + vec2(0, i) * px).rgb);
      for (int y = -1; y <= 1; y += 2) for (int x = -1; x <= 1; x += 2) s += texture2D(map, vUv + vec2(x, y) * px).rgb;
      gl_FragColor = vec4(s / 16.0, 1.0);
    }`, { blending: THREE.AdditiveBlending })

  const grade = pass({ map: scene.texture, glow: glow[0].texture, beams: softBeams.texture, shade: softShade.texture, glowing: 0, beaming: 0, shading: 0 }, `
    varying vec2 vUv; uniform sampler2D map, glow, beams, shade; uniform float glowing, beaming, shading;
    void main() {
      vec3 c = texture2D(map, vUv).rgb;
      vec2 b = texture2D(beams, vUv).rg;
      // Bright, sunlit spots lose less to it than shade does.
      float hidden = 1.0 - texture2D(shade, vUv).r;
      c *= 1.0 - hidden * shading * mix(0.95, 0.5, smoothstep(0.2, 1.2, dot(c, vec3(0.333))));
      c = mix(c, c * b.g + vec3(1.0, 0.9, 0.7) * b.r * 0.8, beaming);
      c += texture2D(glow, vUv).rgb * glowing;
      c = linearToOutputTexel(vec4(toneMapping(c), 1.0)).rgb;
      // Colour grade: a gentle contrast curve, deep blue shadows, golden light, richer muted colours
      c = clamp(c, 0.0, 1.0);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.28);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c += vec3(-0.018, 0.002, 0.03) * (1.0 - smoothstep(0.0, 0.5, l));
      // Gold in the midtones and highlights. Blues take less of it, so the sky and lake stay blue.
      float blue = smoothstep(0.02, 0.3, c.b - c.r);
      c *= mix(vec3(1.0), vec3(1.065, 0.995, 0.89), smoothstep(0.15, 0.8, l) * (1.0 - 0.65 * blue));
      float rich = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
      c = mix(vec3(l), c, 1.0 + 0.3 * (1.0 - rich));
      vec2 v = vUv - 0.5;
      c *= 1.0 - 0.14 * smoothstep(0.25, 0.75, dot(v, v) * 1.5);
      // Fine noise hides banding in the sky.
      c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
      gl_FragColor = vec4(c, 1.0);
    }`, { toneMapped: true })

  const draw = (material, target) => {
    quad.material = material
    renderer.setRenderTarget(target)
    quad.render(renderer)
  }

  return {
    // Compile the scene's shaders in the background, for this kind of target
    async warm(world, camera) {
      renderer.setRenderTarget(scene)
      const done = renderer.compileAsync(world, camera)
      renderer.setRenderTarget(null)
      await done
    },
    // samples: anti-aliasing per pixel
    resize(w, h, samples, fine = 2) {
      if (scene.samples !== samples) {
        scene.samples = samples
        scene.dispose()
      }
      scene.setSize(w, h)
      glow.forEach((t, i) => t.setSize(Math.max(w >> (i + 1), 2), Math.max(h >> (i + 1), 2)))
      for (const t of [beams, softBeams]) t.setSize(Math.max(w >> fine, 2), Math.max(h >> fine, 2))
      if (ultra) for (const t of [shade, softShade]) t.setSize(Math.max(w >> 1, 2), Math.max(h >> 1, 2))
    },
    // steps: how finely to sample the sunbeams, 0 for none
    render(world, camera, { bloom, steps, shade: shading = false }, time = 0) {
      renderer.setRenderTarget(scene)
      renderer.render(world, camera)
      const auto = renderer.autoClear
      renderer.autoClear = false

      smooth.uniforms.near.value = camera.near
      smooth.uniforms.far.value = camera.far
      if (shading) {
        const u = occlude.uniforms
        u.back.value.copy(camera.projectionMatrixInverse)
        u.fit.value.set(camera.projectionMatrix.elements[0], camera.projectionMatrix.elements[5]).multiplyScalar(0.5)
        draw(occlude, shade)
        smooth.uniforms.map.value = shade.texture
        draw(smooth, softShade)
      }
      const lit = steps > 0 && sun.castShadow && sun.shadow.map
      if (lit) {
        const u = march.uniforms
        u.steps.value = steps
        u.shadow.value = sun.shadow.map.depthTexture
        u.shadowMatrix.value.copy(sun.shadow.matrix)
        u.back.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
        u.eye.value.setFromMatrixPosition(camera.matrixWorld)
        u.time.value = time
        smooth.uniforms.map.value = beams.texture
        draw(march, beams)
        draw(smooth, softBeams)
      }
      if (bloom) {
        glow.forEach((t, i) => {
          down.uniforms.map.value = i ? glow[i - 1].texture : scene.texture
          down.uniforms.first.value = i === 0
          draw(down, t)
        })
        for (let i = LEVELS - 1; i > 0; i--) {
          up.uniforms.map.value = glow[i].texture
          draw(up, glow[i - 1])
        }
      }
      grade.uniforms.glowing.value = bloom ? 0.3 : 0
      grade.uniforms.beaming.value = lit ? 1 : 0
      grade.uniforms.shading.value = shading ? 1 : 0
      draw(grade, null)
      renderer.autoClear = auto
    },
    dispose() {
      all.forEach((t) => t.dispose())
      scene.depthTexture.dispose()
      for (const m of [march, smooth, occlude, down, up, grade]) m.dispose()
      quad.dispose()
    },
  }
}
