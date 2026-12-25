// Procedural 737-8-type aircraft for the labs' 3D views, in a generic livery. Same conventions as aircraft.js: THREE comes
// as a parameter (needs what airframe.js and lamps.js need, plus BoxGeometry, CylinderGeometry, Group, Mesh,
// MeshStandardMaterial); metres, nose toward −z, right wing +x, up +y, centre of gravity at the origin. The wheels and the
// tail are where the simulation has them (src/labs/tko/lib/aircraft-737.js). Doors at the stations of Boeing's airport
// planning document (D6-58325-6); windows, doors and livery are drawn on the skin by the shader (gloss.js).
import { body, rod, skin, turned, wedge, wheel, wing } from './airframe.js';
import { gloss } from './gloss.js';
import { buildAircraftLamps } from './lamps.js';

const RAD = Math.PI / 180;
/** Flap angle by lever position UP…40, deg (illustrative: the first ones mostly extend). */
export const FLAP_DEG_737 = [0, 4, 8, 14, 18, 22, 28, 33, 40];
/** Right half of the outline seen from above, for the shadow: [right, forward]. */
export const OUTLINE_737 = [[0, 18.3], [1.2, 16.9], [1.88, 14], [1.88, 4.1], [4.1, 2.9], [4.1, 6.1], [5.6, 6.1], [5.6, 2.1], [17.0, -4.0], [17.9, -5.6], [17.6, -6.5], [16.6, -5.6], [5.6, -3.4], [1.88, -3.4], [1.7, -11], [1.2, -14.6], [7, -19.6], [7, -21], [0.6, -20.4], [0, -21.1]];

/** Fuselage: [station, half width, bottom, top, squareness]. The belly rises so that the tail touches the runway at the 11° of the simulation. */
const HULL = [[-18.35, 0.03, -0.40, -0.32, 2], [-18.27, 0.27, -0.62, -0.08, 2], [-17.95, 0.58, -0.92, 0.24, 2], [-17.45, 0.92, -1.18, 0.56, 2], [-16.95, 1.18, -1.35, 0.86, 2.05], [-16.35, 1.40, -1.47, 1.42, 2.15], [-15.8, 1.55, -1.55, 1.83, 2.1], [-14.8, 1.75, -1.62, 2.13, 2], [-13.4, 1.86, -1.65, 2.24, 2], [-12.4, 1.88, -1.65, 2.25, 2],
  [5.6, 1.88, -1.65, 2.25, 2], [6.8, 1.88, -1.62, 2.25, 2], [8, 1.86, -1.47, 2.25, 2], [10, 1.77, -1.09, 2.25, 2], [12, 1.6, -0.72, 2.24, 2], [14.4, 1.3, -0.27, 2.2, 2], [16.5, 0.98, 0.12, 2.13, 2], [18.4, 0.64, 0.55, 2.02, 2], [20, 0.34, 0.98, 1.86, 2], [21, 0.15, 1.33, 1.7, 2], [21.12, 0.03, 1.48, 1.56, 2]];

