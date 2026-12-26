// Which controlled airspace holds a point (pure). Floors and ceilings are feet above the sea; both edges belong to the zone.
import { ZONES } from '../data/airspace.js';
import { FT } from './geo.js';
/** @typedef {import('../data/airspace.js').Zone} Zone */
/** @typedef {import('./geo.js').Metres} Metres */

/** @param {number[]} line @param {number} e @param {number} n */
export function within(line, e, n) {
  let odd = false;
  for (let i = 0, j = line.length - 2; i < line.length; j = i, i += 2) if (line[i + 1] > n !== line[j + 1] > n && e < ((line[j] - line[i]) * (n - line[i + 1])) / (line[j + 1] - line[i + 1]) + line[i]) odd = !odd;
  return odd;
}
/** Zones over a place, the lowest first. @param {Metres} at */
export const zonesOver = ([e, n]) => ZONES.filter((z) => within(z.line, e, n)).sort((a, b) => a.floor - b.floor || a.top - b.top);
/** Zone that holds an aeroplane: B wins over D. @param {Metres} at @param {number} alt @returns {Zone|null} */
export function zoneAt(at, alt) { const here = zonesOver(at).filter((z) => alt >= z.floor && alt <= z.top); return here.find((z) => z.cls === 'B') ?? here[0] ?? null; }
/** @param {Metres} at @param {number} alt @returns {'B'|'D'|'none'} */
export const classAt = (at, alt) => zoneAt(at, alt)?.cls ?? 'none';

/** A straight flight in pieces: what it meets in each one. @param {Metres} a @param {Metres} b @param {number} alt @param {((e: number, n: number) => number)|null} [height] metres of the ground above the sea @param {number} [pieces] */
export function legOf(a, b, alt, height = null, pieces = 48) {
  return Array.from({ length: pieces }, (_, i) => {
    const k = (i + 0.5) / pieces, at = /** @type {Metres} */ ([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]), cls = classAt(at, alt);
    return { at, meets: height && height(at[0], at[1]) >= alt * FT ? /** @type {const} */ ('ground') : cls };
  });
}
/** Ground for a route that passes a mast: within half a mile of it, what must stay below is its tip plus 500 ft. @param {((e: number, n: number) => number)|null} height @param {{ at: Metres, ft?: number }} mast */
export const withMast = (height, mast) => (/** @type {number} */ e, /** @type {number} */ n) => Math.max(height?.(e, n) ?? 0, Math.hypot(e - mast.at[0], n - mast.at[1]) < 926 ? ((mast.ft ?? 0) + CLEAR) * FT : 0);
/** Margin over a mast, ft. */
export const CLEAR = 500;
/** What a flight meets, without repeats: none, D, B, ground. @param {ReturnType<typeof legOf>} leg */
export const meets = (leg) => [...new Set(leg.map((p) => p.meets))].filter((m) => m !== 'none');

/** The part of an outline that lies on the board (Sutherland and Hodgman), for the drawing. @param {number[]} line @param {[number, number, number, number]} box west, south, east, north */
export function clip(line, [w, s, e, n]) {
  let pts = /** @type {Metres[]} */ ([]); for (let i = 0; i < line.length; i += 2) pts.push([line[i], line[i + 1]]);
  for (const [axis, limit, sign] of [[0, w, 1], [0, e, -1], [1, s, 1], [1, n, -1]]) {
    const ok = (/** @type {Metres} */ p) => (p[axis] - limit) * sign >= 0, out = /** @type {Metres[]} */ ([]);
    pts.forEach((p, i) => {
      const q = pts[(i + pts.length - 1) % pts.length];
      if (ok(p) !== ok(q)) { const k = (limit - q[axis]) / (p[axis] - q[axis]); out.push([q[0] + (p[0] - q[0]) * k, q[1] + (p[1] - q[1]) * k]); }
      if (ok(p)) out.push(p);
    });
    pts = out;
  }
  return pts;
}
