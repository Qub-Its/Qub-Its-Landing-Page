// Cockpit of a Cessna 172 with the analogue panel, seen from the left seat: glareshield, dials, yokes, throttle, flaps, trim
// wheel, windows, wing with its strut and cowling. Everything fixed is one mesh with baked light; every needle, card and
// control is one more. Takes THREE as a parameter (needs BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial).
// Body frame of the 3D views (x right, y up, −z forward), origin at the pilot's eye, metres. The dials are a little larger
// than the real ones, so that they can be read on a flat screen.
import { buildDeckShape, COL, deckKit, lean, lin } from './deck-shape.js';

const DEG = Math.PI / 180;
/** Centre line of the aeroplane, right of the left seat; side walls of the cabin. */
const CL = 0.28, LEFT = -0.29, RIGHT = 0.85;
/** Face of the panel, and units of the panel drawing (lib/layout.js of the lab) in metres. */
const PZ = -0.72, U = 0.062 / 82;
const COLS = [-0.14, 0, 0.14], ROW = [-0.303, -0.445];
/** Centres of the dials, in the same places as on the drawn panel; r in drawing units. */
const DIALS = { asi: [COLS[0], ROW[0], 82], attitude: [COLS[1], ROW[0], 82], altimeter: [COLS[2], ROW[0], 82], turnCoordinator: [COLS[0], ROW[1], 82], heading: [COLS[1], ROW[1], 82], vsi: [COLS[2], ROW[1], 82], tachometer: [0.275, ROW[0], 70] };
const YOKE = { y: -0.54, z: -0.47, pull: 0.09, turn: 65 };
const THROTTLE = { x: CL - 0.005, y: -0.475, out: 0.075 };
const FLAP = { x: CL + 0.135, top: -0.445, len: 0.075 };
const TRIM = { x: CL, y: -0.665, z: -0.63, r: 0.075, turn: 150 };
const PAINT = lin(0xe9edef), STRIPE = lin(0x1f7fa6), CREAM = lin(0x8d8a80), DASH = lin(0x3a4046), ORANGE = lin(0xf08a1c), YELLOW = lin(0xf2c230);

const TEXTS = [
  ['THROTTLE', THROTTLE.x - 0.01, -0.448, PZ + 0.004, 0.008, 'v', '#fff'], ['MIXTURE', CL + 0.07, -0.448, PZ + 0.004, 0.008, 'v', '#fff'], ['WING FLAPS', FLAP.x + 0.01, -0.424, PZ + 0.004, 0.008, 'v', '#fff'],
  ['NOSE DN', CL + 0.075, -0.585, -0.655, 0.009, 'v', '#fff'], ['NOSE UP', CL + 0.075, -0.735, -0.655, 0.009, 'v', '#fff'], ['COM 1', 0.55, -0.246, PZ + 0.0165, 0.008, 'v', '#fff'], ['NAV 1', 0.55, -0.306, PZ + 0.0165, 0.008, 'v', '#fff'],
  ['118.30', 0.52, -0.264, PZ + 0.019, 0.016, 'v', '#ff9a3c'], ['110.50', 0.52, -0.324, PZ + 0.019, 0.016, 'v', '#ff9a3c'], ['1200', 0.52, -0.384, PZ + 0.019, 0.016, 'v', '#ff9a3c'], ['XPDR', 0.55, -0.366, PZ + 0.0165, 0.008, 'v', '#fff'],
];

/**
 * @param {any} THREE
 * @param {{ faceTexture?: any, cells?: Record<string, [number, number]>, unit?: number, pitchUnit?: number,
 *   textTexture?: (paint: (g: CanvasRenderingContext2D) => void, size: number) => any }} [o]
 *   faceTexture: sheet with the faces; cells: centre of each one on it, as shares from the top left; unit: one drawing unit
 *   as a share of the sheet; pitchUnit: drawing units per degree of pitch
 */
