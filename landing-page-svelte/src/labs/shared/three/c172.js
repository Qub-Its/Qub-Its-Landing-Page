// Procedural Cessna 172 for the labs' 3D views: high wing with struts, fixed gear with fairings, generic white with a blue
// band. Windows, doors and paint are drawn on the skin by the shader (gloss.js). Takes the THREE namespace as a parameter
// (needs what airframe.js, propeller.js and lamps.js need, plus BoxGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry).
// Metres, nose toward −z, right wing +x, up +y, centre of gravity at the origin; the wheels stand at y = −1.1.
import { body, rod, skin, smoothTable, turned, wedge, wheel, wing } from './airframe.js';
import { gloss } from './gloss.js';
import { buildAircraftLamps } from './lamps.js';
import { buildPropeller } from './propeller.js';

const WHEEL_Y = -1.1;
/** Centre of the propeller, and its radius (76 in across): the tips pass 0.29 m above the ground. */
export const PROP_172 = { y: 0.155, z: -2.24, radius: 0.965 };
/** Right half of the outline seen from above, for the shadow: [right, forward]. */
export const OUTLINE_172 = [[0, 2.4], [0.4, 2.1], [0.55, 0.9], [0.55, 0.46], [2.95, 0.46], [5.3, 0.24], [5.5, 0], [5.5, -0.6], [5.3, -0.9], [2.95, -1.17], [0.55, -1.17], [0.44, -2], [0.12, -4.5], [1.6, -4.85], [1.72, -5.1], [1.7, -5.75], [0.1, -5.76], [0, -5.9]];

// Fuselage: [station, half width, bottom, top, squareness].
const BODY = [[-2.16, 0.24, -0.16, 0.30, 2.2], [-2.1, 0.40, -0.30, 0.345, 2.6], [-1.9, 0.475, -0.42, 0.375, 3], [-1.4, 0.525, -0.50, 0.405, 3.2], [-0.86, 0.55, -0.55, 0.43, 3.4], [-0.74, 0.55, -0.56, 0.47, 3.4], [-0.36, 0.55, -0.58, 0.79, 3.6], [0.2, 0.555, -0.6, 0.83, 3.8], [1.1, 0.545, -0.58, 0.81, 3.6],
  [1.95, 0.42, -0.42, 0.52, 3], [3.2, 0.265, -0.18, 0.40, 2.5], [4.8, 0.115, 0.04, 0.31, 2.2], [5.55, 0.03, 0.14, 0.26, 2]];

/** Paint of the fuselage: windows, band, doors and cowling. */
const PAINT = `
  float ax = abs(p.x); vec2 s = vec2(p.z, p.y);
  float mid = mix(-0.13, 0.205, smoothstep(0.6, 5.0, p.z)), wide = mix(0.115, 0.028, smoothstep(-2.0, 4.6, p.z));
  c = mix(c, vec3(0.012, 0.115, 0.255), labBox(vec2(0.0, p.y), vec2(0.0, mid), vec2(1.0, wide), 0.0) * step(-2.08, p.z));
  c = mix(c, vec3(0.55, 0.60, 0.64), labBox(vec2(0.0, p.y), vec2(0.0, mid - wide * 1.75), vec2(1.0, wide * 0.28), 0.0) * step(-2.08, p.z));
  if (ax > 0.40) {
    float door = labHalf(s, vec2(-0.66, 0.44), vec2(0.34, -0.36)) * labBox(s, vec2(-0.1, 0.565), vec2(0.545, 0.155), 0.05), rear = labBox(s, vec2(0.83, 0.56), vec2(0.31, 0.145), 0.07) * labHalf(s, vec2(1.16, 0.56), vec2(-0.5, -0.24));
    glass = max(door, rear);
    float jamb = max(max(labLine(p.z, 0.485, 0.012), labLine(p.z, -0.56, 0.012)) * step(-0.40, p.y) * step(p.y, 0.72), labLine(p.y, -0.40, 0.012) * step(-0.56, p.z) * step(p.z, 0.485));
    c *= 1.0 - 0.65 * jamb; c = mix(c, vec3(0.05), labBox(s, vec2(0.36, 0.27), vec2(0.07, 0.016), 0.012));
  }
  glass = max(glass, labBox(vec2(p.x, p.z), vec2(0.0, -0.57), vec2(0.475, 0.185), 0.05) * step(0.45, p.y));
  glass = max(glass, labBox(vec2(p.x, p.z), vec2(0.0, 1.55), vec2(0.40, 0.34), 0.08) * step(0.5, p.y));
  c *= 1.0 - 0.6 * max(labLine(p.z, -0.885, 0.012), labLine(p.y, 0.02, 0.010) * step(p.z, -0.885));
  // Air inlets, and the dark inside of the cowling's mouth.
  if (p.z < -2.0) { float inlet = labBox(vec2(ax, p.y), vec2(0.245, 0.135), vec2(0.105, 0.062), 0.05); c = mix(c, vec3(0.008), inlet); c = mix(c, vec3(0.008), labBox(p.xy, vec2(0.0, -0.225), vec2(0.11, 0.04), 0.035)); }
`;
const WING_PAINT = `
  c = mix(c, vec3(0.012, 0.115, 0.255), labBox(vec2(abs(p.x), 0.0), vec2(5.02, 0.0), vec2(0.17, 1.0), 0.0));
  c *= 1.0 - 0.35 * max(labLine(abs(p.x), 1.35, 0.01), max(labLine(abs(p.x), 2.96, 0.012), labLine(p.z, 0.05, 0.008)));
`;

