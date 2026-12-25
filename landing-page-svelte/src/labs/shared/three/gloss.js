// Shading helpers for the flight labs, without textures or environment maps: a sky reflected in paint, glass and metal,
// markings drawn on the skin by the fragment shader (sharp at any distance), and the sun moving over a flight deck whose
// light is otherwise baked in. They patch the materials of three.js; no import: they only touch the material they receive.

/** Sky and ground seen in a reflection, linear colours, and the two or three helpers that the markings use. */
const COMMON = `
varying vec3 vLab;
uniform vec3 uLabSun;
vec3 labSky(vec3 d) {
  vec3 up = mix(mix(vec3(0.55, 0.65, 0.72), vec3(0.26, 0.47, 0.70), smoothstep(0.0, 0.25, d.y)), vec3(0.06, 0.20, 0.47), smoothstep(0.2, 0.9, d.y));
  return mix(up, vec3(0.115, 0.135, 0.080), smoothstep(0.01, -0.05, d.y)) + vec3(1.0, 0.92, 0.78) * pow(max(dot(d, uLabSun), 0.0), 220.0) * 2.5;
}
// 1 inside a rounded box, with an edge one pixel wide.
float labBox(vec2 p, vec2 c, vec2 h, float r) { vec2 q = abs(p - c) - h + r; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r, w = max(fwidth(d), 1e-4); return 1.0 - smoothstep(-0.5 * w, 0.5 * w, d); }
// 1 on the positive side of a line through a point.
float labHalf(vec2 p, vec2 a, vec2 n) { float d = dot(p - a, normalize(n)), w = max(fwidth(d), 1e-4); return smoothstep(-0.5 * w, 0.5 * w, d); }
// 1 on a thin line at x = a, never thinner than what the pixel can show, and fainter instead.
float labLine(float x, float a, float t) { float w = max(fwidth(x), 1e-5); return clamp((min(x + 0.5 * w, a + 0.5 * t) - max(x - 0.5 * w, a - 0.5 * t)) / w, 0.0, 1.0); }
`;

/**
 * Sky in a MeshStandardMaterial, and markings painted on it.
 * @param {any} material @param {number[]} sun direction towards the sun, world axes
 * @param {{ mirror?: number, paint?: string }} [o] mirror: reflection looking straight at it, 0…1 (paint 0.04, bare metal 0.5).
 *   paint: GLSL that changes `c` (colour, linear) and `glass` (0…1) from `p`, the position on the model in metres
 */
export function gloss(material, sun, { mirror = 0.04, paint = '' } = {}) {
  material.onBeforeCompile = (/** @type {any} */ shader) => {
    shader.uniforms.uLabSun = { value: { x: sun[0], y: sun[1], z: sun[2] } };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLab;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLab = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat glass = 0.0; { vec3 c = diffuseColor.rgb, p = vLab; ${paint}\n diffuseColor.rgb = mix(c, vec3(0.006, 0.010, 0.013), glass); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, glass);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 seen = normalize(vViewPosition); float facing = clamp(dot(normal, seen), 0.0, 1.0), f0 = mix(${mirror.toFixed(3)}, 0.10, glass);
          vec3 r = inverseTransformDirection(reflect(-seen, normal), viewMatrix);
          reflectedLight.indirectSpecular += labSky(r) * (f0 + (1.0 - f0) * pow(1.0 - facing, 5.0) * 0.8); }`);
  };
  material.customProgramCacheKey = () => `gloss${mirror}${paint}`;
  return material;
}

/**
 * The sun over a flight deck: faces turned towards it get brighter and a sheen crosses them as the aircraft turns or banks.
 * The rest of the light is already in the vertex colours. Needs normals; the camera must be near the origin.
 * @param {any} material MeshBasicMaterial @param {number[]} sun direction towards the sun, world axes
 */
export function sunlit(material, sun) {
  material.onBeforeCompile = (/** @type {any} */ shader) => {
    shader.uniforms.uLabSun = { value: { x: sun[0], y: sun[1], z: sun[2] } };
    // Worked out at the corners of the triangles, which are small: every pixel of the cockpit would be too much for a phone.
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uLabSun; varying vec4 vLab;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 seen = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition), n = normalize(mat3(modelMatrix) * normal); if (dot(n, seen) > 0.0) n = -n;
        float lit = max(dot(n, uLabSun), 0.0), sheen = pow(max(dot(reflect(seen, n), uLabSun), 0.0), 18.0), edge = pow(1.0 - max(-dot(n, seen), 0.0), 4.0);
        vLab = vec4(vec3(0.9, 0.95, 1.0) * (0.035 * sheen + 0.018 * edge), 0.86 + 0.42 * lit + 0.35 * sheen); }`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLab;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = diffuseColor.rgb * vLab.a + vLab.rgb;');
  };
  material.customProgramCacheKey = () => 'sunlit';
  return material;
}

/**
 * Glass over a picture that faces the pilot: the sun flashes across it when it comes from behind, and the sky shows a
 * little at a shallow angle. The camera must be near the origin.
 * @param {any} material MeshBasicMaterial with a map @param {number[]} sun direction towards the sun, world axes
 */
export function glazed(material, sun) {
  material.onBeforeCompile = (/** @type {any} */ shader) => {
    shader.uniforms.uLabSun = { value: { x: sun[0], y: sun[1], z: sun[2] } };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLabP; varying vec3 vLabN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLabN = mat3(modelMatrix) * vec3(0.0, 0.0, 1.0); vLabP = (modelMatrix * vec4(position, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLabP; varying vec3 vLabN; uniform vec3 uLabSun;')
      .replace('#include <opaque_fragment>', `{ vec3 seen = normalize(vLabP - cameraPosition), n = normalize(vLabN); float edge = pow(1.0 - max(-dot(n, seen), 0.0), 3.0);
          outgoingLight += vec3(0.55, 0.65, 0.75) * 0.10 * edge + vec3(1.0, 0.95, 0.85) * 0.16 * pow(max(dot(reflect(seen, n), uLabSun), 0.0), 40.0); }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'glazed';
  return material;
}
