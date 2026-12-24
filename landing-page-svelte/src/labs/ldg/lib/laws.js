// Fly-by-wire control laws of the A320 (plain JS, called by the airliner model every step).
import { AC, G } from './aircraft-a320.js';
import { ASSIST_FT, mem } from '../../shared/flight/jet-systems.js';

const DEG = 180 / Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** @typedef {import('../../shared/flight/jet-systems.js').Mem} Mem */
/** @typedef {import('../../shared/flight/jet-systems.js').Air} Air */
export { mem };

/** Pitch-rate command, deg/s. Sets s.law and s.warn.lowEnergy. @param {import('./schema.js').LdgState} s @param {Mem} m @param {Air} air */
export function pitchLaw(s, m, air) {
  const stick = s.stick.pitch;
  s.warn.lowEnergy = false;
  if (m.flare && !s.onGround && s.radioAlt > 100) m.flare = false;
  if (!m.flare && s.radioAlt < AC.flareArmFt) { m.flare = true; m.theta50 = s.pitch; }
  if (s.onGround) {
    s.law = 'ground'; m.fpaRef = null;
    return stick * AC.groundPitchRate * Math.min(1, air.qbar / AC.groundQbarRef);
  }
  if (m.flare) {
    s.law = 'flare'; m.fpaRef = null;
    const biased = s.radioAlt < AC.flareBiasFromFt && s.pitch > AC.flareBiasTargetDeg;
    const qc = stick * AC.flareRate - (biased ? Math.max(0, m.theta50 - AC.flareBiasTargetDeg) / AC.flareBiasS : 0);
    return Math.min(qc, (air.alphaMax - s.aoa) / 0.6); // the angle-of-attack protection stays active
  }
  s.law = 'normal';
  // Load-factor demand around the held flight path: the reference moves with the demand, so a released stick keeps
  // the path (without it, any small lift error would accumulate as a path drift).
  const V = Math.max(30, air.V), W = AC.massKg * G, rate = (G / V) * DEG; // deg/s per g
  const nzc = Math.min(AC.nzMaxFlaps, 1 + stick * (stick > 0 ? AC.nzUp : AC.nzDown));
  if (m.fpaRef === null) m.fpaRef = s.fpa;
  m.fpaRef += (nzc - 1) * rate * m.dt;
  m.fpaRef = clamp(m.fpaRef, s.fpa - 1.5, s.fpa + 1.5);
  let nz = nzc + ((m.fpaRef - s.fpa) * AC.pathHold) / rate;
  const lift = nz * W * Math.cos(s.fpa / DEG) / Math.cos(Math.min(Math.abs(s.bank), AC.bankHold) / DEG) - air.thrustUp;
  let cl = lift / (air.qS * air.clGain * air.lossK);
  const cap = 0.92 * air.clMax;
  if (cl > cap) {
    nz = (nz * cap) / cl; cl = cap; m.fpaRef = s.fpa;
    if (stick > -0.05) s.warn.lowEnergy = true;
  }
  // Working on the angle of attack keeps this right in wind and in a turn.
  return ((cl / AC.clAlpha + air.alpha0 - s.aoa) / 0.6 + rate * (nz - 1)) * Math.cos(s.bank / DEG);
}

const authority = (/** @type {Air} */ air) => Math.min(1, air.qbar / AC.groundQbarRef);

/** Bank-rate command, deg/s. @param {import('./schema.js').LdgState} s @param {Mem} m @param {Air} air */
export function rollLaw(s, m, air) {
  const stick = s.stick.roll, b = s.bank;
  if (s.onGround) return stick * 10 * authority(air);
  let pc = stick * AC.rollRate;
  if (Math.abs(stick) < 0.02) {
    // Released: the bank stays, or comes back to the largest one that is held.
    pc = Math.abs(b) > AC.bankHold ? -Math.sign(b) * Math.min(5, Math.abs(b) - AC.bankHold) : 0;
    // Close to the ground the rudder assist also keeps the wings nearly level, a little into the wind.
    if (s.assist.rudder && s.radioAlt < ASSIST_FT) pc = clamp((clamp(0.55 * s.slip, -3, 3) - b) * 1.5, -5, 5);
  }
  return clamp(pc, (-AC.bankMax - b) / 0.5, (AC.bankMax - b) / 0.5);
}

/** Heading-rate command in flight, deg/s: the pedals ask for a sideslip and turns are coordinated. @param {import('./schema.js').LdgState} s @param {Mem} m @param {Air} air */
export function yawLaw(s, m, air) {
  const slip = -s.rudder * AC.betaMaxDeg * authority(air);
  return ((G * Math.tan(clamp(s.bank, -AC.bankMax, AC.bankMax) / DEG)) / Math.max(30, air.V)) * DEG + (s.slip - slip) / AC.tauBeta;
}
