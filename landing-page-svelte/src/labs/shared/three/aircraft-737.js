// Procedural 737-8-type aircraft for the labs' 3D views, in a generic livery. Same conventions as aircraft.js: THREE comes
// as a parameter (needs BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, ExtrudeGeometry, Group,
// LatheGeometry, Mesh, MeshStandardMaterial, Shape, Vector2); metres, nose toward −z, right wing +x, up +y, centre of
// gravity at the origin. The wheels and the tail are where the simulation has them (src/labs/tko/lib/aircraft-737.js).
const RAD = Math.PI / 180;
/** Flap angle by lever position UP…40, deg (illustrative: the first ones mostly extend). */
export const FLAP_DEG_737 = [0, 4, 8, 14, 18, 22, 28, 33, 40];
/** Right half of the outline seen from above, for the shadow: [right, forward]. */
export const OUTLINE_737 = [[0, 18.3], [1.2, 16.9], [1.88, 14], [1.88, 4], [17.9, -4.4], [17.9, -6.2], [5.5, -3], [1.88, -3], [1.7, -11], [0.9, -16.4], [7, -19.7], [7, -21], [0.6, -19.4], [0, -21.1]];

/** Fuselage sections: [station, half width, top, bottom]. The belly rises so that the tail touches the runway at the 11° of the simulation. */
const NOSE = [[-18.35, 0, -0.35, -0.35], [-18.25, 0.26, -0.08, -0.62], [-17.95, 0.55, 0.25, -0.92], [-17.45, 0.88, 0.6, -1.18], [-16.9, 1.14, 0.92, -1.36], [-16.4, 1.34, 1.42, -1.47], [-15.8, 1.53, 1.86, -1.55], [-14.8, 1.74, 2.13, -1.62], [-13.4, 1.86, 2.24, -1.65], [-12.4, 1.88, 2.25, -1.65]];
const BODY = [[-12.4, 1.88, 2.25, -1.65], [5.6, 1.88, 2.25, -1.65]];
const TAIL = [[5.6, 1.88, 2.25, -1.65], [6.8, 1.88, 2.25, -1.62], [8, 1.86, 2.25, -1.47], [10, 1.77, 2.25, -1.09], [12, 1.6, 2.24, -0.72], [14.4, 1.3, 2.2, -0.27], [16.5, 0.98, 2.13, 0.12], [18.4, 0.64, 2.02, 0.55], [20, 0.34, 1.86, 0.98], [21, 0.15, 1.7, 1.33], [21.12, 0, 1.52, 1.52]];

