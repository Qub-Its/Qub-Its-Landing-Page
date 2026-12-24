// Real airports of the flight labs (pure). The numbers come from the FAA (airports.data.js); the terrain pictures from
// scripts/build-airport-terrain.mjs. Simplified for a game: not for navigation.
import { AIRPORT_DATA, CYCLE } from './airports.data.js';
import { SQ07 } from './runway.js';

export { CYCLE };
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
    ...(landing && a.ils ? { ils: { ...a.ils, course: end.magnetic } } : {}),
  };
}

/**
 * What the views draw around a real runway. Heights in metres above the airport.
 * @typedef {{ ref: Point, terminal: Point & { turn: number }, towers: (Point & { n: number, top: number, spread: number })[], hill: number }} Site
 */
/** @typedef {{ id: string, icao: string|null, runway: Runway, name: { es: string, en: string }, text: { es: string, en: string }, others: (Runway & Point)[], site: Site|null }} Airport */

/** terminal, towers: approximate places, for orientation only. hill: colour of the bare hills. */
const PLACES = /** @type {Record<string, { name: { es: string, en: string }, text: { es: string, en: string }, terminal: Site['terminal'], towers: Site['towers'], hill: number }>} */ ({
  KSFO: {
    name: { es: 'San Francisco', en: 'San Francisco' },
    text: { es: 'Llegas sobre la bahía y la pista empieza junto al agua, con otra pista paralela a la izquierda.', en: 'You arrive over the bay and the runway starts next to the water, with a parallel runway on the left.' },
    terminal: { lat: 37.6160, lon: -122.3880, turn: 0 }, towers: [{ lat: 37.7915, lon: -122.3990, n: 46, top: 250, spread: 700 }], hill: 0x8f8450,
  },
  KJFK: {
    name: { es: 'Nueva York JFK', en: 'New York JFK' },
    text: { es: 'Es la pista más larga de las tres. Llegas desde el Atlántico y pasas sobre la costa antes de tocar.', en: 'The longest runway of the three. You arrive from the Atlantic and cross the shore before touching down.' },
    terminal: { lat: 40.6440, lon: -73.7825, turn: 0 }, towers: [{ lat: 40.7560, lon: -73.9790, n: 60, top: 330, spread: 1300 }, { lat: 40.7090, lon: -74.0110, n: 34, top: 380, spread: 500 }], hill: 0x5d7440,
  },
  KSAN: {
    name: { es: 'San Diego', en: 'San Diego' },
    text: { es: 'La más difícil: la senda es más empinada, de 3,5°, bajas entre la ciudad y las colinas, y la pista es la más corta.', en: 'The hardest one: the path is steeper, at 3.5°, you descend between the city and the hills, and the runway is the shortest.' },
    terminal: { lat: 32.7318, lon: -117.1975, turn: 0 }, towers: [{ lat: 32.7165, lon: -117.1620, n: 44, top: 145, spread: 620 }], hill: 0x8c8052,
  },
});

/** The practice runway first. @type {Airport[]} */
export const AIRPORTS = [
  { id: 'SQ07', icao: null, runway: SQ07.runway, name: { es: 'Pista de práctica', en: 'Practice runway' }, text: { es: 'Una pista ficticia en terreno llano, sin nada que distraiga.', en: 'A fictional runway on flat ground, with nothing to distract you.' }, others: [], site: null },
  ...Object.entries(PLACES).map(([id, p]) => {
    const a = AIRPORT_DATA[id], far = other(a.landing), seen = new Set([a.landing, far]), others = [];
    for (const e of Object.keys(a.ends)) if (!seen.has(e)) { seen.add(e); seen.add(other(e)); others.push(/** @type {Runway & Point} */ (realRunway(id, e))); }
    return { id, icao: id, runway: realRunway(id, a.landing), name: p.name, text: p.text, others, site: { ref: a.ref, terminal: p.terminal, towers: p.towers, hill: p.hill } };
  }),
];
/** @param {string|null|undefined} id */
export const airportById = (id) => AIRPORTS.find((a) => a.id === id);
