// Cockpit of a Cessna 172 with the analogue panel, seen from the left seat: glareshield, dials, yokes, throttle, flaps, trim
// wheel, windows, wing with its strut and cowling. Everything fixed is one mesh with baked light; every needle, card and
// control is one more. Takes THREE as a parameter (needs BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial).
// Body frame of the 3D views (x right, y up, −z forward), origin at the pilot's eye, metres. The dials are a little larger
// than the real ones, so that they can be read on a flat screen.
import { buildDeckShape, COL, compassWindow, deckKit, lean, lin } from './deck-shape.js';
import { glazed, sunlit } from './gloss.js';
import { buildPropeller } from './propeller.js';

const DEG = Math.PI / 180;
/** Centre line of the aeroplane, right of the left seat; side walls of the cabin. */
const CL = 0.28, LEFT = -0.29, RIGHT = 0.85;
/** Face of the panel, and units of the panel drawing (lib/layout.js of the lab) in metres. */
const PZ = -0.72, U = 0.062 / 82;
const COLS = [-0.14, 0, 0.14], ROW = [-0.303, -0.445];
/** Centres of the dials, in the same places as on the drawn panel; r in drawing units. */
const DIALS = { asi: [COLS[0], ROW[0], 82], attitude: [COLS[1], ROW[0], 82], altimeter: [COLS[2], ROW[0], 82], turnCoordinator: [COLS[0], ROW[1], 82], heading: [COLS[1], ROW[1], 82], vsi: [COLS[2], ROW[1], 82], tachometer: [0.275, ROW[0], 70] };
/** Small gauges at the left edge: [x, y, id of the face]. They are drawn at `MINI_K` of their size on the sheet. */
const MINI = /** @type {[number, number, string][]} */ ([[-0.251, -0.272, 'fuel'], [-0.251, -0.336, 'oil'], [-0.251, -0.4, 'vacuum']]), MINI_K = 0.443;
/** Magnetic compass on the windscreen; span: deg that show, band: height of the strip in units of the drawing. */
const COMPASS = { x: CL, y: 0.062, z: -0.592, w: 0.05, h: 0.0215, span: 60, band: 28 };
const YOKE = { y: -0.54, z: -0.47, pull: 0.09, turn: 65 };
const THROTTLE = { x: CL - 0.005, y: -0.475, out: 0.075 };
const FLAP = { x: CL + 0.135, top: -0.445, len: 0.075 };
const TRIM = { x: CL, y: -0.665, z: -0.63, r: 0.075, turn: 150 };
/** Propeller: hub in the frame of the eye, m. */
const HUB_AT = [CL, -0.455, -2.36];
/** Largest movement of the ailerons, deg. */
const AILERON = { up: 20, down: 15 };
const PAINT = lin(0xe9edef), STRIPE = lin(0x1f7fa6), CREAM = lin(0x8d8a80), DASH = lin(0x3a4046), ORANGE = lin(0xf08a1c), YELLOW = lin(0xf2c230);

const TEXTS = [
  ['MAGNETOS', -0.25, -0.479, PZ + 0.004, 0.006, 'v', '#fff'],
  ['THROTTLE', THROTTLE.x - 0.01, -0.448, PZ + 0.004, 0.008, 'v', '#fff'], ['MIXTURE', CL + 0.07, -0.448, PZ + 0.004, 0.008, 'v', '#fff'], ['WING FLAPS', FLAP.x + 0.01, -0.424, PZ + 0.004, 0.008, 'v', '#fff'],
  ['NOSE DN', CL + 0.075, -0.585, -0.655, 0.009, 'v', '#fff'], ['NOSE UP', CL + 0.075, -0.735, -0.655, 0.009, 'v', '#fff'], ['COM 1', 0.55, -0.246, PZ + 0.0165, 0.008, 'v', '#fff'], ['NAV 1', 0.55, -0.306, PZ + 0.0165, 0.008, 'v', '#fff'],
  ['118.30', 0.52, -0.264, PZ + 0.019, 0.016, 'v', '#ff9a3c'], ['110.50', 0.52, -0.324, PZ + 0.019, 0.016, 'v', '#ff9a3c'], ['1200', 0.52, -0.384, PZ + 0.019, 0.016, 'v', '#ff9a3c'], ['XPDR', 0.55, -0.366, PZ + 0.0165, 0.008, 'v', '#fff'],
];

/**
 * @param {any} THREE
 * @param {{ faceTexture?: any, cells?: Record<string, [number, number]>, unit?: number, pitchUnit?: number, compassUnit?: number, sun?: number[],
 *   textTexture?: (paint: (g: CanvasRenderingContext2D) => void, size: number) => any }} [o]
 *   faceTexture: sheet with the faces; cells: centre of each one on it, as shares from the top left; unit: one drawing unit
 *   as a share of the sheet; pitchUnit: drawing units per degree of pitch; compassUnit: per degree of heading on
 *   the strip of the compass; sun: direction towards the sun, world axes: its light then moves over the cockpit
 */
