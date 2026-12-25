// Displays of the 737 drawn with canvas 2D: flight and navigation, engines and flaps, and the windows of the mode panel with
// the gear lights. They become textures of the 3D panel (world3d.js). Original drawing in the style of the type. No three.js here.
import { FLAPS, FLAPS_TAKEOFF, V, VFE } from '../lib/aircraft-737.js';
import { ACCEL_FT, director, FLAP_KT, pitchLimit } from '../lib/director.js';

const RAD = Math.PI / 180, FONT = "'B612 Mono', ui-monospace, Menlo, Consolas, monospace";
export const W = 768, H = 480;
export const PANEL_W = 512, PANEL_H = 128;
/** Parts of the sheets shown elsewhere, 0…1: x0, y0, x1, y1 from the top left. */
export const STANDBY_CROP = [106 / W, 96 / H, 310 / W, 344 / H], MODES_CROP = [0, 0, 1, 0.5], LIGHTS_CROP = [0, 0.5, 0.375, 1], RTO_CROP = [0.39, 0.5, 0.765, 1];
const C = { white: '#fff', green: '#35e06f', magenta: '#ff63f7', amber: '#ffb020', red: '#ff3a2a', cyan: '#4fd8f5', sky: '#1c78c8', ground: '#80501f', tape: '#4b5259', black: '#04070a' };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pad = (v, n) => String(Math.round(v)).padStart(n, '0');
/** Magnetic heading. @param {number} hdg true @param {any} rw */
const mag = (hdg, rw) => (hdg - (rw.magVar ?? 0) + 720) % 360;

/** @param {CanvasRenderingContext2D} g */
function text(g, str, x, y, size, color = C.white, align = /** @type {CanvasTextAlign} */ ('left'), weight = 400) {
  g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(str, x, y);
}
function trace(g, pts) { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); }
function line(g, pts, color, width) { trace(g, pts); g.strokeStyle = color; g.lineWidth = width; g.stroke(); }
function poly(g, pts, color) { trace(g, pts); g.closePath(); g.fillStyle = color; g.fill(); }
function box(g, x, y, w, h, stroke = C.white, width = 2) { g.fillStyle = '#000'; g.fillRect(x, y, w, h); g.strokeStyle = stroke; g.lineWidth = width; g.strokeRect(x, y, w, h); }
const blank = (g, w, h) => { g.setTransform(1, 0, 0, 1, 0, 0); g.setLineDash([]); g.fillStyle = C.black; g.fillRect(0, 0, w, h); };

/** The departure being flown: its line, and what to do now (null in the replay). @typedef {{ dep: import('../../shared/world/departures.js').Departure, line: { x: number, y: number }[], guide: import('../../shared/flight/route.js').Guide|null }} Nav */
const want = { pitch: 0, ias: 0, shown: false };

/** Primary flight display on the left, navigation display on the right. */
export function drawPfdNd(g, s, runway, nav = /** @type {Nav|null} */ (null)) {
  blank(g, W, H); director(s, want, nav?.guide); if (nav && !nav.guide) want.shown = false;
  const hdg = mag(s.hdg, runway);
  pfd(g, s, hdg, nav); nd(g, s, runway, hdg, nav);
}

