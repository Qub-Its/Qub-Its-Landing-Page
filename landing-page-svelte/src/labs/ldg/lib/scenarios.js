// Starting situations of the landing simulator. The approach ones start on the glide path at the pilot's eye.
import { createInitialState } from './schema.js';
import { fromRunway } from '../../shared/world/runway.js';
import { placeOnPath, RUNWAY, trimFor } from './sim.js';

const NM = 1852, FT = 0.3048;
/** @typedef {{ time: 'day'|'dusk'|'night', visM: number, cloudBaseFt: number|null }} Env */
const DAY = /** @type {Env} */ ({ time: 'day', visM: 10000, cloudBaseFt: null });

/** @typedef {{ nm: number, ias: number, wind: number[], up: number, cross: number, levelFt: number, flaps: number, gear: boolean, athr: boolean }} Start */

/**
 * nm = distance to the threshold; ias kt; wind [from, kt, gust kt] for a runway of course 070, turned with the runway in use; up = feet above the path; cross = metres right of the centre line; level = height in feet for a
 * level start instead of the path; aids = beginner aids on at the start.
 */
const S = [
  { id: 'final15', level: 1, mvp: true, name: { es: 'Final corta', en: 'Short final' }, nm: 1.5, ias: 139 },
  { id: 'final3', level: 1, mvp: true, name: { es: 'Final de 3 millas', en: '3-mile final' }, nm: 3, ias: 140, wind: [70, 6, 0] },
  { id: 'xwind10', level: 2, mvp: true, name: { es: 'Viento cruzado de 10 nudos', en: '10-knot crosswind' }, nm: 3, ias: 139, wind: [160, 10, 0] },
  { id: 'manual5', level: 3, mvp: false, name: { es: 'Empuje manual', en: 'Manual thrust' }, nm: 5, ias: 141, wind: [70, 8, 0], athr: false },
  { id: 'gusty', level: 3, mvp: false, name: { es: 'Rachas al atardecer', en: 'Gusts at dusk' }, nm: 3, ias: 144, wind: [90, 15, 8], env: { time: 'dusk' } },
  { id: 'xwind20', level: 4, mvp: false, name: { es: 'Viento cruzado de 20 nudos', en: '20-knot crosswind' }, nm: 3, ias: 139, wind: [160, 20, 5] },
  { id: 'lowvis', level: 4, mvp: false, name: { es: 'Nubes bajas', en: 'Low cloud' }, nm: 4, ias: 139, env: { visM: 1200, cloudBaseFt: 300 } },
  { id: 'night', level: 3, mvp: false, name: { es: 'Aterrizaje nocturno', en: 'Night landing' }, nm: 3, ias: 139, wind: [50, 5, 0], env: { time: 'night' } },
  { id: 'unstable', level: 4, mvp: false, name: { es: 'Alto y rápido', en: 'High and fast' }, nm: 2, ias: 155, up: 300 },
  { id: 'config8', level: 4, mvp: false, name: { es: 'Desde 8 millas, sin configurar', en: 'From 8 miles, not configured' }, nm: 8, ias: 180, wind: [70, 5, 0], flaps: 2, gear: false, levelFt: 2500 },
];

/** @type {{ id: string, level: number, name: { es: string, en: string }, mvp: boolean }[]} */
export const SCENARIO_LIST = S.map(({ id, level, name, mvp }) => ({ id, level, name, mvp }));

/** Course of the runway for which the winds above are written. */
const WIND_HDG = 70;

const find = (/** @type {string} */ id) => {
  const sc = S.find((x) => x.id === id);
  if (!sc) throw new Error(`unknown scenario: ${id}`);
  return sc;
};
/** @param {string} id @returns {Env} */
export const scenarioEnv = (id) => ({ ...DAY, .../** @type {Partial<Env>|undefined} */ (find(id).env) });

/** Copies plain data into the same objects, so whoever holds the state keeps it. */
function assign(to, from) {
  for (const k of Object.keys(to)) if (!(k in from)) delete to[k];
  for (const [k, v] of Object.entries(from)) {
    if (v && typeof v === 'object' && to[k] && typeof to[k] === 'object') assign(to[k], v); else to[k] = v;
  }
}

/**
 * Puts the state at the start of a scenario. The assists and the pause are left as they are.
 * @param {import('./schema.js').LdgState} s @param {string} id @param {number} [seed] of the gusts
 * @param {Partial<Start>} [change] a lesson starts from a scenario with something different
 */
export function applyScenario(s, id, seed = 1, change = {}) {
  const sc = { ...find(id), ...change }, { assist, paused } = s;
  assign(s, { ...createInitialState(), assist: { ...assist }, paused, scenario: id, seed });
  const [dir, kt, gust] = sc.wind ?? [0, 0, 0];
  s.wind.dir = kt ? (dir + RUNWAY.hdg - WIND_HDG + 360) % 360 : dir; s.wind.kt = kt; s.wind.gust = gust;
  s.flaps = s.flapSel = sc.flaps ?? 4; s.gearSel = sc.gear ?? true; s.gear = s.gearSel ? 1 : 0;
  // Pitch, height and wind depend a little on each other: a few passes settle them.
  for (let i = 0; i < 4; i++) {
    placeOnPath(s, -sc.nm * NM);
    if (sc.cross) fromRunway(RUNWAY, -sc.nm * NM, sc.cross, s);
    if (sc.levelFt) s.h = sc.levelFt * FT; else s.h += (sc.up ?? 0) * FT;
    trimFor(s, { ias: sc.ias, fpa: sc.levelFt ? 0 : -RUNWAY.gpDeg });
  }
  s.athr.on = sc.athr ?? true;
}