const PAINT = `
  float ax = abs(p.x); vec2 s = vec2(p.z, p.y);
  // Pale belly, and a blue band that rises to the fin.
  c = mix(c, vec3(0.50, 0.55, 0.60), 1.0 - labHalf(s, vec2(0.0, -0.72), vec2(0.0, 1.0)));
  float sweep = smoothstep(7.5, 16.5, p.z), low = mix(-0.72, 3.0, sweep);
  c = mix(c, vec3(0.018, 0.105, 0.300), labBox(vec2(0.0, p.y), vec2(0.0, -0.66), vec2(1.0, 0.075), 0.0));
  c = mix(c, vec3(0.018, 0.105, 0.300), labHalf(s, vec2(13.2, 0.2), vec2(1.0, 0.62)));
  c = mix(c, vec3(0.13, 0.42, 0.70), labHalf(s, vec2(12.5, 0.2), vec2(1.0, 0.62)) * (1.0 - labHalf(s, vec2(12.85, 0.2), vec2(1.0, 0.62))));
  if (ax > 0.9) {
    // Cabin windows every 20 in, with their frames.
    float n = floor((p.z + 11.7) / 0.508); vec2 q = vec2(p.z + 11.7 - (n + 0.5) * 0.508, p.y - 0.70);
    float row = step(0.0, n) * step(n, 46.5);
    c *= 1.0 - 0.22 * row * labBox(q, vec2(0.0), vec2(0.155, 0.215), 0.12); glass = max(glass, row * labBox(q, vec2(0.0), vec2(0.115, 0.170), 0.09));
    // Doors: entry and service, and two exits over the wing.
    float line = 0.0; vec4 d;
    for (int i = 0; i < 4; i++) {
      d = i == 0 ? vec4(p.x < 0.0 ? -12.9 : -13.25, 0.42, 0.44, 0.93) : i == 1 ? vec4(13.52, 0.72, 0.40, 0.83) : i == 2 ? vec4(-1.64, 0.62, 0.27, 0.50) : vec4(-0.67, 0.62, 0.27, 0.50);
      line = max(line, labBox(s, d.xy, d.zw, 0.12) - labBox(s, d.xy, d.zw - 0.022, 0.10));
      if (i < 2) { glass = max(glass, labBox(s, d.xy + vec2(0.0, 0.32), vec2(0.075, 0.11), 0.06)); c = mix(c, vec3(0.10), labBox(s, d.xy + vec2(0.24, 0.02), vec2(0.09, 0.02), 0.015)); }
    }
    if (p.x > 0.0) line = max(line, max(labBox(s, vec2(-9.82, -0.85), vec2(0.61, 0.52), 0.1) - labBox(s, vec2(-9.82, -0.85), vec2(0.59, 0.50), 0.09), labBox(s, vec2(9.62, -0.42), vec2(0.61, 0.46), 0.1) - labBox(s, vec2(9.62, -0.42), vec2(0.59, 0.44), 0.09)));
    c *= 1.0 - 0.62 * clamp(line, 0.0, 1.0);
  }
  // Windscreen: two panes in front and two on each side, with dark frames.
  if (p.z < -14.9 && p.y > 0.7) {
    float front = labBox(vec2(ax, p.y), vec2(0.475, 1.10), vec2(0.415, 0.235), 0.06) * step(p.z, -16.15), sideA = labBox(s, vec2(-16.12, 1.12), vec2(0.30, 0.25), 0.05) * labHalf(s, vec2(-16.36, 1.1), vec2(1.0, -0.45)) * step(0.93, ax), sideB = labBox(s, vec2(-15.52, 1.13), vec2(0.265, 0.22), 0.07) * labHalf(s, vec2(-15.30, 1.2), vec2(-1.0, -0.55)) * step(0.93, ax);
    glass = max(glass, max(front, max(sideA, sideB)));
  }
  c *= 1.0 - 0.25 * (labLine(p.z, -17.4, 0.02) + labLine(p.z, -12.35, 0.015) + labLine(p.z, 5.6, 0.015));
`;
const WING_PAINT = `
  float a = abs(p.x);
  c = mix(c, vec3(0.50, 0.53, 0.56), smoothstep(-0.02, 0.02, p.z - (-4.05 + (a - 1.5) * 0.526)) );
  c *= 1.0 - 0.3 * max(max(labLine(a, 6.6, 0.02), labLine(a, 11.35, 0.02)), max(labLine(a, 9.0, 0.015), labLine(p.z - (a - 1.5) * 0.36, -0.5, 0.02)));
`;

/** Leading edge of the wing, and the trailing edge of the whole wing with everything retracted, by the distance from the centre line. */
const LE = (/** @type {number} */ x) => -4.2 + (x - 1.5) * 0.526, TE = (/** @type {number} */ x) => (x < 5.7 ? 3.45 : 3.45 + (x - 5.7) * 0.186), UP = (/** @type {number} */ x) => -0.98 + (x - 1.5) * 0.105;
const THICK = (/** @type {number} */ x) => (x < 5.7 ? 0.62 - (x - 1.5) * 0.055 : 0.389 - (x - 5.7) * 0.0245);

