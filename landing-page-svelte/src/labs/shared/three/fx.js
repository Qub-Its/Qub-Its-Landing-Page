// Tyre smoke for the replays of the flight labs. Takes THREE as a parameter (needs InstancedBufferAttribute,
// InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial). What is drawn depends only on the time, so the replay can
// run backwards or jump.

const LIFE = 2.6, PUFFS = 16;
const VERT = `
attribute float aAlpha;
varying vec2 vUv; varying float vAlpha;
void main() {
  vUv = uv; vAlpha = aAlpha;
  vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  c.xy += position.xy * length(instanceMatrix[0].xyz);
  gl_Position = projectionMatrix * c;
}`;
const frag = (/** @type {number[]} */ color) => `
varying vec2 vUv; varying float vAlpha;
void main() {
  float r = 2.0 * length(vUv - 0.5);
  gl_FragColor = vec4(vec3(${color.slice(0, 3).map((v) => v.toFixed(2)).join(', ')}), vAlpha * ${(color[3] ?? 1).toFixed(2)} * smoothstep(1.0, 0.1, r));
  #include <colorspace_fragment>
}`;
const hash = (/** @type {number} */ n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

/**
 * World: three.js axes with x east, y up, −z north.
 * @param {any} THREE @param {number} [max] puffs at the same time @param {number[]} [color] red, green, blue and how solid, 0 to 1
 * @returns {any} InstancedMesh; userData.update(contacts, t, wind) with contacts = [{ t, x, y, vx, vy, strength }] in metres east and north
 */
export function buildSmoke(THREE, max = 64, color = [0.72, 0.74, 0.76]) {
  const geo = new THREE.PlaneGeometry(1, 1), alpha = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
  geo.setAttribute('aAlpha', alpha);
  const mesh = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag(color), transparent: true, depthWrite: false }), max), m = new THREE.Matrix4();
  mesh.name = 'smoke'; mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.count = 0;
  mesh.userData.update = (contacts, t, wind = { x: 0, y: 0 }) => {
    let n = 0;
    for (const c of contacts) for (let i = 0; i < PUFFS && n < max; i++) {
      const born = c.t + i * 0.025, age = t - born;
      if (age < 0 || age > LIFE) continue;
      const seed = c.t * 7 + i * 3.7 + c.x, k = age / LIFE;
      // The wheel drags the smoke along for a moment; then the wind takes it.
      const slide = 0.12 * (1 - Math.exp(-age / 0.35)), size = (1.5 + 5.5 * Math.sqrt(k)) * (0.6 + 0.6 * c.strength) * (0.8 + 0.4 * hash(seed));
      const x = c.x + c.vx * (i * 0.025 + slide) + wind.x * age * 0.7 + (hash(seed + 1) - 0.5) * 1.5 * k * 3, y = c.y + c.vy * (i * 0.025 + slide) + wind.y * age * 0.7 + (hash(seed + 2) - 0.5) * 1.5 * k * 3;
      m.makeScale(size, size, size); m.setPosition(x, 0.35 * size + 1.4 * k * (0.5 + hash(seed + 3)), -y);
      mesh.setMatrixAt(n, m); alpha.array[n] = (0.2 + 0.35 * c.strength) * (1 - k) ** 1.5; n++;
    }
    mesh.count = n;
    if (n) { mesh.instanceMatrix.needsUpdate = true; alpha.needsUpdate = true; }
  };
  return mesh;
}