/** @param {any} THREE */
export function build737(THREE) {
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...extra });
  const white = mat(0xf0f3f5), belly = mat(0xc3ccd4), grey = mat(0xaab4bd, { flatShading: true }), metal = mat(0x8c98a3, { metalness: 0.5, roughness: 0.35 });
  const dark = mat(0x12181d, { roughness: 0.25 }), accent = mat(0x2463a6, { flatShading: true }), glass = mat(0x0c1318, { roughness: 0.15, metalness: 0.4 });
  const g = new THREE.Group(), surfaces = /** @type {Record<string, any>} */ ({}); g.name = '737-8';
  const add = (name, geo, material, [x, y, z] = [0, 0, 0], parent = g) => { const m = new THREE.Mesh(geo, material); m.name = name; m.position.set(x, y, z); parent.add(m); return m; };
  const shapeOf = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

  /** Skin through elliptical sections; angles from the top, + = right. `grow` lifts a panel off the skin. */
  const loft = (sections, from = -Math.PI, to = Math.PI, n = 28, grow = 0) => {
    const pos = [], idx = [];
    sections.forEach(([z, w, top, bottom], i) => {
      for (let k = 0; k <= n; k++) {
        const a = from + ((to - from) * k) / n; pos.push(Math.sin(a) * (w + grow), (top + bottom) / 2 + Math.cos(a) * ((top - bottom) / 2 + grow), z);
        if (i && k) { const q = i * (n + 1) + k, p = q - n - 1; idx.push(p - 1, q - 1, q, p - 1, q, p); }
      }
    });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  };
  /** Section at a station. */
  const at = (z) => { const all = [...NOSE, ...TAIL]; let i = 1; while (all[i][0] < z) i++; const a = all[i - 1], b = all[i], k = (z - a[0]) / (b[0] - a[0]); return a.map((v, j) => v + (b[j] - v) * k); };
  const slices = (z0, z1, n = 4) => Array.from({ length: n + 1 }, (_, i) => at(z0 + ((z1 - z0) * i) / n));
  /** Flat planform, [outboard, forward], t thick. */
  const plate = (pts, t) => { const geo = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: t, bevelEnabled: true, bevelThickness: t * 0.3, bevelSize: t * 0.6, bevelSegments: 1 }); geo.rotateX(-Math.PI / 2); return geo; };
  /** A plate standing along the aircraft, [aft, up]. */
  const upright = (pts, t) => { const geo = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: t, bevelEnabled: false }); geo.translate(0, 0, -t / 2); geo.rotateY(-Math.PI / 2); return geo; };
  /** Surface hinged on a swept edge; rotation.x + = trailing edge down. */
  const hinge = (name, parent, side, [x0, z0], [x1, z1], chord, y) => {
    const pivot = new THREE.Group(); pivot.position.set(side * (x0 + x1) / 2, y, (z0 + z1) / 2); pivot.rotation.y = -side * Math.atan2(z1 - z0, x1 - x0);
    const geo = new THREE.BoxGeometry(Math.hypot(x1 - x0, z1 - z0), 0.13, chord); geo.translate(0, 0, chord / 2 - 0.05);
    surfaces[name] = add(name, geo, belly, [0, 0, 0], pivot); parent.add(pivot);
  };

  // ---- fuselage
  for (const [name, part] of /** @type {[string, number[][]][]} */ ([['noseCone', NOSE], ['fuselage', BODY], ['tailCone', TAIL]])) add(name, loft(part), white);
  add('cockpit', loft(slices(-16.88, -15.95), -0.86, 0.86, 10, 0.02), glass);
  for (const side of [-1, 1]) add('', loft(slices(-16.6, -15.35), Math.min(side * 0.92, side * 1.42), Math.max(side * 0.92, side * 1.42), 4, 0.02), glass);
  const wy = 0.72, wx = 1.88 * Math.sqrt(1 - ((wy - 0.3) / 1.95) ** 2) - 0.015, pane = new THREE.BoxGeometry(0.06, 0.32, 0.23), door = new THREE.BoxGeometry(0.05, 1.75, 0.85);
  for (const side of [-1, 1]) { for (let z = -11.4; z <= 8.2; z += 0.55) add('', pane, dark, [side * wx, wy, z]); add('', door, belly, [side * 1.82, 0.4, -13]); add('', door, belly, [side * 1.72, 0.45, 9.6]); }
  const fairing = new THREE.CylinderGeometry(1, 1, 10, 20); fairing.rotateX(Math.PI / 2); fairing.scale(1.98, 0.8, 1); add('fairing', fairing, belly, [0, -1.12, -0.6]);

  // ---- wings: 27° of sweep, 6° of dihedral, tips with a blade up and another down (span 35.9 m)
  for (const side of [-1, 1]) {
    const s = side < 0 ? 'L' : 'R', wing = add(`wing${s}`, plate([[0, 4.2], [0, -2.8], [side * 4, -2.8], [side * 15.4, -5.4], [side * 15.4, -3.9]], 0.36), grey, [side * 1.5, -1.05, 0]); wing.rotation.z = side * 0.105;
    const upper = add(`winglet${s}`, upright([[3.9, 0], [5.45, 0], [6.7, 2.5], [6.2, 2.5]], 0.11), accent, [side * 15.4, 0.25, 0], wing); upper.rotation.z = -side * 0.5;
    const lower = add(`wingletLow${s}`, upright([[4.2, 0], [5.4, 0], [6.3, -1.35], [5.95, -1.35]], 0.09), accent, [side * 15.4, 0.15, 0], wing); lower.rotation.z = side * 0.65;
    for (const x of [6.2, 9.4]) { const f = new THREE.CylinderGeometry(0.2, 0.05, 2.8, 8); f.rotateX(-Math.PI / 2); add('', f, grey, [side * x, -0.16, 2.6 + (x - 4) * 0.23], wing); }
    hinge(`flapIn${s}`, wing, side, [0.6, 2.75], [2.7, 2.75], 1.3, 0.22); hinge(`flap${s}`, wing, side, [4.2, 2.8], [10.6, 4.26], 1.25, 0.22);
    hinge(`aileron${s}`, wing, side, [11.2, 4.4], [14.9, 5.24], 0.8, 0.22);
    hinge(`spoiler${s}`, wing, side, [2.6, 1.5], [10.2, 3.0], 1.0, 0.42); surfaces[`spoiler${s}`].visible = false;
    const stab = add(`stab${s}`, plate([[0, -15.7], [0, -19.1], [side * 6.7, -20.6], [side * 6.7, -19.5]], 0.2), grey, [side * 0.35, 1.28, 0]); stab.rotation.z = side * 0.12;
    hinge(`elevator${s}`, stab, side, [0.7, 19.2], [6.4, 20.5], 0.75, 0.13);

    // Engine: flattened under and well ahead of the wing, with the saw-tooth edge of the outer nozzle.
    const e = new THREE.Group(); e.name = `engine${s}`; e.position.set(side * 4.83, -1.18, -4.1); g.add(e);
    const tube = (pts, material, name = '') => { const geo = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), 24); geo.rotateX(Math.PI / 2); return add(name, geo, material, [0, 0, 0], e); };
    tube([[0.96, -2.0], [1.13, -1.65], [1.2, -0.9], [1.19, 0.1]], white); tube([[0.9, -1.75], [0.93, -2.02], [0.99, -2.06], [1.07, -1.9]], metal);
    tube([[1.02, 0.05], [0.98, 0.9]], dark); // behind the sleeve, seen with the reverse open
    const sleeve = tube([[1.19, 0.1], [1.12, 0.9], [0.98, 1.5]], white, `reverser${s}`), p = sleeve.geometry.attributes.position; surfaces[`reverser${s}`] = sleeve;
    let last = -Infinity; for (let i = 0; i < p.count; i++) last = Math.max(last, p.getZ(i));
    for (let i = 0, k = 0; i < p.count; i++) if (p.getZ(i) > last - 0.01 && k++ % 2) p.setZ(i, last + 0.16);
    const disc = (r0, r1, len, z, m) => { const geo = new THREE.CylinderGeometry(r0, r1, len, 20); geo.rotateX(Math.PI / 2); add('', geo, m, [0, 0, z], e); };
    disc(0.92, 0.92, 0.05, -1.55, dark); disc(0.3, 0.02, 0.5, -1.78, metal); disc(0.24, 0.62, 1.9, 1.6, metal);
    add('', new THREE.BoxGeometry(0.28, 0.75, 4.6), grey, [0, 1.05, 1.1], e);
  }

  // ---- fin with its long dorsal root, and rudder
  add('fin', upright([[10.4, 2.1], [13.8, 2.75], [14.9, 3.3], [18.9, 9.4], [20.35, 9.4], [18.25, 1.95]], 0.28), accent);
  const lean = Math.atan2(2.1, 7.45), post = new THREE.Group(); post.position.set(0, 1.95, 18.25); post.rotation.x = lean; g.add(post);
  const turned = (z, y) => [z * Math.cos(lean) - y * Math.sin(lean), z * Math.sin(lean) + y * Math.cos(lean)];
  surfaces.rudder = add('rudder', upright([turned(0, 0.15), turned(1.35, 0.15), turned(3.0, 7.45), turned(2.1, 7.45)], 0.26), accent, [0, 0, 0], post);

  // ---- landing gear: each leg swings on its pivot; the bottom of the tyres is at the contact points of the simulation
  const gear = new THREE.Group(); gear.name = 'gear'; g.add(gear);
  const leg = (name, x, z, pivot, contact, radius, width, twin) => {
    const strut = new THREE.Group(), h = pivot - contact - radius; strut.name = name; strut.position.set(x, pivot, z); gear.add(strut); surfaces[name] = strut; strut.userData.y = pivot;
    add('', new THREE.CylinderGeometry(0.12, 0.12, h, 8), metal, [0, -h / 2, 0], strut);
    const wheel = new THREE.CylinderGeometry(radius, radius, width, 18); wheel.rotateZ(Math.PI / 2);
    for (const dx of [-twin, twin]) add('', wheel, dark, [dx, -h, 0], strut);
  };
  leg('legN', 0, -14.4, -1.25, -2.9, 0.34, 0.2, 0.2); leg('legL', -2.86, 1.2, -0.85, -3.0, 0.56, 0.37, 0.43); leg('legR', 2.86, 1.2, -0.85, -3.0, 0.56, 0.37, 0.43);
  g.userData.surfaces = surfaces;
  return g;
}