const CX = 208, CY = 222, TOP = 62, BOTTOM = 384;
function pfd(g, s, hdg, nav) {
  const k = 6.6, x0 = 106, x1 = 310, y0 = 96, y1 = 344;
  // Modes: thrust, roll, pitch.
  const airborne = !s.onGround, modes = [s.lever > 0.95 ? (s.ias > 84 && s.radioAlt < 400 ? 'THR HLD' : 'N1') : s.reverseSel ? '' : 'ARM', airborne && s.radioAlt > 50 ? (nav ? 'LNAV' : 'HDG SEL') : '', airborne && s.radioAlt > ACCEL_FT ? (nav && s.alt > nav.dep.topFt - 300 ? 'ALT HOLD' : 'LVL CHG') : 'TO/GA'];
  modes.forEach((m, i) => { g.fillStyle = '#20262c'; g.fillRect(72 + i * 94, 8, 90, 26); text(g, m, 117 + i * 94, 22, 18, C.green, 'center'); });
  text(g, 'FD', CX, 50, 20, C.green, 'center', 700);

  // Attitude
  g.save(); trace(g, [x0 + 14, y0, x1 - 14, y0, x1, y0 + 14, x1, y1 - 14, x1 - 14, y1, x0 + 14, y1, x0, y1 - 14, x0, y0 + 14]); g.closePath(); g.clip();
  g.save(); g.translate(CX, CY); g.rotate(-s.bank * RAD); g.save(); g.translate(0, s.pitch * k);
  g.fillStyle = C.sky; g.fillRect(-400, -700, 800, 700); g.fillStyle = C.ground; g.fillRect(-400, 0, 800, 700); line(g, [-400, 0, 400, 0], C.white, 2.5);
  for (let i = -12; i <= 12; i++) {
    const p = i * 2.5; if (i === 0 || Math.abs(p - s.pitch) > 14) continue;
    const w = i % 4 === 0 ? 40 : i % 2 === 0 ? 21 : 10, y = -p * k; line(g, [-w, y, w, y], C.white, 2.2);
    if (i % 4 === 0) { text(g, String(Math.abs(p)), -45, y, 16, C.white, 'right'); text(g, String(Math.abs(p)), 45, y, 16); }
  }
  // Pitch limit: the attitude at which the tail touches or the stall warning starts.
  const lim = -pitchLimit(s) * k; if (s.flaps > 0.5) for (const d of [-1, 1]) { line(g, [d * 52, lim, d * 84, lim], C.amber, 4); for (const x of [58, 68, 78]) line(g, [d * x, lim, d * (x + 5), lim - 9], C.amber, 3); }
  g.restore();
  for (const a of [-45, -30, -20, -10, 10, 20, 30, 45]) { const q = (a - 90) * RAD, r = a % 30 === 0 ? 124 : 119; line(g, [112 * Math.cos(q), 112 * Math.sin(q), r * Math.cos(q), r * Math.sin(q)], C.white, 2.5); }
  poly(g, [0, -112, -8, -124, 8, -124], C.white);
  g.restore();
  poly(g, [CX, CY - 111, CX - 9, CY - 96, CX + 9, CY - 96], C.white);
  if (want.shown) { const y = CY - clamp(want.pitch - s.pitch, -15, 15) * k; line(g, [CX - 58, y, CX + 58, y], C.magenta, 5); const x = CX + clamp((nav?.guide?.targetBank ?? 0) - s.bank, -20, 20) * 2.4; line(g, [x, CY - 58, x, CY + 58], C.magenta, 5); }
  for (const d of [-1, 1]) poly(g, [CX + d * 82, CY - 5, CX + d * 32, CY - 5, CX + d * 32, CY + 17, CX + d * 41, CY + 17, CX + d * 41, CY + 5, CX + d * 82, CY + 5], '#000');
  for (const d of [-1, 1]) trace(g, [CX + d * 82, CY - 5, CX + d * 32, CY - 5, CX + d * 32, CY + 17, CX + d * 41, CY + 17, CX + d * 41, CY + 5, CX + d * 82, CY + 5]), g.closePath(), g.strokeStyle = C.white, g.lineWidth = 2, g.stroke();
  box(g, CX - 5, CY - 5, 10, 10);
  if (s.radioAlt < 2500) { const ra = s.radioAlt, v = ra > 500 ? Math.round(ra / 20) * 20 : ra > 100 ? Math.round(ra / 10) * 10 : Math.round(ra / 2) * 2; text(g, String(v), CX, y1 - 18, 26, C.white, 'center', 700); }
  g.restore();

  speedTape(g, s); altitudeTape(g, s, nav?.dep.topFt ?? 3000);

  // Heading arc
  const hy = 640, r = 232;
  g.save(); g.beginPath(); g.rect(92, 400, 232, 80); g.clip(); g.beginPath(); g.arc(CX, hy, r, 0, 7); g.fillStyle = C.tape; g.fill(); g.strokeStyle = C.white; g.lineWidth = 2; g.stroke();
  for (let h = Math.ceil((hdg - 32) / 5) * 5; h <= hdg + 32; h += 5) { const a = (h - hdg - 90) * RAD, l = h % 10 ? 7 : 13, c = Math.cos(a), n = Math.sin(a); line(g, [CX + r * c, hy + r * n, CX + (r - l) * c, hy + (r - l) * n], C.white, 2); if (h % 10 === 0) text(g, String(((h + 360) % 360) / 10), CX + (r - 26) * c, hy + (r - 26) * n, h % 30 ? 14 : 19, C.white, 'center'); }
  g.restore(); poly(g, [CX, 408, CX - 8, 395, CX + 8, 395], C.white); text(g, `${pad(hdg, 3)}`, CX, 466, 19, C.magenta, 'center', 700); text(g, 'MAG', CX + 30, 467, 13, C.green);
}