export function buildDeckC172(THREE, { faceTexture = null, cells = {}, unit = 0.0015, pitchUnit = 2.1, textTexture } = {}) {
  const group = new THREE.Group(); group.name = 'deckC172';
  const { mesh, lever, engrave } = deckKit(THREE, group), s = buildDeckShape();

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
  // Radios (switched on, for show), small engine gauges, switches, and the plate of the flap lever.
  for (const y of [-0.26, -0.32, -0.38]) { s.box(0.545, y, PZ + 0.006, 0.19, 0.052, 0.02, COL.black); for (const k of [0.6, 0.625]) ring(k, y - 0.004, [[0.009, 0], [0.008, 0.012]], COL.metal, 10, PZ + 0.016); }
  for (const y of [-0.262, -0.322]) { s.box(0.745, y, PZ + 0.004, 0.09, 0.046, 0.01, COL.black); for (const k of [-0.022, 0.022]) { s.box(0.745 + k, y, PZ + 0.0095, 0.03, 0.03, 0.002, COL.key); s.box(0.745 + k, y + 0.002, PZ + 0.011, 0.014, 0.004, 0.001, COL.green); } }
  for (let i = 0; i < 7; i++) { const sx = -0.215 + i * 0.026; s.box(sx, -0.536, PZ + 0.004, 0.016, 0.022, 0.01, i < 2 ? COL.red : COL.white); }
  s.box(FLAP.x, FLAP.top - FLAP.len / 2, PZ + 0.002, 0.014, FLAP.len + 0.022, 0.006, COL.black);
  ring(THROTTLE.x, THROTTLE.y, [[0.016, 0], [0.014, 0.012], [0.006, 0.012]], COL.metal, 16); ring(CL + 0.07, THROTTLE.y, [[0.014, 0], [0.012, 0.01], [0.005, 0.01]], COL.metal, 16);
  s.within(lean(90, [0, THROTTLE.y, PZ]), () => s.turn(CL + 0.07, THROTTLE.y, PZ, [[0.004, 0], [0.004, 0.018], [0.013, 0.02], [0.013, 0.028], [0.009, 0.034]], COL.red, 16)); // mixture, rich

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
  s.box(CL, 0.06, -0.62, 0.06, 0.045, 0.05, COL.black); s.box(CL, 0.062, -0.593, 0.044, 0.026, 0.002, COL.key); s.box(CL, 0.13, -0.6, 0.005, 0.12, 0.005, COL.black); // compass
  for (const side of [-1, 1]) s.box(CL + side * 0.26, 0.19, -0.47, 0.34, 0.035, 0.014, COL.cloth); // sun visors, folded up

  // ---- Outside: cowling, wings and struts ----
  const cowl = (/** @type {number} */ z) => { const t = (z + 1.02) / -1.22; return { w: 0.5 - 0.08 * t ** 2, top: -0.262 - 0.055 * t ** 1.5, base: -0.95 }; };
  const Z = [-1.02, -1.25, -1.5, -1.75, -1.98, -2.14, -2.2], M = 14;
  const hull = (z, k) => { const c = cowl(z), a = Math.PI * (k / M), drop = z < -2.1 ? 0.05 : 0, e = 2 / 2.8, cs = Math.cos(a), sn = Math.sin(a); return [CL - c.w * Math.sign(cs) * Math.abs(cs) ** e, c.base + (c.top - drop - c.base) * Math.abs(sn) ** e, z]; };
  for (let i = 0; i + 1 < Z.length; i++) for (let k = 0; k < M; k++) s.face([hull(Z[i], k), hull(Z[i], k + 1), hull(Z[i + 1], k + 1), hull(Z[i + 1], k)], k === 2 || k === M - 3 ? STRIPE : PAINT, [0.8, 0.8, 0.8, 0.8]);
  for (const side of [-1, 1]) {
    const p = (/** @type {number} */ out) => [CL + side * out, 0.19 + 0.03 * out, out];
    const st = [[0.57, -0.58, 1.05, 0.1], [2.95, -0.58, 1.05, 0.1], [5.3, -0.36, 0.78, 0.066], [5.5, -0.14, 0.72, 0.02]];
    for (let i = 0; i + 1 < st.length; i++) {
      const [a, b] = [st[i], st[i + 1]].map(([o, le, te, th]) => { const [px, py] = p(o); return { f: [px, py, le], u: [px, py + th, le + 0.35], t: [px, py + 0.01, te], l: [px, py - th * 0.45, le + 0.35] }; });
      s.face([a.f, b.f, b.l, a.l], PAINT, [0.85, 0.85, 0.66, 0.66]); s.face([a.l, b.l, b.t, a.t], PAINT, [0.66, 0.66, 0.6, 0.6]); s.face([a.f, b.f, b.u, a.u], PAINT); s.face([a.u, b.u, b.t, a.t], PAINT);
    }
    // Strut: a flat tube from the foot of the door to the middle of the wing.
    const A = [CL + side * 0.55, -1.02, -0.02], B = [CL + side * 2.75, 0.23, -0.07];
    for (const [h, k] of [[0.035, 0.85], [-0.035, 0.6]]) s.face([[A[0], A[1] + h * 0.6, A[2]], [B[0], B[1] + h * 0.6, B[2]], [B[0], B[1], B[2] - 0.075], [A[0], A[1], A[2] - 0.075]], PAINT, [k, k, k, k]);
    for (const [h, k] of [[0.035, 0.8], [-0.035, 0.55]]) s.face([[A[0], A[1] + h * 0.6, A[2]], [B[0], B[1] + h * 0.6, B[2]], [B[0], B[1], B[2] + 0.075], [A[0], A[1], A[2] + 0.075]], PAINT, [k, k, k, k]);
  }
  mesh(s, 'deckFixed');

  // ---- Faces: discs that show a part of the sheet ----
  const faceMat = new THREE.MeshBasicMaterial(faceTexture ? { map: faceTexture } : { color: 0x0b0d0f });
  const TURNS = 40;
  /** Disc of radius r (drawing units) showing the sheet around a cell. */
  const disc = (name, [cx, cy], r, id, dz) => {
    const pos = [], uv = [], [u, v] = cells[id] ?? [0.5, 0.5];
    const put = (px, py) => { pos.push(px * U, py * U, 0); uv.push(u + px * unit, 1 - v + py * unit); };
    for (let i = 0; i < TURNS; i++) { const p = (k) => [Math.cos((k / TURNS) * 2 * Math.PI) * r, Math.sin((k / TURNS) * 2 * Math.PI) * r]; put(0, 0); put(.../** @type {[number, number]} */ (p(i))); put(.../** @type {[number, number]} */ (p(i + 1))); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    const o = new THREE.Mesh(geo, faceMat); o.name = name; o.frustumCulled = false; o.position.set(cx, cy, PZ + dz); group.add(o); return o;
  };
  const D = DIALS, FACE = 0.0035;
  for (const id of ['asi', 'altimeter', 'turnCoordinator', 'vsi', 'tachometer']) disc(`face-${id}`, D[id], D[id][2], id, FACE);
  const attRing = disc('attRing', D.attitude, 82, 'attRing', FACE), horizon = disc('horizon', D.attitude, 62, 'horizon', FACE + 0.0008), card = disc('headingCard', D.heading, 82, 'card', FACE);
  { // scale beside the flap lever
    const [u, v] = cells.flaps ?? [0.5, 0.5], w = 0.034, h = (FLAP.len * 160) / 120, y = FLAP.top - FLAP.len / 2, q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]], geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(q.flatMap(([i, j]) => [FLAP.x + 0.024 + (i * w) / 2, y + (j * h) / 2, PZ + 0.0015])), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.flatMap(([i, j]) => [u + (14 + i * 40) * unit, 1 - v + j * 80 * unit])), 2));
    const o = new THREE.Mesh(geo, faceMat); o.name = 'flapScale'; o.frustumCulled = false; group.add(o);
  }

  // ---- Needles, in the shapes of the drawn panel (x right, y down, drawing units) ----
  const flat = (name, [cx, cy], dz, shapes) => lever(name, [cx, cy, PZ + dz], (p) => { for (const [pts, c, lift = 0] of shapes) p.face(pts.map(([a, b]) => [a * U, -b * U, lift]).reverse(), c, pts.map(() => 1.12)); });
  const NEEDLE = [[-3, 14], [-2, -56], [0, -68], [2, -56], [3, 14]], round = (r, n = 14, cx = 0, cy = 0) => Array.from({ length: n }, (_, i) => [cx + r * Math.sin((i / n) * 2 * Math.PI), cy - r * Math.cos((i / n) * 2 * Math.PI)]);
  const HUB = [round(7), COL.key, 0.0006], NZ = FACE + 0.002;
  const asi = flat('asiNeedle', D.asi, NZ, [[NEEDLE, COL.white], HUB]), vsi = flat('vsiNeedle', D.vsi, NZ, [[NEEDLE, COL.white], HUB]);
  const tach = flat('tachNeedle', D.tachometer, NZ, [[[[-2.6, 12], [-1.8, -46], [0, -57], [1.8, -46], [2.6, 12]], COL.white], HUB]);
  const alt3 = flat('altTenThousands', D.altimeter, NZ - 0.001, [[[[-0.8, 0], [-0.8, -66], [0.8, -66], [0.8, 0]], COL.white], [[[0, -64], [-6, -77], [6, -77]], COL.white]]);
  const alt2 = flat('altThousands', D.altimeter, NZ, [[[[-4, 11], [-7.4, -28], [0, -42], [7.4, -28], [4, 11]], COL.black], [[[-3, 10], [-6, -28], [0, -40], [6, -28], [3, 10]], COL.white, 0.0002]]);
  const alt1 = flat('altHundreds', D.altimeter, NZ + 0.001, [[[[-3.6, 17], [-3.2, -60], [0, -74], [3.2, -60], [3.6, 17]], COL.black], [[[-2.6, 16], [-2.2, -60], [0, -72], [2.2, -60], [2.6, 16]], COL.white, 0.0002], [round(6), COL.key, 0.0006]]);
  const plane = flat('turnAeroplane', D.turnCoordinator, NZ, [[[[-59, -2.5], [-10, -4], [10, -4], [59, -2.5], [59, 2.5], [10, 4], [-10, 4], [-59, 2.5]], COL.white], [round(10.5), COL.white], [[[-2, -8], [-2, -24], [2, -24], [2, -8]], COL.white], [[[-14, -21], [14, -21], [14, -17], [-14, -17]], COL.white]]);
  const ball = flat('ball', D.turnCoordinator, NZ, [[round(6.6), COL.black]]);
  const bug = flat('headingBug', D.heading, FACE + 0.0008, [[[[-8, -79], [8, -79], [8, -70], [4, -70], [0, -76]], ORANGE], [[[-8, -79], [0, -76], [-4, -70], [-8, -70]], ORANGE]]);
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
  const shafts = [0, 2 * CL].map((yx, i) => lever(i ? 'shaftRight' : 'shaft', [yx, YOKE.y, YOKE.z], (p) => { p.box(0, 0, -0.17, 0.024, 0.024, 0.34, COL.metal); }));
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

