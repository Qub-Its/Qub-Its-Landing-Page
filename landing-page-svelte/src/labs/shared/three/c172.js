// Procedural Cessna 172 for the labs' 3D views: high wing with struts, fixed gear, generic white with one stripe.
// Takes the THREE namespace as a parameter (needs BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry,
// DoubleSide, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, Vector2, Vector3).
// Metres, nose toward −z, right wing +x, up +y, centre of gravity at the origin; the wheels stand at y = −1.1.

const WHEEL_Y = -1.1;
// Fuselage sections: [station z, half width, bottom, top, squareness].
const BODY = [[-2.12, 0.2, -0.28, 0.12, 2], [-2.05, 0.36, -0.42, 0.2, 2.4], [-1.8, 0.46, -0.5, 0.25, 2.8], [-0.95, 0.52, -0.57, 0.31, 3.2], [-0.8, 0.53, -0.58, 0.33, 3.4], [-0.3, 0.55, -0.6, 0.8, 3.6], [1.15, 0.55, -0.6, 0.78, 3.6],
  [1.85, 0.44, -0.46, 0.52, 3], [3.2, 0.27, -0.2, 0.38, 2.5], [4.8, 0.11, 0.03, 0.29, 2.2], [5.45, 0.03, 0.12, 0.24, 2]];
const section = (/** @type {number} */ z) => {
  let i = 1; while (i < BODY.length - 1 && z > BODY[i][0]) i++;
  const a = BODY[i - 1], b = BODY[i], t = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0]))); return a.map((v, k) => v + (b[k] - v) * t);
};

