// Faces of the cockpit's instruments, painted once on one canvas: the marks, arcs and numbers of the SVG panel, from the
// same scales (lib/layout.js). Everything that moves is a mesh (shared/three/deck-c172.js), so no picture is painted in flight.
import { ARCS, RPM } from '../lib/aircraft.js';
import { arc, asiAngle, C, polar, range, tachAngle, ticks, vsiAngle } from '../lib/layout.js';

/** The sheet: 4 × 4 cells of 256 units. Dials are drawn around the centre of their cell at their size on the panel × 1.5. */
export const SHEET = 1024;
const CELL = 256, K = 1.5;
/** Unit of the panel drawing as a share of the sheet. */
export const UNIT = K / SHEET;
const at = (/** @type {number} */ col, /** @type {number} */ row) => /** @type {[number, number]} */ ([(col + 0.5) * CELL / SHEET, (row + 0.5) * CELL / SHEET]);
/** Centre of each picture on the sheet, as shares from its top left. `horizon` is two cells high. */
export const CELLS = { asi: at(0, 0), attRing: at(1, 0), altimeter: at(2, 0), turnCoordinator: at(3, 0), card: at(0, 1), vsi: at(1, 1), tachometer: at(2, 1), horizon: /** @type {[number, number]} */ ([0.125, 0.75]), flaps: at(1, 2), fuel: at(3, 1), oil: at(2, 2), vacuum: at(3, 2), compass: /** @type {[number, number]} */ ([0.625, 0.875]) };
/** Degrees of heading → units of the panel drawing on the strip of the compass, whose middle is south. */
export const COMPASS_UNIT = 1.1;
/** Degrees of pitch → units of the panel drawing. */
export const PITCH_UNIT = 2.1;