function speedTape(g, s) {
  const x = 8, w = 70, py = 3.7, at = (/** @type {number} */ v) => CY - (v - s.ias) * py, right = x + w;
  g.save(); g.beginPath(); g.rect(x, TOP, 98, BOTTOM - TOP); g.clip(); g.fillStyle = C.tape; g.fillRect(x, TOP, w, BOTTOM - TOP);
  for (let v = Math.max(30, Math.floor((s.ias - 46) / 10) * 10); v <= s.ias + 46; v += 10) { line(g, [right - 11, at(v), right, at(v)], C.white, 2.2); if (v % 20 === 0) text(g, String(v), right - 16, at(v), 19, C.white, 'right'); }
  // Limits: striped above the flap or gear limit; in the air, amber near the stall and striped below it.
  const stripes = (/** @type {number} */ from, /** @type {number} */ to) => { g.fillStyle = '#000'; g.fillRect(right, Math.min(from, to), 9, Math.abs(to - from)); g.setLineDash([9, 8]); line(g, [right + 4.5, from, right + 4.5, to], C.red, 9); g.setLineDash([]); };
  if (at(s.speeds.vmax) > TOP) stripes(at(s.speeds.vmax), TOP - 20);
  if (!s.onGround) { line(g, [right + 3, at(s.speeds.vls), right + 3, at(s.speeds.vaMax)], C.amber, 3); if (at(s.speeds.vaMax) < BOTTOM) stripes(at(s.speeds.vaMax), BOTTOM + 20); }
  // Takeoff speeds, then the speeds of the next flap positions.
  const mark = (/** @type {number} */ v, /** @type {string} */ name) => { const y = at(v); if (y < TOP - 5 || y > BOTTOM + 5) return; line(g, [right - 9, y, right + 11, y], C.green, 3); text(g, name, right + 12, y, 16, C.green, 'left', 700); };
  if (s.onGround) { mark(V.v1 - 0.8, 'V1'); mark(V.vr + 2.2, 'VR'); } 
  if (s.radioAlt < ACCEL_FT) mark(V.v2, 'V2');
  if (!s.onGround) { if (s.flaps > 1.5) mark(FLAP_KT['1'], '1'); if (s.flaps > 0.5) mark(FLAP_KT.UP, 'UP'); }
  const y = clamp(at(want.ias), TOP + 9, BOTTOM - 9); trace(g, [right - 14, y, right - 4, y - 10, right + 14, y - 10, right + 14, y + 10, right - 4, y + 10]); g.closePath(); g.strokeStyle = C.magenta; g.lineWidth = 2.5; g.stroke();
  if (Math.abs(s.iasTrend) > 3) { const e = at(s.ias + s.iasTrend), d = s.iasTrend > 0 ? 9 : -9; line(g, [right - 4, CY, right - 4, e], C.green, 2.5); poly(g, [right - 4, e, right - 9, e + d, right + 1, e + d], C.green); }
  g.restore();
  text(g, String(want.ias), 44, TOP - 14, 22, C.magenta, 'center', 700);
  box(g, 2, CY - 22, 66, 44, s.ias > s.speeds.vmax ? C.red : C.white, 2.5); text(g, String(Math.max(30, Math.round(s.ias))), 62, CY + 1, 31, C.white, 'right', 700);
  if (s.warn.lowEnergy) text(g, 'STALL', 40, BOTTOM + 18, 20, C.red, 'center', 700);
}

