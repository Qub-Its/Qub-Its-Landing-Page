// Surroundings of a real airport for the labs' 3D views: sea and land from its terrain picture, hills, the other runways,
// and approximate buildings. Takes THREE as a parameter (needs BoxGeometry, BufferAttribute, BufferGeometry, Color, Group,
// Mesh, MeshBasicMaterial, ShaderMaterial, Texture, Vector2, Vector3, Vector4).
// Axes of the group: x east, −z north, y up, metres from the landing threshold.
import { buildRunway } from './runway.js';
import { offset } from '../world/airports.js';
import { fromRunway, runwayFrame, runwayLayout } from '../world/runway.js';
import { createTerrain, FAR_M, loadPicture, NEAR_M, terrainUrl } from '../world/terrain.js';

const RAD = Math.PI / 180, STRIPS = 4;
/** Clear air of a real airport: the hills are part of the view. */
export const SITE_FOG = { fogNear: 2500, fogFar: 36000 };

const VERT = `
varying vec3 vWorld, vNormal2;
varying float vHigh;
uniform float uBase;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz; vHigh = w.y - uBase; vNormal2 = normal;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = `
uniform vec3 uFog, uSky, uSun, uHill;
uniform vec2 uEye;                 // eye: metres east and north of the airport
uniform float uFogNear, uFogFar, uNear, uFar;
uniform sampler2D uMask;
uniform vec4 uStrip[${STRIPS}];    // runways: start (east, north) and direction
uniform float uLen[${STRIPS}];
uniform vec3 uApron;               // terminal: east, north, radius
uniform vec4 uField;               // taxiway: distance and side; half width of the grass; 1 = steep or low ground is green
uniform vec2 uWild;                // heights between which the town gives way to the hills
varying vec3 vWorld, vNormal2;
varying float vHigh;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 q = vWorld.xz, p = uEye + vec2(q.x, -q.y); // east, north
  float px = max(length(fwidth(p)), 1e-3), d = length(q);

  // Water: the detailed picture near the airport, the wide one beyond. A little noise hides the pixels of the coast.
  vec2 wob = (vec2(noise(p / 70.0), noise(p / 70.0 + 31.0)) - 0.5) * 24.0;
  vec3 wide = texture2D(uMask, 0.5 + 0.5 * (p + wob) / uFar).rgb;
  float inNear = 1.0 - smoothstep(0.90, 0.98, max(abs(p.x), abs(p.y)) / uNear);
  float wet = mix(wide.g, texture2D(uMask, 0.5 + 0.5 * (p + wob) / uNear).r, inNear), soft = clamp(px / 60.0, 0.06, 0.45);
  float water = smoothstep(0.5 - soft, 0.5 + soft, wet) * (1.0 - smoothstep(4.0, 12.0, vHigh));

  // Each half is worked out only where it shows.
  vec3 col = vec3(0.0);
  if (water < 0.995) {
  // City: blocks of roofs and gardens between streets, each detail gone before it gets smaller than the pixel.
  vec2 c = vec2(p.x * 0.94 + p.y * 0.34, p.y * 0.94 - p.x * 0.34), size = vec2(190.0, 95.0), block = floor(c / size), in_ = fract(c / size) * size;
  float street = min(min(in_.x, size.x - in_.x), min(in_.y, size.y - in_.y));
  float kind = hash(block + 5.0), lot = hash(floor(c / vec2(24.0, 32.0)) + 11.0), near_ = 1.0 - smoothstep(10.0, 26.0, px), mid = 1.0 - smoothstep(35.0, 110.0, px);
  vec3 roof = mix(vec3(0.20, 0.19, 0.17), mix(vec3(0.36, 0.34, 0.31), vec3(0.25, 0.15, 0.11), step(0.62, lot)), lot);
  vec3 town = mix(vec3(0.205, 0.205, 0.175), mix(vec3(0.13, 0.155, 0.085), roof, step(0.38, lot)), near_);
  town *= 1.0 + (kind - 0.5) * 0.45 * mid;
  town = mix(town, vec3(0.115, 0.118, 0.122), (1.0 - smoothstep(5.0, 6.0 + px, street)) * mid * 0.85);
  vec3 green = mix(vec3(0.085, 0.135, 0.050), vec3(0.150, 0.170, 0.075), noise(p / 160.0));
  float parks = smoothstep(0.60, 0.72, noise(p / 900.0 + 3.0) * 0.8 + noise(p / 260.0) * 0.2);
  if (uField.w > 0.0) {
    // A green valley: red roofs among trees and coffee, ravines, and further down only scattered villages.
    float steep = smoothstep(0.975, 0.92, normalize(vNormal2).y), down = smoothstep(-15.0, -130.0, vHigh + 70.0 * (noise(p / 1500.0) - 0.5)), patch_ = noise(p / 620.0 + 3.0) * 0.65 + noise(p / 190.0) * 0.35;
    town = mix(town, town * vec3(1.22, 0.96, 0.80), 0.8);
    parks = max(max(smoothstep(0.50, 0.60, patch_), steep), down * smoothstep(0.30, 0.42, patch_));
    green = mix(mix(green, vec3(0.105, 0.165, 0.050), noise(p / 340.0 + 21.0)), vec3(0.062, 0.110, 0.036), max(steep * 0.7, 0.6 * smoothstep(0.55, 0.75, noise(p / 240.0 + 5.0))));
  }
  col = mix(town, green, parks);
  // Hills are bare or wooded.
  if (vHigh > 30.0) {
    vec3 wild = mix(uHill, vec3(0.070, 0.105, 0.045), smoothstep(0.42, 0.68, noise(p / 620.0) * 0.6 + noise(p / 170.0) * 0.4));
    col = mix(col, wild, smoothstep(uWild.x, uWild.y, vHigh + (uWild.y - uWild.x) * 0.6 * (noise(p / 1300.0) - 0.5)));
  }
  // Marsh and beach along the coast.
  col = mix(col, vec3(0.24, 0.21, 0.13), smoothstep(0.10, 0.42, wet));

  // Airport: grass around the runways with a taxiway on each side, concrete by the terminal.
  float strip = 1e6, taxi = 0.0, side = 0.0;
  for (int i = 0; i < ${STRIPS}; i++) {
    if (uLen[i] < 1.0) continue;
    vec2 v = p - uStrip[i].xy; float a = dot(v, uStrip[i].zw), cross_ = v.x * uStrip[i].w - v.y * uStrip[i].z, x = abs(cross_), out_ = max(0.0, max(-a, a - uLen[i]));
    strip = min(strip, length(vec2(x, out_)));
    side = max(side, uField.y == 0.0 ? 1.0 : step(0.0, cross_ * uField.y));
    taxi = max(taxi, (1.0 - smoothstep(uField.x < 60.0 ? 5.0 : 11.0, (uField.x < 60.0 ? 6.0 : 12.0) + px, abs((uField.y == 0.0 ? x : cross_ * uField.y) - uField.x))) * step(out_, 0.5) * min(1.0, 12.0 / max(px, 0.01)));   // thinner than a pixel: it fades, it does not spread
  }
  float apron = 1.0 - smoothstep(uApron.z, uApron.z + 40.0, length(p - uApron.xy));
  vec3 grass = mix(vec3(0.150, 0.190, 0.080), vec3(0.215, 0.200, 0.105), noise(p / 90.0));
  if (uField.w > 0.0) grass = mix(vec3(0.120, 0.205, 0.055), vec3(0.165, 0.215, 0.080), noise(p / 90.0));
  col = mix(col, grass, 1.0 - smoothstep(uField.z, uField.z * 1.24, strip));
  col = mix(col, vec3(0.215, 0.215, 0.205) * (0.94 + 0.12 * hash(floor(p / 15.0)) * near_), max(side * apron * step(min(110.0, uField.x), strip), taxi));

  float grain = 0.0;
  if (px < 60.0) grain += (noise(p / 60.0) - 0.5) * 0.22 * (1.0 - smoothstep(25.0, 60.0, px));
  if (px < 9.0) grain += (noise(p / 9.0) - 0.5) * 0.26 * (1.0 - smoothstep(4.0, 9.0, px));
  if (px < 1.6) grain += (noise(p / 1.6) - 0.5) * 0.26 * (1.0 - smoothstep(0.7, 1.6, px));
  col *= 1.0 + grain;
  // Slopes: brighter towards the sun. Level ground keeps its colour.
  col *= clamp(1.0 + 1.5 * (dot(normalize(vNormal2), uSun) - uSun.y), 0.45, 1.6);
  }

  if (water > 0.005) {
  // The sea mirrors the sky at low angles; ripples up close keep the sense of speed.
  float flat_ = 1.0 - clamp(-vWorld.y / max(length(vWorld), 1.0), 0.0, 1.0);
  float ripple = (noise(p / vec2(7.0, 11.0)) - 0.5) * (1.0 - smoothstep(3.0, 9.0, px)) + (noise(p / vec2(46.0, 70.0)) - 0.5) * (1.0 - smoothstep(18.0, 55.0, px)) + 0.6 * (noise(p / 700.0) - 0.5);
  vec3 sea = mix(vec3(0.030, 0.085, 0.105), uSky, 0.08 + 0.62 * pow(flat_, 7.0)) * (1.0 + 0.32 * ripple);
  col = mix(col, sea, water);
  }
  gl_FragColor = vec4(mix(col, uFog, smoothstep(uFogNear, uFogFar, d)), 1.0);
  #include <colorspace_fragment>
}`;

/** Side of the relief grid, points. */
const N = 121;
const spread = (/** @type {number} */ i) => { const u = (2 * i) / (N - 1) - 1; return FAR_M * 0.98 * (0.29 * u + 0.71 * u ** 3); };

/** Hills only: level ground and sea are the plane. Where the ground also falls below the runway, all of it. @param {any} THREE @param {ReturnType<typeof createTerrain>} terrain @param {number} ox @param {number} oy threshold, from the centre of the picture */
export function reliefGeometry(THREE, terrain, ox, oy) {
  const pos = new Float32Array(N * N * 3), normal = new Float32Array(N * N * 3), high = new Float32Array(N * N), index = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, x = spread(i), y = spread(j), e = 160, h = terrain.height(x, y);
    const dx = (terrain.height(x + e, y) - terrain.height(x - e, y)) / (2 * e), dy = (terrain.height(x, y + e) - terrain.height(x, y - e)) / (2 * e), l = Math.hypot(dx, dy, 1);
    high[k] = h; pos.set([x - ox, h, -(y - oy)], k * 3); normal.set([-dx / l, 1 / l, dy / l], k * 3);
  }
  for (let j = 0; j + 1 < N; j++) for (let i = 0; i + 1 < N; i++) {
    const a = j * N + i, b = a + 1, c = a + N, d = c + 1;
    if (terrain.below || Math.max(high[a], high[b], high[d]) > 3) index.push(a, b, d);
    if (terrain.below || Math.max(high[a], high[d], high[c]) > 3) index.push(a, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); geo.setIndex(index);
  return geo;
}

/**
 * Buildings, trees, terminal and the towers of the centre, as one mesh with baked colours; the same every time.
 * @param {any} THREE @param {import('../world/airports.js').Airport} airport @param {ReturnType<typeof createTerrain>|null} terrain null: only the terminal and the towers
 */
export function buildCity(THREE, airport, terrain, { houses = 1500, trees = 500, seed = 23 } = {}) {
  const site = /** @type {import('../world/airports.js').Site} */ (airport.site), rw = airport.runway, start = /** @type {any} */ (rw), [ox, oy] = offset(site.ref, start);
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), linear = (/** @type {number} */ hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
  const pos = /** @type {number[]} */ ([]), col = /** @type {number[]} */ ([]);
  const face = (/** @type {number[][]} */ P, /** @type {number[]} */ c, /** @type {number} */ k) => { for (let i = 1; i + 1 < P.length; i++) { pos.push(...P[0], ...P[i], ...P[i + 1]); for (let n = 0; n < 3; n++) col.push(c[0] * k, c[1] * k, c[2] * k); } };
  /** x east, y north of the threshold; w across, d deep, turned like a street of that heading. */
  const box = (x, y, w, d, base, top, hdg, c, roof = c) => {
    const s = Math.sin(hdg * RAD), k = Math.cos(hdg * RAD), p = (i, j, h) => [x + (i * w * k) / 2 + (j * d * s) / 2, h, -(y - (i * w * s) / 2 + (j * d * k) / 2)];
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) { const [a, b] = ring[i], [e, f] = ring[(i + 1) % 4]; face([p(a, b, base), p(e, f, base), p(e, f, top), p(a, b, top)], c, [0.8, 0.62, 0.6, 1][i]); }
    face(ring.map(([a, b]) => p(a, b, top)), roof, 1.05);
  };
  /** Houses, to hide those in the way: x, y, half diagonal, first and last vertex. */
  const footprints = /** @type {number[][]} */ ([]);
  const strips = [start, ...airport.others].map((r) => ({ r, at: offset(start, r), o: { along: 0, cross: 0 } }));
  /** Metres from the nearest runway. */
  const clear = (/** @type {number} */ x, /** @type {number} */ y) => { let m = Infinity; for (const { r, at, o } of strips) { runwayFrame(r, x - at[0], y - at[1], o); m = Math.min(m, Math.hypot(o.cross, Math.max(0, -o.along - (r.displacedM ?? 0), o.along - r.lengthM))); } return m; };
  const f = { along: 0, cross: 0 };
  /** Nothing may stand near the glide path. */
  const underPath = (x, y, top) => { runwayFrame(rw, x, y, f); return f.along > 0 || Math.abs(f.cross) > 220 || top < (rw.aimM - f.along) * Math.tan(rw.gpDeg * RAD) - 30; };

  const walls = [0xb9b3a6, 0xa39d92, 0xc9c5bb, 0x9a8f80, 0xb08f78].map(linear), roofs = [0x6f6a63, 0x85807a, 0x7b4f3e, 0x5b5d60].map(linear);
  const terminal = offset(start, site.terminal), course = rw.hdg;
  if (terrain) {
    const p = { x: 0, y: 0 };
    for (let made = 0, tries = 0; made < houses + trees && tries < 40000; tries++) {
      // Most of them where the approach passes, the rest around the airport.
      fromRunway(rw, -5200 + rnd() * (rw.lengthM + 7600), (rnd() < 0.5 ? -1 : 1) * 2600 * rnd() ** 1.5, p);
      const x = p.x, y = p.y, X = x + ox, Y = y + oy;
      if (clear(x, y) < (site.clear ?? 540) || Math.hypot(x - terminal[0], y - terminal[1]) < (site.hangars ? 420 : site.hall ? 480 : 700) || terrain.water(X, Y) || terrain.water(X + 45, Y) || terrain.water(X - 45, Y) || terrain.water(X, Y + 45) || terrain.water(X, Y - 45)) continue;
      const h = terrain.height(X, Y);
      if (made++ < houses) {
        const big = rnd() < 0.12, w = big ? 35 + 50 * rnd() : 11 + 9 * rnd(), top = h + (big ? 8 + 10 * rnd() : 5 + 6 * rnd());
        if (underPath(x, y, top)) { const d = big ? 30 + 40 * rnd() : 10 + 8 * rnd(), first = pos.length / 3; box(x, y, w, d, h - 5, top, 110, walls[Math.floor(rnd() * 5)], roofs[Math.floor(rnd() * 4)]); footprints.push([x, y, Math.hypot(w, d) / 2, first, pos.length / 3]); }
      } else {
        const size = 7 + 7 * rnd(), g = linear([0x35502a, 0x2c4826, 0x43592f][Math.floor(rnd() * 3)]);
        if (underPath(x, y, h + size)) for (let i = 0; i < 5; i++) { const q = (k) => { const t = (k / 5) * 2 * Math.PI; return [x + Math.cos(t) * size * 0.36, h + size * 0.2, -(y + Math.sin(t) * size * 0.36)]; }; face([q(i), q(i + 1), [x, h + size, -y]], g, 0.75 - 0.35 * Math.cos(((i + 0.5) / 5) * 2 * Math.PI)); }
      }
    }
  }
  // Terminal: a main hall, four piers and the control tower.
  const glass = linear(0x8d9aa3), white = linear(0xcfd2d0), s = Math.sin(course * RAD), k = Math.cos(course * RAD), put = (a, c) => [terminal[0] + a * s + c * k, terminal[1] + a * k - c * s];
  const at = (/** @type {number} */ a, /** @type {number} */ c) => { const p = fromRunway(rw, a, c, { x: 0, y: 0 }); return /** @type {[number, number]} */ ([p.x, p.y]); };
  if (site.hangars) {
    // Rows of small hangars with coloured roofs, and a low tower at the end of the first.
    const { from, to, rows } = site.hangars, tints = [0xd9d9d4, 0xb4513c, 0xc9ccd0, 0x9a4a38, 0x7f8f9c].map(linear);
    rows.forEach((c, n) => { for (let a = from + 20, i = n; a < to; a += 44, i++) box(...at(a, c), 40, 36, 0, 8 + (i % 3), course, white, tints[(i * 3 + n) % 5]); });
    box(...at(to + 60, rows[0]), 8, 8, 0, 17, course, white); box(...at(to + 60, rows[0]), 12, 12, 17, 21, course, glass, white);
  } else if (site.hall) {
    const { along, cross, length, depth } = site.hall, away = Math.sign(cross), red = linear(0xa8432f);
    box(...at(along, cross), depth, length, 0, 17, course, glass, red); box(...at(along - length * 0.85, cross + away * 40), depth * 1.4, length * 0.5, 0, 15, course, white);
    box(...at(along - length * 1.6, cross + away * 40), depth * 1.4, length * 0.6, 0, 18, course, white);
    box(...at(along - length * 0.5, cross + away * 75), 10, 10, 0, 44, course, white); box(...at(along - length * 0.5, cross + away * 75), 17, 17, 44, 51, course, glass, white);
  } else {
    box(...put(0, 0), 90, 460, 0, 20, course, glass, white);
    for (const [a, c] of [[-190, 120], [-65, 120], [65, 120], [190, 120]]) box(...put(a, c), 170, 28, 0, 12, course, glass, white);
    box(...put(40, -80), 11, 11, 0, 62, course, white); box(...put(40, -80), 19, 19, 62, 70, course, glass, white);
  }
  // The centre of the city: tall in the middle, lower around.
  const tones = [0x8797a3, 0xa9a69d, 0x71808c, 0x9b8f84, 0xb7bcbd].map(linear);
  for (const t of site.towers) {
    const [cx, cy] = offset(start, t);
    for (let i = 0; i < t.n; i++) {
      const a = rnd() * 2 * Math.PI, r = Math.sqrt(rnd()), x = cx + Math.cos(a) * r * t.spread * 0.7, y = cy + Math.sin(a) * r * t.spread, w = 26 + 26 * rnd();
      const h = terrain?.height(x + ox, y + oy) ?? 0, top = h + t.top * (1 - 0.75 * r) * (0.55 + 0.45 * rnd());
      if (terrain?.water(x + ox, y + oy) || !underPath(x, y, top)) continue;
      box(x, y, w, w * (0.8 + 0.5 * rnd()), h - 5, top, 100, tones[Math.floor(rnd() * 5)]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.name = 'city'; m.frustumCulled = false;
  /** Hides the houses less than r metres from a point; r = 0 brings them back. */
  const whole = pos, points = geo.attributes.position; let hidden = false;
  m.userData.clear = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => {
    if (!r && !hidden) return;
    points.array.set(whole); hidden = r > 0;
    if (hidden) for (const [a, b, half, first, last] of footprints) if (Math.hypot(a - x, b - y) < r + half) points.array.fill(0, first * 3, last * 3);
    points.needsUpdate = true;
  };
  return m;
}

/**
 * @param {any} THREE @param {import('../world/airports.js').Airport} airport a real one
 * @param {{ fog: number, sky: number, sun: any }} o sun: unit vector
 * @returns group: goes in the world; ground: goes in the scene, it stays under the eye; load(): adds sea, hills and houses, false if the picture did not arrive
 */
export function createSite(THREE, airport, { fog, sky, sun }) {
  const site = /** @type {import('../world/airports.js').Site} */ (airport.site), start = /** @type {any} */ (airport.runway), [ox, oy] = offset(site.ref, start);
  const strips = [start, ...airport.others].map((r) => { const [x, y] = offset(site.ref, r), s = Math.sin(r.hdg * RAD), k = Math.cos(r.hdg * RAD), d = r.displacedM ?? 0; return { v: new THREE.Vector4(x - s * d, y - k * d, s, k), len: r.lengthM + d }; });
  while (strips.length < STRIPS) strips.push({ v: new THREE.Vector4(), len: 0 });
  const [tx, ty] = offset(site.ref, site.terminal), blank = new THREE.Texture();
  const uniforms = {
    uFog: { value: new THREE.Color(fog) }, uSky: { value: new THREE.Color(sky) }, uSun: { value: sun }, uHill: { value: new THREE.Color(site.hill) }, uEye: { value: new THREE.Vector2() },
    uFogNear: { value: SITE_FOG.fogNear }, uFogFar: { value: SITE_FOG.fogFar }, uNear: { value: NEAR_M }, uFar: { value: FAR_M }, uMask: { value: blank }, uBase: { value: 0 },
    uStrip: { value: strips.map((x) => x.v) }, uLen: { value: strips.map((x) => x.len) }, uApron: { value: new THREE.Vector3(tx, ty, site.hangars ? 150 : site.hall ? 260 : 420) },
    uField: { value: new THREE.Vector4(...(site.taxi ?? [185, 0]), site.grass ?? 420, site.rural ?? 0) }, uWild: { value: new THREE.Vector2(...(site.wild ?? [70, 170])) },
  };
  const material = (/** @type {any} */ o) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, ...o });
  const plane = new THREE.BufferGeometry(), E = 60000;
  plane.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-E, 0, E, E, 0, E, E, 0, -E, -E, 0, -E]), 3)); plane.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); plane.setIndex([0, 1, 2, 0, 2, 3]);
  // Without depth, so the runways can lie in the same plane; after the hills, so what they hide is not worked out.
  const ground = new THREE.Mesh(plane, material({ depthWrite: false })); ground.name = 'site-ground'; ground.renderOrder = -1; ground.frustumCulled = false;
  const group = new THREE.Group(); group.name = 'site';
  for (const r of airport.others) {
    const m = buildRunway(THREE, runwayLayout(r), { fog, ...SITE_FOG }), [x, y] = offset(start, r);
    // Runways that cross lie in the same plane: the one in use is drawn last, over the others.
    m.name = `runway-${r.id}`; m.material.depthWrite = false; m.renderOrder = -0.5; m.rotation.y = -r.hdg * RAD; m.position.set(x, 0, -y); group.add(m);
  }
  let city = buildCity(THREE, airport, null), gone = false, high = /** @type {ArrayLike<number>|null} */ (null); group.add(city);
  return {
    group, ground,
    async load() {
      const url = airport.icao && terrainUrl(airport.icao);
      if (!url) return false;
      let picture;
      try { picture = await loadPicture(url); } catch { return false; }
      if (gone) return false;
      const mask = new THREE.Texture(picture.img); mask.anisotropy = 4; mask.needsUpdate = true; uniforms.uMask.value = mask;
      // Some private browsing modes change the pixels a page reads. The runway is level: if it is not, the hills are left out.
      const terrain = createTerrain(picture.px, 4, airport.icao), honest = [0, 0.25, 0.5, 0.75, 1].every((k) => { const p = fromRunway(start, k * start.lengthM, 0, { x: 0, y: 0 }); return Math.abs(terrain.height(ox + p.x, oy + p.y)) < 2; });
      if (!honest) return true;
      // With ground below the runway the relief is all the land, level parts too: a little behind the runway, which lies in the same plane.
      const hills = new THREE.Mesh(reliefGeometry(THREE, terrain, ox, oy), material(terrain.below ? { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 } : {}));
      if (terrain.below) high = hills.geometry.attributes.position.array;
      ground.visible = !terrain.below; hills.name = 'hills'; hills.renderOrder = -1.5; hills.frustumCulled = false; group.add(hills);
      group.remove(city); city.geometry.dispose(); city.material.dispose(); city = buildCity(THREE, airport, terrain); group.add(city);
      return true;
    },
    /** Height of the ground as it is drawn, m above the runway; null without a relief that covers all the land. @param {number} x @param {number} y from the threshold @returns {number|null} */
    surface(x, y) {
      if (!high) return null;
      const cell = (/** @type {number} */ v) => { let i = 0; while (i < N - 2 && spread(i + 1) <= v) i++; return [i, Math.min(1, Math.max(0, (v - spread(i)) / (spread(i + 1) - spread(i))))]; };
      const [i, u] = cell(x + ox), [j, v] = cell(y + oy), h = (/** @type {number} */ a, /** @type {number} */ b) => /** @type {ArrayLike<number>} */ (high)[((j + b) * N + i + a) * 3 + 1];
      return u >= v ? h(0, 0) + u * (h(1, 0) - h(0, 0)) + v * (h(1, 1) - h(1, 0)) : h(0, 0) + v * (h(0, 1) - h(0, 0)) + u * (h(1, 1) - h(0, 1));
    },
    /** Hides the houses less than r metres from a point; r = 0 brings them back. @param {number} x @param {number} y @param {number} r */
    clearHouses(x, y, r) { city.userData.clear(x, y, r); },
    /** Every frame. @param {number} x eye, metres east of the threshold @param {number} y north @param {number} h up */
    look(x, y, h) { ground.position.y = -h; uniforms.uBase.value = -h; uniforms.uEye.value.set(x + ox, y + oy); },
    dispose() {
      gone = true;
      for (const root of [group, ground]) root.traverse((/** @type {any} */ o) => { o.geometry?.dispose(); o.material?.dispose(); });
      uniforms.uMask.value.dispose(); blank.dispose();
    },
  };
}
