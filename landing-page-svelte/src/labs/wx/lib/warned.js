// The area of the SIGMET of the lesson and the two routes. Pure. Positions are [latitude, longitude].
import { STATIONS } from './metar.js';
const mix = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;
/** Area of the SIGMET at an hour: it moves west 10 kt. */
export const AREA = [[10.72, -84.05], [10.62, -83.35], [10.02, -83.05], [9.7, -83.45], [9.78, -83.95], [10.2, -84.28]];
export const warned = {
  speed: 10,
  area: (/** @type {number} */ h) => AREA.map(([a, b]) => [a, b - (warned.speed * h) / 60 / Math.cos((10 * Math.PI) / 180)]),
  route: (/** @type {string} */ way) => { const p = STATIONS.MRLM, q = STATIONS.MRLB; return way === 'south' ? [[p.lat, p.lon], [9.35, -83.62], [9.44, -84.13], [9.7, -84.95], [q.lat, q.lon]] : [[p.lat, p.lon], [q.lat, q.lon]]; },
  /** Does the route enter the area at that hour? @param {any} s */
  crosses(s) { const a = warned.area(s.after), r = warned.route(s.way), inside = (/** @type {number} */ x, /** @type {number} */ y) => { let k = false; for (let i = 0, j = a.length - 1; i < a.length; j = i++) if (a[i][0] > x !== a[j][0] > x && y < ((a[j][1] - a[i][1]) * (x - a[i][0])) / (a[j][0] - a[i][0]) + a[i][1]) k = !k; return k; }; for (let i = 0; i < r.length - 1; i++) for (let k = 0; k <= 60; k++) if (inside(mix(r[i][0], r[i + 1][0], k / 60), mix(r[i][1], r[i + 1][1], k / 60))) return true; return false; },
};
