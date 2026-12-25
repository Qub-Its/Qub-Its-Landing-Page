// 737 MAX-type flight deck seen from the left seat: windscreen frame, glareshield with the mode panel, four large displays,
// yokes, gear lever and pedestal with thrust levers, trim wheels, speedbrake and flap lever. Original model, no logos.
// Everything fixed is one mesh with baked light; each moving control is one more. Takes THREE as a parameter (needs
// BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial).
// Body frame of the 3D views (x right, y up, −z forward), origin at the pilot's eye, metres. Proportions are eased as in flight-deck.js.
import { bezel, buildDeckShape, ceiling, COL, compassWindow, deckKit, glareshield, lean, lin, mainPanel, seen, windowPost } from './deck-shape.js';
import { glazed, sunlit } from './gloss.js';

const DEG = Math.PI / 180;
/** Aircraft centre line, right of the left seat. */
const CL = 0.53;
/** Hinge of the thrust levers, and of the flap and speedbrake levers, under the pedestal top. */
const HINGE = { y: -0.82, z: -0.62 }, LOW = { y: -0.95, z: -0.40 };
/** Positions of the levers, deg (+ = back). */
export const LEVER_ANGLE = { idle: 26, toga: -28, reverse: 42, flapUp: -21, flapStep: 5.25, brakeDown: -20, brakeUp: 18 };
/** The flap lever's positions as engraved beside it. */
export const FLAP_MARKS = ['UP', '1', '2', '5', '10', '15', '25', '30', '40'];
/** Top of the pedestal, and where a lever hinged at LOW crosses it. */
const PED = -0.678, crossing = (/** @type {number} */ deg) => LOW.z + (PED - LOW.y) * Math.tan(deg * DEG);
export const flapMarkZ = (/** @type {number} */ i) => crossing(LEVER_ANGLE.flapUp + i * LEVER_ANGLE.flapStep);

const DU = { w: 0.335, h: 0.2094, y: -0.505, z: -0.888 };
const SCREENS = [{ id: 'pfdnd', x: -0.172, ...DU }, { id: 'eng', x: 0.183, ...DU }, { id: 'eng', x: 0.877, ...DU }, { id: 'pfdnd', x: 1.232, ...DU }];
const STANDBY = { x: 0.434, y: -0.462, z: -0.886, w: 0.096, h: 0.1167 };
const MODES = { x: CL, y: -0.283, z: -0.777, w: 0.42, h: 0.0525 }, GEAR_X = 0.622, LIGHTS = { x: GEAR_X, y: -0.434, z: -0.889, w: 0.104, h: 0.0347 }, RTO = { x: 0.434, y: -0.562, z: -0.889, w: 0.09, h: 0.03 };

/** The two computers on the forward aisle stand, leaning back, and the standby compass on the centre post. */
const CDU = { y: -0.672, z: -0.827, w: 0.108, h: 0.142, tilt: -72 }, CDUS = [CL - 0.062, CL + 0.062];
const COMPASS = (([x, y, z]) => ({ x, y, z, w: 0.06, h: 0.026 }))(seen(20, 14.2, 1.24));

