// Starting situations of the takeoff simulator: lined up, at rest, flaps 5, autobrake in RTO, trimmed for the climb.
import { createInitialState } from './schema.js';
import { DT, placeOnRunway, refresh, RUNWAY, setRunway, step } from './sim.js';
import { fly } from './pilot.js';
import { CLIMB_KT } from './director.js';

/** Wind [degrees right of the runway heading, kt, gust kt]. */
const S = [
  { id: 'calm', name: { es: 'Sin viento', en: 'No wind' }, wind: [0, 0, 0] },
  { id: 'xwind10', name: { es: 'Viento cruzado de 10 nudos', en: '10-knot crosswind' }, wind: [90, 10, 0] },
];
/** A run that begins later: `kt` = already rolling at this speed, `ft` = climbing at this height; `cross` = metres right of the centre line.
 *  @typedef {{ kt?: number, ft?: number, cross?: number }} Start */
/** @type {{ id: string, name: { es: string, en: string } }[]} */
export const SCENARIO_LIST = S.map(({ id, name }) => ({ id, name }));

/**
 * Puts the state at the start of a run. The aids and the pause stay as they are.
 * @param {import('./schema.js').TkoState} s @param {string} id
 * @param {{ seed?: number, runway?: import('../../shared/world/runway.js').Runway, endFt?: number|null, start?: Start }} [o] endFt: height that ends the run, null = never
 */
export function applyScenario(s, id, { seed = 1, runway, endFt = 3000, start } = {}) {
  const sc = S.find((x) => x.id === id);
  if (!sc) throw new Error(`unknown scenario: ${id}`);
  if (runway) setRunway(runway);
  const { assist, paused } = s, [dir, kt, gust] = sc.wind;
  Object.assign(s, createInitialState(), { assist: { ...assist }, paused, scenario: id, seed, endFt, wind: { dir: (RUNWAY.hdg + dir) % 360, kt, gust } });
  placeOnRunway(/** @type {any} */ (s));
  if (start?.cross) { const h = (RUNWAY.hdg * Math.PI) / 180; s.x += start.cross * Math.cos(h); s.y -= start.cross * Math.sin(h); refresh(/** @type {any} */ (s)); }
  if (start?.kt || start?.ft) {
    // The reference pilot takes it there, so that every value of the state is the one it would have.
    s.paused = false;
    while (!s.outcome && (start.ft ? s.radioAlt < start.ft : s.ias < (start.kt ?? 0))) { fly(s, { alt: 9000, ias: CLIMB_KT }, DT); step(s, DT); }
    s.paused = paused;
  }
}