/** @param {CanvasRenderingContext2D} g @param {number} size of the canvas, px */
export function paintFaces(g, size) {
  const s = size / SHEET;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C.face; g.fillRect(0, 0, size, size);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  const line = (d, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.stroke(new Path2D(d)); };
  const fill = (d, color) => { g.fillStyle = color; g.fill(new Path2D(d)); };
  const write = (str, x, y, px, color = C.white, weight = 400) => { g.fillStyle = color; g.font = `${weight} ${px}px "B612", ${C.font}`; g.fillText(String(str), x, y); };
  /** Draws around the centre of a cell in units of the panel drawing. */
  const cell = (id, h, fn, w = CELL) => {
    const [u, v] = CELLS[id]; g.save(); g.setTransform(s * K, 0, 0, s * K, u * size, v * size);
    g.beginPath(); g.rect(-w / 2 / K, -h / 2 / K, w / K, h / K); g.clip(); fn(); g.restore();
  };
  const dial = (id, fn) => cell(id, CELL, fn);
  const numbers = (list, r, angle, px, dy = 5, text = (n) => n) => { for (const n of list) { const p = polar(r, angle(n)); write(text(n), p[0], p[1] + dy, px); } };

  dial('asi', () => {
    const band = (r, [a, b], color, w) => line(arc(r, asiAngle(a), asiAngle(b)), color, w);
    band(66, ARCS.white, C.white, 4); band(73, ARCS.green, C.green, 6); band(73, ARCS.yellow, C.yellow, 6);
    line(ticks(range(40, 200, 10).map(asiAngle), 65, 76), C.white, 2.2); line(ticks(range(45, 195, 10).map(asiAngle), 70, 76), C.white, 1.3);
    line(ticks([asiAngle(ARCS.red)], 60, 78), C.red, 5); numbers(range(40, 200, 20), 51, asiAngle, 16);
    write('AIRSPEED', 0, -19, 9, C.grey); write('KNOTS', 0, 29, 9, C.grey);
  });
  dial('attRing', () => { // turns with the bank; the horizon covers its middle
    fill('M-85 0A85 85 0 0 1 85 0Z', '#2f5d80'); fill('M-85 0A85 85 0 0 0 85 0Z', '#4d3a24');
    line(ticks([-20, -10, 10, 20], 66, 73), C.white, 2); line(ticks([-90, -60, -30, 0, 30, 60, 90], 66, 79), C.white, 3); fill('M0 -64L-6 -76H6Z', C.white);
  });
  cell('horizon', 2 * CELL, () => {
    g.fillStyle = C.sky; g.fillRect(-90, -180, 180, 180); g.fillStyle = C.ground; g.fillRect(-90, 0, 180, 180); line('M-90 0H90', C.white, 2);
    for (const d of [5, 10, 15, 20]) for (const y of [d, -d]) { const w = d % 10 ? 9 : 19; line(`M${-w} ${-y * PITCH_UNIT}H${w}`, C.white, 1.5); if (d % 10 === 0) write(d, 28, -y * PITCH_UNIT + 3.5, 9); }
  });
  dial('altimeter', () => {
    line(ticks(range(0, 352.8, 7.2), 72, 78), C.white, 1.2); line(ticks(range(0, 324, 36), 66, 78), C.white, 2.6); numbers(range(0, 9, 1), 55, (n) => n * 36, 18, 6);
    write('100 FT', -22, -22, 8, C.grey); write('ALT', 0, 33, 8, C.grey); g.fillStyle = '#000'; g.fillRect(14, -9, 36, 17); line('M14 -9H50V8H14Z', '#59646d', 1); write('29.92', 32, 4, 11);
  });
  dial('turnCoordinator', () => {
    line(ticks([-90, 90, -110, 110], 62, 77), C.white, 4); write('L', -52, 42, 13); write('R', 52, 42, 13); write('TURN COORDINATOR', 0, -46, 9, C.grey); write('2 MIN', 0, 66, 9, C.grey);
    fill('M-37 30Q0 46 37 30V45Q0 61 -37 45Z', '#d9dfd2'); line('M-8.5 38V53M8.5 38V53', '#101316', 1.6);
  });
  dial('card', () => {
    line(ticks(range(0, 350, 10), 65, 76), C.white, 2); line(ticks(range(5, 355, 10), 70, 76), C.white, 1.2);
    for (const d of range(0, 330, 30)) { const p = polar(53, d), n = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[d]; g.save(); g.translate(p[0], p[1]); g.rotate((d * Math.PI) / 180); write(n ?? d / 10, 0, 5, n ? 17 : 14, C.white, n ? 700 : 400); g.restore(); }
  });
  dial('vsi', () => {
    line(ticks(range(-2000, 2000, 100).map(vsiAngle), 71, 77), C.white, 1.2); line(ticks(range(-2000, 2000, 500).map(vsiAngle), 64, 77), C.white, 2.6);
    for (const v of range(-2000, 2000, 500)) { const p = polar(52, vsiAngle(v)); write(Math.abs(v / 100), p[0], p[1] + (v === 2000 ? -2 : v === -2000 ? 12 : 5), 15); }
    write('VERTICAL SPEED', 6, -19, 8.5, C.grey); write('100 FT/MIN', 6, 27, 8.5, C.grey);
  });
  dial('tachometer', () => {
    line(arc(62, tachAngle(RPM.greenLo), tachAngle(RPM.greenHi)), C.green, 6); line(ticks(range(0, 3500, 100).map(tachAngle), 59, 64), C.white, 1.1); line(ticks(range(0, 3500, 500).map(tachAngle), 54, 64), C.white, 2.2);
    line(ticks([tachAngle(RPM.max)], 50, 67), C.red, 4); numbers(range(0, 3500, 500), 43, tachAngle, 14, 5, (v) => v / 100); write('RPM', 0, 28, 8.5, C.grey); write('× 100', 0, 39, 8.5, C.grey);
  });
  // Small engine gauges: two half scales each. Arcs from the POH of the 172S: oil pressure green 50 to 90 psi, 20 at idle.
  const half = (side, title, marks, green) => {
    const a = (v) => side * (150 - v * 120); // 0 at the bottom, 1 at the top
    line(arc(68, Math.min(a(green[0]), a(green[1])), Math.max(a(green[0]), a(green[1]))), C.green, 8); line(ticks([0, 0.5, 1].map(a), 58, 74), C.white, 4);
    marks.forEach((m, i) => { const p = polar(44, a(i)); write(m, p[0], p[1] + 7, 19); }); write(title, side * 24, 7, 15, C.grey, 700);
  };
  const still = (side, v) => { const a = side * (150 - v * 120), p = polar(62, a), q = polar(20, a); line(`M${q[0]} ${q[1]}L${p[0]} ${p[1]}`, C.white, 6); };
  dial('fuel', () => { half(-1, 'L', ['E', 'F'], [0.08, 1]); half(1, 'R', ['E', 'F'], [0.08, 1]); still(-1, 0.8); still(1, 0.78); write('FUEL', 0, -38, 17, C.white, 700); });
  dial('oil', () => { half(-1, '°F', ['', ''], [0.25, 0.9]); half(1, 'PSI', ['0', ''], [50 / 115, 90 / 115]); still(-1, 0.6); write('OIL', 0, -38, 17, C.white, 700); });
  dial('vacuum', () => { half(-1, 'VAC', ['', ''], [0.4, 0.7]); half(1, 'AMP', ['−', '+'], [0.5, 0.75]); still(-1, 0.55); still(1, 0.55); });
  cell('compass', 64, () => { // headings grow to the left; a little more than a turn, so that the window never leaves it
    g.fillStyle = '#0c0e10'; g.fillRect(-256, -30, 512, 60);
    for (let d = -45; d <= 405; d += 5) { const x = -(d - 180) * COMPASS_UNIT; line(`M${x} 13V${d % 10 ? 9 : 6}`, C.white, d % 10 ? 0.8 : 1.2); if (d % 30 === 0) { const n = (d + 360) % 360; write({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[n] ?? n / 10, x, 2.5, 13, C.white, 700); } }
  }, 3 * CELL);
  dial('flaps', () => { // beside the flap lever: 0° at the top
    g.fillStyle = C.bezel; g.fillRect(-90, -90, 180, 180);
    for (const f of [0, 10, 20, 30]) { const y = -60 + f * 4; line(`M-22 ${y}H2`, C.white, 3); write(`${f}°`, 32, y + 9, 26); }
  });
}
