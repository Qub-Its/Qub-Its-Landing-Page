// Real airports of the flight labs (pure). The numbers come from the FAA (airports.data.js) and, for Costa Rica, from its AIP
// (airports-cr.data.js, which needs the notice of cr-notice.js on the page); the terrain pictures from
// scripts/build-airport-terrain.mjs. Simplified for a game: not for navigation.
import { AIRPORT_DATA as FAA_DATA, CYCLE } from './airports.data.js';
import { AIP_AMENDMENT, AIP_EFFECTIVE, CR_DATA } from './airports-cr.data.js';
import { SQ07 } from './runway.js';

export { AIP_AMENDMENT, AIP_EFFECTIVE, CYCLE };
export const AIRPORT_DATA = { ...FAA_DATA, ...CR_DATA };
/** Day on which that cycle took effect. */
export const EFFECTIVE = '2026-12-24';
const FT = 0.3048, RAD = Math.PI / 180, R = 6371008.8;
/** @typedef {import('./runway.js').Runway} Runway */
/** @typedef {{ lat: number, lon: number }} Point */

/** Metres east and north of a point: flat, within 3 m at 40 km. @param {Point} from @param {Point} to @returns {[number, number]} */
export function offset(from, to) { return [R * (to.lon - from.lon) * RAD * Math.cos(from.lat * RAD), R * (to.lat - from.lat) * RAD]; }

const other = (/** @type {string} */ id) => { const n = ((Number(id.slice(0, 2)) + 17) % 36) + 1, side = /** @type {Record<string, string>} */ ({ L: 'R', R: 'L' })[id[2]] ?? id[2] ?? ''; return String(n).padStart(2, '0') + side; };

/** A runway in the form of runway.js, from its landing threshold to its far end. @param {string} icao @param {string} id @returns {Runway & Point} */
export function realRunway(icao, id) {
  const a = AIRPORT_DATA[icao], end = a.ends[id], far = a.ends[other(id)], [x, y] = offset(end, far), landing = id === a.landing, gpDeg = landing ? a.gpDeg : 3;
  return {
    id, hdg: (Math.atan2(x, y) / RAD + 360) % 360, magVar: a.magVar, lat: end.lat, lon: end.lon, elevFt: end.elevFt, gpDeg,
    lengthM: (end.lengthFt - end.displacedFt) * FT, widthM: end.widthFt * FT, displacedM: end.displacedFt * FT, farDisplacedM: far.displacedFt * FT,
    // The aiming point is where the published glide path, at its published height over the threshold, meets the ground.
    aimM: (end.tchFt * FT) / Math.tan(gpDeg * RAD),
    ...(icao === 'MRPV' ? { papi: false, approachLights: false } : {}),
    ...(landing && a.ils ? { ils: { ...a.ils, course: end.magnetic } } : {}),
  };
}

/**
 * What the views draw around a real runway. Heights in metres above the airport.
 * terminal: with piers, for the large airports; hall: metres along and right of the centre line from the threshold, and size, of a plain one; hangars: rows of small
 * ones. taxi: distance from the centre line and side (−1 left, 1 right, 0 both). grass, clear: half width of the airfield and distance of the first houses, m.
 * wild: heights between which the town gives way to open hills. rural: 1 = steep or low ground is green.
 * @typedef {{ ref: Point, terminal: Point, towers: (Point & { n: number, top: number, spread: number })[], hill: number, hall?: { along: number, cross: number, length: number, depth: number },
 *   hangars?: { from: number, to: number, rows: number[] }, taxi?: [number, number], grass?: number, clear?: number, wild?: [number, number], rural?: number }} Site
 */
/** @typedef {{ id: string, icao: string|null, runway: Runway, name: { es: string, en: string }, text: { es: string, en: string }, others: (Runway & Point)[], site: Site|null, source?: 'faa'|'aip-cr' }} Airport */