/** @param {any} THREE @param {number[]} [sun] direction towards the sun, for the reflections */
export function build737(THREE, sun = [-0.44, 0.63, 0.63]) {
  const mat = (color, extra = {}, shine = {}) => gloss(new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0, ...extra }), sun, shine);
  const hull = mat(0xf0f3f5, {}, { paint: PAINT }), white = mat(0xf0f3f5), belly = mat(0xbcc5cc), grey = mat(0xb4bdc5), sail = mat(0xd5dade, {}, { paint: WING_PAINT }), metal = mat(0xb9c0c6, { roughness: 0.25 }, { mirror: 0.45 }), steel = mat(0x7d868e, { roughness: 0.5 }, { mirror: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x15181b, roughness: 0.85 }), black = new THREE.MeshStandardMaterial({ color: 0x07090b, roughness: 1 }), accent = mat(0x24598f);
  const g = new THREE.Group(), surfaces = /** @type {Record<string, any>} */ ({}); g.name = '737-8';
  const add = (name, geo, material, [x, y, z] = [0, 0, 0], parent = g) => { const m = new THREE.Mesh(geo, material); m.name = name; m.position.set(x, y, z); parent.add(m); return m; };

  // ---- fuselage in three lengths, and the fairing under the wing
  const part = (name, from, to, step) => { const z = []; for (let v = from; v < to - step * 0.4; v += step) z.push(v); z.push(to); add(name, body(THREE, HULL, z, 40, false), hull); };
  part('noseCone', -18.35, -12.4, 0.2); part('fuselage', -12.4, 5.6, 6); part('tailCone', 5.6, 21.12, 0.86);
  add('fairing', body(THREE, [[-5.6, 0.4, -1.72, -1.2, 2.2], [-4.4, 1.5, -1.9, -0.9, 2.6], [-2.5, 1.98, -1.94, -0.6, 3], [1.8, 1.98, -1.94, -0.6, 3], [3.6, 1.6, -1.86, -0.8, 2.6], [5.4, 0.4, -1.70, -1.2, 2.2]], [-5.6, -5, -4.4, -3.6, -2.5, -0.5, 1.8, 2.7, 3.6, 4.5, 5.4], 28), belly);

  /** Surface hinged on a swept edge; rotation.x + = trailing edge down. `chord` at both ends. */
  const hinge = (name, parent, side, [x0, y0, z0, c0], [x1, y1, z1, c1], thick, material = grey) => {
    const pivot = new THREE.Group(), turn = Math.atan2(z1 - z0, x1 - x0), tilt = Math.atan2(y1 - y0, x1 - x0), half = Math.hypot(x1 - x0, z1 - z0, y1 - y0) / 2;
    pivot.position.set(side * (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); pivot.rotation.set(0, -side * turn, side * tilt, 'YZX'); parent.add(pivot);
    surfaces[name] = add(name, wedge(THREE, [-side * half, 0, 0, c0], [side * half, 0, 0, c1], thick).geometry, material, [0, 0, 0], pivot);
  };

  for (const side of /** @type {const} */ ([-1, 1])) {
    const s = side < 0 ? 'L' : 'R', X = (/** @type {number} */ x) => side * x;
    // ---- wing: 25° of sweep, 6° of dihedral; the flaps and the aileron sit behind it
    const st = (/** @type {number} */ x, cut = 0) => [x, UP(x), LE(x), TE(x) - cut, THICK(x)];
    add(`wing${s}`, wing(THREE, [st(0.6, 1.25), st(5.55, 1.25), st(5.56, 0.15), st(5.95, 0.15), st(5.96, 1.12), st(11.2, 1.0), st(11.21, 0.1), st(11.65, 0.1), st(11.66, 0.62), st(15.4, 0.5), st(15.41), st(16.6), [16.95, UP(16.95) + 0.01, 4.05, TE(16.95), 0.1]], side), sail);
    hinge(`flapIn${s}`, g, side, [1.9, UP(1.9) + 0.02, 2.22, 1.25], [5.5, UP(5.5) + 0.02, 2.22, 1.25], 0.13); hinge(`flap${s}`, g, side, [6.0, UP(6) + 0.02, TE(6) - 1.1, 1.12], [11.15, UP(11.15) + 0.02, TE(11.15) - 0.98, 1.0], 0.1);
    hinge(`aileron${s}`, g, side, [11.7, UP(11.7) + 0.015, TE(11.7) - 0.6, 0.62], [15.35, UP(15.35) + 0.01, TE(15.35) - 0.48, 0.5], 0.055);
    hinge(`spoiler${s}`, g, side, [2.9, UP(2.9) + 0.42, 1.25, 1.0], [5.3, UP(5.3) + 0.30, 1.3, 0.95], 0.03); hinge(`spoilerOut${s}`, g, side, [6.2, UP(6.2) + 0.27, 1.55, 0.85], [10.8, UP(10.8) + 0.19, 2.6, 0.72], 0.03);
    // Leading edge: a Krueger flap by the body and one long slat outside the engine.
    const slat = (name, x0, x1) => { const o = new THREE.Group(); o.name = name; g.add(o); surfaces[name] = o; const nose = (x) => FOILNOSE.map(([c, v]) => [X(x), UP(x) + v * THICK(x) * 1.02, LE(x) - 0.012 + c * 0.62]); add('', skin(THREE, side > 0 ? [nose(x0), nose(x1)] : [nose(x1), nose(x0)], { caps: true }), metal, [0, 0, 0], o); };
    slat(`slatIn${s}`, 2.15, 3.7); slat(`slat${s}`, 6.0, 16.3);
    for (const x of [3.3, 6.75, 9.5]) add('', skin(THREE, [[-0.9, 0.05], [-0.4, 0.8], [0.4, 1], [1.4, 0.7], [2.3, 0.1]].map(([z, k]) => Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * Math.PI; return [X(x) + Math.cos(a) * 0.17 * k, UP(x) - THICK(x) * 0.36 - 0.06 + Math.sin(a) * 0.2 * k, TE(x) - 1.7 + z]; })), { caps: true }), grey); // flap tracks
    // Split winglet: a tall blade up and a short one down.
    const root = [16.95, UP(16.95)], blade = (name, pts) => { const rings = pts.map(([x, y, le, te, t, out]) => { const r = Math.hypot(out, 1); return BLADE.map(([c, v]) => [X(x) - (side * v * t) / r, y + (v * t * out) / r, le + (te - le) * c]); }); add(name, skin(THREE, side > 0 ? rings : rings.reverse(), { caps: true }), accent); };
    blade(`winglet${s}`, [[root[0] - 0.02, root[1] - 0.02, 4.05, 6.25, 0.1, 6], [17.2, root[1] + 0.10, 4.25, 6.3, 0.08, 1.2], [17.42, root[1] + 0.42, 4.6, 6.4, 0.06, 0.4], [17.86, root[1] + 2.35, 6.15, 6.95, 0.03, 0.22], [17.88, root[1] + 2.45, 6.4, 6.98, 0.01, 0.22]]);
    blade(`wingletLow${s}`, [[17.0, root[1] + 0.05, 4.7, 6.2, 0.05, -1], [17.3, root[1] - 0.35, 5.0, 6.25, 0.045, -0.8], [17.72, root[1] - 1.18, 5.95, 6.6, 0.02, -0.5], [17.75, root[1] - 1.25, 6.15, 6.62, 0.008, -0.5]]);
    // Tailplane.
    add(`stab${s}`, wing(THREE, [[0.2, 1.24, 15.6, 18.75, 0.2], [6.75, 2.03, 19.45, 20.25, 0.075], [6.98, 2.06, 19.75, 20.3, 0.03], [7.05, 2.07, 20.0, 20.3, 0.008]], side), grey);
    hinge(`elevator${s}`, g, side, [0.75, 1.32, 18.86, 0.95], [6.7, 2.03, 20.22, 0.5], 0.06, grey);

    // ---- engine: flattened under and well ahead of the wing, with the saw-tooth edge of the outer nozzle
    const e = new THREE.Group(); e.name = `engine${s}`; e.position.set(X(4.83), -1.18, -4.1); g.add(e);
    const flat = (geo) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setY(i, p.getY(i) * 0.965); geo.computeVertexNormals(); return geo; };
    add('', flat(turned(THREE, [[0.98, -1.98], [1.08, -1.75], [1.17, -1.3], [1.215, -0.7], [1.215, 0.1]], 36)), white, [0, 0, 0], e); add('', flat(turned(THREE, [[0.885, -1.45], [0.875, -1.8], [0.905, -2.02], [0.945, -2.07], [0.985, -2.0]], 36)), metal, [0, 0, 0], e);
    add('', turned(THREE, [[0.885, -0.9], [0.885, -1.5]].reverse(), 28), steel, [0, 0, 0], e); add('', turned(THREE, [[1.04, 0.05], [1.0, 0.95]], 28), dark, [0, 0, 0], e); // behind the sleeve, seen with the reverse open
    const nozzle = turned(THREE, [[1.215, 0.1], [1.16, 0.7], [1.08, 1.15], [0.99, 1.5], [0.955, 1.62]], 36), p = nozzle.attributes.position; let last = -Infinity; for (let i = 0; i < p.count; i++) last = Math.max(last, p.getZ(i));
    for (let i = 0, k = 0; i < p.count; i++) if (p.getZ(i) > last - 0.01 && k++ % 2) p.setZ(i, last - 0.17);
    surfaces[`reverser${s}`] = add(`reverser${s}`, flat(nozzle), white, [0, 0, 0], e);
    add('', turned(THREE, [[0.72, 1.0], [0.66, 1.7], [0.52, 2.35]], 24), metal, [0, 0, 0], e); add('', turned(THREE, [[0.44, 1.9], [0.36, 2.4], [0.18, 2.85], [0.01, 3.0]], 20), steel, [0, 0, 0], e);
    const back = new THREE.CylinderGeometry(0.88, 0.88, 0.04, 28); back.rotateX(Math.PI / 2); add('', back, black, [0, 0, -1.05], e); const hot = new THREE.CylinderGeometry(0.7, 0.7, 0.04, 20); hot.rotateX(Math.PI / 2); add('', hot, black, [0, 0, 1.5], e);
    // Fan: 18 swept blades and a spinner with a white mark, all one mesh per colour so that it can turn.
    const fan = new THREE.Group(); fan.name = `fan${s}`; fan.position.z = -1.36; e.add(fan); surfaces[`fan${s}`] = fan;
    const blades = []; for (let i = 0; i < 18; i++) { const at = (r, w, sweep) => { const a = (i / 18) * 2 * Math.PI + sweep; return [Math.cos(a) * r - Math.sin(a) * w, Math.sin(a) * r + Math.cos(a) * w]; }, row = [[0.24, 0.05, 0, 0.09], [0.5, 0.1, 0.03, 0.1], [0.72, 0.13, 0.09, 0.07], [0.87, 0.12, 0.2, 0.05]]; for (let k = 0; k < 3; k++) { const [r0, w0, s0, d0] = row[k], [r1, w1, s1, d1] = row[k + 1], A = [...at(r0, -w0, s0), d0], B = [...at(r0, w0, s0), -d0], C = [...at(r1, w1, s1), -d1], D = [...at(r1, -w1, s1), d1]; blades.push(A, B, C, A, C, D); } }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(blades.flat()), 3)); fg.computeVertexNormals(); const bm = steel.clone(); gloss(bm, sun, { mirror: 0.25 }); bm.side = 2; add('', fg, bm, [0, 0, 0], fan);
    add('', turned(THREE, [[0.01, -0.44], [0.1, -0.38], [0.2, -0.2], [0.26, 0.02]], 20), dark, [0, 0, 0], fan);
    const mark = []; for (let i = 0; i < 9; i++) { const q = (k, r) => { const a = k * 0.42, z = -0.44 + 0.5 * (r / 0.26) ** 1.5; return [Math.cos(a) * r * 1.03, Math.sin(a) * r * 1.03, z - 0.012]; }, r = 0.06 + i * 0.018; mark.push(q(i, r), q(i, r + 0.045), q(i + 1, r + 0.063), q(i, r), q(i + 1, r + 0.063), q(i + 1, r + 0.018)); }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(mark.flat()), 3)); mg.computeVertexNormals(); add('', mg, new THREE.MeshStandardMaterial({ color: 0xffffff, side: 2 }), [0, 0, 0], fan);
    // Pylon: from the top of the nacelle to under the leading edge.
    add('', skin(THREE, [[-1.2, 1.1, 1.2, 0.03], [-0.5, 1.05, 1.36, 0.13], [0.8, 0.95, 1.42, 0.17], [2.0, 0.55, 1.05, 0.16], [3.4, 0.42, 0.8, 0.05]].map(([z, lo, hi, w]) => [[w, lo, z], [w, hi, z], [-w, hi, z], [-w, lo, z]].map(([x, y, q]) => [x, y - 0.12, q])), { caps: true }), white, [0, 0, 0], e);
    // Strake on the inner side of the nacelle.
    add('', new THREE.BoxGeometry(0.03, 0.26, 0.9), white, [-side * 0.86, 0.95, -0.9], e).rotation.z = side * 0.8;
  }

  // ---- fin with its long dorsal root, and rudder
  const stand = (a, u, z, v) => [-v, a, z];
  add('fin', wing(THREE, [[2.02, 0, 10.2, 18.2, 0.05], [2.75, 0, 13.7, 18.4, 0.17], [3.3, 0, 14.85, 18.6, 0.2], [9.2, 0, 18.75, 20.25, 0.09], [9.4, 0, 19.0, 20.3, 0.05], [9.46, 0, 19.35, 20.3, 0.01]], 1, stand), accent);
  const slope = Math.atan2(2.1, 7.45), post = new THREE.Group(); post.position.set(0, 1.95, 18.18); post.rotation.x = slope; g.add(post);
  const rud = (y, c, t) => [[-0.01, y, c], [0.01, y, c], [t, y, -0.03], [-t, y, -0.03]];
  surfaces.rudder = add('rudder', skin(THREE, [rud(0.2, 1.42, 0.13), rud(7.74, 0.7, 0.045)], { caps: true }).toNonIndexed(), accent, [0, 0, 0], post);
  add('', rod(THREE, [0, 2.2, -8.5], [0, 2.52, -8.2], 0.03, 5), white); add('', rod(THREE, [0, -1.6, -7.2], [0, -1.92, -7.0], 0.03, 5), white); // antennas
  for (const side of [-1, 1]) add('', rod(THREE, [side * 1.32, -0.05, -16.9], [side * 1.5, -0.08, -17.05], 0.02), metal); // pitot tubes

  // ---- landing gear: each leg swings on its pivot; the bottom of the tyres is at the contact points of the simulation
  const gear = new THREE.Group(); gear.name = 'gear'; g.add(gear);
  const leg = (name, x, z, pivot, contact, radius, width, twin) => {
    const strut = new THREE.Group(), h = pivot - contact - radius, nose = name === 'legN'; strut.name = name; strut.position.set(x, pivot, z); gear.add(strut); surfaces[name] = strut; strut.userData.y = pivot;
    add('', rod(THREE, [0, 0.25, 0], [0, -h * 0.62, 0], nose ? 0.1 : 0.15), white, [0, 0, 0], strut); add('', rod(THREE, [0, -h * 0.55, 0], [0, -h, 0], nose ? 0.06 : 0.095), metal, [0, 0, 0], strut);
    add('', rod(THREE, [-twin, -h, 0], [twin, -h, 0], 0.07), steel, [0, 0, 0], strut); // axle
    const aft = nose ? -1 : 1; add('', rod(THREE, [0, -h * 0.5, 0.1 * aft], [0, -h * 0.74, 0.32 * aft], 0.035), steel, [0, 0, 0], strut); add('', rod(THREE, [0, -h * 0.74, 0.32 * aft], [0, -h * 0.97, 0.08 * aft], 0.035), steel, [0, 0, 0], strut); // torsion links
    add('', nose ? rod(THREE, [0, -h * 0.35, 0], [0, 0.1, -0.9], 0.05) : rod(THREE, [0, -h * 0.4, 0], [-Math.sign(x) * 1.0, 0.1, 0], 0.06), steel, [0, 0, 0], strut); // brace
    if (nose) { for (const d of [-1, 1]) { const door = add('', new THREE.BoxGeometry(0.03, 0.42, 1.5), belly, [d * 0.42, -0.42, 0.35], strut); door.rotation.z = d * 0.12; } }
    else add('', new THREE.BoxGeometry(0.04, h * 0.62, 0.62), belly, [Math.sign(x) * 0.24, -h * 0.28, 0], strut);
    const roll = new THREE.Group(); roll.name = `wheels${name.slice(3)}`; roll.position.y = -h; strut.add(roll); surfaces[roll.name] = roll; roll.userData.r = radius;
    const w = wheel(THREE, radius, width); for (const dx of [-twin, twin]) { add('', w.tyre, dark, [dx, 0, 0], roll); add('', w.hub, metal, [dx, 0, 0], roll); }
  };
  leg('legN', 0, -14.4, -1.25, -2.9, 0.34, 0.2, 0.2); leg('legL', -2.86, 1.2, -0.85, -3.0, 0.56, 0.37, 0.43); leg('legR', 2.86, 1.2, -0.85, -3.0, 0.56, 0.37, 0.43);
  // Retracted, the outer main wheels close their own wells.
  const wells = new THREE.Group(); wells.name = 'wells'; g.add(wells); surfaces.wells = wells;
  for (const x of [-0.72, 0.72]) { const pit = new THREE.CylinderGeometry(0.6, 0.6, 0.03, 26), cap = new THREE.CylinderGeometry(0.33, 0.33, 0.04, 20); add('', pit, dark, [x, -1.945, 1.2], wells); add('', cap, steel, [x, -1.955, 1.2], wells); }

  // ---- lamps: position lights and strobes at the tips and the tail, red beacons above and below, landing lights in the wing roots
  const tip = UP(17) + 0.2, lamps = buildAircraftLamps(THREE, [
    { at: [-17.3, tip, 4.35], colour: 'red', size: 0.55 }, { at: [17.3, tip, 4.35], colour: 'green', size: 0.55 }, { at: [0, 1.52, 21.3], colour: 'white', size: 0.45 },
    { at: [-17.35, tip, 4.6], colour: 'cold', size: 1.7, beat: 'strobe' }, { at: [17.35, tip, 4.6], colour: 'cold', size: 1.7, beat: 'strobe' }, { at: [0, 1.52, 21.35], colour: 'cold', size: 1.4, beat: 'strobe' },
    { at: [0, 2.36, -1.2], colour: 'red', size: 1.5, beat: 'beacon' }, { at: [0, -2.02, -1.2], colour: 'red', size: 1.5, beat: 'beacon' },
    { at: [-2.35, UP(2.35), LE(2.35) - 0.5], colour: 'white', size: 1.5, beat: 'landing' }, { at: [2.35, UP(2.35), LE(2.35) - 0.5], colour: 'white', size: 1.5, beat: 'landing' }]);
  g.add(lamps.points);
  g.userData.surfaces = surfaces; g.userData.lamps = lamps;
  return g;
}

