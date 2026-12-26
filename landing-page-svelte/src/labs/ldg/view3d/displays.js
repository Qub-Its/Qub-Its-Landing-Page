// Cockpit displays drawn with canvas 2D: PFD, ND, engine page, wheel page and FCU read-outs. They become textures of the
// 3D panel (world3d.js). No three.js here. Every draw function paints a whole frame from the state it receives.
import { C } from '../../pfd/lib/layout.js';
import { aroundFt } from '../content/atc.js';
import { magnetic } from '../../shared/world/runway.js';

const RAD = Math.PI / 180, FONT = "'B612 Mono', ui-monospace, Menlo, Consolas, monospace";
export const SIZE = 512;
/** Part of the PFD canvas that the small standby instrument shows, 0…1: x0, y0, x1, y1 from the top left. */
export const STANDBY_CROP = [0.23, 0.2, 0.71, 0.78];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const PANEL = '#4a4f55';

/** @param {CanvasRenderingContext2D} g */
function text(g, str, x, y, size, color = C.white, align = /** @type {CanvasTextAlign} */ ('left'), weight = 400) {
  g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(str, x, y);
}
function line(g, pts, color, width) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.strokeStyle = color; g.lineWidth = width; g.stroke();
}
function poly(g, pts, color) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath(); g.fillStyle = color; g.fill();
}
const blank = (g) => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#04070a'; g.fillRect(0, 0, SIZE, SIZE); };
const pad = (v, n) => String(Math.round(v)).padStart(n, '0');

/** What the receiver is tuned to; without an ILS the deviations come from the satellite approach. @param {import('../../shared/world/runway.js').Runway} rw @returns {[string, string]} */
const guidance = (rw) => (rw.ils ? [rw.ils.ident, rw.ils.freq] : ['RNAV', rw.id]);

