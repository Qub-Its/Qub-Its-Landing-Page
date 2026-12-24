// Per-run memory, autothrust, ground systems and the pedals' assist of the airliner model (pure, called by jet.js every step).
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const turnBy = (/** @type {number} */ to, /** @type {number} */ from) => ((to - from + 540) % 360) - 180;

/** @typedef {ReturnType<typeof fresh>} Mem  per-run memory that is not part of the state */
const fresh = () => ({
  flare: false, theta50: 0, // flare law latch and memorised attitude
  fpaRef: /** @type {number|null} */ (null), // flight path held by the normal law
  thrTrim: 0.28, thrInt: 0, // autothrust: trim thrust and integral
  spoilerCmd: false, spoilerT: 0, // ground spoilers latch and time since they extended
  brakeL: 0, brakeR: 0, brakeInt: 0, decel: 0, // brake pressures, autobrake integral, measured deceleration (m/s²)
  flown: false, wasOnGround: false, airborneAfterTd: false,
  contact: false, impactT: 0, // main gear touching, and when the latest impact began
  accel: 0, // filtered airspeed rate (kt/s)
  dt: 1 / 120, // the current step
  wind: /** @type {ReturnType<typeof import('./wind.js').createWind>|null} */ (null), // gust generator of this run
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
 * Air data the laws need, filled by jet.js: qS = qbar·S (N), V (m/s, through the air), qbar (Pa), clMax, alpha0 (deg), alphaMax (deg),
 * clGain (ground-effect lift factor), lossK (1 − spoiler loss), thrustUp = thrust along the lift axis (N).
 * @typedef {{ qS: number, V: number, qbar: number, clMax: number, alpha0: number, alphaMax: number, clGain: number, lossK: number, thrustUp: number }} Air
 */

export const ASSIST_FT = 30;
/** Pedals of the rudder assist, −1…1: neutral on the approach, nose onto the runway below 30 ft, centre line on the ground.
 *  @param {any} s @param {number} hdg of the runway */
export function rudderAssist(s, hdg) {
  if (s.onGround) return clamp((turnBy(hdg + clamp(-0.4 * s.cross, -4, 4), s.track) + 0.5 * turnBy(hdg, s.hdg)) * 0.1 - 0.12 * s.r, -1, 1);
  return s.radioAlt < ASSIST_FT ? clamp(turnBy(hdg, s.hdg) * 0.15, -1, 1) : 0;
}

/** Thrust fraction command while the autothrust holds the speed. @param {any} AC @param {any} s @param {Mem} m @param {number} dt */
export function autothrust(AC, s, m, dt) {
  const e = s.athr.target - s.ias, raw = m.thrTrim + 0.02 * e + m.thrInt;
  if ((raw < 0.9 || e < 0) && (raw > AC.idleFlight || e > 0)) m.thrInt = clamp(m.thrInt + 0.004 * e * dt, -0.3, 0.6);
  return clamp(raw, 0, 0.9);
}

/** Ground spoilers, autobrake and reverser gating. Writes s.spoilers, s.autobrakeOn and the brake pressures m.brakeL and m.brakeR.
 *  @param {any} AC @param {any} s @param {Mem} m @param {number} dt */
export function groundSystems(AC, s, m, dt) {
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
  const target = AC.autobrake[s.autobrake];
  s.autobrakeOn = target > 0 && s.onGround && m.spoilerT > 2 && pedal <= 0.1;
  let auto = 0;
  if (s.autobrakeOn) {
    const e = target - m.decel;
    m.brakeInt = clamp(m.brakeInt + 0.35 * e * dt, 0, 1);
    auto = clamp(0.12 * e + m.brakeInt, 0, 1);
  } else m.brakeInt = 0;
  const lag = dt / (AC.brakeLagS + dt);
  m.brakeL += (Math.max(auto, s.brake.l) - m.brakeL) * lag;
  m.brakeR += (Math.max(auto, s.brake.r) - m.brakeR) * lag;
}
