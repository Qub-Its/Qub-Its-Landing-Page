// Starting situations. Pure JS.
import { createInitialState } from './schema.js';
import { refresh, resetMemory, trimFor } from './sim.js';
import { AIRPORT, cruiseOf, PATTERN, RUNWAY } from './world.js';
import { FT, V } from './aircraft.js';

/** @typedef {import('./schema.js').C172State} C172State */
/** @type {{ id: string, name: { es: string, en: string } }[]} */
export const SCENARIO_LIST = [
  { id: 'runway', name: { es: 'En pista, listo para despegar', en: 'On the runway, ready for takeoff' } },
  { id: 'cruise', name: { es: 'Crucero', en: 'Cruise' } },
  { id: 'downwind', name: { es: 'Tramo de viento en cola', en: 'Downwind leg' } },
  { id: 'final', name: { es: 'Final a 3 NM de la pista', en: 'Final, 3 NM from the runway' } },
];

/** Name of a situation at an airport: the cruise says its altitude. @param {{ id: string, name: { es: string, en: string } }} sc @param {'es'|'en'} lang @param {string} airport */
export function scenarioName(sc, lang, airport) {
  const ft = cruiseOf(airport);
  return sc.id !== 'cruise' ? sc.name[lang] : lang === 'es' ? `${sc.name.es} a ${ft} ft` : `${sc.name.en} at ${ft.toLocaleString('en-US')} ft`;
}

/** Winds of the picker: `cross` = kt from the right (+) or the left (−) of the runway. Always straight across it.
 *  @type {{ id: string, cross: number, name: { es: string, en: string } }[]} */
export const WINDS = [
  { id: 'calm', cross: 0, name: { es: 'Calma', en: 'Calm' } },
  { id: 'left8', cross: -8, name: { es: 'Cruzado de la izquierda, 8 kt', en: 'Crosswind from the left, 8 kt' } },
  { id: 'right8', cross: 8, name: { es: 'Cruzado de la derecha, 8 kt', en: 'Crosswind from the right, 8 kt' } },
  { id: 'left12', cross: -12, name: { es: 'Cruzado de la izquierda, 12 kt', en: 'Crosswind from the left, 12 kt' } },
  { id: 'right12', cross: 12, name: { es: 'Cruzado de la derecha, 12 kt', en: 'Crosswind from the right, 12 kt' } },
];
export const windById = (/** @type {string} */ id) => WINDS.find((w) => w.id === id) ?? WINDS[0];
/** Sets a crosswind; in the air, the nose is turned into it so that the path over the ground stays the same.
 *  @param {C172State} s @param {number} cross kt, + from the right */
export function setCrosswind(s, cross) {
  const track = s.track;
  s.wind = { dir: (RUNWAY.hdg + (cross < 0 ? 270 : 90)) % 360, kt: Math.abs(cross) };
  if (!s.onGround && s.tas > 1) s.hdg = (track + (Math.asin((s.wind.kt * Math.sin(((s.wind.dir - track) * Math.PI) / 180)) / s.tas) * 180) / Math.PI + 360) % 360;
  resetMemory(s);
  return refresh(s);
}

/** @type {Record<string, (s: C172State) => void>} */
const SETUP = {
  runway(s) {
    // Trimmed for the climb speed, as with the trim wheel at its takeoff mark.
    s.alt = AIRPORT.elevFt; trimFor(s, { ias: V.y });
    Object.assign(s, { x: 30, onGround: true, ias: 0, fpa: 0, pitch: 0, throttle: 0, rpm: 600 });
  },
  cruise(s) { s.alt = AIRPORT.cruiseFt; trimFor(s, { ias: 100 }); },
  final(s) {
    const d = RUNWAY.aimM + 5556, h = d * Math.tan((RUNWAY.gpDeg * Math.PI) / 180);
    Object.assign(s, { x: -5556, alt: AIRPORT.elevFt + h / FT, flapSel: 20, flaps: 20 });
    // Twice: the rate of descent depends on the true airspeed.
    trimFor(s, { ias: 70 }); trimFor(s, { ias: 70, vs: -s.tas * 101.27 * Math.sin((RUNWAY.gpDeg * Math.PI) / 180) });
  },
  downwind(s) { Object.assign(s, { x: RUNWAY.lengthM, y: PATTERN.side === 'left' ? PATTERN.offsetM : -PATTERN.offsetM, hdg: 270, hdgBug: 270, alt: PATTERN.altFt }); trimFor(s, { ias: 90 }); },
};

/** Puts the aeroplane at the start of a scenario, keeping the pilot's choice of rudder. @param {C172State} s @param {string} id */
export function applyScenario(s, id) {
  const known = SETUP[id] ? id : 'cruise';
  Object.assign(s, createInitialState(), { autoRudder: s.autoRudder, scenario: known, airport: AIRPORT.id, compass: AIRPORT.compass });
  SETUP[known](s);
  resetMemory(s);
  return refresh(s);
}
