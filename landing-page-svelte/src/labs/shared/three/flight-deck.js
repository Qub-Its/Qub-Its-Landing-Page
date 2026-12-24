// A320-type flight deck seen from the left seat: windscreen frame, glareshield with FCU, main panel with displays,
// side console with sidestick, and pedestal with thrust levers, speed brake and flaps. Everything fixed is one mesh with
// baked light in its vertex colours (no lights, no shadows); each moving control is one more. Takes THREE as a parameter
// (needs BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial).
// Body frame of the 3D views (x right, y up, −z forward), origin at the pilot's eye, metres. Proportions are eased: the
// displays are a little larger and the levers a little closer than the real ones, so that they show on a flat screen.

const DEG = Math.PI / 180;
/** Aircraft centre line, right of the left seat. */
const CL = 0.53;
/** @param {number} hex sRGB → linear */
const lin = (hex) => [16, 8, 0].map((s) => { const v = ((hex >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const COL = { panel: lin(0x66757f), trim: lin(0x4d5a63), shield: lin(0x34373a), black: lin(0x16181a), key: lin(0x2b3034), metal: lin(0xa9b0b4), white: lin(0xd8dcda), grip: lin(0x26292c), red: lin(0xc7281e), amber: lin(0xe09a2c), green: lin(0x46d583), wall: lin(0x59646c), floor: lin(0x23272a), cloth: lin(0x2f3d4c) };

/** Flat-shaded triangle collector. */
function shape() {
  const pos = [], col = [];
  let m = null;
  const put = (p) => (m ? m(p) : p);
  const light = (n, y, c) => {
    // Daylight from the windscreen, a soft return from the cabin, and less light the lower it is.
    const key = Math.max(0, 0.82 * n[1] - 0.5 * n[2] + 0.12 * n[0]), back = Math.max(0, 0.9 * n[2] + 0.3 * n[1]);
    const k = (0.38 + 0.9 * key + 0.5 * back) * Math.min(1.05, Math.max(0.42, 1.12 + 0.75 * y));
    return [c[0] * k, c[1] * k, c[2] * k * 1.03];
  };
  const face = (pts, c, shades = null) => {
    const P = pts.map(put), [a, b, d] = P;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    const N = n.map((x) => x / l), C = P.map((p, i) => light(N, p[1], c).map((x) => x * (shades ? shades[i] : 1)));
    for (let i = 1; i + 1 < P.length; i++) for (const k of [0, i, i + 1]) { pos.push(...P[k]); col.push(...C[k]); }
  };
  const api = {
    face,
    /** Applies a map to the points of everything added inside fn. */
    within(map, fn) { const old = m; m = old ? (p) => old(map(p)) : map; fn(); m = old; },
    /** Box centred at (x, y, z); `top` narrows the upper face. */
    box(x, y, z, w, h, d, c, top = 1) {
      const p = (i, j, k) => [x + (i * w * (j > 0 ? top : 1)) / 2, y + (j * h) / 2, z + (k * d * (j > 0 ? top : 1)) / 2];
      face([p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)], c); face([p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)], c);
      face([p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)], c); face([p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)], c);
      face([p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)], c); face([p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)], c);
    },
    /** Solid of revolution about y from [radius, height] pairs; sx, sz squash the section. */
    turn(x, y, z, profile, c, n = 12, sx = 1, sz = 1) {
      const p = (i, k) => { const a = (i / n) * 2 * Math.PI, [r, h] = profile[k]; return [x + Math.sin(a) * r * sx, y + h, z + Math.cos(a) * r * sz]; };
      for (let k = 0; k + 1 < profile.length; k++) for (let i = 0; i < n; i++) face([p(i, k), p(i + 1, k), p(i + 1, k + 1), p(i, k + 1)], c);
      const last = profile.length - 1; if (profile[last][0] > 0) face(Array.from({ length: n }, (_, i) => p(i, last)), c);
    },
    pos, col,
  };
  return api;
}
/** Rotation about x through a point: positive leans the top towards the pilot. */
const lean = (deg, [, y0, z0]) => { const s = Math.sin(deg * DEG), c = Math.cos(deg * DEG); return ([x, y, z]) => [x, y0 + (y - y0) * c - (z - z0) * s, z0 + (y - y0) * s + (z - z0) * c]; };

