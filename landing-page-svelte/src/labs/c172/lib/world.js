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