/** [string, x, y, z, height, surface, colour], as in deck-shape.js. */
const TEXTS = [
  ['FIRE WARN', -0.226, -0.292, -0.7755, 0.0052, 'v', '#fff'], ['MASTER CAUT', -0.154, -0.292, -0.7755, 0.0048, 'v', '#fff'],
  ['LANDING GEAR', GEAR_X, -0.408, -0.886, 0.0085, 'v', '#fff'], ['UP', GEAR_X - 0.036, -0.50, -0.886, 0.011, 'v', '#fff'], ['DN', GEAR_X - 0.036, -0.62, -0.886, 0.011, 'v', '#fff'],
  ['AUTO BRAKE', 0.434, -0.537, -0.886, 0.0085, 'v', '#fff'], ['RTO', 0.402, -0.598, -0.886, 0.0085, 'v', '#fff'], ['MAX', 0.468, -0.598, -0.886, 0.0085, 'v', '#fff'],
  ['SPEED BRAKE', CL - 0.118, PED, crossing(LEVER_ANGLE.brakeDown) - 0.03, 0.0105, 'h', '#fff'], ['DOWN', CL - 0.155, PED, crossing(LEVER_ANGLE.brakeDown), 0.0105, 'h', '#fff'], ['UP', CL - 0.155, PED, crossing(LEVER_ANGLE.brakeUp), 0.0105, 'h', '#fff'],
  ['FLAP', CL + 0.118, PED, flapMarkZ(0) - 0.03, 0.0125, 'h', '#fff'], ...FLAP_MARKS.map((f, i) => [f, CL + 0.153, PED, flapMarkZ(i), 0.0135, 'h', i === 3 ? '#3ff27c' : '#fff']),
  ['1', CL - 0.03, PED, -0.355, 0.012, 'h', '#fff'], ['2', CL + 0.03, PED, -0.355, 0.012, 'h', '#fff'], ['IDLE', CL - 0.03, PED, -0.262, 0.0095, 'h', '#fff'], ['CUTOFF', CL + 0.03, PED, -0.262, 0.0085, 'h', '#fff'], ['PARK BRAKE', CL - 0.135, PED, -0.204, 0.0068, 'h', '#fff'],
  ['1', CL - 0.06, PED + 0.012, -0.213, 0.0095, 'h', '#fff'], ['APU', CL, PED + 0.012, -0.213, 0.0085, 'h', '#fff'], ['2', CL + 0.06, PED + 0.012, -0.213, 0.0095, 'h', '#fff'],
  ...[-1, 1].flatMap((d) => [['118.30', CL + d * 0.085 - 0.034, PED + 0.0135, -0.1155, 0.0105, 'h', '#e8f2f4'], ['121.50', CL + d * 0.085 + 0.034, PED + 0.0135, -0.1155, 0.0105, 'h', '#e8f2f4'], ['110.30', CL + d * 0.085, PED + 0.0135, -0.0485, 0.0105, 'h', '#e8f2f4']]),
];

/**
 * @param {any} THREE
 * @param {{ textures?: Record<string, any>, crops?: Record<'standby'|'modes'|'lights'|'rto', number[]>, compass?: { u: number, v: number, perDeg: number, band: number }, cduCrop?: number[], sun?: number[], textTexture?: (paint: (g: CanvasRenderingContext2D) => void, size: number) => any }} [o]
 *   textures: maps for 'pfdnd', 'eng', 'modes' and 'cdu'; without them the screens stay dark; compass, cduCrop: where the strip
 *   of the compass and the page of the computers are on the sheet 'cdu'; sun: direction towards the sun, world axes: its light then moves over the cockpit
 * @returns {{ group: any, setPose: (p: { yokePitch: number, yokeRoll: number, thrust: number, reverse: number, flaps: number, gear: boolean|number, speedbrake: number, trim: number, compass?: number }) => void, hidePlainOverhead: () => void }}
 */