/** Nose of the airfoil, for the slats, and a thin symmetrical one, for the winglets: [share of the chord, height in thicknesses]. */
const FOILNOSE = [[0, 0], [0.06, 0.32], [0.3, 0.62], [1, 0.93], [0.96, 0.8], [0.4, 0.3], [0.32, -0.22], [0.1, -0.2]];
const BLADE = [[0, 0], [0.08, 0.7], [0.3, 1], [0.7, 0.7], [1, 0.08], [1, -0.08], [0.7, -0.7], [0.3, -1], [0.08, -0.7]];

/**
 * Poses the moving parts. Same values as setControls() of aircraft.js; `extension` of the gear goes from 0, up, to 1, down.
 * @param {any} model
 * @param {{ aileron?: number, elevator?: number, flaps?: number, extension?: number, spoilers?: number, reverse?: number, rudder?: number, compression?: { n: number, l: number, r: number }, fan?: number, rolled?: number, t?: number, landing?: boolean, pxPerRad?: number }} c
 *   fan = angle of the fans, rad; rolled = distance covered by the wheels, m; t = clock of the lamps, s
 */
export function set737Controls(model, { aileron = 0, elevator = 0, flaps = 0, extension = 1, spoilers = 0, reverse = 0, rudder = 0, compression = { n: 0, l: 0, r: 0 }, fan = 0, rolled = 0, t = 0, landing = false, pxPerRad } = {}) {
  const s = model.userData.surfaces, unit = (v) => Math.min(1, Math.max(-1, Number.isFinite(v) ? v : 0)), up = Math.max(0, unit(spoilers)), out = Math.max(0, unit(extension)), deg = Math.max(0, flaps), ease = Math.min(1, deg / 14);
  s.aileronR.rotation.x = -unit(aileron) * 20 * RAD; s.aileronL.rotation.x = unit(aileron) * 20 * RAD; s.rudder.rotation.y = unit(rudder) * 25 * RAD;
  for (const k of ['L', 'R']) {
    s[`elevator${k}`].rotation.x = -unit(elevator) * 22 * RAD;
    // The flaps first run back along their tracks and then turn down; the slats come forward and down.
    for (const f of [s[`flap${k}`], s[`flapIn${k}`]]) { f.rotation.x = deg * RAD; f.position.z = 0.42 * ease + deg * 0.006; f.position.y = -0.05 * ease - deg * 0.004; }
    for (const f of [s[`slat${k}`], s[`slatIn${k}`]]) { f.position.z = -0.26 * ease; f.position.y = -0.13 * ease; }
    // The panels on the side of a turn also rise with the aileron.
    const roll = Math.max(0, (k === 'R' ? 1 : -1) * unit(aileron) - 0.35) * 0.6;
    s[`spoiler${k}`].rotation.x = -up * 50 * RAD; s[`spoilerOut${k}`].rotation.x = -Math.max(up, roll) * 45 * RAD;
    s[`reverser${k}`].position.z = Math.max(0, unit(reverse)) * 0.55; s[`fan${k}`].rotation.z = -fan;
  }
  s.legN.parent.visible = out > 0.03; s.wells.visible = out < 0.06;
  s.legN.rotation.x = (1 - out) * 85 * RAD; s.legL.rotation.z = (1 - out) * 82 * RAD; s.legR.rotation.z = -(1 - out) * 82 * RAD;
  s.legN.position.y = s.legN.userData.y + compression.n; s.legL.position.y = s.legL.userData.y + compression.l; s.legR.position.y = s.legR.userData.y + compression.r;
  for (const k of ['N', 'L', 'R']) { const w = s[`wheels${k}`]; w.rotation.x = -(rolled / w.userData.r) % (2 * Math.PI); }
  model.userData.lamps.set(t, landing, pxPerRad);
}
