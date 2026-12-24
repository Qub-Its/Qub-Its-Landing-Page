// Flight controls of the 737 (plain JS, called by the airliner model every step): a yoke with trim, not fly-by-wire. In the
// air the yoke and the trim ask for an angle of attack, so a released yoke comes back to the trimmed speed.
import { AC737 as AC, G, KT, RHO0, V } from './aircraft-737.js';

const DEG = 180 / Math.PI, W = AC.massKg * G;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const authority = (/** @type {Air} */ air) => Math.min(1, air.qbar / AC.groundQbarRef);

/** @typedef {import('./schema.js').TkoState} TkoState */
/** @typedef {import('../../shared/flight/jet-systems.js').Mem} Mem */
/** @typedef {import('../../shared/flight/jet-systems.js').Air} Air */

/** Angle of attack that the trim holds with the yoke released, deg. @param {TkoState} s @param {{ alpha0: number, thrustUp: number }} air */
export function trimmedAoa(s, air) {
  const cl = (W * Math.cos(s.fpa / DEG) - air.thrustUp) / (0.5 * RHO0 * (s.trim * KT) ** 2 * AC.wingM2);
  return cl / AC.clAlpha + air.alpha0;
}
/** Turn of the flight path at this moment, deg/s. @param {TkoState} s */
export const pathRate = (s) => ((s.nz * Math.cos(s.bank / DEG) - Math.cos(s.fpa / DEG)) * G * DEG) / Math.max(30, s.tas * KT);

/** Pitch-rate command, deg/s. @param {TkoState} s @param {Mem} m @param {Air} air */
export function pitchLaw(s, m, air) {
  const yoke = s.stick.pitch;
  s.law = s.onGround ? 'ground' : 'normal';
  s.warn.lowEnergy = !s.onGround && s.aoa > air.alphaMax - 2.5; // stick shaker
  if (s.onGround) {
    const f = Math.min(1, (s.ias / V.vr) ** 2);
    // The weight on the main wheels, behind the centre of gravity, pushes the nose down: the elevator can carry that only with airspeed.
    const hold = ((s.legs.l.load + s.legs.r.load) * -AC.gear.l.at[0] * DEG * AC.tauQ) / AC.Iyy;
    if (yoke > 0.02) return yoke * AC.groundPitchRate * f + hold * f;
    return s.wow.n ? 0 : yoke * AC.groundPitchRate * f - AC.noseDownRate + hold;
  }
  const want = trimmedAoa(s, air) + yoke * (yoke > 0 ? AC.yokeUp : AC.yokeDown) + AC.surgeDamping * clamp(m.accel, -3, 3) * Math.min(1, s.radioAlt / 400);
  return clamp(((want - s.aoa) / AC.tauAoa) * Math.cos(s.bank / DEG) + pathRate(s), -8, 8);
}

/** Bank-rate command, deg/s: the bank stays where the yoke leaves it. @param {TkoState} s @param {Mem} m @param {Air} air */
export function rollLaw(s, m, air) {
  const yoke = s.stick.roll, b = s.bank;
  if (s.onGround) return yoke * 10 * authority(air);
  // With the aids on, the last few degrees level off by themselves.
  const pc = Math.abs(yoke) < 0.02 ? (s.assist.rudder && Math.abs(b) < 4 ? -b * 0.8 : 0) : yoke * AC.rollRate * authority(air);
  return clamp(pc, (-AC.bankMax - b) / 0.5, (AC.bankMax - b) / 0.5);
}

/** Heading-rate command in flight, deg/s: the pedals ask for a sideslip and turns are coordinated. @param {TkoState} s @param {Mem} m @param {Air} air */
export function yawLaw(s, m, air) {
  const slip = -s.rudder * AC.betaMaxDeg * authority(air);
  return ((G * Math.tan(clamp(s.bank, -AC.bankMax, AC.bankMax) / DEG)) / Math.max(30, air.V)) * DEG + (s.slip - slip) / AC.tauBeta;
}

/**
 * Brakes, ground spoilers and reverse. Closing the thrust at speed with the autobrake in RTO brakes fully and raises the
 * spoilers; below that speed the pilot does it. Raising the reversers also raises the spoilers.
 * @param {any} ac @param {TkoState} s @param {Mem} m @param {number} dt
 */
export function groundSystems(ac, s, m, dt) {
  const idle = s.lever < 0.05;
  if (!idle) { m.spoilerCmd = false; s.reverseSel = false; s.autobrakeOn = false; }
  else if (s.onGround && s.autobrake === 'RTO' && s.gs >= ac.rtoAboveKt) { m.spoilerCmd = true; s.autobrakeOn = true; }
  if (s.reverseSel && s.onGround) m.spoilerCmd = true;
  if (s.autobrake !== 'RTO' || !s.onGround) s.autobrakeOn = false;
  const travel = dt / ac.spoilerTravelS, rev = dt / ac.reverseDeployS, lag = dt / (ac.brakeLagS + dt), auto = s.autobrakeOn ? 1 : 0;
  s.spoilers = clamp(s.spoilers + (m.spoilerCmd ? travel : -travel), 0, 1);
  s.rev = clamp(s.rev + (s.reverseSel && s.onGround ? rev : -rev), 0, 1);
  m.brakeL += (Math.max(auto, s.brake.l) - m.brakeL) * lag;
  m.brakeR += (Math.max(auto, s.brake.r) - m.brakeR) * lag;
}
