// Procedural A320 for the labs' 3D views (PFD exterior view, MCDU 3D F-PLN, cockpit intro).
// Takes the THREE namespace as a parameter so vanilla pages and Node checks can use it without bundler tricks
// (needs BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, Shape,
// Vector2). Metres, nose toward −z, right wing +x, up +y, centre of gravity at the origin.
// Clean configuration; the `gear` group is hidden until a view shows it.

const R = 2; // fuselage radius
// Fuselage camber: the nose droops and the tail sweeps up, as on the real airframe (lathe sections are sheared).
const camber = (z) => (z < -15.6 ? -0.03 * (z + 15.6) ** 2 : z > 9 ? 0.016 * (z - 9) ** 2 : 0);
// Profile radius by station: rounded nose, constant barrel, long tapered tail. 37.6 m from tip to tip.
const NOSE = [[-18.8, 0], [-18.72, 0.3], [-18.45, 0.72], [-17.9, 1.15], [-17.2, 1.5], [-16.3, 1.8], [-15.4, 1.95], [-14.4, R]];
const TAIL = [[9, R], [11, 1.9], [13, 1.62], [15, 1.22], [17, 0.75], [18.4, 0.38], [18.8, 0.2], [18.8, 0]];
const radiusAt = (z) => {
  const p = z < -14.4 ? NOSE : z > 9 ? TAIL : null;
  if (!p) return R;
  for (let i = 1; i < p.length; i++) if (z <= p[i][0]) { const [a, ra] = p[i - 1], [b, rb] = p[i]; return ra + ((rb - ra) * (z - a)) / (b - a || 1); }
  return 0;
};