/** Lever quadrant: hinge under the pedestal top, and angle (deg, + = back) for each lever position. */
const HINGE = { y: -0.82, z: -0.6 };
export const LEVER_ANGLE = { idle: 24, toga: -26, reverse: 40, flap0: -20, flapStep: 12, brakeIn: -18 };

// Texture sheet of the engraved text, px.
const SHEET = 512;
/** Text on the panels: [string, x, y, z, height in metres, surface: 'v' facing the pilot, 'h' lying on top, colour]. */
const TEXTS = [
  ['MASTER WARN', -0.226, -0.292, -0.7755, 0.0048, 'v', '#fff'], ['MASTER CAUT', -0.154, -0.292, -0.7755, 0.0048, 'v', '#fff'],
  ['LDG GEAR', 0.772, -0.412, -0.886, 0.011, 'v', '#fff'], ['UP', 0.742, -0.535, -0.886, 0.011, 'v', '#fff'], ['DOWN', 0.772, -0.662, -0.886, 0.011, 'v', '#fff'],
  ['AUTO BRK', 0.772, -0.462, -0.886, 0.011, 'v', '#fff'], ['LO', 0.74, -0.497, -0.8795, 0.009, 'v', '#fff'], ['MED', 0.772, -0.497, -0.8795, 0.009, 'v', '#3ff27c'], ['MAX', 0.804, -0.497, -0.8795, 0.009, 'v', '#fff'],
  ['TOGA', CL, -0.6205, -0.692, 0.0105, 'h', '#fff'], ['FLX', CL, -0.6205, -0.671, 0.0105, 'h', '#fff'], ['CL', CL, -0.6205, -0.650, 0.0105, 'h', '#fff'], ['0', CL, -0.6205, -0.519, 0.0105, 'h', '#fff'], ['REV', CL, -0.6205, -0.475, 0.0105, 'h', '#fff'],
  ['SPEED BRAKE', CL - 0.115, -0.6785, -0.425, 0.012, 'h', '#fff'], ['FLAPS', CL + 0.115, -0.6785, -0.425, 0.012, 'h', '#fff'],
  ['0', CL + 0.155, -0.6785, -0.36, 0.015, 'h', '#fff'], ['1', CL + 0.155, -0.6785, -0.327, 0.015, 'h', '#fff'], ['2', CL + 0.155, -0.6785, -0.294, 0.015, 'h', '#fff'], ['3', CL + 0.155, -0.6785, -0.261, 0.015, 'h', '#fff'], ['FULL', CL + 0.15, -0.6785, -0.228, 0.013, 'h', '#fff'],
  ['ENG 1', CL - 0.05, -0.6785, -0.405, 0.01, 'h', '#fff'], ['ENG 2', CL + 0.05, -0.6785, -0.405, 0.01, 'h', '#fff'], ['PARK BRK', CL, -0.6785, -0.18, 0.012, 'h', '#fff'],
];

/** Displays on the panel: which picture, centre, size. The right-hand pair repeats the left one. */
const DU = 0.232;
const SCREENS = [
  { id: 'pfd', x: -0.13, y: -0.515, z: -0.888, w: DU, h: DU }, { id: 'nd', x: 0.125, y: -0.515, z: -0.888, w: DU, h: DU },
  { id: 'ewd', x: CL, y: -0.505, z: -0.888, w: DU, h: DU }, { id: 'sd', x: CL, y: -0.728, z: -0.872, w: 0.172, h: 0.172 },
  { id: 'nd', x: 0.945, y: -0.515, z: -0.888, w: DU, h: DU }, { id: 'pfd', x: 1.2, y: -0.515, z: -0.888, w: DU, h: DU },
];
const STANDBY = { x: 0.327, y: -0.455, z: -0.886, w: 0.092, h: 0.11 };
const FCU = { x: CL, y: -0.283, z: -0.777, w: 0.42, h: 0.0525 };

/**
 * @param {any} THREE
 * @param {{ textures?: Record<string, any>, standbyCrop?: number[], textTexture?: (paint: (g: CanvasRenderingContext2D) => void, size: number) => any }} [o]
 *   textures: maps for 'pfd', 'nd', 'ewd', 'sd', 'fcu'; without them the screens stay dark
 * @returns {{ group: any, setPose: (p: import('../../ldg/lib/deck-pose.js').createDeckPose extends () => infer T ? T : never) => void }}
 */