function altitudeTape(g, s, top) {
  const x = 330, w = 74, fy = 0.36, at = (/** @type {number} */ v) => CY - (v - s.alt) * fy;
  g.save(); g.beginPath(); g.rect(x, TOP, w, BOTTOM - TOP); g.clip(); g.fillStyle = C.tape; g.fillRect(x, TOP, w, BOTTOM - TOP);
  for (let v = Math.floor((s.alt - 460) / 100) * 100; v <= s.alt + 460; v += 100) { line(g, [x, at(v), x + 11, at(v)], C.white, v % 500 ? 2 : 4); if (v % 200 === 0) text(g, String(v), x + w - 4, at(v), 17, C.white, 'right'); }
  const ground = CY + s.radioAlt * fy; if (ground < BOTTOM) { g.save(); g.beginPath(); g.rect(x, ground, w, 400); g.clip(); for (let i = 0; i < 30; i++) line(g, [x - 100 + i * 14, ground + 160, x + 60 + i * 14, ground], C.amber, 2.5); g.restore(); line(g, [x, ground, x + w, ground], C.amber, 3); }
  g.restore();
  box(g, x + 4, CY - 22, 80, 44, C.white, 2.5); text(g, String(Math.max(0, Math.round(s.alt / 20) * 20)), x + 79, CY + 1, 24, C.white, 'right', 700);
  text(g, String(top), x + 40, TOP - 14, 22, C.magenta, 'center', 700); text(g, '1013', x + 22, BOTTOM + 18, 17, C.green, 'center'); text(g, 'HPA', x + 50, BOTTOM + 18, 13, C.green);
  // Vertical speed
  const vx = x + 86, vy = (/** @type {number} */ v) => { const a = Math.min(6000, Math.abs(v)) / 1000, d = a <= 1 ? a * 46 : a <= 2 ? 46 + (a - 1) * 32 : 78 + (a - 2) * 10; return CY - Math.sign(v) * d; };
  poly(g, [vx, 106, vx + 16, 106, vx + 32, 170, vx + 32, 274, vx + 16, 338, vx, 338], C.tape);
  for (const v of [-6000, -2000, -1000, -500, 500, 1000, 2000, 6000]) line(g, [vx + 2, vy(v), vx + 9, vy(v)], C.white, 2.2);
  line(g, [vx + 34, CY, vx + 5, vy(s.vs)], C.white, 3.5); if (Math.abs(s.vs) > 400) text(g, String(Math.round(Math.abs(s.vs) / 50) * 50), vx + 34, s.vs > 0 ? 92 : 352, 17, C.white, 'right', 700);
}