/** @param {any} THREE */
export function buildC172(THREE) {
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05, ...extra });
  const white = mat(0xf1f4f6), pale = mat(0xd5dce1), metal = mat(0x9aa5ad, { metalness: 0.5, roughness: 0.35 }), dark = mat(0x171c20, { roughness: 0.7 }), accent = mat(0x1f7fa6);
  const g = new THREE.Group(); g.name = 'C172';
  const add = (name, geo, material, pos = [0, 0, 0], parent = g) => { const m = new THREE.Mesh(geo, material); m.name = name; m.position.set(...pos); parent.add(m); return m; };

  /** Skin over rings with the same number of points. `color(p, k)` paints each quad by its centre and its place k around the ring. */
  const skin = (rings, { color, caps = false } = /** @type {any} */ ({})) => {
    const n = rings[0].length, idx = [];
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + ((k + 1) % n), c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
    if (caps) for (const [r, flip] of [[0, true], [rings.length - 1, false]]) for (let k = 1; k + 1 < n; k++) { const o = Number(r) * n; idx.push(o, o + (flip ? k + 1 : k), o + (flip ? k : k + 1)); }
    let geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rings.flat(2)), 3)); geo.setIndex(idx); geo.computeVertexNormals();
    if (!color) return geo;
    geo = geo.toNonIndexed();
    const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    // Six vertices per quad, in the order of idx; the caps come last and take the colour of their first point.
    for (let i = 0; i < p.count; i += 6) {
      const mid = [0, 1, 2].map((ax) => { let sum = 0; for (let j = 0; j < 6; j++) sum += p.array[Math.min(i + j, p.count - 1) * 3 + ax]; return sum / 6; });
      c.setHex(color(mid, (i / 6) % n)); for (let j = 0; j < 6 && i + j < p.count; j++) col.set([c.r, c.g, c.b], (i + j) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return geo;
  };

  // ---- fuselage, with the windows and the stripe painted on the skin
  {
    const rings = [], N = 56;
    for (let z = BODY[0][0]; z < 5.46; z += z > -1 && z < 2 ? 0.05 : 0.14) {
      const [, w, lo, hi, q] = section(z), y0 = (lo + hi) / 2, h = (hi - lo) / 2;
      rings.push(Array.from({ length: N }, (_, k) => { const a = (k / N) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), e = 2 / q; return [w * Math.sign(c) * Math.abs(c) ** e, y0 + h * Math.sign(s) * Math.abs(s) ** e, z]; }));
    }
    const GLASS = 0x16262f, paint = ([x, y, z], k) => {
      const side = Math.abs(x) > 0.3;
      if (z > -0.82 && z < -0.32 && y > 0.36) return GLASS; // windshield
      if (z > 1.2 && z < 1.85 && y > 0.36) return GLASS; // rear window
      if (side && y > 0.14 && y < 0.62 && z > -0.3 && z < 1.2 && Math.abs(z - 0.44) > 0.045) return GLASS;
      // The stripe keeps its place around the ring, so its edges run smoothly from the cowling to the tail.
      return z > -1.95 && ((k >= N - 4 && k < N - 1) || (k >= N / 2 + 1 && k < N / 2 + 4)) ? 0x1f7fa6 : 0xf1f4f6;
    };
    add('fuselage', skin(rings, { color: paint, caps: true }), mat(0xffffff, { vertexColors: true, roughness: 0.4 }));
  }

  // ---- wings and tail: airfoil sections [x, y, leading edge z, hinge z, thickness]
  const foil = [[0, 0], [0.03, 0.55], [0.14, 0.9], [0.35, 1], [0.7, 0.72], [1, 0.4], [1, -0.3], [0.6, -0.45], [0.25, -0.45], [0.05, -0.35]];
  const wingSkin = (stations, side) => skin((side > 0 ? stations : [...stations].reverse()).map(([x, y, le, te, t]) => foil.map(([u, v]) => [x, y + v * t, le + (te - le) * u])), { caps: true });
  /** Moving surface: a wedge behind the hinge line from a to b (each [x, y, z, chord]). Positive rotation.x = trailing edge down. */
  const surface = (name, a, b, thick, material = pale) => {
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [p, q] = a[0] < b[0] ? [a, b] : [b, a];
    const ring = ([x, y, z, c]) => [[x - mid[0], y - mid[1] + thick, z - mid[2]], [x - mid[0], y - mid[1] + 0.008, z - mid[2] + c], [x - mid[0], y - mid[1] - 0.008, z - mid[2] + c], [x - mid[0], y - mid[1] - thick * 0.8, z - mid[2]]];
    return add(name, skin([ring(p), ring(q)], { caps: true }).toNonIndexed(), material, mid);
  };
  const lift = (/** @type {number} */ x) => 0.79 + Math.abs(x) * 0.03; // dihedral
  for (const side of [-1, 1]) {
    const s = side < 0 ? 'L' : 'R', X = (/** @type {number} */ x) => side * x;
    add(`wing${s}`, wingSkin([[X(0), lift(0), -0.46, 0.75, 0.1], [X(2.95), lift(2.95), -0.46, 0.75, 0.1], [X(5.3), lift(5.3), -0.24, 0.62, 0.066], [X(5.5), lift(5.5) + 0.02, -0.02, 0.6, 0.02]], side), white);
    surface(`flap${s}`, [X(0.6), lift(0.6), 0.76, 0.42], [X(2.9), lift(2.9), 0.76, 0.42], 0.042);
    surface(`aileron${s}`, [X(2.98), lift(2.98), 0.755, 0.41], [X(5.32), lift(5.32), 0.625, 0.29], 0.032);
    add('', new THREE.BoxGeometry(0.55, 0.03, 0.5), accent, [X(5.05), lift(5.05) + 0.055, 0.12]).rotation.z = side * 0.03;
    add(`stab${s}`, wingSkin([[X(0), 0.23, 4.5, 5.32, 0.05], [X(1.6), 0.23, 4.82, 5.32, 0.034], [X(1.72), 0.23, 5.02, 5.3, 0.01]], side), white);
    // Strut, main gear leg, wheel and fairing.
    const rod = (from, to, r, material, flat = 1) => {
      const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a), geo = new THREE.CylinderGeometry(r, r, d.length(), 8); geo.scale(1, 1, flat);
      const m = add('', geo, material, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2]); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    };
    rod([X(0.5), -0.42, 0.1], [X(2.75), lift(2.75) - 0.04, 0.05], 0.035, white, 2.2);
    rod([X(0.42), -0.5, 0.5], [X(1.24), -0.88, 0.5], 0.035, white, 2);
    const wheel = new THREE.CylinderGeometry(0.2, 0.2, 0.14, 18); wheel.rotateZ(Math.PI / 2);
    add(`wheel${s}`, wheel, dark, [X(1.27), WHEEL_Y + 0.2, 0.5]);
    const pant = new THREE.SphereGeometry(1, 16, 10); pant.scale(0.12, 0.17, 0.46); add('', pant, white, [X(1.27), WHEEL_Y + 0.27, 0.56]);
  }
  surface('elevator', [-1.68, 0.23, 5.34, 0.42], [1.68, 0.23, 5.34, 0.42], 0.026);

  // ---- fin and rudder: sections from bottom to top, [y, leading edge z, hinge z, half thickness]
  add('fin', skin([[0.2, 3.7, 5.16, 0.02], [0.42, 4.45, 5.2, 0.05], [1.5, 5.12, 5.52, 0.035], [1.6, 5.3, 5.55, 0.008]].map(([y, a, b, t]) => foil.map(([u, v]) => [-Math.min(1, Math.max(-1, v * 1.4)) * t, y, a + (b - a) * u])), { caps: true }), white);
  const tilt = new THREE.Group(); tilt.position.set(0, 0.22, 5.18); tilt.rotation.x = 0.26; g.add(tilt); // the hinge line leans aft
  const rud = (y, c, t) => [[-0.006, y, c], [0.006, y, c], [t, y, 0], [-t, y, 0]];
  add('rudder', skin([rud(-0.02, 0.5, 0.045), rud(0.9, 0.44, 0.035), rud(1.36, 0.36, 0.02)], { caps: true }).toNonIndexed(), accent, [0, 0, 0], tilt);

  // ---- nose gear, propeller, exhaust
  add('', new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), metal, [0, -0.72, -1.38]);
  const nose = new THREE.CylinderGeometry(0.17, 0.17, 0.12, 18); nose.rotateZ(Math.PI / 2); add('wheelN', nose, dark, [0, WHEEL_Y + 0.17, -1.38]);
  const pant = new THREE.SphereGeometry(1, 16, 10); pant.scale(0.1, 0.15, 0.36); add('', pant, white, [0, WHEEL_Y + 0.25, -1.32]);
  for (const x of [-0.24, 0.24]) add('', new THREE.BoxGeometry(0.22, 0.13, 0.05), dark, [x, -0.05, -2.08]); // air inlets
  const prop = new THREE.Group(); prop.name = 'prop'; prop.position.set(0, -0.08, -2.2); g.add(prop);
  const spinner = new THREE.LatheGeometry([[0.17, 0], [0.155, 0.1], [0.1, 0.2], [0, 0.27]].map(([r, y]) => new THREE.Vector2(r, y)), 18); spinner.rotateX(-Math.PI / 2); add('spinner', spinner, metal, [0, 0, 0.02], prop);
  const blades = new THREE.Group(); blades.name = 'blades'; prop.add(blades);
  for (const side of [-1, 1]) add('', new THREE.BoxGeometry(0.13, 0.86, 0.025), dark, [0, side * 0.5, -0.05], blades).rotation.y = side * 0.45;
  const disc = add('propDisc', new THREE.CircleGeometry(0.95, 40), new THREE.MeshBasicMaterial({ color: 0x20262b, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }), [0, 0, -0.05], prop); disc.renderOrder = 2;

  g.userData.nodes = Object.fromEntries(['aileronL', 'aileronR', 'elevator', 'rudder', 'flapL', 'flapR', 'prop', 'blades', 'propDisc'].map((n) => [n, g.getObjectByName(n)]));
  return g;
}

const RAD = Math.PI / 180, unit = (/** @type {number} */ v) => Math.min(1, Math.max(-1, v || 0));
/**
 * @param {any} model from buildC172
 * @param {{ aileron?: number, elevator?: number, rudder?: number, flaps?: number, rpm?: number, spin?: number }} c
 *   aileron, elevator, rudder −1…1 (+ = roll right, nose up, nose right); flaps in degrees; spin = angle of the propeller, rad
 */
export function setC172Controls(model, { aileron = 0, elevator = 0, rudder = 0, flaps = 0, rpm = 0, spin = 0 }) {
  const n = model.userData.nodes, a = unit(aileron), e = unit(elevator), up = (v) => v * (v > 0 ? 15 : 20) * RAD; // less travel down than up
  n.aileronR.rotation.x = up(-a); n.aileronL.rotation.x = up(a);
  n.elevator.rotation.x = -e * 25 * RAD; n.rudder.rotation.y = unit(rudder) * 17 * RAD;
  n.flapL.rotation.x = n.flapR.rotation.x = Math.min(30, Math.max(0, flaps)) * RAD;
  n.blades.rotation.z = spin; n.blades.visible = rpm < 900; n.propDisc.visible = rpm > 300;
}