/**
 * The propeller, drawn with the world outside because it lets it through: blades when it turns slowly, a faint disc otherwise.
 * Same frame as the deck. @param {any} THREE needs also CircleGeometry
 */
export function buildPropC172(THREE) {
  const g = new THREE.Group(), hub = new THREE.Group(); g.name = 'propeller'; hub.position.set(CL, -0.68, -2.36); g.add(hub);
  const mat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false });
  const add = (name, geo, m) => { const o = new THREE.Mesh(geo, m); o.name = name; o.renderOrder = 5; o.frustumCulled = false; hub.add(o); return o; };
  const disc = add('propDisc', new THREE.CircleGeometry(0.95, 40), mat(0x20262b, 0.1));
  const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.BufferAttribute(new Float32Array([1, -1].flatMap((d) => [[-0.055, 0.12], [0.055, 0.12], [0.075, 0.55], [-0.055, 0.12], [0.075, 0.55], [-0.075, 0.55], [-0.075, 0.55], [0.075, 0.55], [0.035, 0.95], [-0.075, 0.55], [0.035, 0.95], [-0.035, 0.95]].flatMap(([a, b]) => [a * d, b * d, 0]))), 3));
  const blades = add('blades', blade, mat(0x20262b, 0.55));
  let spin = 0;
  return {
    group: g,
    /** @param {number} rpm @param {number} dt s */
    turn(rpm, dt) { spin = (spin + (Math.min(rpm, 900) / 60) * 2 * Math.PI * dt) % (2 * Math.PI); blades.rotation.z = -spin; blades.visible = rpm < 1000; disc.visible = rpm > 300; },
  };
}
