// What the pilot sees through the windshield, projected to its SVG box. Pure JS.
// World: x east, y north, z up, metres, z = 0 on the ground. Camera axes: right, up, forward.
import { EYE_HEIGHT_M, FT, GEAR_M } from './aircraft.js';
import { WINDSHIELD } from './layout.js';
import { sockVector, WINDSOCK } from '../../shared/world/windsock.js';
import { AIRPORT, papi, RUNWAY } from './world.js';

const RAD = Math.PI / 180, NEAR = 1, NEAR_LINE = 10;
/** @typedef {{ x: number, y: number, z: number, pitch: number, bank: number, hdg: number }} Eye */
/** @typedef {[number, number]} P2 */
/** @typedef {[number, number, number]} P3 */

/** @returns {Eye} */
export function eyeOf(s) { return { x: s.x, y: s.y, z: (AIRPORT.ground ? Math.max(10, s.alt - AIRPORT.elevFt) : s.agl) * FT + GEAR_M + EYE_HEIGHT_M, pitch: s.pitch, bank: s.bank, hdg: s.hdg }; }

/** Camera axes in the world: [right, up, forward]. @param {Eye} e @returns {[P3, P3, P3]} */
function axes(e) {
  const h = e.hdg * RAD, t = e.pitch * RAD, b = e.bank * RAD, sh = Math.sin(h), ch = Math.cos(h), st = Math.sin(t), ct = Math.cos(t), sb = Math.sin(b), cb = Math.cos(b);
  const up = /** @type {P3} */ ([-sh * st, -ch * st, ct]), right = /** @type {P3} */ ([ch, -sh, 0]);
  return [[right[0] * cb - up[0] * sb, right[1] * cb - up[1] * sb, -up[2] * sb], [up[0] * cb + right[0] * sb, up[1] * cb + right[1] * sb, up[2] * cb], [sh * ct, ch * ct, st]];
}
const focal = (box) => box.w / 2 / Math.tan((box.fovDeg / 2) * RAD);

/** One camera for all the points of a picture. */
function camera(/** @type {Eye} */ e, box) {
  const [r, u, f] = axes(e), k = focal(box), cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  /** World point → camera space. @param {P3} p @returns {P3} */
  const see = ([x, y, z]) => { const a = x - e.x, b = y - e.y, c = z - e.z; return [a * r[0] + b * r[1] + c * r[2], a * u[0] + b * u[1] + c * u[2], a * f[0] + b * f[1] + c * f[2]]; };
  /** @param {P3} p @returns {P2} */
  const flat = ([x, y, z]) => [cx + (k * x) / z, cy - (k * y) / z];
  const cut = (/** @type {P3} */ a, /** @type {P3} */ b, near = NEAR) => { const t = (near - a[2]) / (b[2] - a[2]); return /** @type {P3} */ ([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near]); };
  return {
    r, u, f, k, cx, cy, see, flat,
    /** Polygon on the ground, cut where it passes behind the eye. @param {P3[]} pts @returns {P2[]|null} */
    polygon(pts) {
      const c = pts.map(see), out = /** @type {P2[]} */ ([]);
      for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length]; if (a[2] >= NEAR) out.push(flat(a)); if (a[2] >= NEAR !== b[2] >= NEAR) out.push(flat(cut(a, b))); }
      return out.length > 2 ? out : null;
    },
    /** @returns {[number, number, number, number]|null} */
    line(p, q) { let a = see(p), b = see(q); const m = NEAR_LINE; if (a[2] < m && b[2] < m) return null; if (a[2] < m) a = cut(b, a, m); else if (b[2] < m) b = cut(a, b, m); return [...flat(a), ...flat(b)]; },
  };
}

/** World point → pixels of the windshield, or null when it is behind the eye. @param {P3} p @param {Eye} eye @returns {P2|null} */
export function project(p, eye, box = WINDSHIELD) { const c = camera(eye, box), q = c.see(p); return q[2] < NEAR ? null : c.flat(q); }

/** Rectangle on the runway: along from a to b, across from c to d (right of the centre line = south = −y). @returns {P3[]} */
const rect = (a, b, c, d) => [[a, -c, 0], [b, -c, 0], [b, -d, 0], [a, -d, 0]];
const paintOf = () => [
  ...[-1, 1].flatMap((side) => [0, 1, 2, 3].map((i) => rect(6, 36, side * (1.6 + i * 3.2), side * (3.6 + i * 3.2)))), // threshold bars
  ...[-1, 1].map((side) => rect(RUNWAY.aimM, RUNWAY.aimM + 40, side * 4.5, side * 9.5)), // aiming point
];
/** Height of the hills on the horizon, in degrees, by azimuth. */
const hill = (/** @type {number} */ az) => { const a = az * RAD; return Math.max(0.15, 0.9 + 0.55 * Math.sin(3 * a + 1) + 0.4 * Math.sin(7 * a + 2.2) + 0.25 * Math.sin(17 * a)); };

