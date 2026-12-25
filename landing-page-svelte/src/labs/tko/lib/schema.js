// Shape and initial value of the takeoff simulator's state: the airliner state (units and axes in ldg/lib/schema.js) plus the takeoff.
import { FLAPS_TAKEOFF, V } from './aircraft-737.js';

/** @typedef {'set'|'roll'|'rotate'|'climb'|'clean'|'reject'} Phase */
/**
 * @typedef {Omit<import('../../ldg/lib/schema.js').LdgState, 'outcome'|'autobrake'> & {
 *   autobrake: 'OFF'|'RTO', trim: number, phase: Phase, endFt: number|null,
 *   rotation: { t: number, along: number, ias: number }|null,
 *   liftoff: { t: number, along: number, ias: number, pitch: number, rate: number }|null,
 *   at35: { ias: number, along: number }|null, tailMinM: number, maxPitch: number,
 *   outcome: null|'complete'|'stopped'|'crash'|'tailStrike'|'offRunway'|'overrun'|'gearUp' }} TkoState
 *   trim = speed held with the yoke released, kt; endFt = height that completes the takeoff, null = it never ends;
 *   rotation = when the nose came up; liftoff = the first one of the run, with the mean pitch rate since the rotation, deg/s;
 *   at35 = passing 35 ft; tailMinM = smallest height of the tail above the runway, m; maxPitch = up to 100 ft
 */

/** @returns {TkoState} not placed yet: applyScenario() lines it up */
export function createInitialState() {
  const leg = () => ({ c: 0, load: 0 });
  return {
    t: 0, paused: false, scenario: 'calm', seed: 1,
    x: 0, y: 0, h: 3, vx: 0, vy: 0, vz: 0, pitch: 0, bank: 0, hdg: 70, q: 0, p: 0, r: 0,
    ias: 0, tas: 0, gs: 0, vs: 0, alt: 0, radioAlt: 0, fpa: 0, track: 70, aoa: 0, slip: 0, nz: 1,
    along: 0, cross: 0, locDev: 0, gsDev: 0, iasTrend: 0,
    stick: { pitch: 0, roll: 0 }, rudder: 0, lever: 0, reverseSel: false, brake: { l: 0, r: 0 },
    thr: 0.045, rev: 0, n1: 20, flapSel: FLAPS_TAKEOFF, flaps: FLAPS_TAKEOFF, gearSel: true, gear: 1, spoilersArmed: false, spoilers: 0,
    autobrake: 'RTO', autobrakeOn: false, athr: { on: false, target: 0 }, law: 'ground',
    legs: { n: leg(), l: leg(), r: leg() }, wow: { n: true, l: true, r: true }, onGround: true,
    wind: { dir: 0, kt: 0, gust: 0 }, windNow: { x: 0, y: 0, z: 0 },
    speeds: { vls: 0, vapp: 0, vmax: 0, vaProt: 0, vaMax: 0 }, assist: { rudder: true },
    warn: { lowEnergy: false, flapOverspeed: false, pitchLimit: false }, touchdown: null, bounces: 0, goAroundFt: Infinity,
    trim: V.v2 + 15, phase: 'set', endFt: 3000, rotation: null, liftoff: null, at35: null, tailMinM: Infinity, maxPitch: 0, outcome: null,
  };
}
