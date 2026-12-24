// Control laws and ground systems of the landing simulator (plain JS, called by sim.js every step).
// Phase 0: the longitudinal part. The roll and yaw laws return 0 until Task 1.4.
import { AC, AUTOBRAKE, G } from './aircraft-a320.js';

const DEG = 180 / Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** @typedef {ReturnType<typeof fresh>} Mem  per-run memory that is not part of the LdgState contract */
const fresh = () => ({
  flare: false, theta50: 0, // flare law latch and memorised attitude
  fpaRef: /** @type {number|null} */ (null), // flight path held by the normal law
  thrTrim: 0.28, thrInt: 0, // autothrust: trim thrust and integral
  spoilerCmd: false, spoilerT: 0, // ground spoilers latch and time since they extended
  brake: 0, brakeInt: 0, decel: 0, // brake pressure, autobrake integral, measured deceleration (m/s²)
  flown: false, wasOnGround: false, airborneAfterTd: false,
  accel: 0, // filtered airspeed rate (kt/s)
  dt: 1 / 120, // the current step
});
const memory = new WeakMap();

/** @param {object} s @returns {Mem} */
export function mem(s) {
  let m = memory.get(s);
  if (!m) memory.set(s, (m = fresh()));
  return m;
}
export function resetMem(s) { memory.set(s, fresh()); }

/**
 * Air data the laws need, filled by sim.js: qS = qbar·S (N), V (m/s), qbar (Pa), clMax, alpha0 (deg), alphaMax (deg),
 * clGain (ground-effect lift factor), lossK (1 − spoiler loss), thrustUp = thrust along the lift axis (N).
 * @typedef {{ qS: number, V: number, qbar: number, clMax: number, alpha0: number, alphaMax: number, clGain: number, lossK: number, thrustUp: number }} Air
 */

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
  const target = s.fpa + cl / AC.clAlpha + air.alpha0;
  return (target - s.pitch) / 0.6 + rate * (nz - 1);
}

/** Bank-rate command, deg/s (Task 1.4). */
export function rollLaw(s, m, air) { return 0; }
/** Heading-rate command in flight, deg/s (Task 1.4). */
export function yawLaw(s, m, air) { return 0; }

/** Thrust fraction command while the autothrust holds the speed. @param {import('./schema.js').LdgState} s @param {Mem} m */
export function autothrust(s, m, dt) {
  const e = s.athr.target - s.ias, raw = m.thrTrim + 0.02 * e + m.thrInt;
  if ((raw < 0.9 || e < 0) && (raw > AC.idleFlight || e > 0)) m.thrInt = clamp(m.thrInt + 0.004 * e * dt, -0.3, 0.6);
  return clamp(raw, 0, 0.9);
}

/** Ground spoilers, autobrake and reverser gating. Writes s.spoilers, s.autobrakeOn and the brake pressure m.brake. */
export function groundSystems(s, m, dt) {
  // Once extended they stay out through a skip; advancing the lever stows them.
  const idle = s.lever < 0.05;
  if (s.onGround && ((s.spoilersArmed && idle) || s.reverseSel)) m.spoilerCmd = true;
  if (!idle) { m.spoilerCmd = false; s.reverseSel = false; }
  const step = dt / AC.spoilerTravelS;
  s.spoilers = clamp(s.spoilers + (m.spoilerCmd ? step : -step), 0, 1);
  m.spoilerT = m.spoilerCmd ? m.spoilerT + dt : 0;
  const rev = dt / AC.reverseDeployS;
  s.rev = clamp(s.rev + (s.reverseSel && s.onGround ? rev : -rev), 0, 1);
  const pedal = Math.max(s.brake.l, s.brake.r);
  const target = AUTOBRAKE[s.autobrake];
  s.autobrakeOn = target > 0 && s.onGround && m.spoilerT > 2 && pedal <= 0.1;
  let cmd = pedal;
  if (s.autobrakeOn) {
    const e = target - m.decel;
    m.brakeInt = clamp(m.brakeInt + 0.35 * e * dt, 0, 1);
    cmd = clamp(0.12 * e + m.brakeInt, 0, 1);
  } else m.brakeInt = 0;
  m.brake += ((cmd - m.brake) * dt) / (AC.brakeLagS + dt);
}
