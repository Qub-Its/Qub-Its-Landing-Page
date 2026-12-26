// What can be found on this edition of the chart, read from the printed chart: compare again when it is renewed. Airports:
// position and elevation from the FAA CIFP. `at`: metres east and north of San Diego International. ft: feet above the sea.
import { toMetres } from '../lib/geo.js';
/** @typedef {import('../lib/geo.js').Metres} Metres */
/** @typedef {{ es: string, en: string }} Text */
/** tower, atis: MHz. runway: the longest, in hundreds of feet, as printed. @typedef {{ id: string, code: string, name: string, at: Metres, elev: number, runway: number, tower: string, atis: string, military?: true, box: [Metres, Metres] }} Airport */

/** Runways and label of each airport, km from it: west, south, east, north. */
const BOX = /** @type {Record<string, number[]>} */ ({ RNM: [-6.9, -1.9, 1.3, 1.2], SEE: [-1.3, -1.8, 6.2, 1.7], MYF: [-1, -3.2, 8.2, 1], SAN: [-8.8, -0.9, 1.8, 1.9], SDM: [-1.7, -0.7, 4.5, 4.8] });
const box = (/** @type {string} */ code, /** @type {Metres} */ [e, n]) => { const [w, s, x, y] = (BOX[code] ?? [-6, -3, 6, 3]).map((k) => k * 1000); return /** @type {[Metres, Metres]} */ ([[e + w, n + s], [e + x, n + y]]); };
const airport = (/** @type {string} */ code, /** @type {string} */ name, /** @type {number} */ lat, /** @type {number} */ lon, /** @type {number} */ elev, /** @type {number} */ runway, /** @type {string} */ tower, /** @type {string} */ atis, military = false) =>
  /** @type {Airport} */ ({ id: `K${code}`, code, name, at: toMetres({ lat, lon }), box: box(code, toMetres({ lat, lon })), elev, runway, tower, atis, ...(military ? { military: true } : {}) });
/** @type {Airport[]} */
export const AIRPORTS = [
  airport('RNM', 'Ramona', 33.0393611, -116.9152583, 1395, 50, '119.875', '132.025'),
  airport('SEE', 'Gillespie Field', 32.8262222, -116.9724444, 388, 53, '120.7', '125.45'),
  airport('MYF', 'Montgomery-Gibbs', 32.8157389, -117.1395667, 427, 46, '119.2', '126.9'),
  airport('SAN', 'San Diego Intl', 32.7335639, -117.1896639, 17, 94, '118.3', '134.8'),
  airport('SDM', 'Brown Field', 32.5722778, -116.9801667, 526, 80, '128.25', '132.35'),
  airport('NKX', 'Miramar', 32.8685278, -117.1432083, 477, 120, '135.2', '133.475', true),
  airport('NZY', 'North Island', 32.6982, -117.2131, 26, 80, '135.1', '317.8', true),
];
export const AIRPORT = Object.fromEntries(AIRPORTS.map((a) => [a.code, a]));

/** kind: what the card says about it. @typedef {{ id: string, kind: 'peak'|'lake'|'obstacle'|'mef'|'shelf'|'vor', at: Metres, name?: string, ft?: number, agl?: number, top?: number, floor?: number }} Place */
/** @type {Place[]} */
export const PLACES = [
  { id: 'elcajon', kind: 'peak', name: 'El Cajon Mountain', at: [34700, 19900], ft: 3675 }, { id: 'lyons', kind: 'peak', name: 'Lyons Peak', at: [39650, -3500], ft: 3760 },
  { id: 'woodson', kind: 'peak', name: 'Mount Woodson', at: [20500, 30500], ft: 2894 }, { id: 'iron', kind: 'peak', name: 'Iron Mountain', at: [22100, 26200], ft: 2696 }, { id: 'cowles', kind: 'peak', name: 'Cowles Mountain', at: [14800, 8800], ft: 1591 },
  { id: 'vicente', kind: 'lake', name: 'San Vicente Reservoir', at: [25200, 20900], ft: 650 }, { id: 'jennings', kind: 'lake', name: 'Lake Jennings', at: [28400, 13400] }, { id: 'sweetwater', kind: 'lake', name: 'Sweetwater Reservoir', at: [18800, -4100], ft: 241 },
  { id: 'miguel', kind: 'obstacle', name: 'San Miguel Mountain', at: [23700, -4100], ft: 2709, agl: 214 }, { id: 'tower673', kind: 'obstacle', at: [3700, 2200], ft: 673, agl: 367 }, { id: 'tower721', kind: 'obstacle', at: [24300, 18300], ft: 721, agl: 276 }, { id: 'tower654', kind: 'obstacle', at: [15300, 12400], ft: 654, agl: 322 },
  { id: 'mef40', kind: 'mef', at: [33900, 22500], ft: 4000 }, { id: 'mef41', kind: 'mef', at: [27100, -6500], ft: 4100 }, { id: 'mef19', kind: 'mef', at: [3500, 20500], ft: 1900 },
  { id: 'shelf48', kind: 'shelf', at: [18700, 6700], top: 10000, floor: 4800 }, { id: 'shelf38', kind: 'shelf', at: [24700, 24600], top: 10000, floor: 3800 }, { id: 'shelfSfc', kind: 'shelf', at: [10400, 16900], top: 10000, floor: 0 },
  { id: 'mzb', kind: 'vor', name: 'Mission Bay', at: [-3400, 5400] },
];
export const PLACE = Object.fromEntries(PLACES.map((p) => [p.id, p]));
/** What lies under a tap. @param {Metres} at @param {number} reach metres @returns {(Airport & { kind: 'airport' })|Place|null} */
export function nearest(at, reach) {
  let best = null, least = reach;
  for (const p of [...AIRPORTS.map((a) => ({ ...a, kind: /** @type {const} */ ('airport') })), ...PLACES]) { const d = Math.hypot(p.at[0] - at[0], p.at[1] - at[1]); if (d < least) { least = d; best = p; } }
  return best;
}
/** Maximum elevation figure as the chart prints it: thousands large, hundreds small. */
export const printMef = (/** @type {number} */ ft) => `${Math.floor(ft / 1000)}${'⁰¹²³⁴⁵⁶⁷⁸⁹'[Math.round((ft % 1000) / 100)]}`;
/** 100/48, 32/SFC. */
export const printShelf = (/** @type {{ top?: number, floor?: number }} */ s) => `${(s.top ?? 0) / 100}/${s.floor ? s.floor / 100 : 'SFC'}`;