/** terminal, towers: approximate places, for orientation only. hill: colour of the bare hills. */
const PLACES = /** @type {Record<string, { name: { es: string, en: string }, text: { es: string, en: string } } & Omit<Site, 'ref'>>} */ ({
  KSFO: {
    name: { es: 'San Francisco', en: 'San Francisco' },
    text: { es: 'Llegas sobre la bahía y la pista empieza junto al agua, con otra pista paralela a la izquierda.', en: 'You arrive over the bay and the runway starts next to the water, with a parallel runway on the left.' },
    terminal: { lat: 37.6160, lon: -122.3880 }, towers: [{ lat: 37.7915, lon: -122.3990, n: 46, top: 250, spread: 700 }], hill: 0x8f8450,
  },
  KJFK: {
    name: { es: 'Nueva York JFK', en: 'New York JFK' },
    text: { es: 'Vienes del Atlántico, pasas sobre las casas de Long Island y cruzas un canal justo antes de la pista.', en: 'You come in from the Atlantic, pass over the houses of Long Island and cross a channel just before the runway.' },
    terminal: { lat: 40.6440, lon: -73.7825 }, towers: [{ lat: 40.7560, lon: -73.9790, n: 60, top: 330, spread: 1300 }, { lat: 40.7090, lon: -74.0110, n: 34, top: 380, spread: 500 }], hill: 0x5d7440,
  },
  KSAN: {
    name: { es: 'San Diego', en: 'San Diego' },
    text: { es: 'La más difícil: la senda es más empinada, de 3,5°, bajas entre la ciudad y las colinas, y la pista es la más corta.', en: 'The hardest one: the path is steeper, at 3.5°, you descend between the city and the hills, and the runway is the shortest.' },
    terminal: { lat: 32.7318, lon: -117.1975 }, towers: [{ lat: 32.7165, lon: -117.1620, n: 44, top: 145, spread: 620 }], hill: 0x8c8052,
  },
  MROC: {
    name: { es: 'San José, Costa Rica', en: 'San José, Costa Rica' },
    text: { es: 'Juan Santamaría, en Alajuela, a casi 3.000 ft de altitud: el aire es más fino y llegas más rápido sobre el suelo. El terreno sube contigo hacia la pista, entre montañas y volcanes. La pista real sube 27 m hasta el otro extremo; aquí es llana.', en: 'Juan Santamaría, in Alajuela, almost 3,000 ft above the sea: the air is thinner and you arrive faster over the ground. The terrain climbs with you towards the runway, between mountains and volcanoes. The real runway rises 27 m to its far end; here it is level.' },
    terminal: { lat: 9.99783, lon: -84.20319 }, hall: { along: 2150, cross: -245, length: 420, depth: 60 }, taxi: [100, -1], grass: 170, clear: 330,
    towers: [{ lat: 9.9365, lon: -84.0990, n: 26, top: 105, spread: 900 }, { lat: 9.9340, lon: -84.0790, n: 24, top: 70, spread: 700 }], hill: 0x4c6a34, wild: [420, 760], rural: 1,
  },
});
/** Airports that are too short for the airliners. */
const LIGHT_PLACES = /** @type {typeof PLACES} */ ({
  MRPV: {
    name: { es: 'Tobías Bolaños (Pavas), Costa Rica', en: 'Tobías Bolaños (Pavas), Costa Rica' },
    text: { es: 'El aeropuerto de la aviación pequeña de San José: 1.566 m de pista a 3.238 ft de altitud, entre casas, ríos y montañas, sin luces de senda (PAPI).', en: 'The light aviation airport of San José: a 1,566 m runway 3,238 ft above the sea, among houses, rivers and mountains, with no glide path lights (PAPI).' },
    terminal: { lat: 9.95858, lon: -84.1408 }, hangars: { from: 110, to: 790, rows: [-125, -205] }, taxi: [42, -1], grass: 110, clear: 170,
    towers: [{ lat: 9.9365, lon: -84.0990, n: 26, top: 105, spread: 900 }, { lat: 9.9340, lon: -84.0790, n: 24, top: 70, spread: 700 }], hill: 0x4c6a34, wild: [330, 640], rural: 1,
  },
});

/** @param {[string, (typeof PLACES)[string]]} entry @returns {Airport} */
function build([id, { name, text, ...site }]) {
  const a = AIRPORT_DATA[id], far = other(a.landing), seen = new Set([a.landing, far]), others = [];
  for (const e of Object.keys(a.ends)) if (!seen.has(e)) { seen.add(e); seen.add(other(e)); others.push(/** @type {Runway & Point} */ (realRunway(id, e))); }
  return { id, icao: id, runway: realRunway(id, a.landing), name, text, others, site: { ref: a.ref, ...site }, source: id in CR_DATA ? 'aip-cr' : 'faa' };
}

/** For the airliners, the practice runway first. @type {Airport[]} */
export const AIRPORTS = [
  { id: 'SQ07', icao: null, runway: SQ07.runway, name: { es: 'Pista de práctica', en: 'Practice runway' }, text: { es: 'Una pista ficticia en terreno llano, sin nada que distraiga.', en: 'A fictional runway on flat ground, with nothing to distract you.' }, others: [], site: null },
  ...Object.entries(PLACES).map(build),
];
/** For the light aircraft only. @type {Airport[]} */
export const LIGHT_AIRPORTS = Object.entries(LIGHT_PLACES).map(build);
/** @param {string|null|undefined} id */
export const airportById = (id) => AIRPORTS.find((a) => a.id === id);
