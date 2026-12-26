// The area of the SIGMET of the lesson and the two routes. Pure. Positions are [latitude, longitude].
import { STATIONS } from './metar.js';
const mix = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;
/** Area of the SIGMET at an hour: it moves west 10 kt. */
export const AREA = [[10.75, -84.1], [10.68, -83.62], [10.22, -83.42], [9.95, -83.62], [9.93, -84.0], [10.25, -84.32]];
export const warned = {
  speed: 10,
  area: (/** @type {number} */ h) => AREA.map(([a, b]) => [a, b - (warned.speed * h) / 60 / Math.cos((10 * Math.PI) / 180)]),
  route: (/** @type {string} */ way) => { const p = STATIONS.MRLM, q = STATIONS.MRLB; return way === 'south' ? [[p.lat, p.lon], [9.5, -83.2], [9.3, -83.72], [9.4, -84.2], [9.62, -84.85], [q.lat, q.lon]] : [[p.lat, p.lon], [q.lat, q.lon]]; },
  /** Shortest distance from the route to the area, in nautical miles; 0 if it goes in. @param {any} s */
  distance(s) {
    if (warned.crosses(s)) return 0; const k = Math.cos((10 * Math.PI) / 180) * 60, flat = (/** @type {number[]} */ p) => [p[1] * k, p[0] * 60], a = warned.area(s.after).map(flat), r = warned.route(s.way).map(flat); let best = Infinity;
    const near = (/** @type {number[]} */ p, /** @type {number[]} */ q, /** @type {number[]} */ v) => { const x = v[0] - q[0], y = v[1] - q[1], t = Math.max(0, Math.min(1, ((p[0] - q[0]) * x + (p[1] - q[1]) * y) / (x * x + y * y))); return Math.hypot(p[0] - q[0] - t * x, p[1] - q[1] - t * y); };
    for (let i = 0; i < r.length - 1; i++) for (let j = 0; j < a.length; j++) { const b = a[(j + 1) % a.length]; best = Math.min(best, near(a[j], r[i], r[i + 1]), near(r[i], a[j], b), near(r[i + 1], a[j], b)); }
    return best;
  },
  /** Does the route enter the area at that hour? @param {any} s */
  crosses(s) { const a = warned.area(s.after), r = warned.route(s.way), inside = (/** @type {number} */ x, /** @type {number} */ y) => { let k = false; for (let i = 0, j = a.length - 1; i < a.length; j = i++) if (a[i][0] > x !== a[j][0] > x && y < ((a[j][1] - a[i][1]) * (x - a[i][0])) / (a[j][0] - a[i][0]) + a[i][1]) k = !k; return k; }; for (let i = 0; i < r.length - 1; i++) for (let k = 0; k <= 60; k++) if (inside(mix(r[i][0], r[i + 1][0], k / 60), mix(r[i][1], r[i + 1][1], k / 60))) return true; return false; },
};
