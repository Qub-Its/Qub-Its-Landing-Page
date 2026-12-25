// Where things are on the chart (pure). The board is flat: metres east and north of San Diego International, the frame of
// the real airports (shared/world/airports.js), so the chart, the terrain and the airspace lie on each other.
import { AIRPORT_DATA } from '../../shared/world/airports.data.js';

const RAD = Math.PI / 180, R = 6371008.8, { ref } = AIRPORT_DATA.KSAN, COS = Math.cos(ref.lat * RAD);
export const NM = 1852, FT = 0.3048;
/** Edition of the chart, first and last day. */
export const EDITION = { from: '2026-12-24', to: '2027-02-18' };
/** Edges of the board, m. The pieces of the picture are COLS × ROWS, from the north-west corner. */
export const COLS = 4, ROWS = 4, WEST = -41000, EAST = 41000, NORTH = 41000, TILE_W = 20500, TILE_H = (864 / 1024) * TILE_W, SOUTH = NORTH - ROWS * TILE_H;
/** East and north. @typedef {[number, number]} Metres */

/** @param {{ lat: number, lon: number }} p @returns {Metres} */
export const toMetres = (p) => [R * (p.lon - ref.lon) * RAD * COS, R * (p.lat - ref.lat) * RAD];
/** @param {Metres} m */
export const toLatLon = ([e, n]) => ({ lat: ref.lat + n / (R * RAD), lon: ref.lon + e / (R * RAD * COS) });
/** @param {Metres} a @param {Metres} b nautical miles */
export const milesBetween = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) / NM;
/** Degrees and whole minutes, as on a chart: 33° 02′ N, 116° 55′ W. @param {{ lat: number, lon: number }} p */
export function formatLatLon({ lat, lon }) {
  const part = (/** @type {number} */ v, /** @type {string} */ side) => { const t = Math.round(Math.abs(v) * 60); return `${Math.floor(t / 60)}° ${String(t % 60).padStart(2, '0')}′ ${side}`; };
  return `${part(lat, lat < 0 ? 'S' : 'N')}, ${part(lon, lon < 0 ? 'W' : 'E')}`;
}
export const inside = (/** @type {Metres} */ [e, n]) => e >= WEST && e <= EAST && n >= SOUTH && n <= NORTH;
