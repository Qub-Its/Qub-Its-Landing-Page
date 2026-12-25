// Published departures of the real airports (pure). The legs come from the FAA (departures.data.js); what that file does not
// code (name, top altitude) is read from the chart. Simplified for a game: not for navigation.
import { DEPARTURE_CYCLE, DEPARTURE_DATA } from './departures.data.js';
import { airportById, offset } from './airports.js';

export { DEPARTURE_CYCLE };
/** The FAA's own search of current charts: a link to one chart stops working when its cycle is over. */
export const CHARTS_URL = 'https://www.faa.gov/air_traffic/flight_info/aeronav/digital_products/dtpp/search/';

/** @typedef {import('./departures.data.js').CodedLeg} CodedLeg */
/** @typedef {CodedLeg & { x?: number, y?: number, untilFt?: number, added?: boolean }} Leg  x, y: the fix, metres east and north of the threshold of the runway in use;
 *  untilFt: a heading leg ends at this height above sea level; added: not on the chart (see below) */
/** @typedef {{ id: string, icao: string, airport: import('./airports.js').Airport, runway: import('./runway.js').Runway, name: string, transition: string|null, topFt: number,
 *   text: { es: string, en: string }, legs: Leg[] }} Departure */

/** Nobody turns lower than this above the airport, ft: the general rule where the chart gives no height. */
export const FIRST_TURN_FT = 400;

const CHART = /** @type {Record<string, { name: string, topFt: number, text: { es: string, en: string } }>} */ ({
  KSFO: { name: 'TRUKN TWO', topFt: 19000, text: {
    es: 'Sube recto hasta 520 ft, a 210 nudos o menos. Después gira a la derecha, directo a TRUKN, sobre la bahía.',
    en: 'Climb straight ahead to 520 ft at 210 knots or less. Then turn right, direct to TRUKN, over the bay.' } },
  KJFK: { name: 'SKORR SIX', topFt: 5000, text: {
    es: 'Sube recto hasta 520 ft y gira a la izquierda hacia SKORR: crúzalo a 2.500 ft o más y a 210 nudos o menos. Nivela a 5.000 ft.',
    en: 'Climb straight ahead to 520 ft and turn left to SKORR: cross it at 2,500 ft or above and at 210 knots or less. Level off at 5,000 ft.' } },
  KSAN: { name: 'ZZOOO FOUR', topFt: 23000, text: {
    es: 'Sal al océano hasta pasar sobre JETTI y vuelve hacia la costa con un giro largo a la izquierda. Cruza ZZOOO a 6.000 ft o más y a 230 nudos o menos.',
    en: 'Head out over the ocean until you pass over JETTI, then come back to the coast with a long left turn. Cross ZZOOO at 6,000 ft or above and at 230 knots or less.' } },
});

/** @type {Departure[]} */
export const DEPARTURES = Object.entries(DEPARTURE_DATA).map(([icao, d]) => {
  const airport = /** @type {import('./airports.js').Airport} */ (airportById(icao)), rw = /** @type {import('./airports.js').Airport['others'][number]} */ (airport.runway), chart = CHART[icao];
  if (rw.id !== d.runway) throw new Error(`${icao}: the departure is for runway ${d.runway}`);
  /** @type {Leg[]} */
  const legs = d.legs.map((l) => {
    if (!l.fix) return { ...l, untilFt: l.minFt };
    const [x, y] = offset(rw, d.fixes[l.fix]);
    return { ...l, x, y };
  });
  if (legs[0].type !== 'VA') legs.unshift({ type: 'VA', untilFt: rw.elevFt + FIRST_TURN_FT, added: true });
  return { id: d.id, icao, airport, runway: rw, name: chart.name, transition: d.transition, topFt: chart.topFt, text: chart.text, legs };
});
/** @param {string|null|undefined} icao @returns {Departure|undefined} */
export const departureOf = (icao) => DEPARTURES.find((d) => d.icao === icao);
