// Starting situations of the takeoff simulator: lined up, at rest, flaps 5, autobrake in RTO, trimmed for the climb.
import { createInitialState } from './schema.js';
import { placeOnRunway, RUNWAY, setRunway } from './sim.js';

/** Wind [degrees right of the runway heading, kt, gust kt]. */
const S = [
  { id: 'calm', name: { es: 'Sin viento', en: 'No wind' }, wind: [0, 0, 0] },
  { id: 'xwind10', name: { es: 'Viento cruzado de 10 nudos', en: '10-knot crosswind' }, wind: [90, 10, 0] },
];
/** @type {{ id: string, name: { es: string, en: string } }[]} */
export const SCENARIO_LIST = S.map(({ id, name }) => ({ id, name }));

/**
 * Puts the state at the start of a run. The aids and the pause stay as they are.
 * @param {import('./schema.js').TkoState} s @param {string} id
 * @param {{ seed?: number, runway?: import('../../shared/world/runway.js').Runway, endFt?: number|null }} [o] endFt: height that ends the run, null = never
 */
export function applyScenario(s, id, { seed = 1, runway, endFt = 3000 } = {}) {
  const sc = S.find((x) => x.id === id);
  if (!sc) throw new Error(`unknown scenario: ${id}`);
  if (runway) setRunway(runway);
  const { assist, paused } = s, [dir, kt, gust] = sc.wind;
  Object.assign(s, createInitialState(), { assist: { ...assist }, paused, scenario: id, seed, endFt, wind: { dir: (RUNWAY.hdg + dir) % 360, kt, gust } });
  placeOnRunway(/** @type {any} */ (s));
}