export function drawPfd(g, s, runway) {
  blank(g);
  const hdg = magnetic(s.hdg, runway), [ident, freq] = guidance(runway);
  const cx = 240, cy = 262, k = 7.4, x0 = 118, x1 = 362, y0 = 112, y1 = 412;
  // Mode annunciations
  for (const x of [118, 214, 310, 408]) line(g, [x, 8, x, 74], '#ffffff66', 1.5);
  if (s.athr.on) { text(g, 'SPEED', 62, 24, 23, C.green, 'center', 700); text(g, 'A/THR', 460, 60, 21, C.white, 'center'); }
  else if (s.lever === 1) text(g, 'MAN TOGA', 60, 24, 19, C.white, 'center', 700);

  // Attitude
  g.save();
  g.beginPath(); g.moveTo(x0 + 26, y0); g.lineTo(x1 - 26, y0); g.lineTo(x1, y0 + 26); g.lineTo(x1, y1 - 50); g.lineTo(x1 - 50, y1); g.lineTo(x0 + 50, y1); g.lineTo(x0, y1 - 50); g.lineTo(x0, y0 + 26); g.closePath(); g.clip();
  g.save(); g.translate(cx, cy); g.rotate(-s.bank * RAD); g.save(); g.translate(0, s.pitch * k);
  g.fillStyle = C.sky; g.fillRect(-400, -700, 800, 700); g.fillStyle = C.ground; g.fillRect(-400, 0, 800, 700);
  line(g, [-400, 0, 400, 0], C.white, 2.5);
  for (let i = -12; i <= 12; i++) {
    const p = i * 2.5; if (i === 0 || Math.abs(p - s.pitch) > 19) continue;
    const w = i % 4 === 0 ? 38 : i % 2 === 0 ? 20 : 10, y = -p * k; line(g, [-w, y, w, y], C.white, 2.5);
    if (i % 4 === 0) { text(g, String(Math.abs(p)), -44, y, 17, C.white, 'right'); text(g, String(Math.abs(p)), 44, y, 17); }
  }
  g.restore();
  g.beginPath(); g.arc(0, 0, 134, -150 * RAD, -30 * RAD); g.strokeStyle = C.white; g.lineWidth = 2.5; g.stroke();
  for (const a of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) { const q = (a - 90) * RAD, r = a % 30 === 0 ? 146 : 142; line(g, [134 * Math.cos(q), 134 * Math.sin(q), r * Math.cos(q), r * Math.sin(q)], C.white, 2.5); }
  g.restore(); g.restore();
  poly(g, [cx, cy - 133, cx - 9, cy - 118, cx + 9, cy - 118], C.yellow);
  for (const d of [-1, 1]) {
    g.fillStyle = '#000'; g.fillRect(cx + d * 66 - 28, cy - 7, 56, 14); g.fillRect(cx + d * 44 - 7, cy - 7, 14, 24);
    g.fillStyle = C.yellow; g.fillRect(cx + d * 66 - 25, cy - 4, 50, 8); g.fillRect(cx + d * 44 - 4, cy - 4, 8, 18);
  }
  g.fillStyle = '#000'; g.fillRect(cx - 7, cy - 7, 14, 14); g.fillStyle = C.yellow; g.fillRect(cx - 4, cy - 4, 8, 8);
  if (s.radioAlt < 2500) {
    const ra = s.radioAlt, v = ra > 50 ? Math.round(ra / 10) * 10 : ra > 10 ? Math.round(ra / 5) * 5 : Math.round(ra);
    text(g, String(v), cx, y1 - 22, ra <= 100 ? 40 : 30, ra <= 100 ? C.amber : C.green, 'center', 700);
  }

  // Speed tape
  const py = 4.1;
  g.save(); g.beginPath(); g.rect(14, y0, 88, y1 - y0); g.clip();
  g.fillStyle = PANEL; g.fillRect(14, y0, 64, y1 - y0);
  for (let v = Math.max(30, Math.floor((s.ias - 42) / 10) * 10); v <= s.ias + 42; v += 10) {
    const y = cy - (v - s.ias) * py; line(g, [68, y, 78, y], C.white, 2.5); if (v % 20 === 0) text(g, pad(v, 3), 63, y, 21, C.white, 'right');
  }
  line(g, [78, y0, 78, y1], C.white, 2.5);
  const at = (v) => cy - (v - s.ias) * py;
  if (!s.onGround) {
    line(g, [83, at(s.speeds.vls), 83, at(s.speeds.vaProt)], C.amber, 5);
    g.setLineDash([7, 7]); line(g, [84, at(s.speeds.vaProt), 84, at(s.speeds.vaMax)], C.amber, 9); g.setLineDash([]);
    g.fillStyle = C.red; g.fillRect(79, at(s.speeds.vaMax), 10, 600);
  }
  g.setLineDash([8, 8]); line(g, [84, at(s.speeds.vmax), 84, at(s.speeds.vmax) - 400], C.red, 10); g.setLineDash([]);
  if (Math.abs(s.iasTrend) > 2) { const e = at(s.ias + s.iasTrend); line(g, [58, cy, 58, e], C.yellow, 2.5); poly(g, [58, e, 53, e + (s.iasTrend > 0 ? 9 : -9), 63, e + (s.iasTrend > 0 ? 9 : -9)], C.yellow); }
  if (s.athr.on) { const y = clamp(at(s.athr.target), y0 + 8, y1 - 8); poly(g, [79, y, 98, y - 11, 98, y + 11], C.cyan); }
  g.restore();
  line(g, [6, cy, 24, cy], C.yellow, 5); poly(g, [76, cy, 90, cy - 6, 90, cy + 6], C.yellow);

  // Altitude tape
  const fy = 0.32, ax = 392;
  g.save(); g.beginPath(); g.rect(ax, y0, 66, y1 - y0); g.clip();
  g.fillStyle = PANEL; g.fillRect(ax, y0, 60, y1 - y0);
  for (let v = Math.floor((s.alt - 480) / 100) * 100; v <= s.alt + 480; v += 100) {
    const y = cy - (v - s.alt) * fy; line(g, [ax + 50, y, ax + 60, y], C.white, 2.5); if (v % 500 === 0) text(g, (v < 0 ? '-' : '') + pad(Math.abs(v) / 100, 3), ax + 46, y, 20, C.white, 'right');
  }
  const ground = cy + s.radioAlt * fy; if (ground < y1) { g.fillStyle = C.red; g.fillRect(ax + 60, ground, 6, y1 - ground); }
  g.restore();
  g.fillStyle = '#000'; g.fillRect(ax - 8, cy - 19, 80, 38); g.strokeStyle = C.yellow; g.lineWidth = 2.5; g.strokeRect(ax - 8, cy - 19, 80, 38);
  text(g, pad(Math.max(0, Math.round(s.alt / 20) * 20), 4), ax + 66, cy + 1, 27, C.green, 'right', 700);

  // Vertical speed
  poly(g, [476, 142, 492, 142, 508, 200, 508, 324, 492, 382, 476, 382], PANEL);
  const vy = (v) => { const a = Math.abs(v) / 1000, d = a <= 1 ? a * 52 : a <= 2 ? 52 + (a - 1) * 32 : 84 + (Math.min(a, 6) - 2) * 6; return cy - Math.sign(v) * d; };
  for (const v of [-6000, -2000, -1000, -500, 500, 1000, 2000, 6000]) line(g, [476, vy(v), 484, vy(v)], C.white, 2.5);
  line(g, [512, cy, 478, vy(s.vs)], C.green, 3.5);
  if (Math.abs(s.vs) >= 200) text(g, pad(Math.abs(s.vs) / 100, 2), 492, vy(s.vs) + (s.vs > 0 ? -13 : 13), 17, C.green, 'center', 700);

  // ILS scales
  for (const d of [-2, -1, 1, 2]) for (const [x, y] of [[cx + d * 26, 428], [376, cy + d * 32]]) { g.beginPath(); g.arc(x, y, 3.6, 0, 7); g.strokeStyle = C.white; g.lineWidth = 2; g.stroke(); }
  line(g, [cx, 419, cx, 437], C.yellow, 3); line(g, [368, cy, 385, cy], C.yellow, 3);
  const lx = cx + clamp(s.locDev, -2, 2) * 26; poly(g, [lx - 11, 428, lx, 421, lx + 11, 428, lx, 435], C.magenta);
  if (!s.onGround && s.radioAlt > 30 && s.gsDev !== null) { const gy = cy - clamp(s.gsDev, -2, 2) * 32; poly(g, [376, gy - 11, 383, gy, 376, gy + 11, 369, gy], C.magenta); }
  text(g, ident, 10, 466, 19, C.magenta); text(g, freq, 10, 490, 19, C.magenta);

  // Heading tape
  g.save(); g.beginPath(); g.rect(x0, 448, x1 - x0, 46); g.clip(); g.fillStyle = PANEL; g.fillRect(x0, 448, x1 - x0, 46);
  for (let h = Math.floor((hdg - 26) / 5) * 5; h <= hdg + 26; h += 5) {
    const x = cx + (h - hdg) * 5, n = (h + 360) % 360; line(g, [x, 448, x, h % 10 ? 456 : 462], C.white, 2.5); if (h % 10 === 0) text(g, String(n / 10), x, 477, n % 30 ? 17 : 22, C.white, 'center');
  }
  g.restore(); line(g, [cx, 440, cx, 462], C.yellow, 4);
  text(g, 'QNH', 392, 440, 17, C.white); text(g, '1013', 432, 440, 19, C.cyan);
}