export function buildFlightDeck(THREE, { textures = {}, standbyCrop = [0, 0, 1, 1], textTexture } = {}) {
  const group = new THREE.Group();
  group.name = 'flightDeck';
  const paint = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const mesh = (s, name) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(s.pos), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(s.col), 3));
    const o = new THREE.Mesh(geo, paint); o.name = name; o.frustumCulled = false; group.add(o);
    return o;
  };
  const s = shape();

  // ---- Windscreen frame: directions seen from the eye (azimuth, elevation, deg) at a distance ahead ----
  const dir = (az, el, dist) => { const a = az * DEG; return [Math.sin(a) * dist, Math.tan(el * DEG) * dist, -Math.cos(a) * dist]; };
  const post = (a, b, w0, w1, dist, gasket = 1) => {
    const N = 8, prof = [[-1, 0.02, 0.55], [-0.75, -0.015, 0.8], [0.1, -0.035, 1.25], [0.75, -0.02, 1.5], [1, 0.02, 0.9]];
    const at = (i, [k, dz]) => { const t = i / N, w = w0 + (w1 - w0) * t; return dir(a[0] + (b[0] - a[0]) * t + k * w, a[1] + (b[1] - a[1]) * t, dist + dz); };
    for (let i = 0; i < N; i++) for (let j = 0; j + 1 < prof.length; j++) s.face([at(i, prof[j]), at(i, prof[j + 1]), at(i + 1, prof[j + 1]), at(i + 1, prof[j])], COL.wall, [prof[j][2], prof[j + 1][2], prof[j + 1][2], prof[j][2]].map((x) => x * gasket));
  };
  post([26, -32], [21, 40], 2.0, 2.5, 1.5);
  post([-41, -34], [-34, 40], 2.6, 3.2, 1.3);
  post([62, -30], [55, 40], 2.0, 2.6, 2.1, 0.9);
  post([-88, -30], [-82, 40], 3, 3.4, 1.1, 0.85);
  // Upper edge of the windows and the ceiling behind it.
  const az0 = -100, az1 = 100, M = 40;
  for (let i = 0; i < M; i++) {
    const e = [i, i + 1].map((k) => az0 + ((az1 - az0) * k) / M), up = e.map((a) => 18.6 - 0.0011 * (a - 10) ** 2);
    s.face([dir(e[0], up[0], 0.95), dir(e[1], up[1], 0.95), dir(e[1], up[1] + 1.4, 0.9), dir(e[0], up[0] + 1.4, 0.9)], COL.wall, [1.5, 1.5, 1.05, 1.05]);
    s.face([dir(e[0], up[0] + 1.4, 0.9), dir(e[1], up[1] + 1.4, 0.9), dir(e[1], 72, 0.35), dir(e[0], 72, 0.35)], COL.wall, [1, 1, 0.55, 0.55]);
  }
  // Overhead panel: rows of keys, a few of them lit.
  s.within(lean(-58, [CL, 0.42, -0.55]), () => {
    s.box(CL, 0.60, -0.55, 0.62, 0.52, 0.03, COL.trim);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 9; c++) {
      const x = CL - 0.26 + c * 0.065, y = 0.39 + r * 0.058, n = (r * 7 + c * 5) % 11;
      if (n === 3) { s.box(x, y, -0.525, 0.012, 0.03, 0.03, COL.metal); continue; }
      s.box(x, y, -0.53, 0.034, 0.034, 0.012, COL.key); if (n === 0) s.box(x, y - 0.008, -0.523, 0.024, 0.008, 0.002, COL.green);
    }
  });

  // ---- Glareshield ----
  const X0 = -0.72, X1 = 1.78, K = 50, gx = (i) => X0 + ((X1 - X0) * i) / K;
  const edge = (x) => Math.max(0, Math.abs(x - CL) - 0.98) / 0.27; // rounded ends
  const lip = (x) => -0.245 - 0.05 * edge(x) ** 2 - 0.006 * ((x - CL) / 1.2) ** 2, lz = (x) => -0.8 + 0.06 * edge(x) ** 2;
  for (let i = 0; i < K; i++) {
    const a = gx(i), b = gx(i + 1), row = (f) => [f(a), f(b)];
    const [ya, yb] = row(lip), [za, zb] = row(lz);
    const strip = (y0, z0, y1, z1, c, k0, k1) => s.face([[a, ya + y0, za + z0], [b, yb + y0, zb + z0], [b, yb + y1, zb + z1], [a, ya + y1, za + z1]], c, [k0, k0, k1, k1]);
    strip(0.006, -0.03, -0.2, -0.62, COL.shield, 0.85, 0.5); // top, falling away towards the windscreen along the line of sight
    strip(-0.002, -0.006, 0.006, -0.03, COL.shield, 1, 0.85); strip(-0.012, 0.006, -0.002, -0.006, COL.shield, 1.25, 1.1); // padded edge
    strip(-0.024, 0.008, -0.012, 0.006, COL.shield, 0.8, 1.25); strip(-0.086, 0.01, -0.024, 0.008, COL.trim, 0.85, 1.05); strip(-0.092, -0.1, -0.086, 0.01, COL.black, 0.3, 0.8);
  }
  // FCU in the middle, EFIS control panels at both sides, warning lights in front of each pilot.
  s.box(CL, -0.292, -0.80, 0.46, 0.098, 0.04, COL.trim);
  for (const x of [-0.17, -0.055, 0.055, 0.17]) { s.within(lean(90, [0, -0.323, -0.782]), () => s.turn(CL + x, -0.323, -0.782, [[0.014, 0], [0.014, 0.012], [0.010, 0.014], [0.010, 0.026]], COL.metal, 14)); }
  for (const [x, c] of /** @type {const} */ ([[-0.115, 'green'], [0, 'green'], [0.115, 'amber']])) { s.box(CL + x, -0.323, -0.776, 0.026, 0.014, 0.012, COL.key); s.box(CL + x, -0.323, -0.7695, 0.014, 0.003, 0.001, COL[c]); }
  for (const side of [-1, 1]) {
    const x = CL + side * 0.345; s.box(x, -0.292, -0.80, 0.17, 0.09, 0.034, COL.trim); s.box(x - 0.055, -0.268, -0.782, 0.044, 0.02, 0.004, COL.black);
    for (const k of [-0.05, 0.015, 0.06]) s.within(lean(90, [0, -0.31, -0.783]), () => s.turn(x + k, -0.31, -0.783, [[0.013, 0], [0.013, 0.01], [0.009, 0.012], [0.009, 0.022]], COL.metal, 12));
    for (let i = 0; i < 4; i++) s.box(x - 0.012 + i * 0.024, -0.268, -0.78, 0.018, 0.013, 0.008, COL.key);
    const w = CL + side * 0.72; s.box(w + side * -0.0, -0.292, -0.80, 0.15, 0.052, 0.03, COL.trim);
    s.box(w - 0.036, -0.292, -0.782, 0.05, 0.03, 0.01, lin(0x4a1512)); s.box(w + 0.036, -0.292, -0.782, 0.05, 0.03, 0.01, lin(0x4d3510));
  }

  // ---- Main panel ----
  const rows = [-0.33, -0.36, -0.40, -0.46, -0.6, -0.7, -0.8], glow = [0.25, 0.4, 0.75, 1, 1.05, 1, 0.85];
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < 10; k++) { const a = X0 - 0.2 + k * 0.29, b = a + 0.29; s.face([[a, rows[i + 1], -0.905], [b, rows[i + 1], -0.905], [b, rows[i], -0.905], [a, rows[i], -0.905]], COL.panel, [glow[i + 1], glow[i + 1], glow[i], glow[i]]); }
  s.face([[X0 - 0.2, -0.8, -0.905], [X1 + 0.2, -0.8, -0.905], [X1 + 0.2, -0.86, -1.1], [X0 - 0.2, -0.86, -1.1]], COL.black);
  s.face([[X0 - 0.4, -1.35, -1.1], [X1 + 0.4, -1.35, -1.1], [X1 + 0.4, -0.86, -1.1], [X0 - 0.4, -0.86, -1.1]], COL.black);
  const screen = ({ x, y, z, w, h, tilt = 0 }) => {
    s.within(tilt ? lean(tilt, [x, y, z]) : (p) => p, () => {
      // Bezel: outer edge, sloped inner edge and dark glass behind the picture.
      const o = 0.017, d = 0.012, q = (e, dz) => [[x - w / 2 - e, y - h / 2 - e, z + dz], [x + w / 2 + e, y - h / 2 - e, z + dz], [x + w / 2 + e, y + h / 2 + e, z + dz], [x - w / 2 - e, y + h / 2 + e, z + dz]];
      const back = q(o, -0.02), out = q(o, d), mid = q(0.008, d), inn = q(0.001, 0.001);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; s.face([back[i], back[j], out[j], out[i]], COL.trim); s.face([out[i], out[j], mid[j], mid[i]], COL.trim, [1.15, 1.15, 1.15, 1.15]); s.face([mid[i], mid[j], inn[j], inn[i]], COL.black); }
      s.face(inn, COL.black);
    });
  };
  for (const d of SCREENS) screen(d);
  screen(STANDBY); s.box(0.327, -0.585, -0.897, 0.092, 0.085, 0.014, COL.trim); s.box(0.327, -0.58, -0.889, 0.07, 0.03, 0.004, COL.black); s.box(0.327, -0.58, -0.8865, 0.05, 0.012, 0.001, COL.amber);
  // Gear panel: lights, autobrake keys, slot of the lever.
  s.box(0.772, -0.538, -0.899, 0.118, 0.28, 0.016, COL.trim);
  for (let i = 0; i < 3; i++) { const x = 0.74 + i * 0.032; poly3(x, -0.437); s.box(x, -0.485, -0.888, 0.026, 0.026, 0.012, COL.key); s.box(x, -0.497, -0.882, 0.028, 0.012, 0.003, COL.black); }
  function poly3(x, y) { s.face([[x - 0.010, y + 0.007, -0.89], [x, y - 0.009, -0.89], [x + 0.010, y + 0.007, -0.89]], COL.green, [2.2, 2.2, 2.2]); }
  s.box(0.772, -0.568, -0.891, 0.02, 0.125, 0.002, COL.black);

  // ---- Left side console, wall and window sill; floor and pedals ----
  s.box(-0.62, -0.87, -0.36, 0.52, 0.42, 1.12, COL.panel); s.box(-0.62, -0.655, -0.36, 0.5, 0.012, 1.1, COL.trim);
  s.box(-0.99, -0.52, -0.25, 0.3, 0.36, 1.5, COL.wall, 0.9); s.box(1.68, -0.87, -0.36, 0.52, 0.42, 1.12, COL.panel); s.box(2.05, -0.52, -0.25, 0.3, 0.36, 1.5, COL.wall, 0.9);
  s.box(-0.66, -0.646, -0.78, 0.2, 0.012, 0.16, COL.key); for (let i = 0; i < 6; i++) s.box(-0.72 + (i % 3) * 0.06, -0.636, -0.81 + Math.floor(i / 3) * 0.055, 0.036, 0.012, 0.03, i === 4 ? COL.amber : COL.metal);
  s.box(CL, -1.3, -0.4, 3, 0.02, 2, COL.floor);
  for (const x of [-0.115, 0.115]) s.within(lean(-24, [0, -1.0, -0.98]), () => { s.box(x, -0.95, -0.98, 0.115, 0.2, 0.02, COL.metal); for (let i = 0; i < 4; i++) s.box(x, -1.02 + i * 0.045, -0.968, 0.1, 0.012, 0.01, COL.black); });
  // Sidestick base with its boot.
  const STICK = [-0.44, -0.62, -0.68];
  s.box(STICK[0], -0.636, STICK[2], 0.15, 0.036, 0.17, COL.trim); s.turn(STICK[0], -0.618, STICK[2], [[0.062, 0], [0.056, 0.012], [0.046, 0.016], [0.038, 0.034], [0.024, 0.046]], COL.black, 16);

  // ---- Pedestal ----
  s.box(CL, -0.99, -0.36, 0.36, 0.62, 0.78, COL.panel);
  s.box(CL, -0.685, -0.36, 0.35, 0.012, 0.78, COL.trim);
  s.box(CL, -0.68, -0.6, 0.19, 0.115, 0.28, COL.key, 0.96); // thrust quadrant
  for (const d of [-0.028, 0.028]) s.box(CL + d, -0.6215, -0.6, 0.014, 0.002, 0.26, COL.black);
  for (const d of [-1, 1]) { // trim wheels and MCDUs beside the displays
    s.within(([x, y, z]) => [CL + d * 0.106 + (y + 0.68), -0.68 + (x - CL - d * 0.106), z], () => s.turn(CL + d * 0.106, -0.686, -0.6, [[0.075, 0], [0.078, 0.003], [0.078, 0.009], [0.075, 0.012]], COL.black, 28));
    s.box(CL + d * 0.115, -0.677, -0.295, 0.016, 0.004, 0.16, COL.black); // slots: speed brake, flaps
    s.box(CL + d * 0.05, -0.672, -0.375, 0.03, 0.02, 0.03, COL.key); s.box(CL + d * 0.05, -0.655, -0.375, 0.01, 0.03, 0.022, COL.metal); // engine masters
    s.box(CL + d * 0.05, -0.677, -0.29, 0.085, 0.006, 0.09, COL.key); for (let i = 0; i < 6; i++) s.box(CL + d * 0.05 - 0.026 + (i % 3) * 0.026, -0.672, -0.31 + Math.floor(i / 3) * 0.035, 0.016, 0.008, 0.02, i === 1 ? COL.green : COL.metal);
  }
  s.within(lean(90, [0, -0.67, -0.15]), () => s.turn(CL, -0.69, -0.13, [[0.02, 0], [0.02, 0.006], [0.012, 0.008]], COL.metal, 12)); s.box(CL, -0.668, -0.15, 0.05, 0.018, 0.016, COL.metal);

  mesh(s, 'deckFixed');

  // ---- Moving controls: built around their own hinge ----
  const lever = (name, at, build) => { const p = shape(); p.within(([x, y, z]) => [x, y, z], () => build(p)); const m = mesh(relit(p, at), name); m.position.set(at[0], at[1], at[2]); return m; };
  /** The light depends on the height in the cockpit: darken by where the part really is. */
  function relit(p, at) { const k = Math.min(1.05, Math.max(0.42, 1.12 + 0.75 * (at[1] + 0.12))) / 1.05; for (let i = 0; i < p.col.length; i++) p.col[i] *= k; return p; }
  const stick = lever('sidestick', [STICK[0], STICK[1] + 0.02, STICK[2]], (p) => {
    p.turn(0, 0, 0, [[0.012, 0], [0.012, 0.05]], COL.metal, 10);
    p.within(lean(-9, [0, 0.05, 0]), () => {
      p.turn(0, 0.045, 0, [[0.03, 0], [0.034, 0.006], [0.024, 0.016], [0.0225, 0.035], [0.026, 0.055], [0.0235, 0.075], [0.026, 0.098], [0.0275, 0.118], [0.022, 0.132], [0.010, 0.138]], COL.grip, 18, 0.92, 1.2);
      p.turn(-0.004, 0.176, 0.016, [[0.0085, 0], [0.0085, 0.012], [0.006, 0.015]], COL.red, 12); p.box(0, 0.128, -0.033, 0.014, 0.03, 0.014, COL.black);
    });
  });
  const thrust = lever('thrustLevers', [CL, HINGE.y, HINGE.z], (p) => {
    for (const d of [-1, 1]) {
      p.box(d * 0.028, 0.15, 0, 0.011, 0.2, 0.032, COL.metal, 0.9);
      p.box(d * 0.033, 0.268, 0, 0.054, 0.042, 0.046, COL.white, 0.86); p.box(d * 0.033, 0.292, 0, 0.046, 0.008, 0.038, COL.white, 0.8); p.box(d * 0.062, 0.266, 0.002, 0.006, 0.016, 0.018, COL.red);
    }
  });
  const reverse = lever('reverseLevers', [CL, HINGE.y, HINGE.z], (p) => { for (const d of [-1, 1]) { p.box(d * 0.03, 0.222, -0.03, 0.04, 0.012, 0.018, COL.metal); p.box(d * 0.03, 0.2, -0.026, 0.008, 0.05, 0.012, COL.metal); } });
  const flap = lever('flapLever', [CL + 0.115, -0.80, -0.295], (p) => { p.box(0, 0.13, 0, 0.01, 0.13, 0.016, COL.metal); p.box(0, 0.2, 0, 0.05, 0.022, 0.026, COL.white, 0.9); });
  const brake = lever('speedBrake', [CL - 0.115, -0.80, -0.295], (p) => { p.box(0, 0.125, 0, 0.01, 0.12, 0.016, COL.metal); p.box(0, 0.19, 0, 0.036, 0.028, 0.034, COL.white, 0.85); });
  const gear = lever('gearLever', [0.772, -0.568, -0.905], (p) => { p.within(([x, y, z]) => [x, -z, y], () => { p.box(0, 0.035, 0, 0.011, 0.07, 0.011, COL.metal); }); p.within(([x, y, z]) => [y + 0.0, x, z], () => p.turn(0, -0.015, 0.078, [[0.021, 0], [0.024, 0.005], [0.024, 0.025], [0.021, 0.03]], COL.white, 16)); });

  // ---- Pictures of the displays ----
  const quads = /** @type {Record<string, { pos: number[], uv: number[] }>} */ ({});
  const picture = (id, { x, y, z, w, h, tilt = 0 }, [u0, v0, u1, v1] = [0, 0, 1, 1]) => {
    const map = tilt ? lean(tilt, [x, y, z]) : (p) => p, q = (quads[id] ??= { pos: [], uv: [] }), dz = 0.0025;
    const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => map([x + (i * w) / 2, y + (j * h) / 2, z + dz])), U = [[u0, 1 - v1], [u1, 1 - v1], [u1, 1 - v0], [u0, 1 - v0]];
    for (const k of [0, 1, 2, 0, 2, 3]) { q.pos.push(...P[k]); q.uv.push(...U[k]); }
  };
  for (const d of SCREENS) picture(d.id, d);
  picture('pfd', STANDBY, /** @type {[number, number, number, number]} */ (standbyCrop)); picture('fcu', FCU);
  const flat = ({ pos, uv }, material, name) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    const o = new THREE.Mesh(geo, material); o.name = name; o.frustumCulled = false; group.add(o); return o;
  };
  for (const [id, q] of Object.entries(quads)) if (textures[id]) flat(q, new THREE.MeshBasicMaterial({ map: textures[id] }), `screen-${id}`);

  // ---- Engraved text: one sheet, one mesh ----
  if (textTexture) {
    const q = { pos: [], uv: [] }, H = 34, cols = 3;
    const map = textTexture((g) => {
      g.clearRect(0, 0, SHEET, SHEET); g.textAlign = 'center'; g.textBaseline = 'middle';
      TEXTS.forEach(([str, , , , , , color], i) => { g.fillStyle = /** @type {string} */ (color); g.font = '600 24px "B612 Mono", ui-monospace, monospace'; g.fillText(/** @type {string} */ (str), ((i % cols) + 0.5) * (SHEET / cols), (Math.floor(i / cols) + 0.5) * H, SHEET / cols - 4); });
    }, SHEET);
    TEXTS.forEach(([, x, y, z, size, on], i) => {
      const h = (Number(size) * H) / 24 / 0.75, w = (h * (SHEET / cols)) / H, u = (i % cols) / cols, v = (Math.floor(i / cols) * H) / SHEET;
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => (on === 'v' ? [Number(x) + (a * w) / 2, Number(y) + (b * h) / 2, Number(z)] : [Number(x) + (a * w) / 2, Number(y) + 0.001, Number(z) - (b * h) / 2]));
      const t = [[u, 1 - v - H / SHEET], [u + 1 / cols, 1 - v - H / SHEET], [u + 1 / cols, 1 - v], [u, 1 - v]];
      for (const k of [0, 1, 2, 0, 2, 3]) { q.pos.push(...c[k]); q.uv.push(...t[k]); }
    });
    flat(q, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.85 }), 'engraving').renderOrder = 1;
  }

  /** Moves the controls. @param {{ thrust: number, reverse: number, flaps: number, gear: boolean, spoilersArmed: boolean, stickPitch: number, stickRoll: number }} p */
  function setPose(p) {
    const A = LEVER_ANGLE;
    stick.rotation.set(p.stickPitch * 16 * DEG, 0, -p.stickRoll * 16 * DEG);
    thrust.rotation.x = (A.idle + (A.toga - A.idle) * p.thrust) * DEG;
    reverse.rotation.x = thrust.rotation.x + (p.reverse * (A.reverse - A.idle)) * DEG;
    flap.rotation.x = (A.flap0 + p.flaps * A.flapStep) * DEG;
    brake.rotation.x = A.brakeIn * DEG; brake.position.y = p.spoilersArmed ? -0.782 : -0.80; // pulled up = armed
    gear.position.y = p.gear ? -0.615 : -0.525;
  }
  setPose({ thrust: 0.8, reverse: 0, flaps: 4, gear: true, spoilersArmed: true, stickPitch: 0, stickRoll: 0 });
  return { group, setPose };
}