/**
 * Poses the moving parts. Same values as setControls() of aircraft.js; `extension` of the gear goes from 0, up, to 1, down.
 * @param {any} model
 * @param {{ aileron?: number, elevator?: number, flaps?: number, extension?: number, spoilers?: number, reverse?: number, rudder?: number, compression?: { n: number, l: number, r: number } }} c
 */
export function set737Controls(model, { aileron = 0, elevator = 0, flaps = 0, extension = 1, spoilers = 0, reverse = 0, rudder = 0, compression = { n: 0, l: 0, r: 0 } } = {}) {
  const s = model.userData.surfaces, unit = (v) => Math.min(1, Math.max(-1, Number.isFinite(v) ? v : 0)), up = Math.max(0, unit(spoilers)), out = Math.max(0, unit(extension));
  s.aileronR.rotation.x = -unit(aileron) * 20 * RAD; s.aileronL.rotation.x = unit(aileron) * 20 * RAD; s.rudder.rotation.y = unit(rudder) * 25 * RAD;
  for (const k of ['L', 'R']) {
    s[`elevator${k}`].rotation.x = -unit(elevator) * 22 * RAD; s[`flap${k}`].rotation.x = s[`flapIn${k}`].rotation.x = Math.max(0, flaps) * RAD;
    s[`spoiler${k}`].rotation.x = -up * 50 * RAD; s[`spoiler${k}`].visible = up > 0.01; s[`reverser${k}`].position.z = Math.max(0, unit(reverse)) * 0.55;
  }
  s.legN.parent.visible = out > 0.03;
  s.legN.rotation.x = (1 - out) * 85 * RAD; s.legL.rotation.z = (1 - out) * 82 * RAD; s.legR.rotation.z = -(1 - out) * 82 * RAD;
  s.legN.position.y = s.legN.userData.y + compression.n; s.legL.position.y = s.legL.userData.y + compression.l; s.legR.position.y = s.legR.userData.y + compression.r;
}
