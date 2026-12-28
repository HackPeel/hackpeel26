import { maps, probe, probeCode } from './surfaces.js'

// Ultra only. Gives every plain material a physically based surface: fine grain, scratches and smudges laid on
// from three sides, and reflections of the city on anything smooth. Materials with their own texture are skipped.
const TILES = { enamel: 1.9, plaster: 2.6, bark: 1.3, turf: 1.1 }
const RELIEF = { enamel: 0.006, plaster: 0.022, bark: 0.1, turf: 0.03 }

const kindOf = (m) => {
  if (m.userData.grain) return m.userData.grain
  if (m.roughness > 0.9) return 'turf'
  return m.roughness > 0.7 ? 'plaster' : 'enamel'
}

function enrich(material) {
  const kind = kindOf(material)
  const glassy = material.roughness < 0.2
  const lacquer = material.clearcoat > 0
  const before = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    Object.assign(shader.uniforms, { richMap: maps[kind], probeFrom: probe.from, probeTo: probe.to, probeFade: probe.fade, probeAt: probe.at })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSpot; varying vec3 vFlat;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        mat4 frame = modelMatrix;
        #ifdef USE_INSTANCING
          frame = frame * instanceMatrix;
        #endif
        vSpot = position * vec3(length(frame[0].xyz), length(frame[1].xyz), length(frame[2].xyz));
        vFlat = objectNormal;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSpot; varying vec3 vFlat; uniform sampler2D richMap;
        ${probeCode}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 side3 = pow(abs(normalize(vFlat)), vec3(6.0));
        side3 /= side3.x + side3.y + side3.z;
        vec3 spot = vSpot / ${TILES[kind].toFixed(2)};
        vec4 rich = texture2D(richMap, spot.zy) * side3.x + texture2D(richMap, spot.xz) * side3.y + texture2D(richMap, spot.xy) * side3.z;
        // Dark blue parts of painted models are their windows.
        float glassy = ${glassy ? '1.0' : `step(diffuseColor.b, 0.15) * step(diffuseColor.r * 3.0, diffuseColor.b) * step(0.05, diffuseColor.b) * ${kind === 'enamel' ? '1.0' : '0.0'}`};
        diffuseColor.rgb *= mix(rich.a * 2.0, 1.0, glassy);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(clamp(roughnessFactor + (rich.b - 0.5) * 0.4, 0.05, 1.0), 0.05 + 0.05 * rich.b, glassy);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // Relief from the grain, fading before it could shimmer
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          float relief = (1.0 - smoothstep(12.0, 38.0, length(vViewPosition))) * (1.0 - glassy) * ${RELIEF[kind].toFixed(3)};
          vec3 rx = cross(py, normal), ry = cross(normal, px);
          float area = dot(px, rx);
          vec3 tilt = sign(area) * (dFdx(rich.a) * rx + dFdy(rich.a) * ry) * relief;
          if (abs(area) > 1e-9) normal = normalize(abs(area) * normal - tilt);
        }`)
      .replace('#include <opaque_fragment>', `
        {
          vec3 toEye = normalize(vViewPosition);
          float graze = pow(1.0 - saturate(dot(toEye, normal)), 5.0);
          float shine = mix(${lacquer ? '0.05 + 0.75 * graze' : `graze * 0.4 * (1.0 - smoothstep(0.3, 0.75, roughnessFactor))`}, 0.34 + 0.6 * graze, glassy);
          outgoingLight = mix(outgoingLight, cityAt(normal, toEye, mix(${lacquer ? '1.0' : 'roughnessFactor * 6.0'}, 0.4, glassy)), shine * probeOn());
          ${material.transparent ? 'diffuseColor.a = max(diffuseColor.a, shine * 0.75);' : ''}
        }
        #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => `rich ${kind} ${glassy} ${lacquer} ${material.transparent} ${key}`
  material.userData.rich = true
}

export function enrichAll(root) {
  root.traverse((o) => {
    const m = o.material
    if (m?.isMeshStandardMaterial && !m.userData.rich) enrich(m)
  })
}
