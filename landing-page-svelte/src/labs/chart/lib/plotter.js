// Courses on the chart (pure): angles from true north, clockwise, and what a step of a lesson draws with them.
import { solveWind } from '../../e6b/lib/wind.js';
import { milesBetween, NM } from './geo.js';
/** @typedef {import('./geo.js').Metres} Metres */
/** Magnetic variation printed on this chart (the dashed magenta line), degrees east. */
export const VAR = 11;
const RAD = Math.PI / 180;
export const norm = (/** @type {number} */ d) => ((d % 360) + 360) % 360;
/** From one angle to another the short way, + = to the right. */
export const turnTo = (/** @type {number} */ from, /** @type {number} */ to) => norm(to - from + 180) - 180;
/** Three figures, and north is 360, as pilots say it. */
export const deg3 = (/** @type {number} */ d) => `${String(Math.round(norm(d)) % 360 || 360).padStart(3, '0')}°`;
/** @param {Metres} a @param {Metres} b */
export const bearing = (a, b) => norm(Math.atan2(b[0] - a[0], b[1] - a[1]) / RAD);
/** @param {Metres} a @param {number} deg @param {number} nm @returns {Metres} */
export const ahead = (a, deg, nm) => [a[0] + Math.sin(deg * RAD) * nm * NM, a[1] + Math.cos(deg * RAD) * nm * NM];
/** Where a place lies along a route: NM flown when it is abeam, and NM to the side, + = to the right. @param {Metres} p @param {Metres} a @param {Metres} b */
export function beside(p, a, b) { const d = milesBetween(a, p), k = turnTo(bearing(a, b), bearing(a, p)) * RAD; return { along: d * Math.cos(k), side: d * Math.sin(k) }; }
export const magnetic = (/** @type {number} */ tc) => norm(tc - VAR);

/** One line of a navigation log. @param {{ from: Metres, to: Metres, tas: number, wdir: number, wspd: number, gph: number }} o */
export function navlog({ from, to, tas, wdir, wspd, gph }) {
  const tc = bearing(from, to), nm = milesBetween(from, to), w = solveWind({ tc, tas, wdir, wspd }) ?? { wca: 0, th: tc, gs: tas }, min = (nm / w.gs) * 60;
  return { tc, wca: w.wca, th: w.th, mh: magnetic(w.th), nm, gs: w.gs, min, gal: (min / 60) * gph };
}
/** Where a heading really takes an aeroplane in some minutes: without wind, and with it. @param {Metres} a @param {number} heading @param {{ dir: number, kt: number, tas: number, min: number }} w */
export function drift(a, heading, w) { const still = ahead(a, heading, (w.tas * w.min) / 60); return { still, end: ahead(still, w.dir + 180, (w.kt * w.min) / 60) }; }

/** @typedef {'route'|'aim'|'heading'|'wind'|'track'|'sight'|'beam'} Kind */
/** Lines and arrows that a step draws. @param {import('../content/lessons.js').Show} show @param {number} dial @param {number} [clock] minutes @returns {{ a: Metres, b: Metres, kind: Kind }[]} */
export function arrowsOf(show, dial, clock = 0) {
  const out = /** @type {{ a: Metres, b: Metres, kind: Kind }[]} */ ([]), { route, rose, wind, reach, trip, lines = [] } = show;
  if (trip) out.push({ a: trip.leg[0], b: trip.leg[1], kind: 'route' }); if (route) out.push({ a: route[0], b: route[1], kind: 'route' });
  if (rose && wind) { const { still, end } = drift(rose, dial, wind); out.push({ a: rose, b: still, kind: 'heading' }, { a: still, b: end, kind: 'wind' }, { a: rose, b: end, kind: 'track' }); } else if (rose && reach) out.push({ a: rose, b: ahead(rose, dial, reach), kind: 'aim' });
  // From wing to wing over the ground: what it touches is abeam.
  if (trip) { const { at, hdg } = /** @type {{ at: Metres, hdg: number }} */ (planeOf(show, dial, clock)); out.push({ a: ahead(at, hdg - 90, 2.2), b: ahead(at, hdg + 90, 2.2), kind: 'beam' }); }
  return [...out, ...lines];
}
/** The aeroplane: above a place, at the start of a leg, on its way, or drifting (`low`: drawn on the chart). @param {import('../content/lessons.js').Show} show @param {number} dial @param {number} clock minutes @returns {{ at: Metres, hdg: number, low?: true }|null} */
export function planeOf(show, dial, clock) {
  const { plane, leg, trip, rose, wind, hdg = 36 } = show;
  if (trip) { const [a, b] = trip.leg, k = Math.min(1, ((clock / 60) * trip.gs) / milesBetween(a, b)); return { at: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], hdg: bearing(a, b) }; }
  if (rose && wind) { const { end } = drift(rose, dial, wind); return { at: [(rose[0] + end[0]) / 2, (rose[1] + end[1]) / 2], hdg: dial, low: true }; }
  if (leg) return { at: leg[0], hdg: bearing(...leg) };
  return plane ? { at: plane, hdg } : null;
}
/** Radius of the compass rose, m. */
export const ROSE = 6500;
/** The rose never gets smaller than this on the screen, px of radius; when small it has only four figures. */
export const ROSE_PX = 54, FEW_PX = 115;
/** Lines without a tip. */
export const PLAIN = ['sight', 'beam'];
