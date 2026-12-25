// Fair-weather clouds for the labs' 3D views: pictures that face the eye, all in one mesh. They stand in the world, so they
// pass by; the field repeats around the eye and never ends. Takes THREE as a parameter (needs InstancedBufferAttribute,
// InstancedBufferGeometry, BufferAttribute, Color, Mesh, ShaderMaterial, Vector3). Scene axes: x east, y up, −z north.

/** Side of the square of sky that repeats, clouds in it, and height of their bases above the runway, m. */
export const SKY = { span: 26000, count: 64, base: 1350, spread: 420 };

const VERT = `
attribute vec4 cloud;      // place: x, height, z, size
attribute vec2 kind;       // seed, flip
uniform vec3 uEye;
uniform float uSpan;
varying vec2 vUv, vKind;
varying float vFar, vFade;
void main() {
  vec3 at = vec3(mod(cloud.x - uEye.x + 0.5 * uSpan, uSpan) - 0.5 * uSpan, cloud.y - uEye.y, mod(cloud.z - uEye.z + 0.5 * uSpan, uSpan) - 0.5 * uSpan);
  float d = length(at);
  // The picture turns towards the eye and stays upright.
  vec3 to = at / d, right = normalize(vec3(-to.z, 0.0, to.x) + vec3(1e-5, 0.0, 0.0)), up = cross(right, to);
  vec3 p = at + (right * position.x * 1.9 + up * position.y) * cloud.w;
  vUv = position.xy; vKind = kind; vFar = d;
  // Gone before the eye is in them, and before the end of the repeated square.
  vFade = smoothstep(500.0, 1500.0, d) * (1.0 - smoothstep(0.36 * uSpan, 0.49 * uSpan, d));
  gl_Position = vFade > 0.0 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAG = `
uniform vec3 uHaze;
varying vec2 vUv, vKind;
varying float vFar, vFade;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 q = vec2(vUv.x * vKind.y, vUv.y), s = vec2(vKind.x * 17.0, vKind.x * 5.0);
  // A dome on a flat base, its edge broken by noise at three scales; the finest one only where it can be seen.
  float y = q.y + 0.45, dome = 1.0 - length(vec2(q.x * 1.08, max(y, 0.0) * 0.95)); if (dome < -0.36) discard;
  float n = 0.52 * noise(q * vec2(4.2, 2.6) + s) + 0.30 * noise(q * vec2(9.0, 6.0) + s + 7.0) + 0.18 * (vFar < 6000.0 ? noise(q * vec2(21.0, 14.0) + s + 3.0) : 0.5);
  float body = dome + (n - 0.56) * 1.05;
  float a = smoothstep(0.02, 0.34, body) * smoothstep(-0.10, 0.10, y + (n - 0.5) * 0.12) * smoothstep(1.0, 0.8, abs(vUv.x)) * smoothstep(1.0, 0.8, vUv.y);
  if (a < 0.01) discard;
  // Sunlit tops, blue-grey bases.
  float light = clamp(0.25 + 0.75 * y + (n - 0.5) * 0.9, 0.0, 1.0);
  vec3 c = mix(vec3(0.46, 0.53, 0.62), vec3(0.98, 0.98, 0.97), smoothstep(0.05, 0.7, light));
  c = mix(c, uHaze, smoothstep(3000.0, 15000.0, vFar) * 0.75);
  gl_FragColor = vec4(c, a * vFade * 0.93);
  #include <colorspace_fragment>
}`;

/** @param {any} THREE @param {{ haze: number, seed?: number }} o @returns {{ mesh: any, look: (x: number, y: number, h: number) => void }} */
export function buildClouds(THREE, { haze, seed = 5 }) {
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), { span, count, base, spread } = SKY;
  const list = Array.from({ length: count }, () => ({ at: [rnd() * span, base + rnd() * spread, rnd() * span, 330 + 620 * rnd() ** 1.6], kind: [rnd() * 9, rnd() < 0.5 ? -1 : 1] }));
  for (const c of list) c.at[1] += c.at[3] * 0.45; // flat bases near the same height
  const geo = new THREE.InstancedBufferGeometry(), cloud = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4), kind = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -0.62, 0, 1, -0.62, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('cloud', cloud); geo.setAttribute('kind', kind); geo.instanceCount = count;
  const eye = new THREE.Vector3();
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, uniforms: { uEye: { value: eye }, uSpan: { value: span }, uHaze: { value: new THREE.Color(haze) } } }));
  mesh.name = 'clouds'; mesh.frustumCulled = false; mesh.renderOrder = 0.5;
  let sorted = [Infinity, 0, 0];
  const wrap = (/** @type {number} */ v) => v - span * Math.round(v / span);
  return {
    mesh,
    /** The eye: x east, y north, h up, m. The farthest are drawn first; the order is looked at again every 400 m. */
    look(x, y, h) {
      eye.set(x, h, -y);
      if (Math.hypot(x - sorted[0], y - sorted[1], h - sorted[2]) < 400) return;
      sorted = [x, y, h];
      const d = (/** @type {typeof list[0]} */ c) => Math.hypot(wrap(c.at[0] - x), c.at[1] - h, wrap(c.at[2] + y));
      list.sort((a, b) => d(b) - d(a)).forEach((c, i) => { cloud.array.set(c.at, i * 4); kind.array.set(c.kind, i * 2); });
      cloud.needsUpdate = kind.needsUpdate = true;
    },
  };
}
