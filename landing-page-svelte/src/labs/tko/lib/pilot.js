// Reference pilot of the takeoff: rolls, rotates, climbs and cleans up with the inputs a person has. Where to go is given by
// the caller. Used by the Node checks and by ?autopilot=1.
import { AC737 as AC, FLAPS_TAKEOFF, G, KT, V } from './aircraft-737.js';
import { pathRate, trimmedAoa } from './laws.js';
import { ACCEL_FT, CLEAN_KT, CLIMB_KT } from './director.js';
import { phys, rudderAssist, setBrakes, setFlaps, setGear, setLever, setReverse, setRudder, setStick, setTrim } from './sim.js';

const DEG = 180 / Math.PI, W = AC.massKg * G;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const turnBy = (to, from) => ((to - from + 540) % 360) - 180;
/** Rotation rate, deg/s, and the attitude it leads to. */
export const ROTATE_RATE = 2.5, CLIMB_PITCH = 15;
/** Flaps go up one step at these speeds: from 5 to 1, and from 1 to UP; not below 1,000 ft. */
const CLEAN = [{ from: FLAPS_TAKEOFF, to: 1, kt: 175 }, { from: 1, to: 0, kt: 195 }], CLEAN_FT = 1000;

/** Yoke that gives a pitch rate in the air. @param {import('./schema.js').TkoState} s @param {number} q deg/s */
function yokeFor(s, q) {
  const i = Math.floor(Math.min(7, s.flaps)), a = (/** @type {number} */ k) => AC.alpha0[AC.flaps[k]], alpha0 = a(i) + (a(i + 1) - a(i)) * (s.flaps - i);
  const more = s.aoa + (AC.tauAoa * (q - pathRate(s))) / Math.cos(s.bank / DEG) - trimmedAoa(s, { alpha0, thrustUp: phys.thrustN(s) * Math.sin(s.aoa / DEG) });
  return clamp(more / (more > 0 ? AC.yokeUp : AC.yokeDown), -1, 1);
}

/**
 * One control update; call it before every step.
 * @param {import('./schema.js').TkoState} s
 * @param {{ hdg?: number, track?: number, alt: number, ias: number }} target where to go once in the air: heading or track, deg
 *   (neither = the track at lift-off), altitude above sea level, ft, and speed, kt
 * @param {number} dt
 */
export function fly(s, target, dt) {
  setRudder(s, s.onGround || s.radioAlt < 30 ? rudderAssist(s) : 0); // no effect while the aid is on
  if (s.onGround && !s.liftoff) {
    setLever(s, 1);
    const rate = clamp(ROTATE_RATE - (s.pitch > 7 ? (s.pitch - 7) * 0.4 : 0), 0, ROTATE_RATE);
    setStick(s, s.ias >= V.vr || s.rotation ? clamp(rate / AC.groundPitchRate + 0.25 * (rate - s.q), 0, 0.8) : 0, 0);
    return;
  }
  // Which way.
  const want = target.track ?? target.hdg ?? null, now = target.track !== undefined ? s.track : s.hdg;
  const bank = want === null || s.radioAlt < 50 ? 0 : clamp(turnBy(want, now) * 1.2, -30, 30);
  setStick(s, s.stick.pitch, clamp((bank - s.bank) * 0.1 - s.p * 0.03, -1, 1));
  if (s.vs > 300 && s.radioAlt > 50) setGear(s, false);
  // The initial climb: 15° until the speed says otherwise.
  const start = s.radioAlt < 400 && s.t - (s.liftoff?.t ?? 0) < 12;
  const kt = start ? Math.max(target.ias, V.v2 + 15) : target.ias;
  if (s.radioAlt > CLEAN_FT) { const c = CLEAN.find((x) => x.from === s.flapSel); if (c && s.ias > c.kt && kt > c.kt) setFlaps(s, c.to); }
  setTrim(s, s.trim + clamp(kt - s.trim, -4 * dt, 4 * dt));
  // Height and speed share the energy: the thrust gives it and the pitch divides it.
  const accel = clamp((kt - s.ias) * 0.12, -1.5, 1.5), spare = (kn) => Math.asin(clamp((kn - phys.dragN(s)) / W - (accel * KT) / G, -0.3, 0.3)) * DEG;
  const level = clamp(((target.alt - s.alt) * 0.3048 * 0.08 * DEG) / Math.max(40, s.tas * KT), -6, 25), full = spare(phys.thrustN({ ...s, thr: 1 }));
  setLever(s, level > full ? 1 : clamp((phys.dragN(s) + W * (Math.sin(level / DEG) + (accel * KT) / G)) / phys.thrustN({ ...s, thr: 1 }), 0.05, 1));
  const path = Math.min(level, spare(phys.thrustN(s)));
  const q = start ? clamp((CLIMB_PITCH - s.pitch) * 0.8, -2, ROTATE_RATE) : clamp((path - s.fpa) * 0.5, -2, 2);
  setStick(s, yokeFor(s, q), s.stick.roll);
}

/** Whole takeoffs, for the demonstrations: call one before every step. @type {Record<string, (s: import('./schema.js').TkoState, dt: number, o?: { warnKt?: number }) => void>} */
export const PILOTS = {
  /** Straight ahead: takeoff speed up to 1,000 ft, then clean up. */
  takeoff: (s, dt) => fly(s, { alt: 9000, ias: s.radioAlt < ACCEL_FT ? CLIMB_KT : CLEAN_KT }, dt),
  /** Gives up a moment after the warning at `warnKt`. */
  reject(s, dt, { warnKt = 70 } = {}) {
    if (s.phase !== 'reject' && s.ias < warnKt + 4) { PILOTS.takeoff(s, dt); return; }
    setLever(s, 0); setReverse(s, true); setBrakes(s, 1, 1); setStick(s, 0, 0); setRudder(s, rudderAssist(s));
  },
};