function nd(g, s, runway, hdg, nav) {
  const cx = 616, cy = 400, r = 286, scale = 55; // px per nautical mile
  g.save(); g.beginPath(); g.rect(464, 0, W - 464, H); g.clip(); g.fillStyle = C.black; g.fillRect(464, 0, 304, H); line(g, [465, 0, 465, H], '#2c343b', 2);
  text(g, 'GS', 474, 22, 15); text(g, pad(s.gs, 3), 496, 21, 21, C.white, 'left', 700); text(g, 'TAS', 474, 46, 15); text(g, pad(s.tas, 3), 508, 45, 21, C.white, 'left', 700);
  text(g, runway.icao ? `${runway.icao} ${runway.id}` : `RW${runway.id}`, 760, 21, 19, C.magenta, 'right');
  if (s.wind.kt > 0) { text(g, `${pad(mag(s.wind.dir, runway), 3)}°/${pad(s.wind.kt, 2)}`, 474, 70, 17); g.save(); g.translate(490, 96); g.rotate((s.wind.dir - s.hdg + 180) * RAD); line(g, [0, 14, 0, -12], C.white, 2.5); poly(g, [0, -16, -6, -5, 6, -5], C.white); g.restore(); }
  g.beginPath(); g.rect(464, 60, 304, 420); g.clip();
  g.strokeStyle = C.white; g.lineWidth = 2.2; g.beginPath(); g.arc(cx, cy, r, -128 * RAD, -52 * RAD); g.stroke(); g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, r / 2, -170 * RAD, -10 * RAD); g.stroke();
  for (let h = Math.ceil((hdg - 34) / 5) * 5; h <= hdg + 34; h += 5) { const a = (h - hdg - 90) * RAD, l = h % 10 ? 8 : 15, c = Math.cos(a), n = Math.sin(a); line(g, [cx + r * c, cy + r * n, cx + (r - l) * c, cy + (r - l) * n], C.white, 2.2); if (h % 10 === 0) text(g, String(((h + 360) % 360) / 10), cx + (r - 28) * c, cy + (r - 28) * n, h % 30 ? 15 : 21, C.white, 'center'); }
  // The runway and the straight way out, seen from the aircraft.
  g.save(); g.translate(cx, cy); g.rotate((runway.hdg - s.hdg) * RAD);
  const x = (-s.cross / 1852) * scale, y = (s.along / 1852) * scale, len = (runway.lengthM / 1852) * scale;
  if (!nav) line(g, [x, y - len, x, y - len - 12 * scale], C.magenta, 3); for (const d of [-5, 5]) line(g, [x + d, y, x + d, y - len], C.white, 3); text(g, runway.id, x + 12, y - len / 2, 17);
  g.restore();
  if (nav) route(g, s, nav, cx, cy, scale);
  // Track line, the aircraft and the heading box.
  const drift = (s.track - s.hdg) * RAD; if (s.gs > 30) line(g, [cx, cy, cx + (r - 6) * Math.sin(drift), cy - (r - 6) * Math.cos(drift)], C.white, 1.6);
  trace(g, [cx, cy, cx - 11, cy + 27, cx + 11, cy + 27]); g.closePath(); g.strokeStyle = C.white; g.lineWidth = 3; g.stroke();
  text(g, String(Math.round((r / 2 / scale) * 10) / 10), cx - r / 2 + 8, cy - 18, 16);
  g.restore();
  box(g, cx - 31, 76, 62, 31); text(g, pad(hdg, 3), cx, 92, 23, C.white, 'center', 700);
}

/** The published route and its fixes, seen from the aircraft. The next fix is magenta. @param {CanvasRenderingContext2D} g @param {any} s @param {Nav} nav */
function route(g, s, nav, cx, cy, scale) {
  const h = s.hdg * RAD, sin = Math.sin(h), cos = Math.cos(h), k = scale / 1852;
  const at = (/** @type {{ x: number, y: number }} */ p) => { const dx = p.x - s.x, dy = p.y - s.y; return [cx + (dx * cos - dy * sin) * k, cy - (dx * sin + dy * cos) * k]; };
  const pts = []; nav.line.forEach((p, i) => { if (i % 4 === 0 || i === nav.line.length - 1) pts.push(...at(p)); });
  line(g, pts, C.magenta, 3);
  nav.dep.legs.forEach((l, i) => {
    if (!l.fix) return;
    const [x, y] = at(/** @type {{ x: number, y: number }} */ (l)), c = nav.guide?.leg === i ? C.magenta : C.white;
    trace(g, [x, y - 10, x + 3, y - 3, x + 10, y, x + 3, y + 3, x, y + 10, x - 3, y + 3, x - 10, y, x - 3, y - 3]); g.closePath(); g.fillStyle = C.black; g.fill(); g.strokeStyle = c; g.lineWidth = 2; g.stroke(); text(g, l.fix, x + 14, y - 8, 17, c);
  });
}