/** @param {any} THREE */
export function buildA320(THREE) {
  const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...extra });
  const white = mat(0xeef2f5), belly = mat(0xc3ccd4), grey = mat(0xaab4bd, { flatShading: true });
  const metal = mat(0x8c98a3, { metalness: 0.5, roughness: 0.35 }), dark = mat(0x12181d, { roughness: 0.25 });
  const accent = mat(0x3ccbe8, { flatShading: true }), glass = mat(0x0c1318, { roughness: 0.15, metalness: 0.4 });
  const g = new THREE.Group();
  g.name = 'A320';
  const add = (name, geo, material, [x, y, z] = [0, 0, 0], parent = g) => {
    const m = new THREE.Mesh(geo, material);
    m.name = name;
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  const shear = (geo) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + camber(p.getZ(i)));
    geo.computeVertexNormals();
    return geo;
  };
  // Body of revolution about the z axis from [station, radius] pairs (open ended: the flight deck of the cockpit
  // intro sits inside the nose and must not be walled off). `grow` lifts a skin panel off the fuselage.
  const lathe = (profile, segments = 28, phi0 = 0, phi = Math.PI * 2, grow = 0) => {
    // Tail-to-nose order: lathe y (= −station) must increase for the faces to point outwards.
    const geo = new THREE.LatheGeometry([...profile].reverse().map(([z, r]) => new THREE.Vector2(r + (r > 0 ? grow : 0), -z)), segments, phi0, phi);
    geo.rotateX(-Math.PI / 2); // lathe axis y → −z, so profile y = −station
    return shear(geo);
  };
  // Flat planform in the shape's (x, y) plane, y = forward. Extruded `t` thick, then laid flat (extrusion → +y).
  const plate = (pts, t) => {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: true, bevelThickness: t * 0.3, bevelSize: t * 0.6, bevelSegments: 1 });
    geo.rotateX(-Math.PI / 2); // shape y → world −z (forward), extrusion z → world +y
    return geo;
  };

  // A control surface hinged on a swept trailing edge: a pivot on the hinge line (from [x, z] to [x, z], x measured
  // outboard) whose child plate extends `chord` aft. The plate's rotation.x is the deflection, + = trailing edge down.
  const surfaces = {};
  const hinge = (name, parent, side, [x0, z0], [x1, z1], chord, y) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (x0 + x1) / 2, y, (z0 + z1) / 2);
    pivot.rotation.y = -side * Math.atan2(z1 - z0, x1 - x0);
    const geo = new THREE.BoxGeometry(Math.hypot(x1 - x0, z1 - z0), 0.14, chord);
    geo.translate(0, 0, chord / 2 - 0.05);
    surfaces[name] = add(name, geo, belly, [0, 0, 0], pivot);
    parent.add(pivot);
  };

  // ---- fuselage
  add('fuselage', lathe([[-14.4, R], [9, R]]), white);
  add('noseCone', lathe(NOSE), white);
  add('tailCone', lathe(TAIL), white);
  // Windshield: a dark visor wrapped over the nose, plus the side windows reaching lower.
  const span = (z0, z1, n = 5) => Array.from({ length: n + 1 }, (_, i) => { const z = z0 + ((z1 - z0) * i) / n; return [z, radiusAt(z)]; });
  const visor = lathe(span(-17.5, -16.5), 10, -0.62, 1.24, 0.02); // phi is measured from the top (+y)
  visor.computeBoundingBox();
  const vc = visor.boundingBox.getCenter(visor.boundingBox.min.clone());
  visor.translate(-vc.x, -vc.y, -vc.z);
  add('cockpit', visor, glass, [vc.x, vc.y, vc.z]);
  for (const side of [-1, 1]) add(`sideWindow${side < 0 ? 'L' : 'R'}`, lathe(span(-17.05, -16.1, 3), 4, side * 0.98 - 0.34, 0.68, 0.02), glass);
  // Cabin windows and doors.
  const windows = new THREE.Group(); windows.name = 'windows'; g.add(windows);
  const wy = 0.55, wx = Math.sqrt(R * R - wy * wy) - 0.01;
  const winGeo = new THREE.BoxGeometry(0.06, 0.3, 0.22), doorGeo = new THREE.BoxGeometry(0.05, 1.7, 0.85);
  for (const side of [-1, 1]) {
    for (let z = -12.2; z <= 10.6; z += 0.56) if (Math.abs(z + 13.6) > 0.8 && Math.abs(z - 12) > 0.8) add('', winGeo, dark, [side * wx, wy, z], windows);
    for (const z of [-13.6, 12]) add('', doorGeo, belly, [side * (wx - 0.04), 0.25, z], windows);
  }
  // Wing-to-body fairing.
  const fairing = new THREE.CylinderGeometry(1, 1, 11, 20); fairing.rotateX(Math.PI / 2); fairing.scale(2.25, 0.95, 1);
  add('fairing', fairing, belly, [0, -1.35, -1.2]);

  // ---- wings: root chord 7 m at the fuselage side, 25° sweep, tip 17.9 m out (span 35.8 m), 5° dihedral, sharklets
  for (const side of [-1, 1]) {
    const s = side < 0 ? 'L' : 'R';
    const wing = add(`wing${s}`, plate([[0, 2], [0, -5], [side * 9, -6.1], [side * 16, -7.5], [side * 16, -6.1], [side * 6, 0.4]], 0.42), grey, [side * 1.7, -1.25, 0]);
    wing.rotation.z = side * 0.09;
    // Sharklet: blended plate at the tip, leaning out, drawn in (aft, up).
    const sh = new THREE.Shape([[6.1, 0], [7.5, 0], [8.5, 2.4], [8.0, 2.4]].map(([u, v]) => new THREE.Vector2(u, v)));
    const shGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false });
    shGeo.rotateY(-Math.PI / 2); // shape (u, v) → world (−w, v, u): u = aft (+z)
    const let_ = add(`winglet${s}`, shGeo, accent, [side * 16, 0.3, 0], wing);
    let_.rotation.z = -side * 0.22;
    // Flap track fairings under the wing.
    for (const x of [5.2, 9.2, 12.8]) {
      const f = new THREE.CylinderGeometry(0.22, 0.05, 3.2, 8); f.rotateX(-Math.PI / 2);
      add('', f, grey, [side * x, -0.2, 4.6 + x * 0.33], wing);
    }
    // Moving surfaces aft of the trailing edge: inboard flap and outboard aileron (see setControls).
    hinge(`flap${s}`, wing, side, [2.4, 5.3], [8.6, 6.05], 1.5, 0.3);
    hinge(`aileron${s}`, wing, side, [11.4, 6.58], [15.6, 7.42], 0.95, 0.3);
    // Ground spoilers: panels lying on the wing, shown only when they come up.
    hinge(`spoiler${s}`, wing, side, [3.2, 3.75], [8.8, 4.55], 1.1, 0.52);
    surfaces[`spoiler${s}`].visible = false;
    // Horizontal stabiliser: span ≈ 12.4 m, 6° dihedral.
    const stab = add(`stab${s}`, plate([[0, -13.4], [0, -17], [side * 4.6, -18.7], [side * 4.6, -17.5]], 0.24), grey, [side * 1.2, 1.15, 0]);
    stab.rotation.z = side * 0.1;
    hinge(`elevator${s}`, stab, side, [0.5, 17.2], [4.4, 18.62], 0.8, 0.2);

    // Engine: nacelle with intake lip, fan, core exhaust and pylon.
    const e = new THREE.Group(); e.name = `engine${s}`; e.position.set(side * 5.75, -2.55, -4.6); g.add(e);
    const nac = new THREE.LatheGeometry([[0.98, -2.3], [1.12, -1.9], [1.16, -0.8], [1.1, 0.6], [0.92, 1.9], [0.78, 2.2]].map(([r, y]) => new THREE.Vector2(r, y)), 22);
    nac.rotateX(Math.PI / 2); // lathe y → +z: intake at −z
    add('', nac, white, [0, 0, 0], e);
    const lip = new THREE.CylinderGeometry(1.0, 0.99, 0.28, 22, 1, true); lip.rotateX(Math.PI / 2);
    add('', lip, metal, [0, 0, -2.3], e);
    const fan = new THREE.CylinderGeometry(0.97, 0.97, 0.05, 22); fan.rotateX(Math.PI / 2);
    add('', fan, dark, [0, 0, -1.95], e);
    const spinner = new THREE.CylinderGeometry(0.02, 0.3, 0.5, 12); spinner.rotateX(-Math.PI / 2);
    add('', spinner, metal, [0, 0, -2.15], e);
    const core = new THREE.CylinderGeometry(0.62, 0.3, 1.5, 16); core.rotateX(Math.PI / 2);
    add('', core, metal, [0, 0, 2.6], e);
    add('', new THREE.BoxGeometry(0.3, 1.5, 4.2), grey, [0, 1.25, 0.6], e);
    // Reverser: four doors around the rear of the nacelle, hinged at their rear edge; hidden while closed.
    const rev = new THREE.Group(); rev.name = `reverser${s}`; rev.visible = false; e.add(rev);
    const doorPanel = new THREE.BoxGeometry(1.15, 0.08, 1.35); doorPanel.translate(0, 0, -0.67);
    for (let k = 0; k < 4; k++) {
      const turn = new THREE.Group(); turn.rotation.z = Math.PI / 4 + (k * Math.PI) / 2; rev.add(turn);
      surfaces[`reverser${s}${k}`] = add('', doorPanel, belly, [0, 1.02, 1.35], turn); // a moving part of its own: the replay joins the rest
    }
    surfaces[`reverser${s}`] = rev;
  }

  // ---- fin: planform drawn in (forward, up), extruded sideways, with an accent tip-to-root livery
  const finShape = new THREE.Shape([[-11.6, 1.7], [-13.2, 2.0], [-17.1, 2.25], [-18.4, 8.6], [-17.5, 8.6]].map(([u, v]) => new THREE.Vector2(u, v)));
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.3, bevelEnabled: false });
  finGeo.rotateY(Math.PI / 2); // shape (u, v, w) → world (w, v, −u): u = −z, so aft points land at +z; extrusion → +x
  finGeo.translate(-0.15, 0, 0);
  add('fin', finGeo, accent);
  // Rudder: the rear of the fin, turning about its swept hinge line.
  const lean = Math.atan2(1.3, 6.35), post = new THREE.Group(); post.position.set(0, 2.25, 17.1); post.rotation.x = lean; g.add(post);
  const rudderShape = new THREE.Shape([[0, 0], [1.3, 0.05], [2.2, 6.35], [1.3, 6.35]].map(([z, y]) => new THREE.Vector2(z * Math.cos(lean) - y * Math.sin(lean), z * Math.sin(lean) + y * Math.cos(lean))));
  const rudderGeo = new THREE.ExtrudeGeometry(rudderShape, { depth: 0.28, bevelEnabled: false });
  rudderGeo.translate(0, 0, -0.14); rudderGeo.rotateY(-Math.PI / 2); // shape (u, v) → (0, v, u): u = aft
  surfaces.rudder = add('rudder', rudderGeo, accent, [0, 0, 0], post);
  // APU exhaust at the tip of the tail.
  const apu = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10); apu.rotateX(Math.PI / 2);
  add('apu', apu, dark, [0, camber(18.8), 18.72]);

  // ---- landing gear (hidden by default: the model is clean): nose leg + two main legs, wheels 4.2 m below the CG
  const gear = new THREE.Group();
  gear.name = 'gear';
  gear.visible = false;
  const leg = (name, x, z, top, twin) => {
    const h = top + 3.75, strut = new THREE.Group(); strut.name = name; gear.add(strut); surfaces[name] = strut;
    add('', new THREE.CylinderGeometry(0.13, 0.13, h, 8), metal, [x, top - h / 2, z], strut);
    const wheel = new THREE.CylinderGeometry(0.45, 0.45, 0.32, 16); wheel.rotateZ(Math.PI / 2);
    for (const dx of [-twin, twin]) add('', wheel, dark, [x + dx, -3.75, z], strut);
  };
  leg('legN', 0, -12.4, -1.6, 0.26); leg('legL', -3.8, 1.2, -1.3, 0.42); leg('legR', 3.8, 1.2, -1.3, 0.42);
  g.add(gear);
  g.userData.surfaces = surfaces;
  return g;
}

