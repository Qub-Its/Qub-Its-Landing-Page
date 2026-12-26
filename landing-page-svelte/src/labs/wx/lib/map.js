// Limits of the relief maps. They must match scripts/build-weather-maps.py, which draws them (Web Mercator).
export const MAPS = { cr: { w: 1280, h: 1136, lon: [-86.3, -82.3], lat: [7.9, 11.4] }, region: { w: 1100, h: 765, lon: [-104, -58], lat: [3, 33] } };
const merc = (/** @type {number} */ lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
/** Position on the map, 0..1 on each axis. @param {keyof typeof MAPS} id @param {number} lat @param {number} lon */
export function place(id, lat, lon) { const m = MAPS[id]; return [(lon - m.lon[0]) / (m.lon[1] - m.lon[0]), (merc(m.lat[1]) - merc(lat)) / (merc(m.lat[1]) - merc(m.lat[0]))]; }
/** Great-circle distance in nautical miles and true course. @param {{ lat: number, lon: number }} a @param {{ lat: number, lon: number }} b */
export function leg(a, b) { const r = Math.PI / 180, p = a.lat * r, q = b.lat * r, d = (b.lon - a.lon) * r, c = Math.acos(Math.min(1, Math.sin(p) * Math.sin(q) + Math.cos(p) * Math.cos(q) * Math.cos(d))); return { nm: (c / r) * 60, course: (Math.atan2(Math.sin(d) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(d)) / r + 360) % 360 }; }