/** @param {any} THREE @param {number[]} [sun] direction towards the sun, for the reflections */
export function buildC172(THREE, sun = [-0.44, 0.63, 0.63]) {
  const mat = (color, extra = {}, shine = {}) => gloss(new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0, ...extra }), sun, shine);
  const white = mat(0xf1f4f6), pale = mat(0xe2e7ea), metal = mat(0xaab3ba, { roughness: 0.3 }, { mirror: 0.35 }), dark = new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.85 }), accent = mat(0x1d5f8d);
  const g = new THREE.Group(); g.name = 'C172';
  const add = (name, geo, material, pos = [0, 0, 0], parent = g) => { const m = new THREE.Mesh(geo, material); m.name = name; m.position.set(...pos); parent.add(m); return m; };

  // ---- fuselage: rings closer together where the shape changes
  const stations = []; for (let z = BODY[0][0]; z < 5.54; z += z < -1.9 ? 0.03 : z < -0.95 ? 0.16 : z < -0.3 ? 0.04 : z < 1.1 ? 0.2 : z < 2.1 ? 0.1 : 0.35) stations.push(z); stations.push(5.55);
  add('fuselage', body(THREE, BODY, stations, 48), mat(0xf1f4f6, {}, { paint: PAINT }));

  const surface = (name, a, b, thick, material = pale, parent = g) => { const w = wedge(THREE, a, b, thick); return add(name, w.geometry, material, w.at, parent); };
  const lift = (/** @type {number} */ x) => 0.79 + Math.abs(x) * 0.03; // dihedral
  const sail = mat(0xf1f4f6, {}, { paint: WING_PAINT });
  for (const side of /** @type {const} */ ([-1, 1])) {
    const s = side < 0 ? 'L' : 'R', X = (/** @type {number} */ x) => side * x;
    add(`wing${s}`, wing(THREE, [[0, lift(0), -0.46, 0.75, 0.115], [2.95, lift(2.95), -0.46, 0.75, 0.115], [5.2, lift(5.2), -0.25, 0.63, 0.075], [5.38, lift(5.38) + 0.004, -0.2, 0.62, 0.062], [5.47, lift(5.47) + 0.01, -0.1, 0.6, 0.04], [5.52, lift(5.5) + 0.018, 0.06, 0.56, 0.012]], side), sail);
    surface(`flap${s}`, [X(0.6), lift(0.6), 0.76, 0.42], [X(2.9), lift(2.9), 0.76, 0.42], 0.042);
    surface(`aileron${s}`, [X(2.98), lift(2.98), 0.755, 0.41], [X(5.32), lift(5.32), 0.635, 0.29], 0.032);
    add(`stab${s}`, wing(THREE, [[0, 0.23, 4.5, 5.32, 0.05], [1.55, 0.23, 4.8, 5.32, 0.036], [1.68, 0.23, 4.92, 5.31, 0.024], [1.74, 0.232, 5.08, 5.29, 0.008]], side), white);
    // Strut with its fairings, spring leg, wheel under its fairing, step.
    add('', rod(THREE, [X(0.5), -0.46, 0.08], [X(2.72), lift(2.72) - 0.03, 0.05], 0.03, 2.6), white); add('', new THREE.SphereGeometry(0.07, 10, 8).scale(1.3, 0.7, 2.2), white, [X(2.7), lift(2.7) - 0.05, 0.05]);
    add('', rod(THREE, [X(0.42), -0.52, 0.42], [X(1.24), -0.9, 0.42], 0.045, 2.4, 0.03), white);
    const hub = new THREE.Group(); hub.name = `wheel${s}`; hub.position.set(X(1.275), WHEEL_Y + 0.215, 0.42); g.add(hub);
    const w = wheel(THREE, 0.215, 0.15); add('', w.tyre, dark, [0, 0, 0], hub); add('', w.hub, metal, [0, 0, 0], hub);
    add('', spat(THREE, 0.115, 0.17, 0.42), white, [X(1.275), WHEEL_Y + 0.285, 0.42]);
    add('', new THREE.BoxGeometry(0.12, 0.015, 0.16), dark, [X(0.62), -0.62, 0.3]);
  }
  surface('elevator', [-1.68, 0.23, 5.34, 0.42], [1.68, 0.23, 5.34, 0.42], 0.028);

  // ---- fin with its dorsal fairing, and rudder on a hinge that leans aft
  add('fin', wing(THREE, [[0.2, 0, 3.1, 5.17, 0.012], [0.4, 0, 3.95, 5.21, 0.03], [0.52, 0, 4.45, 5.24, 0.05], [1.5, 0, 5.12, 5.52, 0.036], [1.6, 0, 5.24, 5.55, 0.022], [1.64, 0, 5.36, 5.55, 0.006]], 1, (a, u, z, v) => [-v, a, z]), white);
  const tilt = new THREE.Group(); tilt.position.set(0, 0.22, 5.18); tilt.rotation.x = 0.26; g.add(tilt);
  const rud = (y, c, t) => [[-0.006, y, c], [0.006, y, c], [t, y, 0], [-t, y, 0]];
  add('rudder', skin(THREE, [rud(-0.02, 0.5, 0.045), rud(0.9, 0.44, 0.035), rud(1.38, 0.36, 0.02)], { caps: true }).toNonIndexed(), accent, [0, 0, 0], tilt);

  // ---- nose gear, exhaust, antennas, propeller
  add('', rod(THREE, [0, -0.5, -1.2], [0, WHEEL_Y + 0.42, -1.26], 0.032), metal); add('', new THREE.BoxGeometry(0.02, 0.2, 0.07), metal, [0, -0.66, -1.17]);
  const front = new THREE.Group(); front.name = 'wheelN'; front.position.set(0, WHEEL_Y + 0.185, -1.26); g.add(front);
  const w = wheel(THREE, 0.185, 0.13); add('', w.tyre, dark, [0, 0, 0], front); add('', w.hub, metal, [0, 0, 0], front); add('', spat(THREE, 0.1, 0.15, 0.36), white, [0, WHEEL_Y + 0.26, -1.26]);
  add('', rod(THREE, [0.18, -0.48, -1.45], [0.2, -0.66, -1.36], 0.032), dark);
  add('', rod(THREE, [0, 0.8, 0.95], [0, 1.02, 1.12], 0.007), dark); add('', new THREE.BoxGeometry(0.02, 0.13, 0.12), white, [0, 0.9, 0.5]);
  for (const x of [-1, 1]) add('', rod(THREE, [0, 1.5, 5.3], [x * 0.42, 1.56, 5.62], 0.006), dark); // VOR whiskers
  const prop = new THREE.Group(); prop.name = 'prop'; prop.position.set(0, PROP_172.y, PROP_172.z); g.add(prop);
  add('spinner', turned(THREE, [[0, -0.30], [0.05, -0.275], [0.105, -0.2], [0.15, -0.08], [0.165, 0.06]], 20), metal, [0, 0, 0.04], prop);
  const blades = buildPropeller(THREE, { radius: PROP_172.radius }); blades.mesh.renderOrder = 2; prop.add(blades.mesh);

  // ---- lamps: position lights and strobes at the tips, beacon on the fin, landing light in the left wing
  const lamps = buildAircraftLamps(THREE, [
    { at: [-5.55, lift(5.5), 0.1], colour: 'red', size: 0.2 }, { at: [5.55, lift(5.5), 0.1], colour: 'green', size: 0.2 }, { at: [0, 0.2, 5.75], colour: 'white', size: 0.16 },
    { at: [-5.56, lift(5.5), 0.22], colour: 'cold', size: 0.55, beat: 'strobe' }, { at: [5.56, lift(5.5), 0.22], colour: 'cold', size: 0.55, beat: 'strobe' },
    { at: [0, 1.7, 5.5], colour: 'red', size: 0.55, beat: 'beacon' }, { at: [-3.1, lift(3.1) - 0.01, -0.47], colour: 'white', size: 0.5, beat: 'landing' }]);
  g.add(lamps.points);

  g.userData.nodes = Object.fromEntries(['aileronL', 'aileronR', 'elevator', 'rudder', 'flapL', 'flapR', 'wheelL', 'wheelR', 'wheelN'].map((n) => [n, g.getObjectByName(n)]));
  g.userData.propeller = blades; g.userData.lamps = lamps;
  return g;
}