const RAD = Math.PI / 180;
/** Flap deflection by lever position (deg, illustrative). */
export const FLAP_DEG = { 0: 0, 1: 8, '1+F': 12, 2: 18, 3: 24, FULL: 35 };

/**
 * Poses the moving parts of a buildA320 model.
 * @param {any} model
 * @param {{aileron?: number, elevator?: number, flaps?: number, gear?: boolean, spoilers?: number, reverse?: number, rudder?: number, compression?: {n: number, l: number, r: number}}} c
 *   aileron −1…1 (+ = roll right: right aileron up, left down), elevator −1…1 (+ = nose up: trailing edge up),
 *   flaps in degrees, gear shown or hidden, spoilers and reverse 0…1, rudder −1…1 (+ = right pedal: trailing edge right),
 *   compression of each gear leg in metres
 */
export function setControls(model, { aileron = 0, elevator = 0, flaps = 0, gear, spoilers = 0, reverse = 0, rudder = 0, compression } = {}) {
  const s = model.userData.surfaces;
  if (!s) return;
  const clamp = (v) => Math.min(1, Math.max(-1, Number.isFinite(v) ? v : 0));
  s.aileronR.rotation.x = -clamp(aileron) * 20 * RAD;
  s.aileronL.rotation.x = clamp(aileron) * 20 * RAD;
  s.elevatorL.rotation.x = s.elevatorR.rotation.x = -clamp(elevator) * 22 * RAD;
  s.flapL.rotation.x = s.flapR.rotation.x = Math.max(0, flaps) * RAD;
  s.rudder.rotation.y = clamp(rudder) * 25 * RAD;
  const up = Math.max(0, clamp(spoilers)), open = Math.max(0, clamp(reverse));
  for (const k of ['L', 'R']) {
    s[`spoiler${k}`].rotation.x = -up * 50 * RAD; s[`spoiler${k}`].visible = up > 0.01;
    s[`reverser${k}`].visible = open > 0.01;
    for (let i = 0; i < 4; i++) s[`reverser${k}${i}`].rotation.x = open * 50 * RAD;
  }
  if (compression) { s.legN.position.y = compression.n; s.legL.position.y = compression.l; s.legR.position.y = compression.r; }
  if (gear != null) { const g = model.getObjectByName('gear'); if (g) g.visible = !!gear; }
}

