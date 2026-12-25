// Small lights for the labs' 3D views, each group in one draw: the lamps of a runway and those of an aircraft (position
// lights, strobes, red beacons, landing lights). Takes THREE as a parameter (needs BufferAttribute, BufferGeometry, Points,
// ShaderMaterial).

const VERT = `
attribute vec3 tint;
attribute float size;
uniform float uPx, uMax;
varying vec3 vTint;
varying float vA;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  float px = size * uPx / max(0.5, -p.z);
  // Too small to be drawn at its size: fainter instead, so far lamps do not twinkle.
  vTint = tint; vA = min(1.0, px / 1.6);
  gl_PointSize = size > 0.0 ? clamp(px, 1.6, uMax) : 0.0;
  if (size <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAG = `
varying vec3 vTint;
varying float vA;
void main() {
  float r = 2.0 * length(gl_PointCoord - 0.5), core = smoothstep(0.42, 0.18, r), halo = pow(max(0.0, 1.0 - r), 2.0);
  gl_FragColor = vec4(mix(vTint, vec3(1.0), core * 0.75), vA * max(core, 0.55 * halo));
  #include <colorspace_fragment>
}`;
const RGB = /** @type {Record<string, number[]>} */ ({ white: [1, 0.93, 0.78], yellow: [1, 0.62, 0.1], red: [1, 0.03, 0.02], green: [0.05, 1, 0.35], cold: [0.85, 0.93, 1] });

/** @param {any} THREE @param {{ at: number[], colour: string, size: number }[]} list size: of the glow, m @param {number} max px */
function points(THREE, list, max) {
  const geo = new THREE.BufferGeometry(), put = (/** @type {number[]} */ v, /** @type {number} */ n) => new THREE.BufferAttribute(new Float32Array(v), n);
  geo.setAttribute('position', put(list.flatMap((l) => l.at), 3)); geo.setAttribute('tint', put(list.flatMap((l) => RGB[l.colour]), 3)); geo.setAttribute('size', put(list.map((l) => l.size), 1));
  const o = new THREE.Points(geo, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, uniforms: { uPx: { value: 1000 }, uMax: { value: max } } }));
  o.frustumCulled = false; o.renderOrder = 2; return o;
}

/** Edge, threshold and end lights. Same frame as the runway: x right, −z along. @param {any} THREE @param {ReturnType<typeof import('../world/runway.js').runwayLayout>} layout */
export function buildRunwayLamps(THREE, layout) {
  const o = points(THREE, [...layout.lights.edge, ...layout.lights.threshold, ...layout.lights.end].map((l) => ({ at: [l.cross, 0.35, -l.along], colour: l.color, size: 0.8 })), 14);
  o.name = 'runwayLamps'; return o;
}

/**
 * Lamps of an aircraft, in the axes of its model. `beat`: beacon = red flash, strobe = double white flash, on = steady.
 * @param {any} THREE @param {{ at: number[], colour: string, size: number, beat?: 'on'|'beacon'|'strobe'|'landing' }[]} list
 */
export function buildAircraftLamps(THREE, list) {
  const o = points(THREE, list, 90), size = o.geometry.attributes.size; o.name = 'lamps';
  return {
    points: o,
    /** @param {number} t s @param {boolean} landing the landing lights are on @param {number} [pxPerRad] height of the picture in pixels per radian */
    set(t, landing, pxPerRad) {
      if (pxPerRad) o.material.uniforms.uPx.value = pxPerRad;
      const b = ((t % 1.2) + 1.2) % 1.2, s = ((t % 1.1) + 1.1) % 1.1;
      list.forEach((l, i) => { size.array[i] = l.beat === 'beacon' ? (b < 0.16 ? l.size : 0) : l.beat === 'strobe' ? (s < 0.05 || (s > 0.13 && s < 0.18) ? l.size : 0) : l.beat === 'landing' ? (landing ? l.size : 0) : l.size; });
      size.needsUpdate = true;
    },
  };
}