/** Round gauge with its number in a box: value 0…1 on a 210° arc. */
function gauge(g, x, y, r, v, limit, label) {
  const a = 210 * RAD * clamp(v, 0, 1), end = 210 * RAD;
  g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, 0, a); g.closePath(); g.fillStyle = '#5b636b'; g.fill();
  g.beginPath(); g.arc(x, y, r, 0, end); g.strokeStyle = C.white; g.lineWidth = 3; g.stroke();
  line(g, [x, y, x + r * Math.cos(a), y + r * Math.sin(a)], C.white, 4);
  const l = 210 * RAD * limit; line(g, [x + (r - 5) * Math.cos(l), y + (r - 5) * Math.sin(l), x + (r + 11) * Math.cos(l), y + (r + 11) * Math.sin(l)], C.red, 4);
  box(g, x + 2, y - r + 2, 88, 36); text(g, label, x + 85, y - r + 21, 27, C.white, 'right', 700);
}
/** Engines on the left; flaps, gear, trim and messages on the right. */
export function drawEngines(g, s) {
  blank(g, W, H);
  const n1 = s.n1, egt = 420 + 4.1 * n1, n2 = 58 + 0.4 * n1, ff = 0.32 + 0.000245 * n1 * n1;
  text(g, 'TAT +15c', 16, 22, 18, C.green); text(g, s.lever > 0.95 ? 'TO' : s.phase === 'reject' ? '' : 'CLB', 214, 22, 22, C.green, 'center', 700);
  for (const [i, x] of [110, 310].entries()) {
    gauge(g, x, 108, 60, n1 / 112, 0.94, (n1 + i * 0.1).toFixed(1)); gauge(g, x, 242, 52, egt / 1080, 0.97, String(Math.round(egt + i * 3)));
    const ref = 210 * RAD * (100 / 112); line(g, [x + 60 * Math.cos(ref), 108 + 60 * Math.sin(ref), x + 74 * Math.cos(ref), 108 + 74 * Math.sin(ref)], C.green, 4);
    if (s.rev > 0.05) text(g, 'REV', x + 46, 38, 21, s.rev > 0.95 ? C.green : C.amber, 'center', 700);
    text(g, (n2 + i * 0.1).toFixed(1), x + 36, 336, 24, C.white, 'right', 700); text(g, ff.toFixed(2), x + 36, 372, 24, C.white, 'right', 700); text(g, i ? '40' : '41', x + 36, 412, 22, C.white, 'right'); text(g, i ? '86' : '87', x + 36, 446, 22, C.white, 'right');
  }
  for (const [str, y] of /** @type {[string, number][]} */ ([['N1', 122], ['EGT', 256], ['N2', 336], ['FF', 372], ['OIL P', 412], ['OIL T', 446]])) text(g, str, 214, y, 18, C.cyan, 'center');
  line(g, [430, 10, 430, 470], '#2c343b', 2);
  // Flaps: the nine positions on a dial, the lever's in magenta and the surface's needle.
  const fx = 600, fy = 128, fr = 82, at = (/** @type {number} */ i) => (-180 + i * 30) * RAD; text(g, 'FLAPS', fx, fy + 30, 20, C.cyan, 'center');
  FLAPS.forEach((f, i) => { const a = at(i); line(g, [fx + fr * Math.cos(a), fy + fr * Math.sin(a), fx + (fr - 12) * Math.cos(a), fy + (fr - 12) * Math.sin(a)], C.white, 3); text(g, f, fx + (fr + 20) * Math.cos(a), fy + (fr + 20) * Math.sin(a), 17, i === s.flapSel ? C.magenta : C.white, 'center', i === s.flapSel ? 700 : 400); });
  const moving = Math.abs(s.flaps - s.flapSel) > 0.01, a = at(s.flaps); line(g, [fx, fy, fx + (fr - 16) * Math.cos(a), fy + (fr - 16) * Math.sin(a)], moving ? C.magenta : C.green, 6);
  text(g, 'LE FLAPS', fx, fy + 66, 17, s.flaps > 0.05 ? (moving ? C.amber : C.green) : '#5b636b', 'center'); text(g, s.flaps > 0.05 ? (moving ? 'TRANSIT' : 'EXT') : 'UP', fx, fy + 88, 17, s.flaps > 0.05 ? (moving ? C.amber : C.green) : '#5b636b', 'center');
  const row = (/** @type {string} */ name, /** @type {string} */ v, /** @type {number} */ y, color = C.green) => { text(g, name, 450, y, 19, C.cyan); text(g, v, 752, y, 21, color, 'right', 700); };
  row('GEAR', s.gear > 0.99 ? 'DOWN' : s.gear < 0.01 ? 'UP' : 'TRANSIT', 262, s.gear > 0.01 && s.gear < 0.99 ? C.amber : C.green);
  row('TRIM', `${Math.round(s.trim)} KT`, 296); row('AUTOBRAKE', s.autobrakeOn ? 'BRAKING' : s.autobrake, 330, s.autobrake === 'OFF' ? '#8d959c' : C.green); row('SPEEDBRAKE', s.spoilers > 0.05 ? 'UP' : 'DOWN', 364, s.spoilers > 0.05 ? C.amber : C.green);
  if (s.warn.flapOverspeed) text(g, `FLAPS LIMIT ${VFE[FLAPS[Math.min(FLAPS.length - 1, Math.ceil(s.flaps - 0.01))]]}`, 599, 408, 21, C.red, 'center', 700);
  text(g, 'FUEL QTY 7.20', 599, 446, 19, C.white, 'center');
}