export function drawNd(g, s, runway) {
  blank(g);
  const cx = 256, cy = 400, r = 300, scale = 34, hdg = magnetic(s.hdg, runway); // px per nautical mile
  text(g, `GS ${pad(s.gs, 3)}  TAS ${pad(s.tas, 3)}`, 12, 22, 20, C.green); text(g, runway.ils ? `ILS ${runway.ils.freq}` : `RNAV ${runway.id}`, 500, 22, 20, C.magenta, 'right'); text(g, `CRS ${pad(runway.ils?.course ?? magnetic(runway.hdg, runway), 3)}°`, 500, 46, 20, C.cyan, 'right');
  g.save(); g.beginPath(); g.rect(0, 64, 512, 448); g.clip();
  g.strokeStyle = C.white; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, r, -148 * RAD, -32 * RAD); g.stroke();
  g.setLineDash([9, 9]); g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, r / 2, -160 * RAD, -20 * RAD); g.stroke(); g.setLineDash([]);
  for (let h = Math.ceil((hdg - 58) / 5) * 5; h <= hdg + 58; h += 5) {
    const a = (h - hdg - 90) * RAD, l = h % 10 ? 8 : 15, c = Math.cos(a), n = Math.sin(a); line(g, [cx + r * c, cy + r * n, cx + (r + l) * c, cy + (r + l) * n], C.white, 2.5);
    if (h % 30 === 0) text(g, String(((h + 360) % 360) / 10), cx + (r + 30) * c, cy + (r + 30) * n, 23, C.white, 'center'); else if (h % 10 === 0) text(g, String(((h + 360) % 360) / 10), cx + (r + 27) * c, cy + (r + 27) * n, 16, C.white, 'center');
  }
  // Runway and its extended centre line, seen from the aircraft.
  g.translate(cx, cy); g.rotate((runway.hdg - s.hdg) * RAD);
  const x = (-s.cross / 1852) * scale, y = (s.along / 1852) * scale, len = (runway.lengthM / 1852) * scale;
  g.setLineDash([12, 6, 3, 6]); line(g, [x, y + 6 * scale, x, y], C.white, 2); g.setLineDash([]);
  line(g, [x - 6, y, x - 6, y - len], C.white, 3); line(g, [x + 6, y, x + 6, y - len], C.white, 3); text(g, runway.id, x + 16, y - len / 2, 20);
  g.restore();
  line(g, [cx, cy - r - 4, cx, cy - r + 26], C.yellow, 5);
  line(g, [cx, cy - 26, cx, cy + 34], C.yellow, 5); line(g, [cx - 26, cy, cx + 26, cy], C.yellow, 5); line(g, [cx - 12, cy + 27, cx + 12, cy + 27], C.yellow, 5);
  for (const d of [-2, -1, 1, 2]) { g.beginPath(); g.arc(cx + d * 40, 488, 4, 0, 7); g.strokeStyle = C.white; g.lineWidth = 2; g.stroke(); }
  line(g, [cx, 477, cx, 499], C.yellow, 3); const lx = cx + clamp(s.locDev, -2, 2) * 40; poly(g, [lx - 12, 488, lx, 480, lx + 12, 488, lx, 496], C.magenta);
}