export function buildDeck737(THREE, { textures = {}, crops, compass, cduCrop, sun, textTexture } = {}) {
  const group = new THREE.Group();
  group.name = 'deck737';
  const { mesh, lever, picture, showPictures, engrave } = deckKit(THREE, group, sun ? (m) => sunlit(m, sun) : undefined, sun ? (m) => glazed(m, sun) : undefined), s = buildDeckShape(), shell = buildDeckShape(), above = buildDeckShape();
  const knob = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ z, r = 0.013, n = 12) => s.within(lean(90, [0, y, z]), () => s.turn(x, y, z, [[r, 0], [r, 0.011], [r * 0.7, 0.013], [r * 0.7, 0.024]], COL.metal, n));

  // ---- Windscreen: a narrow centre post and leaning side posts, as on the type ----
  // The posts and the ceiling are drawn first and never hide anything: they are placed by the angle seen from the seat, so
  // near the overhead they would pass in front of it.
  windowPost(shell, [23.5, -32], [18, 40], 1.7, 2.0, 1.5);
  windowPost(shell, [-39, -34], [-27, 40], 2.8, 3.4, 1.3);
  windowPost(shell, [58, -30], [47, 40], 2.2, 2.8, 2.1, 0.9);
  windowPost(shell, [-79, -30], [-70, 40], 3, 3.4, 1.1, 0.85);
  ceiling(shell);
  const lining = mesh(shell, 'deckShell'); lining.material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false }); lining.renderOrder = -1; if (sun) sunlit(lining.material, sun);
  // Overhead panel: rows of toggle switches and small dials, until the real one (overhead-737.js) is loaded.
  above.within(lean(-58, [CL, 0.42, -0.55]), () => {
    above.box(CL, 0.60, -0.55, 0.66, 0.52, 0.03, COL.trim);
    for (let r = 0; r < 7; r++) for (let c = 0; c < 8; c++) {
      const x = CL - 0.27 + c * 0.077, y = 0.40 + r * 0.066, n = (r * 5 + c * 3) % 9;
      if (n === 4) { above.box(x, y, -0.53, 0.05, 0.05, 0.01, COL.black); above.box(x + 0.004, y + 0.006, -0.524, 0.003, 0.03, 0.002, COL.white); }
      else { above.box(x, y - 0.012, -0.53, 0.018, 0.018, 0.01, COL.metal); above.box(x, y, -0.518, 0.007, 0.026, 0.02, COL.white); if (n === 0) above.box(x, y + 0.026, -0.53, 0.03, 0.012, 0.006, COL.amber); }
    }
  });
  const plain = mesh(above, 'overheadPlain');

  // ---- Glareshield: mode panel along the middle, display controls beside it, warning lights in front of each pilot ----
  const X0 = -0.72, X1 = 1.78;
  glareshield(s, CL, X0, X1);
  s.box(CL, -0.292, -0.80, 0.52, 0.098, 0.04, COL.trim);
  for (const x of [-0.17, -0.085, 0, 0.085, 0.175]) knob(CL + x, -0.323, -0.782, 0.0125, 14);
  for (const x of [-0.128, -0.043, 0.043, 0.13]) { s.box(CL + x, -0.322, -0.776, 0.022, 0.016, 0.012, COL.key); s.box(CL + x, -0.327, -0.7695, 0.012, 0.003, 0.001, x > 0 ? COL.key : COL.green); }
  for (const side of [-1, 1]) {
    s.box(CL + side * 0.236, -0.29, -0.776, 0.02, 0.034, 0.016, COL.metal);
    const x = CL + side * 0.375; s.box(x, -0.292, -0.80, 0.17, 0.09, 0.034, COL.trim);
    for (const k of [-0.055, 0, 0.055]) { knob(x + k, -0.306, -0.783); s.box(x + k, -0.268, -0.78, 0.03, 0.013, 0.008, COL.key); }
    const w = CL + side * 0.72; s.box(w, -0.292, -0.80, 0.15, 0.052, 0.03, COL.trim); s.box(w - 0.036, -0.292, -0.782, 0.05, 0.03, 0.01, lin(0x4a1512)); s.box(w + 0.036, -0.292, -0.782, 0.05, 0.03, 0.01, lin(0x4d3510));
  }

  // ---- Main panel: displays, standby instrument, autobrake, gear ----
  mainPanel(s, X0, X1);
  for (const d of SCREENS) bezel(s, d);
  bezel(s, STANDBY);
  s.box(0.434, -0.582, -0.899, 0.11, 0.1, 0.014, COL.trim); knob(0.434, -0.602, -0.892, 0.015);
  s.box(GEAR_X, -0.525, -0.899, 0.124, 0.255, 0.016, COL.trim); s.box(GEAR_X, -0.56, -0.891, 0.018, 0.15, 0.002, COL.black);

  // ---- Side walls, floor and pedals ----
  s.box(-0.70, -0.9, -0.36, 0.42, 0.42, 1.12, COL.panel); s.box(-0.70, -0.685, -0.36, 0.4, 0.012, 1.1, COL.trim); s.box(-1.0, -0.52, -0.25, 0.3, 0.36, 1.5, COL.wall, 0.9);
  s.box(1.76, -0.9, -0.36, 0.42, 0.42, 1.12, COL.panel); s.box(2.06, -0.52, -0.25, 0.3, 0.36, 1.5, COL.wall, 0.9);
  // Tiller, on the left wall.
  s.turn(-0.6, -0.68, -0.62, [[0.02, 0], [0.018, 0.05]], COL.metal, 10); s.turn(-0.6, -0.63, -0.62, [[0.07, 0], [0.078, 0.006], [0.07, 0.014], [0.05, 0.014]], COL.black, 18);
  s.box(CL, -1.3, -0.4, 3, 0.02, 2, COL.floor);
  for (const x of [-0.13, 0.13]) s.within(lean(-24, [0, -1.0, -0.98]), () => { s.box(x, -0.95, -0.98, 0.115, 0.2, 0.02, COL.metal); for (let i = 0; i < 4; i++) s.box(x, -1.02 + i * 0.045, -0.968, 0.1, 0.012, 0.01, COL.black); });

  // ---- Pedestal ----
  s.box(CL, -0.99, -0.36, 0.36, 0.62, 0.8, COL.panel); s.box(CL, -0.685, -0.36, 0.35, 0.012, 0.8, COL.trim);
  s.box(CL, -0.68, HINGE.z, 0.15, 0.115, 0.27, COL.key, 0.96);
  for (const d of [-1, 1]) {
    s.box(CL + d * 0.028, -0.6215, HINGE.z, 0.014, 0.002, 0.25, COL.black); s.box(CL + d * 0.118, PED, -0.40, 0.014, 0.002, 0.24, COL.black); // slots
    s.box(CL + d * 0.03, -0.668, -0.305, 0.022, 0.02, 0.05, COL.key); s.box(CL + d * 0.03, -0.648, -0.318, 0.015, 0.04, 0.02, COL.metal); // start levers
    // Radio panels: frequency windows, a double knob and keys.
    for (const [z, windows] of /** @type {[number, number[]][]} */ ([[-0.105, [-0.034, 0.034]], [-0.038, [0]]])) {
      const x = CL + d * 0.085; s.box(x, PED + 0.003, z, 0.155, 0.01, 0.06, COL.key); for (const k of windows) s.box(x + k, PED + 0.009, z - 0.0105, 0.05, 0.004, 0.02, COL.black);
      for (const k of [-0.058, 0.058]) s.turn(x + k, PED + 0.008, z + 0.014, [[0.0105, 0], [0.0105, 0.008], [0.0065, 0.009], [0.0065, 0.018]], COL.metal, 12); for (let i = 0; i < 4; i++) s.box(x - 0.03 + i * 0.02, PED + 0.0105, z + 0.016, 0.013, 0.005, 0.01, i === 1 && d < 0 ? COL.green : COL.trim);
    }
  }
  s.box(CL - 0.125, -0.668, -0.225, 0.02, 0.02, 0.02, COL.red);
  // Fire handles: engine 1, APU, engine 2.
  s.box(CL, PED + 0.003, -0.185, 0.19, 0.016, 0.075, COL.key);
  for (const k of [-0.06, 0, 0.06]) { s.box(CL + k, PED + 0.018, -0.18, 0.012, 0.02, 0.03, COL.metal); s.box(CL + k, PED + 0.034, -0.18, 0.02, 0.016, 0.05, COL.red, 0.85); }
  // Forward aisle stand: the two computers, between the main panel and the thrust levers.
  s.face([[CL - 0.17, -0.645, -0.905], [CL + 0.17, -0.645, -0.905], [CL + 0.17, -0.698, -0.755], [CL - 0.17, -0.698, -0.755]], COL.panel);
  for (const x of CDUS) s.within(lean(CDU.tilt, [x, CDU.y, CDU.z]), () => {
    s.box(x, CDU.y, CDU.z, CDU.w, CDU.h, 0.014, COL.key); s.box(x, CDU.y + 0.036, CDU.z + 0.0075, 0.08, 0.06, 0.002, COL.black);
    for (const e of [-1, 1]) for (let i = 0; i < 6; i++) s.box(x + e * 0.047, CDU.y + 0.058 - i * 0.0088, CDU.z + 0.0085, 0.008, 0.005, 0.004, COL.trim);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 8; c++) s.box(x - 0.042 + c * 0.012, CDU.y - 0.007 - r * 0.0112, CDU.z + 0.0085, 0.0095, 0.0085, 0.004, c === 7 && r === 0 ? COL.green : COL.trim);
  });
  { // Standby compass, hanging from the centre post, and the wipers at rest beside it.
    const { x, y, z, w, h } = COMPASS; s.box(x, y, z - 0.03, w + 0.022, h + 0.026, 0.054, COL.black, 0.94); s.box(x, y - 0.026, z - 0.01, w * 0.7, 0.014, 0.03, COL.black);
    for (const [a, b] of [[19.6, 17.8], [24.9, 22.8]]) { const p = seen(a, -17, 1.62), q = seen(b, 9, 1.62), k = [[0, 1], [0.008, 1], [0.008, 0.5], [0, 0.5]]; s.face([p, [p[0] + 0.011, p[1], p[2]], [q[0] + 0.007, q[1], q[2]], q], COL.black, k.map(() => 1.6)); }
  }
  // Seat on the right.
  s.within(lean(-8, [0, -0.7, 0.4]), () => { s.box(2 * CL, -0.42, 0.44, 0.44, 0.7, 0.12, COL.cloth, 0.9); s.box(2 * CL, 0.02, 0.44, 0.26, 0.16, 0.08, COL.cloth, 0.85); });
  mesh(s, 'deckFixed');

  // ---- Moving controls ----
  // Both columns move together from a hinge under the floor; each wheel turns on its column.
  const FLOOR = { y: -1.34, z: -0.74 }, HUB = [0, 0.73, 0.10];
  const column = lever('yokeColumn', [0, FLOOR.y, FLOOR.z], (p) => { for (const x of [0, 2 * CL]) { p.within(([a, b, c]) => [a, b, c + b * 0.125], () => p.box(x, 0.345, 0, 0.056, 0.71, 0.056, COL.black, 0.85)); p.box(x, 0.715, 0.09, 0.075, 0.07, 0.08, COL.black); } });
  const wheels = [0, 2 * CL].map((x, i) => {
    const w = lever(i ? 'yokeWheelRight' : 'yokeWheelLeft', [x, FLOOR.y + HUB[1], FLOOR.z + HUB[2]], (p) => {
      p.box(0, 0, 0.048, 0.11, 0.05, 0.03, COL.grip); p.box(0, 0.004, 0.066, 0.05, 0.03, 0.004, COL.trim);
      for (const d of [-1, 1]) {
        p.within(([a, b, c]) => [a, b + Math.max(0, Math.abs(a) - 0.05) * -0.22, c], () => p.box(d * 0.098, -0.002, 0.048, 0.1, 0.036, 0.026, COL.grip));
        p.within(([a, b, c]) => [a + d * b * 0.12, b, c + b * 0.12], () => { p.box(d * 0.152, 0.036, 0.048, 0.033, 0.128, 0.036, COL.grip, 0.9); p.box(d * 0.15, 0.106, 0.05, 0.038, 0.016, 0.04, COL.black, 0.8); });
      }
      p.box(-0.139, 0.118, 0.074, 0.012, 0.018, 0.01, COL.white); p.box(-0.162, 0.1, 0.03, 0.012, 0.014, 0.012, COL.red);
    });
    column.add(w); w.position.set(x, HUB[1], HUB[2]);
    return w;
  });
  const thrust = lever('thrustLevers', [CL, HINGE.y, HINGE.z], (p) => { for (const d of [-1, 1]) { p.box(d * 0.028, 0.16, 0, 0.012, 0.22, 0.03, COL.white, 0.9); p.box(d * 0.034, 0.283, 0.004, 0.056, 0.036, 0.05, COL.white, 0.86); p.box(d * 0.064, 0.28, 0.006, 0.006, 0.016, 0.018, COL.black); } });
  const reverse = lever('reverseLevers', [CL, HINGE.y, HINGE.z], (p) => { for (const d of [-1, 1]) { p.box(d * 0.032, 0.245, -0.045, 0.042, 0.012, 0.018, COL.grip); p.box(d * 0.032, 0.21, -0.034, 0.008, 0.075, 0.012, COL.metal); } });
  const flap = lever('flapLever', [CL + 0.118, LOW.y, LOW.z], (p) => { p.box(0, 0.28, 0, 0.01, 0.15, 0.014, COL.metal); p.box(0, 0.358, 0, 0.046, 0.02, 0.03, COL.white, 0.85); });
  const brake = lever('speedbrake', [CL - 0.118, LOW.y, LOW.z], (p) => { p.box(0, 0.28, 0, 0.01, 0.15, 0.014, COL.metal); p.box(0, 0.358, 0, 0.03, 0.03, 0.026, COL.grip, 0.85); });
  // Trim wheels on both sides of the quadrant, with a white stripe that shows them turning.
  const trim = lever('trimWheels', [CL, -0.70, HINGE.z], (p) => { for (const d of [-1, 1]) {
    p.within(([x, y, z]) => [d * (0.082 + y), x, z], () => p.turn(0, 0, 0, [[0.105, 0], [0.112, 0.004], [0.112, 0.018], [0.105, 0.022]], COL.black, 30));
    for (const a of [0, 180]) p.within(([x, y, z]) => { const c = Math.cos(a * DEG), n = Math.sin(a * DEG); return [x, y * c - z * n, y * n + z * c]; }, () => p.box(d * 0.093, 0.1115, 0, 0.018, 0.003, 0.03, COL.white));
  } });
  const gear = lever('gearLever', [GEAR_X, -0.56, -0.905], (p) => { p.within(([x, y, z]) => [x, -z, y], () => p.box(0, 0.035, 0, 0.011, 0.07, 0.011, COL.metal)); p.within(([x, y, z]) => [y, x, z], () => p.turn(0, -0.013, 0.078, [[0.022, 0], [0.025, 0.004], [0.025, 0.022], [0.022, 0.026]], COL.white, 18)); });

  // ---- Pictures ----
  for (const d of SCREENS) picture(d.id, d);
  if (crops) { picture('pfdnd', STANDBY, /** @type {any} */ (crops.standby)); picture('modes', MODES, /** @type {any} */ (crops.modes)); picture('modes', LIGHTS, /** @type {any} */ (crops.lights)); picture('modes', RTO, /** @type {any} */ (crops.rto)); }
  if (cduCrop) for (const x of CDUS) { const map = lean(CDU.tilt, [x, CDU.y, CDU.z]), [, y, z] = map([x, CDU.y + 0.036, CDU.z + 0.007]); picture('cdu', { x, y, z, w: 0.076, h: 0.056, tilt: CDU.tilt }, /** @type {any} */ (cduCrop)); }
  showPictures(textures);
  const card = compass && textures.cdu ? compassWindow(THREE, group.getObjectByName('screen-cdu').material, COMPASS, compass, 60) : null; if (card) group.add(card.mesh);
  if (textTexture) engrave(TEXTS, textTexture);

  const A = LEVER_ANGLE;
  function setPose(p) {
    column.rotation.x = p.yokePitch * 9 * DEG;
    for (const w of wheels) w.rotation.z = -p.yokeRoll * 70 * DEG;
    thrust.rotation.x = (A.idle + (A.toga - A.idle) * p.thrust) * DEG;
    reverse.rotation.x = thrust.rotation.x + p.reverse * (A.reverse - A.idle) * DEG;
    flap.rotation.x = (A.flapUp + p.flaps * A.flapStep) * DEG;
    brake.rotation.x = (A.brakeDown + p.speedbrake * (A.brakeUp - A.brakeDown)) * DEG;
    trim.rotation.x = (p.trim % 1) * 2 * Math.PI;
    // The gear lever comes out of its gate to move, and falls back into it.
    const g = Number(p.gear); gear.position.y = -0.505 - 0.105 * g; gear.position.z = -0.905 + 0.02 * Math.sin(Math.PI * Math.min(1, Math.max(0, g)));
    card?.turn(p.compass ?? 0);
  }
  setPose({ yokePitch: 0, yokeRoll: 0, thrust: 0, reverse: 0, flaps: 3, gear: true, speedbrake: 0, trim: 0 });
  return { group, setPose, /** The real overhead takes the place of the plain one. */ hidePlainOverhead() { plain.visible = false; } };
}
