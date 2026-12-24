import * as THREE from 'three'

export const HORIZON = '#cfe9fb'
// Distances from the camera where fog starts and where it hides everything
export const FOG = [65, 300]

// Renders a blue sky with cumulus clouds once into a cube map.
// The same map lights the scene and shows up in glass and water.
export function buildSky(renderer, sun, size) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      sun: { value: sun.clone().normalize() },
      top: { value: new THREE.Color('#1f78d6') },
      mid: { value: new THREE.Color('#62b2f0') },
      low: { value: new THREE.Color(HORIZON) },
    },
    vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 sun, top, mid, low; varying vec3 v;
      float h(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      // Clouds keep a flat base and pile upward.
      float cloud(vec3 n) {
        vec3 q = vec3(n.x, n.y * 2.3, n.z) * 3.4 + vec3(42.0, 6.0, 14.0);
        float mass = smoothstep(0.44, 0.66, noise(q * 0.62));
        float d = fbm(q * 1.5) + mass * 0.32 - 0.585;
        return d * smoothstep(0.03, 0.09, n.y) * (1.0 - smoothstep(0.55, 0.85, n.y));
      }
      void main() {
        vec3 n = normalize(v);
        float y = max(n.y, 0.0);
        vec3 c = mix(low, mid, smoothstep(0.0, 0.2, y));
        c = mix(c, top, smoothstep(0.14, 0.75, y));
        float s = max(dot(n, sun), 0.0);
        c += vec3(1.0, 0.95, 0.85) * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.16);
        float d = cloud(n);
        float cover = smoothstep(0.0, 0.13, d);
        float lit = clamp((d - cloud(normalize(n + sun * 0.09 + vec3(0.0, 0.035, 0.0)))) * 3.2 + 0.5, 0.0, 1.0);
        vec3 puff = mix(vec3(0.58, 0.73, 0.90), vec3(1.08), smoothstep(0.0, 0.85, lit));
        c = mix(c, mix(puff, low, 1.0 - smoothstep(0.03, 0.2, y)), cover * 0.95);
        // Fog bank along the horizon
        c = mix(low, c, smoothstep(0.02, 0.17, y));
        gl_FragColor = vec4(n.y < 0.0 ? mix(low, vec3(0.42, 0.52, 0.45), smoothstep(0.0, -0.15, n.y)) : c, 1.0);
      }`,
  })
  const scene = new THREE.Scene()
  const box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), material)
  scene.add(box)
  const target = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType })
  const camera = new THREE.CubeCamera(0.1, 20, target)
  camera.update(renderer, scene)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const light = pmrem.fromCubemap(target.texture)
  pmrem.dispose()
  box.geometry.dispose()
  material.dispose()
  return {
    background: target.texture,
    environment: light.texture,
    dispose() {
      target.dispose()
      light.dispose()
    },
  }
}