/** Round gauge: value 0…1 on a 210° arc. */
function gauge(g, x, y, r, v, label, color = C.green) {
  const a0 = 160 * RAD, a1 = 370 * RAD;
  g.beginPath(); g.arc(x, y, r, a0, a1); g.strokeStyle = C.white; g.lineWidth = 3; g.stroke();
  g.beginPath(); g.arc(x, y, r, a1 - 0.35, a1); g.strokeStyle = C.red; g.lineWidth = 5; g.stroke();
  const a = a0 + (a1 - a0) * clamp(v, 0, 1); line(g, [x + 0.35 * r * Math.cos(a), y + 0.35 * r * Math.sin(a), x + 1.08 * r * Math.cos(a), y + 1.08 * r * Math.sin(a)], color, 5);
  text(g, label, x + r + 2, y + r * 0.62, 25, color, 'right', 700);
}
export function drawEngines(g, s) {
  blank(g);
  const n1 = s.n1, egt = 390 + 3.4 * n1, n2 = 55 + 0.42 * n1, ff = 260 + 0.24 * n1 * n1;
  for (const [i, x] of [92, 300].entries()) {
    gauge(g, x, 72, 54, n1 / 110, (n1 + i * 0.1).toFixed(1)); gauge(g, x, 190, 46, egt / 1000, String(Math.round(egt + i * 3)));
    if (s.rev > 0.05) { g.fillStyle = '#000'; g.fillRect(x - 28, 48, 56, 28); text(g, 'REV', x, 62, 25, s.rev > 0.95 ? C.green : C.amber, 'center', 700); }
    text(g, (n2 + i * 0.1).toFixed(1), x + 26, 262, 24, C.green, 'right'); text(g, String(Math.round(ff / 10) * 10), x + 26, 296, 24, C.green, 'right');
  }
  for (const [str, y, unit] of [['N1', 62, '%'], ['EGT', 182, '°C'], ['N2', 262, '%'], ['FF', 296, 'KG/H']]) { text(g, /** @type {string} */ (str), 200, /** @type {number} */ (y), 21, C.white, 'center'); text(g, /** @type {string} */ (unit), 200, /** @type {number} */ (y) + 19, 14, C.cyan, 'center'); }
  text(g, 'FOB', 390, 40, 20); text(g, '5200', 390, 66, 24, C.green); text(g, 'KG', 460, 66, 16, C.cyan);
  // Flaps
  text(g, 'S', 388, 150, 19); text(g, 'F', 492, 150, 19); text(g, 'FLAP', 440, 214, 19, C.white, 'center');
  const f = s.flaps / 4; line(g, [420, 160, 420 - 24 * Math.min(1, f * 2), 160 + 16 * Math.min(1, f * 2)], C.green, 6); line(g, [452, 160, 452 + 38 * f, 160 + 26 * f], C.green, 6); line(g, [424, 158, 450, 158], C.white, 4);
  text(g, s.flapSel === 4 ? 'FULL' : String(s.flapSel), 440, 240, 24, Math.abs(s.flaps - s.flapSel) < 0.01 ? C.green : C.cyan, 'center', 700);
  line(g, [10, 326, 502, 326], '#ffffff88', 2); line(g, [300, 334, 300, 504], '#ffffff88', 2);
  const memo = [['LDG GEAR DN', s.gear > 0.99], ['SPLRS ARM', s.spoilersArmed], ['FLAPS FULL', s.flaps > 3.99], ['CABIN READY', true]];
  text(g, 'LDG', 12, 350, 21, C.green); line(g, [12, 362, 50, 362], C.green, 2);
  memo.forEach(([str, ok], i) => text(g, /** @type {string} */ (str), 64, 350 + i * 32, 21, ok ? C.green : C.cyan));
  if (s.spoilers > 0.05) text(g, 'GND SPLRS', 312, 350, 21, C.green);
  if (s.autobrakeOn) text(g, 'AUTO BRK', 312, 382, 21, C.green);
  if (!s.athr.on) text(g, 'A/THR OFF', 312, 414, 21, C.amber);
}
export function drawWheels(g, s) {
  blank(g);
  text(g, 'WHEEL', 256, 26, 26, C.white, 'center'); line(g, [214, 42, 298, 42], C.white, 2);
  const out = s.spoilers > 0.05;
  for (let i = 0; i < 5; i++) for (const d of [-1, 1]) { const x = 256 + d * (52 + i * 40), y = 104 - i * 5; line(g, [x - 10, y, x + 10, y], C.green, 3); if (out) { line(g, [x, y, x, y - 30], C.green, 3); poly(g, [x, y - 38, x - 8, y - 24, x + 8, y - 24], C.green); } text(g, String(i + 1), x, y + 17, 16, C.white, 'center'); }
  const down = s.gear > 0.99;
  for (const [x, y] of [[256, 190], [96, 226], [416, 226]]) { if (s.gear > 0.01) poly(g, [x - 26, y, x + 26, y, x, y + 34], down ? C.green : C.red); line(g, [x - 34, y - 10, x + 34, y - 10], C.green, 4); }
  const hot = 95 + (s.touchdown ? clamp((140 - s.gs) * 1.7, 0, 230) : 0);
  for (const [i, x] of [66, 128, 386, 448].entries()) { text(g, String(Math.round((hot + i * 5) / 5) * 5), x, 318, 25, hot > 300 ? C.amber : C.green, 'center'); text(g, String(i + 1), x, 352, 18, C.white, 'center'); g.beginPath(); g.arc(x, 330, 34, 215 * RAD, 325 * RAD); g.strokeStyle = C.white; g.lineWidth = 2; g.stroke(); }
  text(g, '°C', 256, 318, 18, C.cyan, 'center');
  text(g, 'AUTO BRK', 256, 372, 22, C.green, 'center'); if (s.autobrake !== 'OFF') text(g, s.autobrake, 256, 402, 24, C.green, 'center', 700);
  line(g, [10, 440, 502, 440], '#ffffff88', 2);
  text(g, 'TAT', 14, 466, 19); text(g, '+15', 66, 466, 21, C.green); text(g, 'GW', 350, 466, 19); text(g, '64000', 388, 466, 21, C.green); text(g, 'KG', 466, 466, 17, C.cyan);
}
/** FCU windows on a 512 × 64 strip. */
export function drawFcu(g, s, runway) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0a0c0b'; g.fillRect(0, 0, 512, 64);
  const col = '#f4c98a';
  for (const [label, v, x] of [['SPD', pad(s.athr.target, 3), 60], ['HDG', pad(magnetic(runway.hdg, runway), 3), 186], ['ALT', pad(aroundFt(runway), 5), 316], ['V/S', '-----', 446]]) { text(g, String(label), Number(x), 12, 15, col, 'center'); text(g, String(v), Number(x), 41, 34, col, 'center', 700); }
}
