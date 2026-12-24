// Starting situations. Pure JS.
import { createInitialState } from './schema.js';
import { refresh, resetMemory, trimFor } from './sim.js';
import { AIRPORT, PATTERN, RUNWAY } from './world.js';
import { FT, V } from './aircraft.js';

/** @typedef {import('./schema.js').C172State} C172State */
/** @type {{ id: string, name: { es: string, en: string } }[]} */
export const SCENARIO_LIST = [
  { id: 'runway', name: { es: 'En pista, listo para despegar', en: 'On the runway, ready for takeoff' } },
  { id: 'cruise', name: { es: 'Crucero a 3000 ft', en: 'Cruise at 3,000 ft' } },
  { id: 'downwind', name: { es: 'Tramo de viento en cola', en: 'Downwind leg' } },
  { id: 'final', name: { es: 'Final a 3 NM de la pista', en: 'Final, 3 NM from the runway' } },
];

/** @type {Record<string, (s: C172State) => void>} */
const SETUP = {
  runway(s) {
    // Trimmed for the climb speed, as with the trim wheel at its takeoff mark.
    s.alt = AIRPORT.elevFt; trimFor(s, { ias: V.y });
    Object.assign(s, { x: 30, onGround: true, ias: 0, fpa: 0, pitch: 0, throttle: 0, rpm: 600 });
  },
  cruise(s) { s.alt = 3000; trimFor(s, { ias: 100 }); },
  final(s) {
    const d = RUNWAY.aimM + 5556, h = d * Math.tan((RUNWAY.gpDeg * Math.PI) / 180);
    Object.assign(s, { x: -5556, alt: AIRPORT.elevFt + h / FT, flapSel: 20, flaps: 20 });
    // Twice: the rate of descent depends on the true airspeed.
    trimFor(s, { ias: 70 }); trimFor(s, { ias: 70, vs: -s.tas * 101.27 * Math.sin((RUNWAY.gpDeg * Math.PI) / 180) });
  },
  downwind(s) { Object.assign(s, { x: RUNWAY.lengthM, y: PATTERN.offsetM, hdg: 270, hdgBug: 270, alt: PATTERN.altFt }); trimFor(s, { ias: 90 }); },
};

/** Puts the aeroplane at the start of a scenario, keeping the pilot's choice of rudder. @param {C172State} s @param {string} id */
export function applyScenario(s, id) {
  const known = SETUP[id] ? id : 'cruise';
  Object.assign(s, createInitialState(), { autoRudder: s.autoRudder, scenario: known });
  SETUP[known](s);
  resetMemory(s);
  return refresh(s);
}
