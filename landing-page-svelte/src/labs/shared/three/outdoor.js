// The world outside the cockpit for the flight labs: sky, fields, runway, hills, airport buildings and PAPI. Camera-relative:
// setEye() puts the world at minus the eye position and the camera stays at the origin, so nothing jitters kilometres away
// from the threshold. Takes THREE as a parameter (needs BackSide, BufferAttribute, BufferGeometry, Color, EqualStencilFunc,
// Fog, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Points, Scene, ShaderMaterial, SphereGeometry, Texture, Vector2–4).
// Scene axes: x east, y up, −z north.
import { papiState } from '../world/runway.js';
import { buildClouds } from './clouds.js';
import { buildRunwayLamps } from './lamps.js';
import { buildRunway } from './runway.js';
import { buildScenery } from './scenery.js';
import { createSite, SITE_FOG } from './site.js';

const RAD = Math.PI / 180;
/** Colours of the day and distances of the haze, m. */
const DAY = { zenith: 0x2f6fae, sky: 0x86b4d8, haze: 0xc3d3dc, fogNear: 1200, fogFar: 17000 };

/** Direction of the sun. */
export const SUN = [-0.35, 0.5, 0.5].map((v) => v / Math.hypot(-0.35, 0.5, 0.5));

const SKY_VERT = 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
const SKY_FRAG = `
uniform vec3 uZenith, uSky, uHaze, uSun;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float e = max(d.y, 0.0);
  vec3 c = mix(uHaze, uSky, smoothstep(0.0, 0.16, e));
  c = mix(c, uZenith, smoothstep(0.12, 0.75, e));
  float s = max(dot(d, uSun), 0.0);
  c += vec3(1.0, 0.92, 0.75) * (pow(s, 1500.0) * 1.2 + pow(s, 12.0) * 0.10);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
// Airport plain: a patchwork of fields with grass grain close by. Without texture on the ground the flare gives no
// sense of height or speed. Coordinates come from the eye's position, so the plane itself never moves.
const GROUND_VERT = 'varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const GROUND_FRAG = `
uniform vec3 uFog;
uniform vec2 uEye, uAlong;   // eye: metres along and across the runway; runway direction in x, z
uniform vec3 uRunway;        // length, half width of the mown strip, –
uniform float uFogNear, uFogFar;
varying vec3 vWorld;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 q = vWorld.xz;
  vec2 r = uEye + vec2(dot(q, uAlong), dot(q, vec2(-uAlong.y, uAlong.x))); // along, across
  float px = max(length(fwidth(r)), 1e-3), d = length(q);
  // Fields: rows of different widths, turned a little from the runway, with darker hedges between them.
  vec2 f = vec2(r.x * 0.966 - r.y * 0.259, r.x * 0.259 + r.y * 0.966) + 14.0 * vec2(noise(r / 310.0), noise(r / 270.0 + 9.0));
  float row = floor(f.y / 340.0);
  float w = 260.0 + 300.0 * hash(vec2(row, 3.0));
  vec2 cell = vec2(floor(f.x / w + hash(vec2(row, 7.0))), row);
  float t = hash(cell + 17.0), v = hash(cell + 31.0);
  vec3 field = mix(vec3(0.125, 0.185, 0.062), vec3(0.235, 0.225, 0.105), smoothstep(0.45, 1.0, t));
  field = mix(field, vec3(0.085, 0.150, 0.050), smoothstep(0.35, 0.0, t)) * (0.86 + 0.28 * v);
  vec2 g = vec2(fract(f.x / w + hash(vec2(row, 7.0))) * w, fract(f.y / 340.0) * 340.0);
  float edge = min(min(g.x, w - g.x), min(g.y, 340.0 - g.y));
  field = mix(field * 0.62, field, smoothstep(2.5, 2.5 + max(5.0, 1.5 * px), edge + 0.7 * px));
  // Mown strip around the runway.
  float strip = smoothstep(uRunway.y + 40.0, uRunway.y, abs(r.y)) * smoothstep(-420.0, -340.0, r.x) * smoothstep(uRunway.x + 420.0, uRunway.x + 340.0, r.x);
  float mow = mix(0.5, step(0.5, fract(r.y / 24.0)), 1.0 - smoothstep(3.0, 12.0, px));
  vec3 col = mix(field, vec3(0.150, 0.215, 0.080) * (0.95 + 0.10 * mow), strip);
  // Grain at three scales, each gone before it gets smaller than the pixel.
  float grain = (noise(r / 60.0) - 0.5) * 0.30 * (1.0 - smoothstep(25.0, 60.0, px))
    + (noise(r / 9.0) - 0.5) * 0.30 * (1.0 - smoothstep(4.0, 9.0, px)) + (noise(r / 1.6) - 0.5) * 0.28 * (1.0 - smoothstep(0.7, 1.6, px));
  col *= 1.0 + grain;
  gl_FragColor = vec4(mix(col, uFog, smoothstep(uFogNear, uFogFar, d)), 1.0);
  #include <colorspace_fragment>
}`;
const LIGHT_VERT = `
attribute vec3 tint;
uniform float uPxPerRad, uMin;
varying vec3 vTint;
void main() {
  vTint = tint;
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * p;
  gl_PointSize = clamp(2.2 * uPxPerRad / max(1.0, -p.z), uMin, 60.0);
}`;
const LIGHT_FRAG = `
varying vec3 vTint;
void main() {
  float r = 2.0 * length(gl_PointCoord - 0.5);
  float a = smoothstep(1.0, 0.35, r);
  gl_FragColor = vec4(mix(vTint, vec3(1.0), 0.3 * smoothstep(0.4, 0.0, r)), a);
  #include <colorspace_fragment>
}`;

/** @typedef {import('../world/runway.js').Runway} Runway */
/** @typedef {ReturnType<typeof import('../world/runway.js').runwayLayout>} Layout */
/** Frees the geometries and materials of a branch. @param {any} root */
export const disposeTree = (root) => root.traverse((/** @type {any} */ o) => { o.geometry?.dispose(); o.material?.dispose(); });

/** @param {any} THREE @param {{ runway: Runway, layout: Layout, airport?: import('../world/airports.js').Airport, haze?: number, rich?: boolean }} o airport: draws its real surroundings; rich: clouds and runway lamps (THREE needs what clouds.js and lamps.js need) */
export function buildOutdoor(THREE, { runway, layout, airport, haze = DAY.haze, rich = false }) {
  const scene = new THREE.Scene(), world = new THREE.Group();
  scene.add(world); scene.fog = new THREE.Fog(haze, DAY.fogNear, DAY.fogFar);
  /** Drawn only where no part of a cockpit was drawn before (see cockpit-view.js). */
  const behind = (/** @type {any} */ root) => { root.traverse((/** @type {any} */ o) => { if (o.material) Object.assign(o.material, { stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0 }); }); return root; };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 24), new THREE.ShaderMaterial({
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthTest: false, depthWrite: false,
    uniforms: { uZenith: { value: new THREE.Color(DAY.zenith) }, uSky: { value: new THREE.Color(DAY.sky) }, uHaze: { value: new THREE.Color(haze) }, uSun: { value: new THREE.Vector3(...SUN) } },
  }));
  sky.renderOrder = -2; sky.frustumCulled = false; scene.add(behind(sky));

  // In pieces: seen from a few metres up, two triangles this large sometimes disappear when they are clipped.
  // The ground writes no depth and is drawn before the runway, so the two can lie in the same plane.
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(110000, 110000, 16, 16), new THREE.ShaderMaterial({
    vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, depthWrite: false,
    uniforms: { uFog: { value: new THREE.Color(haze) }, uFogNear: { value: DAY.fogNear }, uFogFar: { value: DAY.fogFar }, uEye: { value: new THREE.Vector2() }, uAlong: { value: new THREE.Vector2() }, uRunway: { value: new THREE.Vector3() } },
  }));
  ground.rotation.x = -Math.PI / 2; ground.renderOrder = -1; ground.frustumCulled = false; scene.add(behind(ground));

  const clouds = rich ? buildClouds(THREE, { haze }) : null;
  if (clouds) scene.add(behind(clouds.mesh));
  let lamps = /** @type {any} */ (null);

  const lightMat = () => new THREE.ShaderMaterial({ vertexShader: LIGHT_VERT, fragmentShader: LIGHT_FRAG, transparent: true, depthWrite: false, uniforms: { uPxPerRad: { value: 1000 }, uMin: { value: 5 } } });
  let site = /** @type {ReturnType<typeof createSite>|null} */ (null), field = /** @type {any} */ (null), papi = /** @type {any} */ (null), whites = -1, sinH = 0, cosH = 1, minPx = 5;
  // PAPI: four lights, white or red from the eye's angle.
  const setPapi = (/** @type {number} */ n) => {
    if (n === whites) return;
    whites = n;
    const { tint } = papi.geometry.attributes;
    // Unit 0 is next to the runway and has the highest angle: the whites start at the far side.
    for (let i = 0; i < 4; i++) { const w = i >= 4 - n; tint.setXYZ(i, 1, w ? 0.96 : 0.012, w ? 0.86 : 0.01); }
    tint.needsUpdate = true;
  };
  /** Builds the airport of a runway in place of the one before. @param {Runway} next @param {Layout} plan @param {import('../world/airports.js').Airport} [real] without it, or without a site, the made-up plain */
  function place(next, plan, real) {
    if (site) { world.remove(site.group); scene.remove(site.ground); site.dispose(); site = null; }
    const far = real?.site ? SITE_FOG : DAY;
    scene.fog.near = far.fogNear; scene.fog.far = far.fogFar; ground.visible = !real?.site;
    if (field) { world.remove(field); disposeTree(field); }
    runway = next; sinH = Math.sin(next.hdg * RAD); cosH = Math.cos(next.hdg * RAD); whites = -1;
    ground.material.uniforms.uAlong.value.set(sinH, -cosH); ground.material.uniforms.uRunway.value.set(plan.length, 150, 0);
    field = new THREE.Group(); field.rotation.y = -next.hdg * RAD;
    field.add(buildRunway(THREE, plan, { fog: haze, fogNear: far.fogNear, fogFar: far.fogFar }));
    if (!real?.site) field.add(buildScenery(THREE, plan, { haze }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(plan.papi.flatMap((p) => [p.cross, 1, -p.along])), 3)); geo.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(12), 3));
    papi = new THREE.Points(geo, lightMat()); papi.frustumCulled = false; papi.renderOrder = 1; papi.visible = plan.papi.length > 0; papi.material.uniforms.uMin.value = minPx; field.add(papi);
    if (rich) { lamps = buildRunwayLamps(THREE, plan); field.add(lamps); }
    world.add(behind(field));
    if (real?.site) {
      const here = site = createSite(THREE, real, { fog: haze, sky: DAY.sky, sun: new THREE.Vector3(...SUN) });
      world.add(behind(here.group)); scene.add(behind(here.ground));
      // Sea, hills and houses arrive a moment later; the flight does not wait for them.
      here.load().then(() => { behind(here.group); });
    }
  }
  place(runway, layout, airport);

  return {
    scene, place,
    /** The world seen from a point: x east, y north, h up, m. @param {number} fov vertical, deg @param {number} heightPx of the picture */
    setEye(x, y, h, fov, heightPx) {
      world.position.set(-x, -h, y);
      ground.position.y = -h;
      const along = x * sinH + y * cosH;
      ground.material.uniforms.uEye.value.set(along, x * cosH - y * sinH);
      site?.look(x, y, h);
      clouds?.look(x, y, h);
      setPapi(papiState(runway, along, h));
      papi.material.uniforms.uPxPerRad.value = heightPx / (2 * Math.tan((fov * RAD) / 2));
      if (lamps) lamps.material.uniforms.uPx.value = papi.material.uniforms.uPxPerRad.value;
    },
    /** Of a real airport: height of the ground as drawn (null: the level of the runway), and houses hidden around a point. */
    surface: (/** @type {number} */ x, /** @type {number} */ y) => site?.surface(x, y) ?? null,
    clearHouses(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) { site?.clearHouses(x, y, r); },
    /** Smallest size of a light, px. */
    setLightSize(/** @type {number} */ px) { minPx = px; papi.material.uniforms.uMin.value = px; },
    /** Something else that stands in the world (x east, y up, −z north). @param {any} object */
    add(object) { world.add(behind(object)); },
    whites: () => whites,
    dispose() { site?.dispose(); disposeTree(scene); },
  };
}
