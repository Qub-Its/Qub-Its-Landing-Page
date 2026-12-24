// Shape and initial value of the landing simulator's state. Public units: degrees, knots, feet and ft/min for flight
// values; metres and m/s for position and velocity. World: x east, y north from the landing threshold; h = height of
// the centre of gravity above the runway.
import { placeOnPath, trimFor } from './sim.js';

/** @typedef {import('../../shared/flight/touchdown.js').Touchdown} Touchdown */
/**
 * @typedef {object} LdgState
 * @property {number} t  @property {boolean} paused  @property {string} scenario  @property {number} seed
 * @property {number} x @property {number} y @property {number} h           m
 * @property {number} vx @property {number} vy @property {number} vz        m/s, earth frame (vz + = up)
 * @property {number} pitch @property {number} bank @property {number} hdg  deg
 * @property {number} q @property {number} p @property {number} r           deg/s (pitch, bank, heading rates)
 * @property {number} ias @property {number} tas @property {number} gs      kt
 * @property {number} vs            ft/min (+ up)
 * @property {number} alt           ft above mean sea level (runway elevation + wheel height)
 * @property {number} radioAlt      ft, lowest main wheel above the runway, 0 on the ground
 * @property {number} fpa @property {number} track @property {number} aoa @property {number} slip   deg
 * @property {number} nz            load factor, g
 * @property {number} along @property {number} cross                        m, runway frame
 * @property {number} locDev @property {number} gsDev                       dots, −2…2 (+ = beam is right / above)
 * @property {number} iasTrend      kt, predicted change in 10 s
 * @property {{pitch: number, roll: number}} stick   −1…1
 * @property {number} rudder        −1…1
 * @property {number} lever         0…1 (0 idle, 0.8 climb detent, 1 TOGA)
 * @property {boolean} reverseSel
 * @property {{l: number, r: number}} brake          0…1 pedals
 * @property {number} thr           0…1 forward thrust fraction (actual)
 * @property {number} rev           0…1 reverser deployment
 * @property {number} n1            %
 * @property {number} flapSel       0…4 index into FLAPS (lever)
 * @property {number} flaps         0…4 actual, fractional while moving
 * @property {boolean} gearSel      true = down
 * @property {number} gear          0…1 (1 = down and locked)
 * @property {boolean} spoilersArmed @property {number} spoilers            0…1
 * @property {'OFF'|'LO'|'MED'} autobrake @property {boolean} autobrakeOn   armed mode / currently braking
 * @property {{on: boolean, target: number}} athr                           autothrust speed hold, kt
 * @property {'normal'|'flare'|'ground'} law
 * @property {{n: {c: number, load: number}, l: {c: number, load: number}, r: {c: number, load: number}}} legs   compression m, load N
 * @property {{n: boolean, l: boolean, r: boolean}} wow                     weight on wheels
 * @property {boolean} onGround     any main leg loaded
 * @property {{dir: number, kt: number, gust: number}} wind                 scenario wind
 * @property {{x: number, y: number, z: number}} windNow                    m/s at the aircraft, this step
 * @property {{vls: number, vapp: number, vmax: number, vaProt: number, vaMax: number}} speeds   kt
 * @property {{rudder: boolean}} assist
 * @property {{lowEnergy: boolean, flapOverspeed: boolean, pitchLimit: boolean}} warn
 * @property {null|(Touchdown & { hardestVs: number, hardestKind: Touchdown['kind'] })} touchdown  first main-gear contact of this run,
 *   with the sink rate (positive ft/min) and class of the hardest one, bounces included
 * @property {number} bounces
 * @property {number} goAroundFt    height at which a climb with full thrust ends the run
 * @property {null|'landed'|'goAround'|'crash'|'tailStrike'|'offRunway'|'overrun'|'gearUp'} outcome   set → the run is over
 */

/** @returns {LdgState} the `final15` start: 1.5 NM before the threshold on the 3° path, 139 kt, flaps FULL, gear down, trimmed */
export function createInitialState() {
  const leg = () => ({ c: 0, load: 0 });
  /** @type {LdgState} */
  const s = {
    t: 0, paused: false, scenario: 'final15', seed: 1,
    x: 0, y: 0, h: 160, vx: 0, vy: 0, vz: 0, pitch: 2.8, bank: 0, hdg: 70, q: 0, p: 0, r: 0,
    ias: 139, tas: 139, gs: 139, vs: 0, alt: 0, radioAlt: 0, fpa: -3, track: 70, aoa: 0, slip: 0, nz: 1,
    along: 0, cross: 0, locDev: 0, gsDev: 0, iasTrend: 0,
    stick: { pitch: 0, roll: 0 }, rudder: 0, lever: 0.28, reverseSel: false, brake: { l: 0, r: 0 },
    thr: 0.28, rev: 0, n1: 50, flapSel: 4, flaps: 4, gearSel: true, gear: 1, spoilersArmed: true, spoilers: 0,
    autobrake: 'MED', autobrakeOn: false, athr: { on: true, target: 139 }, law: 'normal',
    legs: { n: leg(), l: leg(), r: leg() }, wow: { n: false, l: false, r: false }, onGround: false,
    wind: { dir: 0, kt: 0, gust: 0 }, windNow: { x: 0, y: 0, z: 0 },
    speeds: { vls: 134, vapp: 139, vmax: 177, vaProt: 0, vaMax: 0 }, assist: { rudder: true },
    warn: { lowEnergy: false, flapOverspeed: false, pitchLimit: false }, touchdown: null, bounces: 0, goAroundFt: 400, outcome: null,
  };
  // Pitch and height depend on each other slightly (eye position, ground effect): two passes settle them.
  for (let i = 0; i < 2; i++) { placeOnPath(s, -2778); trimFor(s, { ias: 139, fpa: -3 }); }
  return s;
}