/** Fairing of a wheel: round in front, drawn out behind. @param {any} THREE */
function spat(THREE, w, h, l) {
  const at = smoothTable([[-1, 0.03], [-0.92, 0.42], [-0.7, 0.8], [-0.3, 1], [0.2, 0.95], [0.8, 0.6], [1.35, 0.2], [1.6, 0.02]]), n = 14;
  return skin(THREE, [-1, -0.95, -0.88, -0.75, -0.5, -0.2, 0.15, 0.5, 0.9, 1.3, 1.6].map((z) => { const [, k] = at(z); return Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return [Math.cos(a) * w * k, Math.sin(a) * h * k + (z > 0 ? z * 0.03 : 0), z * l]; }); }), { caps: true });
}

const RAD = Math.PI / 180, unit = (/** @type {number} */ v) => Math.min(1, Math.max(-1, v || 0));
/**
 * @param {any} model from buildC172
 * @param {{ aileron?: number, elevator?: number, rudder?: number, flaps?: number, rpm?: number, dt?: number, roll?: number, t?: number, landing?: boolean, pxPerRad?: number }} c
 *   aileron, elevator, rudder −1…1 (+ = roll right, nose up, nose right); flaps in degrees; dt = s since the last picture;
 *   roll = metres rolled by the wheels since then; t = clock of the lamps, s
 */
export function setC172Controls(model, { aileron = 0, elevator = 0, rudder = 0, flaps = 0, rpm = 0, dt = 0, roll = 0, t = 0, landing = false, pxPerRad }) {
  const n = model.userData.nodes, a = unit(aileron), e = unit(elevator), up = (v) => v * (v > 0 ? 15 : 20) * RAD, f = Math.min(30, Math.max(0, flaps)); // less travel down than up
  n.aileronR.rotation.x = up(-a); n.aileronL.rotation.x = up(a);
  n.elevator.rotation.x = -e * 25 * RAD; n.rudder.rotation.y = unit(rudder) * 17 * RAD;
  // The flaps slide back on their tracks while they go down.
  for (const o of [n.flapL, n.flapR]) { o.rotation.x = f * RAD; o.userData.z ??= o.position.z; o.position.z = o.userData.z + f * 0.004; }
  for (const o of [n.wheelL, n.wheelR]) o.rotation.x = (o.rotation.x - roll / 0.215) % (2 * Math.PI);
  n.wheelN.rotation.x = (n.wheelN.rotation.x - roll / 0.185) % (2 * Math.PI);
  model.userData.propeller.turn(rpm, dt); model.userData.lamps.set(t, landing, pxPerRad);
}
