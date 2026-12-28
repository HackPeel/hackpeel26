import * as THREE from 'three'
import { mirror } from './surfaces.js'
import { FOG, HORIZON } from './sky.js'

// Cartoon lake: flat colour bands, cell-shaped foam lines and a surf line along the shore.
export function toonWater(shore, sun) {
  return new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      shore: { value: shore },
      deep: { value: new THREE.Color('#1ccbf0') },
      mid: { value: new THREE.Color('#35d8f8') },
      light: { value: new THREE.Color('#92edff') },
      sun: { value: sun.clone().normalize() },
      mirrorMap: mirror.map,
      mirrorMatrix: mirror.matrix,
      mirrorOn: mirror.lake,
      haze: { value: new THREE.Color(HORIZON) },
    },
    vertexShader: `
      varying vec2 w; varying float depth;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0);
        w = p.xz;
        vec4 v = viewMatrix * p;
        depth = -v.z;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `
      uniform float time, shore, mirrorOn; uniform vec3 deep, mid, light, haze, sun;
      uniform sampler2D mirrorMap; uniform mat4 mirrorMatrix;
      varying vec2 w; varying float depth;
      vec2 hash(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      // Distance to the border between drifting cells
      float cells(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        float a = 8.0, b = 8.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec2 g = vec2(x, y);
          vec2 o = 0.5 + 0.4 * sin(time * 0.7 + 6.283 * hash(i + g));
          float d = length(g + o - f);
          if (d < a) { b = a; a = d; } else b = min(b, d);
        }
        return b - a;
      }
      void main() {
        vec2 bend = vec2(sin(w.y * 0.35 + time * 0.6), cos(w.x * 0.3 + time * 0.5)) * 0.5;
        vec2 p = (w + bend) * vec2(0.1, 0.17);
        float blur = max(fwidth(p.x), fwidth(p.y));
        float seen = 1.0 - smoothstep(0.12, 0.45, blur);
        float e = cells(p);
        float under = cells(p * 0.55 + vec2(3.7, time * 0.05));
        float swell = sin(w.y * 0.09 + sin(w.x * 0.045) * 1.6 + time * 0.25);
        float aa = fwidth(swell) + 0.01;
        vec3 c = mix(deep, mid, smoothstep(-0.1 - aa, -0.1 + aa, swell));
        c = mix(c, light, (1.0 - smoothstep(0.1, 0.1 + blur, under)) * 0.4 * seen);
        // Ripples bend the reflected sky, boats and lighthouse.
        vec2 rip = vec2(sin(w.x * 1.7 + w.y * 0.9 + time * 1.6) + 0.6 * sin(w.x * 3.9 - w.y * 2.3 - time * 2.1),
                        sin(w.y * 2.1 - w.x * 0.7 + time * 1.3) + 0.6 * sin(w.y * 4.7 + w.x * 1.9 + time * 2.4)) * seen;
        vec3 toEye = normalize(cameraPosition - vec3(w.x, -1.1, w.y));
        float graze = pow(1.0 - max(toEye.y, 0.0), 3.0);
        vec4 q = mirrorMatrix * vec4(w.x, -1.1, w.y, 1.0);
        vec3 image = textureLod(mirrorMap, q.xy / q.w + rip * vec2(0.0035, 0.008), 0.6).rgb;
        c = mix(c, image, (0.1 + 0.42 * graze) * mirrorOn * (1.0 - smoothstep(60.0, 220.0, depth) * 0.6));
        // Sun glitter
        vec3 n = normalize(vec3(rip.x * 0.16, 1.0, rip.y * 0.16));
        c += vec3(1.0, 0.93, 0.78) * pow(max(dot(n, normalize(toEye + sun)), 0.0), 420.0) * 5.0;
        float width = 0.035 + 0.045 * smoothstep(0.1, 0.9, swell);
        c = mix(c, vec3(1.0), (1.0 - smoothstep(width, width + blur, e)) * seen * 0.8);
        // Surf: a solid edge, then a thinner line that rolls in
        float off = w.y - shore + sin(w.x * 0.7 + time) * 0.25 + sin(w.x * 0.23 - time * 0.6) * 0.5;
        float roll = fract(time * 0.12);
        float line = 6.5 - roll * 5.0;
        c = mix(c, light, (1.0 - smoothstep(6.8, 7.0, off)) * 0.65);
        c = mix(c, vec3(1.0), (1.0 - smoothstep(0.3, 0.4, abs(off - line))) * smoothstep(0.0, 0.25, roll));
        c = mix(c, vec3(1.0), 1.0 - smoothstep(1.3, 1.4, off));
        c = mix(c, haze, smoothstep(${FOG.map((n) => n.toFixed(1)).join()}, depth));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}