/** The same over real ground: the highest line of sight in that direction. @param {Eye} e @param {number} az @param {(x: number, y: number) => number} ground */
function skyline(e, az, ground) {
  const s = Math.sin(az * RAD), c = Math.cos(az * RAD); let top = 0.15;
  for (const d of [1500, 3000, 5000, 8000, 12000, 17000, 24000, 33000]) top = Math.max(top, Math.atan((ground(e.x + s * d, e.y + c * d) - e.z) / d) / RAD);
  return top;
}

/**
 * Everything the windshield draws, in its pixels.
 * @returns {{ horizon: [number, number, number, number], ground: P2[], hills: P2[], runway: P2[]|null, dashes: P2[][], paint: P2[][],
 *   grid: [number, number, number, number][], lights: { x: number, y: number, white: number, gap: number }|null,
 *   sock: { foot: P2, top: P2, tip: P2, width: number }|null }}
 *   lights: glidepath aid left of the aiming point; white = 0 (low) … 2 (on the path) … 4 (high), gap = pixels between lights
 */
export function sceneFor(s, box = WINDSHIELD) {
  const e = eyeOf(s), c = camera(e, box), W = RUNWAY.widthM / 2, L = RUNWAY.lengthM, ground_ = AIRPORT.ground;
  // The horizon is where the vertical has no component: a line in camera space, so it never breaks at steep angles.
  const a = c.r[2], b = c.u[2], d = c.f[2], n2 = Math.max(1e-6, a * a + b * b), n = Math.sqrt(n2);
  const mx = c.cx - (c.k * d * a) / n2, my = c.cy + (c.k * d * b) / n2, ex = (b / n) * 1500, ey = (a / n) * 1500, dx = (-a / n) * 3000, dy = (b / n) * 3000;
  const horizon = /** @type {[number, number, number, number]} */ ([mx - ex, my - ey, mx + ex, my + ey]);
  const ground = /** @type {P2[]} */ ([[mx - ex, my - ey], [mx + ex, my + ey], [mx + ex + dx, my + ey + dy], [mx - ex + dx, my - ey + dy]]);

  const hills = /** @type {P2[]} */ ([]), from = Math.floor((e.hdg - 56) / 4) * 4;
  for (let az = from; az <= from + 116; az += 4) {
    const h = az * RAD, v = Math.tan((ground_ ? skyline(e, az, ground_) : hill(((az % 360) + 360) % 360)) * RAD), p = c.see([e.x + Math.sin(h) * 1e4, e.y + Math.cos(h) * 1e4, e.z + v * 1e4]);
    if (p[2] > 500) hills.push(c.flat(p));
  }
  if (hills.length) hills.push([horizon[2], horizon[3]], [horizon[0], horizon[1]]);

  const runway = c.polygon([[0, W, 0], [L, W, 0], [L, -W, 0], [0, -W, 0]]);
  const dashes = /** @type {P2[][]} */ ([]), paint = /** @type {P2[][]} */ ([]);
  // Paint only where it can be seen: from 3 km, the stripes are thinner than a pixel.
  if (runway && e.x > -3000 && e.x < L && Math.abs(e.y) < 2000) {
    for (let at = 60; at < L - 60; at += 50) if (at > e.x - 40 && at < e.x + 900 + Math.max(0, -e.x)) { const q = c.polygon(rect(at, at + 30, -0.45, 0.45)); if (q) dashes.push(q); }
    if (e.x < RUNWAY.aimM + 40) for (const r of paintOf()) { const q = c.polygon(r); if (q) paint.push(q); }
  }

  const grid = /** @type {[number, number, number, number][]} */ ([]), gx = Math.round(e.x / 500) * 500, gy = Math.round(e.y / 500) * 500;
  for (let i = -5; i <= 6; i++) {
    const p = c.line([gx + i * 500, gy - 3000, 0], [gx + i * 500, gy + 3000, 0]), q = c.line([gx - 3000, gy + i * 500, 0], [gx + 3000, gy + i * 500, 0]);
    if (p) grid.push(p); if (q) grid.push(q);
  }

  let lights = null;
  if (RUNWAY.papi !== false && e.x < RUNWAY.aimM - 20 && e.x > -9000) {
    const at = c.see([RUNWAY.aimM, W + 28, 0.5]);
    if (at[2] > 20) { const [x, y] = c.flat(at); lights = { x, y, white: papi(s), gap: Math.max(6, (c.k * 9) / at[2]) }; }
  }
  // Windsock on the right of the runway.
  let sock = null;
  const at = /** @type {P3} */ ([WINDSOCK.along, -WINDSOCK.cross, 0]), top = /** @type {P3} */ ([at[0], at[1], WINDSOCK.pole]), p0 = c.see(at), p1 = c.see(top);
  if (p0[2] > 5 && p1[2] > 5 && p1[2] < 4000) {
    const v = sockVector(s.wind), p2 = c.see([top[0] + v[0] * WINDSOCK.length, top[1] + v[1] * WINDSOCK.length, top[2] + v[2] * WINDSOCK.length]);
    if (p2[2] > 5) sock = { foot: c.flat(p0), top: c.flat(p1), tip: c.flat(p2), width: Math.max(1.5, (c.k * 1.6) / p1[2]) };
  }
  return { horizon, ground, hills, runway, dashes, paint, grid, lights, sock };
}
