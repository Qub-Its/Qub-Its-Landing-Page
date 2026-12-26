// The airport in use and its geometry, on top of the shared runway module. Pure JS. Lessons and manoeuvres are always flown at the
// fictional SQ01 (the same as in the G1000 course); the free flight can also use a real one.
// The simulation keeps its own frame everywhere: threshold at (0, 0) and the runway in use along +x, heading 90. At a real airport the
// views turn that frame by `turn` (asSeen) and the dials add `compass` to the heading (state.compass).
import * as rwy from '../../shared/world/runway.js';
import { LIGHT_AIRPORTS } from '../../shared/world/airports.js';
import { FT } from './aircraft.js';

const RAD = Math.PI / 180;
const HOME = {
  airport: { id: 'SQ01', name: { es: 'Pista de práctica (SQ01)', en: 'Practice runway (SQ01)' }, elevFt: 45, cruiseFt: 3000 },
  /** Threshold at (0, 0), landing towards +x. */
  runway: { id: '09', hdg: 90, lengthM: 1585, widthM: 30, aimM: 300, elevFt: 45, gpDeg: 3 },
  /** Left-hand circuit: downwind at y = +offsetM, heading 270. */
  pattern: { altFt: 1045, side: 'left', offsetM: 1850 },
};
/** Circuits of the real airports, from the AIP: height and side. The distance is ours. */
const REAL = /** @type {Record<string, { cruiseFt: number, pattern: { altFt: number, side: string, offsetM: number } }>} */ ({ MRPV: { cruiseFt: 6500, pattern: { altFt: 4700, side: 'right', offsetM: 1850 } } });

/** @typedef {{ id: string, elevFt: number, cruiseFt: number, turn: number, compass: number, view: rwy.Runway, real: import('../../shared/world/airports.js').Airport|undefined,
 *   ground: ((x: number, y: number) => number)|null }} Place  view: the runway with its true course; ground: height above the runway, m, in the frame of the simulation */
/** These three keep their identity: setAirport() replaces their content. */
export const RUNWAY = /** @type {rwy.Runway} */ ({ ...HOME.runway });
export const PATTERN = { ...HOME.pattern };
export const AIRPORT = /** @type {Place} */ ({ id: HOME.airport.id, elevFt: HOME.airport.elevFt, cruiseFt: HOME.airport.cruiseFt, turn: 0, compass: 0, view: HOME.runway, real: undefined, ground: null });
/** Altitude of the cruise situation, ft. */
export const cruiseOf = (/** @type {string} */ id) => REAL[id]?.cruiseFt ?? HOME.airport.cruiseFt;
/** What the picker offers. */
export const AIRPORT_LIST = [{ id: HOME.airport.id, name: HOME.airport.name, real: /** @type {import('../../shared/world/airports.js').Airport|undefined} */ (undefined) }, ...LIGHT_AIRPORTS.map((a) => ({ id: a.id, name: a.name, real: a }))];
export const knownAirport = (/** @type {unknown} */ id) => (AIRPORT_LIST.some((a) => a.id === id) ? String(id) : HOME.airport.id);

/** Turns a point of the simulation to east and north of the threshold. @param {number} x @param {number} y @returns {[number, number]} */
export function toTrue(x, y) { const c = Math.cos(AIRPORT.turn * RAD), s = Math.sin(AIRPORT.turn * RAD); return [x * c + y * s, y * c - x * s]; }
/** Heights of the real airports, metres at metres east and north of the threshold, once their picture has arrived. @type {Map<string, (x: number, y: number) => number>} */
const grounds = new Map();
/** @param {string} id @param {(x: number, y: number) => number} height */
export function setGround(id, height) { grounds.set(id, height); if (AIRPORT.id === id) AIRPORT.ground = inFrame(height); }
const inFrame = (/** @type {((x: number, y: number) => number)|undefined} */ height) => (height ? (/** @type {number} */ x, /** @type {number} */ y) => { const [e, n] = toTrue(x, y); return height(e, n); } : null);

/** Puts another runway under the simulation. @param {string} id */
export function setAirport(id) {
  if (id === AIRPORT.id) return;
  const real = LIGHT_AIRPORTS.find((a) => a.id === id), r = real?.runway;
  delete RUNWAY.papi;
  if (real && r) {
    Object.assign(RUNWAY, { id: r.id, hdg: 90, lengthM: r.lengthM, widthM: r.widthM, aimM: r.aimM, elevFt: r.elevFt, gpDeg: r.gpDeg, papi: r.papi !== false });
    Object.assign(PATTERN, REAL[id].pattern);
    Object.assign(AIRPORT, { id, elevFt: r.elevFt, cruiseFt: REAL[id].cruiseFt, turn: r.hdg - 90, compass: r.hdg - 90 - (r.magVar ?? 0), view: r, real });
    AIRPORT.ground = inFrame(grounds.get(id));
  } else {
    Object.assign(RUNWAY, HOME.runway); Object.assign(PATTERN, HOME.pattern);
    Object.assign(AIRPORT, { ...HOME.airport, turn: 0, compass: 0, view: HOME.runway, real: undefined, ground: null });
  }
}
/** Feet of the ground above the runway, under a point. */
export const groundFt = (/** @type {number} */ x, /** @type {number} */ y) => (AIRPORT.ground ? AIRPORT.ground(x, y) / FT : 0);

/** @type {WeakMap<object, any>} */
const seen = new WeakMap();
/** The state as the 3D views need it: true east, north and headings, and `level`, the height above the runway in feet (agl is above the ground below).
 *  @template {object} T @param {T} s @returns {T & { level?: number }} */
export function asSeen(s) {
  if (!AIRPORT.real) return s;
  let p = seen.get(s);
  if (!p) seen.set(s, (p = new Proxy(s, { get(o, k) {
    const v = /** @type {any} */ (o)[k];
    if (k === 'x' || k === 'y') return toTrue(/** @type {any} */ (o).x, /** @type {any} */ (o).y)[k === 'x' ? 0 : 1];
    if (k === 'hdg' || k === 'track') return (v + AIRPORT.turn + 360) % 360;
    if (k === 'wind') return { kt: v.kt, dir: (v.dir + AIRPORT.turn + 360) % 360 };
    return k === 'level' ? /** @type {any} */ (o).alt - AIRPORT.elevFt : v;
  } })));
  return p;
}
export const GLIDEPATH_DEG = 3;
const MAX_M = 18520;

/** The questions the simulator asks about a runway. @param {rwy.Runway} runway */
export function createWorld(runway) {
  const at = { along: 0, cross: 0 };
  return {
    runway,
    /** Metres past the threshold and right of the centre line. @returns {{along: number, cross: number}} */
    runwayFrame: (x, y, out = { along: 0, cross: 0 }) => rwy.runwayFrame(runway, x, y, out),
    onRunway(x, y) { rwy.runwayFrame(runway, x, y, at); return rwy.onRunway(runway, at.along, at.cross); },
    /** Degrees above (+) or below (−) the 3° path to the aiming point; null once past it or more than 10 NM out.
     *  @param {{x: number, y: number, agl: number}} s @returns {number|null} */
    glidepathDev(s) { const { along } = rwy.runwayFrame(runway, s.x, s.y, at); return runway.aimM - along > MAX_M ? null : rwy.glidepathDev(runway, along, s.agl * FT); },
    /** White lights of the glidepath aid, 0…4 (2 = on the path). */
    papi: (s) => rwy.papiState(runway, rwy.runwayFrame(runway, s.x, s.y, at).along, s.agl * FT),
  };
}
export const { runwayFrame, onRunway, glidepathDev, papi } = createWorld(RUNWAY);