/** Windows of the mode panel (upper half) and, below, the gear lights and the autobrake lamp. */
export function drawModePanel(g, s, runway, nav = /** @type {Nav|null} */ (null)) {
  blank(g, PANEL_W, PANEL_H); const col = '#f2f4ee', course = pad(mag(runway.hdg, runway), 3), heading = nav?.guide ? pad(mag(nav.guide.targetTrack, runway), 3) : course; director(s, want, nav?.guide);
  for (const [label, v, x] of /** @type {[string, string, number][]} */ ([['COURSE', course, 48], ['IAS/MACH', String(want.ias), 150], ['HEADING', heading, 254], ['ALTITUDE', String(nav?.dep.topFt ?? 3000), 360], ['VERT SPD', '', 462]])) { text(g, label, x, 11, 13, col, 'center'); text(g, v, x, 41, 34, col, 'center', 700); }
  const down = s.gear > 0.99, up = s.gear < 0.01, wrong = !down && !up;
  for (const [name, x, y] of /** @type {[string, number, number][]} */ ([['NOSE', 96, 80], ['LEFT', 50, 111], ['RIGHT', 142, 111]])) { g.fillStyle = down ? '#0d7a35' : wrong ? '#a81d12' : '#15191c'; g.fillRect(x - 38, y - 13, 76, 26); text(g, name, x, y + 1, 18, up ? '#50585e' : C.white, 'center', 700); }
  const armed = s.autobrake === 'RTO'; g.fillStyle = '#15191c'; g.fillRect(200, 68, 190, 56); text(g, 'RTO', 250, 97, 28, armed ? C.green : '#50585e', 'center', 700); text(g, s.autobrakeOn ? 'ON' : armed ? 'ARM' : 'OFF', 340, 97, 24, s.autobrakeOn ? C.amber : armed ? C.green : '#50585e', 'center', 700);
}

/** Sheet that is painted once: the takeoff page of the computers, and the strip of the standby compass (450°, its middle is south). */
export const STILL_W = 512, STILL_H = 256, CDU_CROP = [0, 0, 300 / STILL_W, 212 / STILL_H];
export const COMPASS_STRIP = { u: 0.5, v: 236 / STILL_H, perDeg: 1.1 / STILL_W, band: 29 / STILL_H };
export function drawStill(/** @type {CanvasRenderingContext2D} */ g) {
  blank(g, STILL_W, STILL_H); text(g, 'TAKEOFF REF', 138, 18, 21, C.white, 'center'); text(g, '1/2', 294, 18, 16, C.white, 'right');
  [['FLAPS', `${FLAPS[FLAPS_TAKEOFF]}°`, 'V1', `${V.v1}KT`], ['THRUST', 'TO', 'VR', `${V.vr}KT`], ['RUNWAY', 'DRY', 'V2', `${V.v2}KT`]].forEach(([a, b, c, d], i) => {
    const y = 46 + i * 45; text(g, a, 8, y, 14, C.cyan); text(g, b, 8, y + 20, 21, C.green); text(g, c, 292, y, 14, C.cyan, 'right'); text(g, d, 292, y + 20, 21, C.green, 'right');
  });
  line(g, [8, 180, 292, 180], C.white, 1); text(g, '<INDEX', 8, 198, 19); text(g, 'POS INIT>', 292, 198, 19, C.white, 'right');
  for (let d = -45; d <= 405; d += 5) { const x = STILL_W / 2 - (d - 180) * 1.1; line(g, [x, 249, x, d % 10 ? 245 : 242], C.white, d % 10 ? 0.8 : 1.2); if (d % 30 === 0) { const n = (d + 360) % 360; text(g, ({ 0: 'N', 90: 'E', 180: 'S', 270: 'W' })[n] ?? String(n / 10), x, 232, 15, C.white, 'center', 700); } }
}