export function buildDeckC172(THREE, { faceTexture = null, cells = {}, unit = 0.0015, pitchUnit = 2.1, compassUnit = 1.1, sun, textTexture } = {}) {
  const group = new THREE.Group(); group.name = 'deckC172';
  const { mesh, lever, engrave } = deckKit(THREE, group, sun ? (m) => sunlit(m, sun) : undefined), s = buildDeckShape();

  // ---- Glareshield and panel ----
  const X0 = LEFT - 0.01, X1 = RIGHT + 0.01, N = 28, x = (i) => X0 + ((X1 - X0) * i) / N;
  const lip = (v) => -0.172 - 0.022 * ((v - CL) / 0.57) ** 4; // edge of the glareshield, lower at the ends
  for (let i = 0; i < N; i++) {
    const a = x(i), b = x(i + 1), ya = lip(a), yb = lip(b);
    const strip = (y0, z0, y1, z1, c, k0, k1) => s.face([[a, ya + y0, z0], [b, yb + y0, z0], [b, yb + y1, z1], [a, ya + y1, z1]], c, [k0, k0, k1, k1]);
    strip(0, -0.625, -0.115, -1.06, COL.shield, 0.85, 0.55); // top, falling away along the line of sight
    strip(-0.009, -0.607, 0, -0.625, COL.shield, 1.35, 0.95); strip(-0.02, -0.609, -0.009, -0.607, COL.shield, 0.75, 1.35); strip(-0.024, PZ, -0.02, -0.609, COL.black, 0.5, 0.35);
  }
  const rows = [-0.19, -0.225, -0.27, -0.36, -0.56], glow = [0.4, 0.65, 0.95, 1.05, 1];
  for (let i = 0; i + 1 < rows.length; i++) s.face([[X0, rows[i + 1], PZ], [X1, rows[i + 1], PZ], [X1, rows[i], PZ], [X0, rows[i], PZ]], DASH, [glow[i + 1], glow[i + 1], glow[i], glow[i]]);
  s.face([[X0, -0.56, PZ], [X1, -0.56, PZ], [X1, -0.575, PZ - 0.04], [X0, -0.575, PZ - 0.04]], COL.black); s.face([[X0, -1.2, PZ - 0.25], [X1, -1.2, PZ - 0.25], [X1, -0.55, PZ - 0.04], [X0, -0.55, PZ - 0.04]], COL.black);
  /** Ring lying on the panel: profile of [radius, height above it]. */
  const ring = (cx, cy, profile, c, n = 28, z = PZ) => s.within(lean(90, [0, cy, z]), () => s.turn(cx, cy, z, profile, c, n));
  for (const [cx, cy, r] of Object.values(DIALS)) {
    const R = r * U; ring(cx, cy, [[R + 0.0065, 0], [R + 0.0055, 0.009], [R, 0.009], [R, 0.002]], COL.black);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ring(cx + i * R * 0.86, cy + j * R * 0.86, [[0.0036, 0], [0.003, 0.002]], COL.metal, 6);
  }
  for (const [cx, cy] of MINI) ring(cx, cy, [[0.0305, 0], [0.0295, 0.007], [0.0275, 0.007], [0.0275, 0.002]], COL.black, 22);
  // Radios (switched on, for show), annunciators, switches, starter key, and the plate of the flap lever.
  for (const y of [-0.26, -0.32, -0.38]) { s.box(0.545, y, PZ + 0.006, 0.19, 0.052, 0.02, COL.black); for (const k of [0.6, 0.625]) ring(k, y - 0.004, [[0.009, 0], [0.008, 0.012]], COL.metal, 10, PZ + 0.016); }
  for (const y of [-0.262, -0.322]) { s.box(0.745, y, PZ + 0.004, 0.09, 0.046, 0.01, COL.black); for (const k of [-0.022, 0.022]) { s.box(0.745 + k, y, PZ + 0.0095, 0.03, 0.03, 0.002, COL.key); s.box(0.745 + k, y + 0.002, PZ + 0.011, 0.014, 0.004, 0.001, COL.green); } }
  for (let i = 0; i < 7; i++) { const sx = -0.215 + i * 0.026; s.box(sx, -0.536, PZ + 0.004, 0.016, 0.022, 0.01, i < 2 ? COL.red : COL.white); }
  s.box(FLAP.x, FLAP.top - FLAP.len / 2, PZ + 0.002, 0.014, FLAP.len + 0.022, 0.006, COL.black);
  ring(THROTTLE.x, THROTTLE.y, [[0.016, 0], [0.014, 0.012], [0.006, 0.012]], COL.metal, 16); ring(CL + 0.07, THROTTLE.y, [[0.014, 0], [0.012, 0.01], [0.005, 0.01]], COL.metal, 16);
  s.within(lean(90, [0, THROTTLE.y, PZ]), () => s.turn(CL + 0.07, THROTTLE.y, PZ, [[0.004, 0], [0.004, 0.018], [0.013, 0.02], [0.013, 0.028], [0.009, 0.034]], COL.red, 16)); // mixture, rich

  ring(-0.25, -0.505, [[0.017, 0], [0.015, 0.006], [0.007, 0.006]], COL.metal, 16); s.box(-0.25, -0.505, PZ + 0.014, 0.004, 0.019, 0.018, COL.metal);
  for (const yx of [0, 2 * CL]) ring(yx, YOKE.y, [[0.024, 0], [0.021, 0.014], [0.013, 0.014]], COL.trim, 18, PZ - 0.012); // collars of the yokes
  // Glove box on the right, and the map light under the glareshield.
  s.box(0.66, -0.48, PZ + 0.003, 0.27, 0.105, 0.006, COL.trim); s.box(0.66, -0.48, PZ + 0.0065, 0.262, 0.097, 0.002, DASH); s.box(0.66, -0.444, PZ + 0.011, 0.04, 0.012, 0.008, COL.metal);

  // ---- Pedestal with the trim wheel, floor, seat side ----
  s.box(CL, -0.86, -0.72, 0.15, 0.66, 0.16, DASH); s.box(TRIM.x, TRIM.y, -0.645, 0.034, 0.18, 0.016, COL.black);
  s.box(CL + 0.075, -0.66, -0.647, 0.05, 0.12, 0.012, COL.trim); s.box(CL + 0.052, -0.66, -0.64, 0.004, 0.1, 0.003, COL.white); s.box(CL + 0.06, -0.655, -0.64, 0.012, 0.004, 0.003, COL.white);
  s.box(CL, -1.12, -0.3, 1.2, 0.02, 1.6, COL.floor);

  // ---- Doors, windows and ceiling ----
  const wall = (/** @type {number} */ side) => {
    const X = side < 0 ? LEFT : RIGHT, w = (pts, c, k) => s.face(pts.map(([y, z]) => [X, y, z]), c, k);
    w([[-1.1, -1.05], [-1.1, 0.9], [-0.27, 0.9], [-0.27, -0.62], [-0.3, -1.05]], CREAM, [0.8, 0.8, 1.35, 1.35, 1]);
    s.box(X - side * 0.012, -0.262, -0.05, 0.03, 0.02, 1.75, COL.trim); s.box(X - side * 0.03, -0.4, -0.12, 0.05, 0.035, 0.32, COL.trim, 0.8); // sill, armrest
    // Windscreen post, rear edge of the door window, and the rail above.
    const post = (a, b, d, c) => s.face([[X, a[0], a[1]], [X, a[0], a[1] + d], [X - side * 0.035, b[0], b[1] + d], [X - side * 0.035, b[0], b[1]]], c, [1.1, 1.4, 1.4, 1.1]);
    post([-0.27, -0.93], [0.185, -0.5], 0.055, CREAM); s.face([[X, -0.27, -0.93], [X - side * 0.03, -0.27, -0.915], [X - side * 0.065, 0.185, -0.485], [X - side * 0.035, 0.185, -0.5]], CREAM, [0.8, 0.95, 0.95, 0.8]);
    post([-0.27, 0.36], [0.185, 0.36], 0.09, CREAM);
    s.box(X - side * 0.03, 0.193, 0.2, 0.05, 0.035, 1.5, CREAM);
  };
  wall(-1); wall(1);
  s.face([[LEFT, 0.21, -0.53], [RIGHT, 0.21, -0.53], [RIGHT, 0.235, 0.9], [LEFT, 0.235, 0.9]], CREAM, [1.1, 1.1, 0.7, 0.7]); s.face([[LEFT, 0.17, -0.505], [RIGHT, 0.17, -0.505], [RIGHT, 0.21, -0.55], [LEFT, 0.21, -0.55]], CREAM, [0.75, 0.75, 0.9, 0.9]);
  { // compass: a round housing with a window towards the cabin, on its stalk
    const { x: cx, y: cy, z: cz, w, h } = COMPASS;
    s.box(cx, cy, cz - 0.026, w + 0.016, h + 0.022, 0.046, COL.black, 0.94); s.box(cx, cy - 0.027, cz - 0.012, w, 0.012, 0.03, COL.black); s.box(cx, cy + 0.085, cz - 0.026, 0.006, 0.13, 0.006, COL.black);
    s.box(cx, cy + (h + 0.006) / 2, cz + 0.002, w + 0.01, 0.006, 0.008, COL.key); s.box(cx, cy - (h + 0.006) / 2, cz + 0.002, w + 0.01, 0.006, 0.008, COL.key); for (const e of [-1, 1]) s.box(cx + (e * (w + 0.006)) / 2, cy, cz + 0.002, 0.005, h + 0.01, 0.008, COL.key);
  }
  // Seat on the right and the back of the cabin.
  s.within(lean(-10, [0, -0.7, 0.33]), () => { s.box(2 * CL, -0.4, 0.38, 0.42, 0.66, 0.1, COL.cloth, 0.9); s.box(2 * CL, 0.0, 0.38, 0.24, 0.14, 0.07, COL.cloth, 0.85); }); s.box(2 * CL, -0.78, 0.1, 0.44, 0.12, 0.48, COL.cloth, 0.95);
  s.face([[LEFT, -1.1, 0.9], [RIGHT, -1.1, 0.9], [RIGHT, 0.235, 0.9], [LEFT, 0.235, 0.9]], CREAM, [0.4, 0.4, 0.6, 0.6]);
  for (const side of [-1, 1]) s.box(CL + side * 0.26, 0.19, -0.47, 0.34, 0.035, 0.014, COL.cloth); // sun visors, folded up

  // ---- Outside: cowling, wings and struts ----
  const cowl = (/** @type {number} */ z) => { const t = (z + 1.02) / -1.22; return { w: 0.5 - 0.08 * t ** 2 - 0.1 * Math.max(0, t - 0.86) ** 1.5 * 8, top: -0.262 - 0.055 * t ** 1.5 - 0.35 * Math.max(0, t - 0.86) ** 1.5 * 4, base: -0.95 }; };
  const Z = [-1.02, -1.2, -1.4, -1.6, -1.8, -1.96, -2.08, -2.15, -2.2], M = 30;
  const hull = (z, a) => { const c = cowl(z), e = 2 / 2.8, cs = Math.cos(a), sn = Math.sin(a); return [CL - c.w * Math.sign(cs) * Math.abs(cs) ** e, c.base + (c.top - c.base) * Math.abs(sn) ** e, z]; };
  /** Point and normal of the cowling at a section and an angle round it. */
  const skin = (/** @type {number} */ i, /** @type {number} */ k) => {
    const z = Z[i], a = Math.PI * (k / M), p = hull(z, a), q = hull(z, Math.min(Math.PI, a + 0.02)), o = hull(z, Math.max(0, a - 0.02)), f = hull(z - 0.02, a), u = [q[0] - o[0], q[1] - o[1], 0], v = [f[0] - p[0], f[1] - p[1], -0.02];
    const n = [u[1] * v[2], -u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return { p, n: n.map((x) => x / l) };
  };
  for (let i = 0; i + 1 < Z.length; i++) for (let k = 0; k < M; k++) { const q = [skin(i, k), skin(i, k + 1), skin(i + 1, k + 1), skin(i + 1, k)]; s.face(q.map((x) => x.p), k === 5 || k === M - 6 ? STRIPE : PAINT, [0.8, 0.8, 0.8, 0.8], q.map((x) => x.n)); }
  for (const x of [-0.12, 0.12]) s.box(CL + x, cowl(-1.3).top - 0.004, -1.24, 0.03, 0.006, 0.05, COL.metal); // hinges of the oil door
  /** Stations of the wing: [out from the centre line, leading edge, trailing edge, thickness]; the flaps and ailerons start at HINGE of the chord. */
  const ST = [[0.57, -0.58, 1.05, 0.1], [2.95, -0.58, 1.05, 0.1], [5.3, -0.36, 0.78, 0.066], [5.5, -0.14, 0.72, 0.02]], HINGE = 0.74;
  const section = (/** @type {number} */ side, /** @type {number[]} */ [o, le, te, th]) => {
    const px = CL + side * o, py = 0.19 + 0.03 * o, zh = le + HINGE * (te - le), t = (zh - le - 0.35) / (te - le - 0.35);
    return { f: [px, py, le], u: [px, py + th, le + 0.35], l: [px, py - th * 0.45, le + 0.35], hu: [px, py + th + (0.01 - th) * t, zh], hl: [px, py - th * 0.45 + (0.01 + th * 0.45) * t, zh], t: [px, py + 0.01, te] };
  };
  /** @type {any[]} */ const surfaces = [];
  for (const side of [-1, 1]) {
    const S = ST.map((/** @type {any} */ v) => section(side, v));
    for (let i = 0; i + 1 < S.length; i++) {
      const [a, b] = [S[i], S[i + 1]];
      s.face([a.f, b.f, b.l, a.l], PAINT, [0.85, 0.85, 0.66, 0.66]); s.face([a.l, b.l, b.hl, a.hl], PAINT, [0.66, 0.66, 0.62, 0.62]); s.face([a.f, b.f, b.u, a.u], PAINT); s.face([a.u, b.u, b.hu, a.hu], PAINT);
      if (i === 2) { s.face([a.hl, b.hl, b.t, a.t], STRIPE, [0.62, 0.62, 0.6, 0.6]); s.face([a.hu, b.hu, b.t, a.t], STRIPE); } else {
        s.face([a.hl, b.hl, b.hu, a.hu], COL.trim, [0.4, 0.4, 0.5, 0.5]); const gap = (/** @type {any} */ e) => [e.hl[0], e.hl[1] - 0.002, e.hl[2] - 0.022]; s.face([gap(a), gap(b), [b.hl[0], b.hl[1] - 0.002, b.hl[2]], [a.hl[0], a.hl[1] - 0.002, a.hl[2]]], COL.black, [1, 1, 1, 1]); // the slot in front of it
        surfaces.push({ a, b, side, flap: i === 0 });
      }
    }
    // Ribs seen as lines under the skin, and the pitot tube and the landing light of the left wing.
    for (const o of [1.25, 2.1, 3.5, 4.3]) { const k = o < 2.95 ? 0 : 1, m = (o - ST[k][0]) / (ST[k + 1][0] - ST[k][0]), g = section(side, ST[k].map((v, i) => v + (ST[k + 1][i] - v) * m)); s.face([[g.l[0] - 0.004, g.l[1] - 0.002, g.l[2]], [g.l[0] + 0.004, g.l[1] - 0.002, g.l[2]], [g.hl[0] + 0.004, g.hl[1] - 0.002, g.hl[2]], [g.hl[0] - 0.004, g.hl[1] - 0.002, g.hl[2]]], PAINT, [0.5, 0.5, 0.5, 0.5]); }
    if (side < 0) { s.box(CL - 2.35, 0.13, -0.42, 0.012, 0.13, 0.03, COL.metal); s.box(CL - 2.35, 0.07, -0.52, 0.012, 0.012, 0.2, COL.metal); s.box(CL - 3.05, 0.28, -0.565, 0.24, 0.05, 0.03, COL.black); }
    // Strut: a flat tube from the foot of the door to the middle of the wing.
    const A = [CL + side * 0.55, -1.02, -0.02], B = [CL + side * 2.75, 0.23, -0.07];
    for (const [h, k] of [[0.035, 0.85], [-0.035, 0.6]]) s.face([[A[0], A[1] + h * 0.6, A[2]], [B[0], B[1] + h * 0.6, B[2]], [B[0], B[1], B[2] - 0.075], [A[0], A[1], A[2] - 0.075]], PAINT, [k, k, k, k]);
    for (const [h, k] of [[0.035, 0.8], [-0.035, 0.55]]) s.face([[A[0], A[1] + h * 0.6, A[2]], [B[0], B[1] + h * 0.6, B[2]], [B[0], B[1], B[2] + 0.075], [A[0], A[1], A[2] + 0.075]], PAINT, [k, k, k, k]);
  }
  mesh(s, 'deckFixed');

  // ---- Flaps (both on one hinge) and ailerons, each turning about its own hinge line ----
  const wedge = (/** @type {any} */ p, /** @type {(v: number[]) => number[]} */ at, /** @type {any} */ { a, b, flap }) => { const c = flap ? PAINT : STRIPE; p.face([a.hl, b.hl, b.t, a.t].map(at), PAINT, [0.7, 0.7, 0.66, 0.66]); p.face([a.hu, b.hu, b.t, a.t].map(at), c); p.face([a.hl, b.hl, b.hu, a.hu].map(at), COL.trim, [0.6, 0.6, 0.6, 0.6]); for (const e of [a, b]) p.face([e.hl, e.hu, e.t].map(at), PAINT, [0.6, 0.6, 0.6]); };
  const HY = 0.29, HZ = section(1, ST[0]).hu[2], flaps = lever('wingFlaps', [CL, HY, HZ], (p) => { for (const f of surfaces) if (f.flap) wedge(p, ([x, y, z]) => [x - CL, y - HY, z - HZ], f); });
  const ailerons = surfaces.filter((f) => !f.flap).map((f) => {
    const [x0, y0, z0] = f.a.hu, turn = -Math.atan2(f.b.hu[2] - z0, f.b.hu[0] - x0), c = Math.cos(-turn), n = Math.sin(-turn);
    const o = lever(f.side < 0 ? 'aileronLeft' : 'aileronRight', [x0, y0, z0], (p) => wedge(p, ([x, y, z]) => [(x - x0) * c + (z - z0) * n, y - y0, -(x - x0) * n + (z - z0) * c], f));
    o.rotation.order = 'YXZ'; o.rotation.y = turn; return { o, side: f.side, sense: Math.cos(turn) < 0 ? -1 : 1 };
  });

  // ---- Faces: discs that show a part of the sheet ----
  const faceMat = new THREE.MeshBasicMaterial(faceTexture ? { map: faceTexture } : { color: 0x0b0d0f });
  const TURNS = 40;
  if (sun) glazed(faceMat, sun);
  /** Adds a disc of radius r (drawing units) that shows the sheet around a cell; `u1` = one unit in metres, `at` = its centre. */
  const round = (/** @type {{ pos: number[], uv: number[] }} */ q, /** @type {string} */ id, /** @type {number} */ r, u1 = U, at = [0, 0, 0]) => {
    const [u, v] = cells[id] ?? [0.5, 0.5], put = (/** @type {number} */ px, /** @type {number} */ py) => { q.pos.push(at[0] + px * u1, at[1] + py * u1, at[2]); q.uv.push(u + px * unit, 1 - v + py * unit); };
    for (let i = 0; i < TURNS; i++) { const p = (/** @type {number} */ k) => /** @type {[number, number]} */ ([Math.cos((k / TURNS) * 2 * Math.PI) * r, Math.sin((k / TURNS) * 2 * Math.PI) * r]); put(0, 0); put(...p(i)); put(...p(i + 1)); }
    return q;
  };
  const show = (/** @type {string} */ name, /** @type {{ pos: number[], uv: number[] }} */ { pos, uv }) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    const o = new THREE.Mesh(geo, faceMat); o.name = name; o.frustumCulled = false; group.add(o); return o;
  };
  /** A face that turns. */
  const disc = (/** @type {string} */ name, /** @type {any} */ [cx, cy], /** @type {number} */ r, /** @type {string} */ id, /** @type {number} */ dz) => { const o = show(name, round({ pos: [], uv: [] }, id, r)); o.position.set(cx, cy, PZ + dz); return o; };
  const D = DIALS, FACE = 0.0035;
  /** The faces that stand still are one mesh. */
  const still = { pos: /** @type {number[]} */ ([]), uv: /** @type {number[]} */ ([]) };
  for (const id of ['asi', 'altimeter', 'turnCoordinator', 'vsi', 'tachometer']) round(still, id, D[id][2], U, [D[id][0], D[id][1], PZ + FACE]);
  const attRing = disc('attRing', D.attitude, 82, 'attRing', FACE), horizon = disc('horizon', D.attitude, 62, 'horizon', FACE + 0.0008), card = disc('headingCard', D.heading, 82, 'card', FACE);
  for (const [cx, cy, id] of MINI) round(still, id, 82, U * MINI_K, [cx, cy, PZ + FACE]);
  const [cu, cv] = cells.compass ?? [0.5, 0.5], compass = compassWindow(THREE, faceMat, { ...COMPASS, z: COMPASS.z + 0.001 }, { u: cu, v: cv, perDeg: compassUnit * unit, band: COMPASS.band * unit }, COMPASS.span); group.add(compass.mesh);
  { // scale beside the flap lever
    const [u, v] = cells.flaps ?? [0.5, 0.5], w = 0.034, h = (FLAP.len * 160) / 120, y = FLAP.top - FLAP.len / 2;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { still.pos.push(FLAP.x + 0.024 + (i * w) / 2, y + (j * h) / 2, PZ + 0.0015); still.uv.push(u + (14 + i * 40) * unit, 1 - v + j * 80 * unit); }
  }
  show('faces', still);

  // ---- Needles, in the shapes of the drawn panel (x right, y down, drawing units) ----
  const flat = (name, [cx, cy], dz, shapes, k = 1) => lever(name, [cx, cy, PZ + dz], (p) => { for (const [pts, c, lift = 0] of shapes) p.face(pts.map(([a, b]) => [a * U * k, -b * U * k, lift]).reverse(), c, pts.map(() => 1.12)); });
  const NEEDLE = [[-3, 14], [-2, -56], [0, -68], [2, -56], [3, 14]], ringOf = (r, n = 14, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => [cx + r * Math.sin((i / n) * 2 * Math.PI), cy - r * Math.cos((i / n) * 2 * Math.PI)]);
  const HUB = [ringOf(7), COL.key, 0.0006], NZ = FACE + 0.002;
  const asi = flat('asiNeedle', D.asi, NZ, [[NEEDLE, COL.white], HUB]), vsi = flat('vsiNeedle', D.vsi, NZ, [[NEEDLE, COL.white], HUB]);
  const tach = flat('tachNeedle', D.tachometer, NZ, [[[[-2.6, 12], [-1.8, -46], [0, -57], [1.8, -46], [2.6, 12]], COL.white], HUB]);
  const alt3 = flat('altTenThousands', D.altimeter, NZ - 0.001, [[[[-0.8, 0], [-0.8, -66], [0.8, -66], [0.8, 0]], COL.white], [[[0, -64], [-6, -77], [6, -77]], COL.white]]);
  const alt2 = flat('altThousands', D.altimeter, NZ, [[[[-4, 11], [-7.4, -28], [0, -42], [7.4, -28], [4, 11]], COL.black], [[[-3, 10], [-6, -28], [0, -40], [6, -28], [3, 10]], COL.white, 0.0002]]);
  const alt1 = flat('altHundreds', D.altimeter, NZ + 0.001, [[[[-3.6, 17], [-3.2, -60], [0, -74], [3.2, -60], [3.6, 17]], COL.black], [[[-2.6, 16], [-2.2, -60], [0, -72], [2.2, -60], [2.6, 16]], COL.white, 0.0002], [ringOf(6), COL.key, 0.0006]]);
  const plane = flat('turnAeroplane', D.turnCoordinator, NZ, [[[[-59, -2.5], [-10, -4], [10, -4], [59, -2.5], [59, 2.5], [10, 4], [-10, 4], [-59, 2.5]], COL.white], [ringOf(10.5), COL.white], [[[-2, -8], [-2, -24], [2, -24], [2, -8]], COL.white], [[[-14, -21], [14, -21], [14, -17], [-14, -17]], COL.white]]);
  const ball = flat('ball', D.turnCoordinator, NZ, [[ringOf(6.6), COL.black]]);
  const bug = flat('headingBug', D.heading, FACE + 0.0008, [[[[-8, -79], [8, -79], [8, -70], [4, -70], [0, -76]], ORANGE], [[[-8, -79], [0, -76], [-4, -70], [-8, -70]], ORANGE]]);
  const oil = flat('oilNeedle', [MINI[1][0], MINI[1][1]], NZ, [[[[-5, 8], [-3.5, -46], [0, -56], [3.5, -46], [5, 8]], COL.white], [ringOf(9), COL.key, 0.0004]], MINI_K);
  flat('compassLine', [COMPASS.x, COMPASS.y], COMPASS.z - PZ + 0.002, [[[[-0.8, -14], [0.8, -14], [0.8, 14], [-0.8, 14]], ORANGE]]);
  // Fixed marks in front of the moving cards.
  const bar = (x0, y0, x1, y1, w = 2) => { const l = Math.hypot(x1 - x0, y1 - y0), a = ((y1 - y0) / l) * w, b = ((x1 - x0) / l) * w; return [[x0 + a, y0 - b], [x1 + a, y1 - b], [x1 - a, y1 + b], [x0 - a, y0 + b]]; };
  flat('attitudeMarks', D.attitude, NZ, [[bar(-40, 0, -15, 0, 3.4), COL.black], [bar(15, 0, 40, 0, 3.4), COL.black], ...[[-40, 0, -14, 0], [-15, 0, -8, 7], [-8, 7, 0, 0], [0, 0, 8, 7], [8, 7, 15, 0], [14, 0, 40, 0]].map((b) => [bar(.../** @type {[number, number, number, number]} */ (b)), ORANGE, 0.0003]), [[[0, -62], [-6, -50], [6, -50]], ORANGE], [[[-4, 62], [-10, 82], [10, 82], [4, 62]], COL.black]]);
  flat('headingMarks', D.heading, NZ, [[[[0, -62], [-5, -80], [5, -80]], YELLOW], ...[[0, -26, 0, 24], [-26, 7, 26, 7], [-9, 23, 9, 23]].map((b) => [bar(.../** @type {[number, number, number, number]} */ (b), 1.6), ORANGE])]);

  // ---- Controls ----
  const horns = (/** @type {ReturnType<typeof buildDeckShape>} */ p) => {
    p.box(0, 0, 0, 0.115, 0.06, 0.03, COL.grip, 0.9); p.box(0, 0.002, 0.016, 0.07, 0.034, 0.004, COL.black);
    for (const d of [-1, 1]) {
      const path = [[0.05, -0.008], [0.105, -0.012], [0.135, 0.008], [0.142, 0.045], [0.132, 0.085], [0.12, 0.1]], w = [0.015, 0.015, 0.016, 0.0165, 0.016, 0.012];
      const at = (i, k) => { const [px, py] = path[i], [qx, qy] = path[Math.min(i + 1, 5)], [ox, oy] = path[Math.max(i - 1, 0)], l = Math.hypot(qx - ox, qy - oy), nx = -(qy - oy) / l, ny = (qx - ox) / l, a = (k / 8) * 2 * Math.PI; return [d * (px + nx * Math.cos(a) * w[i]), py + ny * Math.cos(a) * w[i], Math.sin(a) * w[i] * 0.95]; };
      for (let i = 0; i < 5; i++) for (let k = 0; k < 8; k++) p.face([at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)], COL.grip, [1.5, 1.5, 1.5, 1.5]);
      p.face(Array.from({ length: 8 }, (_, k) => at(5, k)), COL.grip, Array(8).fill(1.6));
    }
    p.box(-0.133, 0.088, 0.016, 0.012, 0.012, 0.008, COL.red); // push to talk
  };
  const yokes = [0, 2 * CL].map((yx, i) => lever(i ? 'yokeRight' : 'yoke', [yx, YOKE.y, YOKE.z], horns));
  const shafts = [0, 2 * CL].map((yx, i) => lever(i ? 'shaftRight' : 'shaft', [yx, YOKE.y, YOKE.z], (p) => p.within(([a, b, c]) => [a, c, b], () => p.turn(0, -0.36, 0, [[0.0125, 0], [0.0125, 0.345], [0.024, 0.347], [0.024, 0.36]], COL.metal, 14))));
  const throttle = lever('throttleKnob', [THROTTLE.x, THROTTLE.y, PZ], (p) => p.within(([a, b, c]) => [a, -c, b], () => p.turn(0, 0, 0, [[0.005, -0.09], [0.005, 0.014], [0.018, 0.018], [0.0205, 0.026], [0.0205, 0.036], [0.016, 0.043]], COL.grip, 18)));
  const flapLever = lever('flapLever', [FLAP.x, FLAP.top, PZ], (p) => { p.box(0, 0, 0.012, 0.005, 0.007, 0.03, COL.metal); p.box(0, 0, 0.032, 0.026, 0.013, 0.018, COL.white, 0.85); });
  const flapNeedle = lever('flapNeedle', [FLAP.x - 0.011, FLAP.top, PZ + 0.006], (p) => p.face([[0.006, 0, 0], [-0.008, 0.005, 0], [-0.008, -0.005, 0]], ORANGE, [1.3, 1.3, 1.3]));
  const wheel = lever('trimWheel', [TRIM.x, TRIM.y, TRIM.z - 0.045], (p) => {
    const w = 0.011;
    for (let i = 0; i < 24; i++) { const q = (k, sx, r) => { const a = (k / 24) * 2 * Math.PI; return [sx * w, Math.sin(a) * r, Math.cos(a) * r]; }, k = i % 2 ? 1.5 : 0.85, shade = [k, k, k, k]; p.face([q(i, -1, TRIM.r), q(i, 1, TRIM.r), q(i + 1, 1, TRIM.r), q(i + 1, -1, TRIM.r)], i === 0 ? COL.white : COL.key, shade); for (const e of [-1, 1]) p.face([q(i, e, TRIM.r), q(i + 1, e, TRIM.r), q(i + 1, e, TRIM.r * 0.7), q(i, e, TRIM.r * 0.7)], COL.key); }
  });
  const trimMark = lever('trimMark', [CL + 0.043, -0.66, -0.637], (p) => p.face([[0.008, 0, 0], [-0.006, 0.005, 0], [-0.006, -0.005, 0]], ORANGE, [1.3, 1.3, 1.3]));
  const pedal = (/** @type {number} */ side) => lever(side < 0 ? 'pedalLeft' : 'pedalRight', [side * 0.085, -0.93, -0.86], (p) => p.within(lean(-22, [0, 0, 0]), () => { p.box(0, 0, 0, 0.085, 0.14, 0.014, COL.metal); for (let i = 0; i < 4; i++) p.box(0, -0.045 + i * 0.03, 0.009, 0.075, 0.008, 0.006, COL.black); }));
  const pedals = [pedal(-1), pedal(1)];
  if (textTexture) engrave(TEXTS, textTexture);

  // The horizon's picture slides behind its round window: the same circle over another part of the sheet.
  const hu = horizon.geometry.attributes.uv, hu0 = hu.array.slice(); let shownPitch = 0;
  /** Moves needles, cards and controls. @param {import('../../c172/lib/deck-pose.js').DeckPose} p */
  function setPose(p) {
    asi.rotation.z = -p.asi * DEG; vsi.rotation.z = -p.vsi * DEG; tach.rotation.z = -p.tach * DEG;
    alt1.rotation.z = -p.altHundreds * DEG; alt2.rotation.z = -p.altThousands * DEG; alt3.rotation.z = -p.altTenThousands * DEG;
    oil.rotation.z = -p.oil * DEG; compass.turn(-p.card);
    flaps.rotation.x = p.flapNeedle * DEG; for (const { o, side, sense } of ailerons) { const down = -side * p.yokeRoll; o.rotation.x = sense * down * (down > 0 ? AILERON.down : AILERON.up) * DEG; }
    attRing.rotation.z = horizon.rotation.z = -p.horizonBank * DEG; card.rotation.z = -p.card * DEG; bug.rotation.z = -p.bug * DEG; plane.rotation.z = -p.turn * DEG;
    if (Math.abs(p.horizonPitch - shownPitch) > 0.01) { shownPitch = p.horizonPitch; const shift = shownPitch * pitchUnit * unit; for (let i = 1; i < hu0.length; i += 2) hu.array[i] = hu0[i] + shift; hu.needsUpdate = true; }
    ball.position.x = D.turnCoordinator[0] + p.ball * 26 * U; ball.position.y = D.turnCoordinator[1] - (45 - Math.abs(p.ball) * 6) * U;
    for (const y of yokes) { y.position.z = YOKE.z + p.yokePitch * YOKE.pull; y.rotation.z = -p.yokeRoll * YOKE.turn * DEG; }
    for (const h of shafts) h.position.z = YOKE.z + p.yokePitch * YOKE.pull;
    throttle.position.z = PZ + THROTTLE.out * (1 - p.throttle);
    flapLever.position.y = FLAP.top - (p.flapLever / 30) * FLAP.len; flapNeedle.position.y = FLAP.top - (p.flapNeedle / 30) * FLAP.len;
    wheel.rotation.x = p.trim * TRIM.turn * DEG; trimMark.position.y = -0.66 - p.trim * 0.048;
    pedals[0].position.z = -0.86 + p.rudder * 0.05; pedals[1].position.z = -0.86 - p.rudder * 0.05;
  }
  return { group, setPose };
}

/** The propeller, drawn with the world outside because it lets it through. Same frame as the deck. @param {any} THREE see propeller.js */
export function buildPropC172(THREE) {
  const g = new THREE.Group(), prop = buildPropeller(THREE, { radius: 0.965 }); g.name = 'propC172'; prop.mesh.position.set(HUB_AT[0], HUB_AT[1], HUB_AT[2]); prop.mesh.renderOrder = 5; prop.mesh.frustumCulled = false; g.add(prop.mesh);
  return { group: g, turn: prop.turn };
}
