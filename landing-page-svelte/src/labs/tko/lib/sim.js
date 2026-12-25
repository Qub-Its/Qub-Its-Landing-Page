// Flight model of the takeoff simulator: the shared airliner model with the 737's numbers and controls, and the moments of a takeoff.
import { AC737 } from './aircraft-737.js';
import { groundSystems, pitchLaw, rollLaw, yawLaw } from './laws.js';
import { createJet } from '../../shared/flight/jet.js';
import { SQ07 } from '../../shared/world/runway.js';

export { DT } from '../../shared/flight/jet.js';
/** @typedef {import('./schema.js').TkoState} TkoState */

/** How a takeoff ends, apart from the damage. @param {TkoState} s */
function outcomes(s) {
  if (s.phase === 'reject' && s.onGround && s.gs < 3) return 'stopped';
  return s.liftoff && s.endFt !== null && s.radioAlt >= s.endFt ? 'complete' : null;
}

const jet = createJet({ aircraft: AC737, runway: SQ07.runway, laws: { pitch: pitchLaw, roll: rollLaw, yaw: yawLaw, ground: groundSystems }, outcomes });
/** RUNWAY is the runway in use; setRunway() replaces its content and keeps the object. */
export const { runway: RUNWAY, setRunway, refresh, placeOnRunway, phys, wheelHeights, rudderAssist,
  setStick, setRudder, setLever, setReverse, setBrakes, setFlaps, setGear, setAutobrake } = jet;

/** Speed that the released yoke holds, kt. @param {TkoState} s @param {number} kt */
export function setTrim(s, kt) { if (Number.isFinite(kt)) s.trim = Math.min(320, Math.max(120, kt)); }

/** Above this speed, closing the thrust on the ground is a rejected takeoff, kt. */
const ROLLING_KT = 20;
/** @param {TkoState} s @returns {import('./schema.js').Phase} */
function phaseOf(s) {
  if (s.onGround && s.lever < 0.05 && (s.phase === 'reject' || s.gs > ROLLING_KT)) return 'reject';
  if (!s.onGround) return s.liftoff && s.gear === 0 && s.flaps === 0 ? 'clean' : 'climb';
  if (s.rotation && s.pitch > 1) return 'rotate';
  return s.gs > 2 && s.lever >= 0.05 ? 'roll' : s.phase === 'reject' || s.gs < 2 ? 'set' : s.phase;
}

/** The nose is coming up: this far above its attitude on three wheels, deg. */
const NOSE_UP = 1;
/** Lift-offs not confirmed yet. @type {WeakMap<object, NonNullable<TkoState['liftoff']>>} */
const leaving = new WeakMap();
/** Advances the state in place. @param {TkoState} s @param {number} dt */
export function step(s, dt) {
  if (s.paused || s.outcome || !(dt > 0)) return;
  s.phase = phaseOf(s);
  jet.step(/** @type {any} */ (s), dt);
  if (s.radioAlt < 100) {
    s.tailMinM = Math.min(s.tailMinM, wheelHeights(s).tail);
    if (s.pitch > s.maxPitch) s.maxPitch = s.pitch;
  }
  if (!s.rotation && s.pitch > NOSE_UP && s.onGround) s.rotation = { t: s.t, along: s.along, ias: s.ias };
  // The nose went back down on its wheel: that was not the rotation.
  else if (s.rotation && !s.liftoff && s.wow.n) s.rotation = null;
  // The wheels leave when they carry no weight; it counts once there is air under them.
  if (!s.liftoff) {
    const from = s.rotation, dtRot = from ? s.t - from.t : 0;
    if (s.onGround) leaving.delete(s);
    else if (!leaving.has(s)) leaving.set(s, { t: s.t, along: s.along, ias: s.ias, pitch: s.pitch, rate: dtRot > 0.2 ? (s.pitch - NOSE_UP) / dtRot : 0 });
    if (s.radioAlt > 0.5) { s.liftoff = leaving.get(s) ?? null; leaving.delete(s); }
  }
  if (!s.at35 && s.radioAlt >= 35) s.at35 = { ias: s.ias, along: s.along };
}
