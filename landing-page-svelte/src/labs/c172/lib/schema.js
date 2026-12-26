// State of the C172 simulation. Degrees, knots, feet, ft/min, rpm; position in metres from the runway 09 threshold.
/**
 * @typedef {{ t: number, vs: number, ias: number, pitch: number, bank: number, crab: number, cross: number, along: number, drift: number,
 *   kind: 'smooth'|'firm'|'hard'|'crash'|'nose'|'off' }} Touchdown
 *   vs = sink rate as a positive number; crab = heading − runway heading; cross = m right of the centre line;
 *   along = m past the threshold; drift = path over the ground − heading, + sliding to the right
 */
/**
 * @typedef {object} C172State
 * @property {number} t            seconds since the scenario started
 * @property {boolean} paused
 * @property {string} scenario     id from scenarios.js
 * @property {number} x            m east of the runway 09 threshold
 * @property {number} y            m north of it
 * @property {number} alt          ft MSL
 * @property {number} agl          ft from the wheels to the ground, 0 on the ground
 * @property {number} ias          kt
 * @property {number} tas          kt
 * @property {number} gs           kt
 * @property {number} fpa          flight path angle, deg
 * @property {number} aoa          angle of attack, deg
 * @property {number} pitch        deg, + nose up
 * @property {number} bank         deg, + right wing down
 * @property {number} hdg          deg; at every airport the runway in use is 90 (see world.js)
 * @property {number} compass      deg to add to hdg for what the dials show
 * @property {string} airport      where the flight is
 * @property {number} track        deg
 * @property {number} vs           ft/min, true
 * @property {number} vsiShown     ft/min as the instrument shows it, about 4 s late
 * @property {number} turnRate     deg/s, + right
 * @property {number} slip         −1…1, position of the ball, + right (it needs right rudder)
 * @property {number} g            load factor
 * @property {boolean} onGround
 * @property {number} throttle     0…1
 * @property {number} rpm
 * @property {0|10|20|30} flapSel  lever position
 * @property {number} flaps        actual angle, deg
 * @property {number} trim         −1 nose down … +1 nose up
 * @property {{pitch: number, roll: number}} yoke   −1…1, + pull, + right
 * @property {number} rudder       −1…1 as applied, + right pedal
 * @property {boolean} autoRudder
 * @property {number} brake        0…1
 * @property {{dir: number, kt: number}} wind   where it comes from, and its speed
 * @property {number} baro         inHg, shown in the Kollsman window
 * @property {number} hdgBug       deg
 * @property {boolean} stallWarn
 * @property {boolean} stalled
 * @property {boolean} overspeed
 * @property {boolean} flapOverspeed
 * @property {Touchdown|null} touchdown   the latest one; cleared at lift-off and by scenarios
 * @property {null|'hard'|'nose'|'off'|'hill'|'stallGround'} crashed   the flight is over
 */

/** Level at 3,000 ft and 100 kt, heading 090 (scenarios.js trims it). @returns {C172State} */
export function createInitialState() {
  return {
    t: 0, paused: false, scenario: 'cruise', x: 0, y: 0, alt: 3000, agl: 2955, ias: 100, tas: 104.5, gs: 104.5, fpa: 0, aoa: 2, pitch: 2, bank: 0,
    airport: 'SQ01', compass: 0, hdg: 90, track: 90, vs: 0, vsiShown: 0, turnRate: 0, slip: 0, g: 1, onGround: false, throttle: 0.6, rpm: 2250, flapSel: 0, flaps: 0, trim: -0.5,
    yoke: { pitch: 0, roll: 0 }, rudder: 0, autoRudder: true, brake: 0, wind: { dir: 90, kt: 0 }, baro: 29.92, hdgBug: 90,
    stallWarn: false, stalled: false, overspeed: false, flapOverspeed: false, touchdown: null, crashed: null,
  };
}
