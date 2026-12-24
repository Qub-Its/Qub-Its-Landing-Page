// The fictional airport (the same as in the G1000 course) and its geometry, on top of the shared runway module. Pure JS.
import * as rwy from '../../shared/world/runway.js';
import { FT } from './aircraft.js';

export const AIRPORT = { id: 'SQ01', name: 'PUERTO ALBA', elevFt: 45 };
/** Threshold at (0, 0), landing towards +x. */
export const RUNWAY = { id: '09', hdg: 90, lengthM: 1585, widthM: 30, aimM: 300, elevFt: 45, gpDeg: 3 };
/** Left-hand circuit: downwind at y = +offsetM, heading 270. */
export const PATTERN = { altFt: 1045, side: 'left', offsetM: 1850 };
export const GLIDEPATH_DEG = 3;
const MAX_M = 18520;

/** Metres past the threshold and right of the centre line (south = +). @returns {{along: number, cross: number}} */
export function runwayFrame(x, y, out = { along: 0, cross: 0 }) { return rwy.runwayFrame(RUNWAY, x, y, out); }
export function onRunway(x, y) { return x >= 0 && x <= RUNWAY.lengthM && Math.abs(y) <= RUNWAY.widthM / 2; }
/** Degrees above (+) or below (−) the 3° path to the aiming point; null once past it or more than 10 NM out.
 *  @param {{x: number, agl: number}} s @returns {number|null} */
export function glidepathDev(s) { return RUNWAY.aimM - s.x > MAX_M ? null : rwy.glidepathDev(RUNWAY, s.x, s.agl * FT); }
/** White lights of the glidepath aid, 0…4 (2 = on the path). */
export function papi(s) { return rwy.papiState(RUNWAY, s.x, s.agl * FT); }
