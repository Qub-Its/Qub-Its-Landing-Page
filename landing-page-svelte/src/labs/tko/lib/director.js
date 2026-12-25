// What the flight director asks for during the takeoff and the first climb, and the pitch that must not be exceeded. Pure JS.
import { AC737 as AC, TAIL_DEG, V } from './aircraft-737.js';

/** Where the nose goes down to accelerate and the flaps start to come up, ft above the runway. */
export const ACCEL_FT = 1000;
/** Speeds of the climb, kt: with the takeoff flaps, and clean. */
export const CLIMB_KT = V.v2 + 17, CLEAN_KT = 210;
/** Speeds for the next flap position, kt: from 5 to 1, and from 1 to UP. */
export const FLAP_KT = { '1': 175, UP: 195 };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/**
 * Speed and attitude to hold. On the runway the bars stay down until VR, so that nobody pulls early.
 * @param {import('./schema.js').TkoState} s @param {{ pitch: number, ias: number, shown: boolean }} out
 * @param {{ targetKt: number, targetFt: number }|null} [guide] a published departure: its speed, and the altitude to level off at
 */
export function director(s, out, guide = null) {
  const clean = guide?.targetKt ?? CLEAN_KT;
  out.ias = s.radioAlt < ACCEL_FT ? CLIMB_KT : clean;
  out.shown = s.phase !== 'reject';
  if (s.onGround) out.pitch = s.ias < V.vr - 1 ? 0 : 15;
  // Too fast: raise the nose; too slow: lower it. While accelerating, about half the climb is given away.
  else if (s.radioAlt < ACCEL_FT) out.pitch = clamp(15 + (s.ias - CLIMB_KT) * 0.35, 8, 20);
  else out.pitch = clamp(11 + (s.ias - clean) * 0.2, 7, 16);
  if (guide && !s.onGround) {
    // Near the altitude, the path flattens with the height that is left.
    const path = clamp(((guide.targetFt - s.alt) * 0.3048 * 0.08 * 57.3) / Math.max(40, s.tas * 0.514444), -4, 25);
    out.pitch = Math.min(out.pitch, s.pitch - s.fpa + path);
  }
  return out;
}

/** Attitude not to exceed, deg: the tail on the runway, the stall warning in the air. @param {import('./schema.js').TkoState} s */
export const pitchLimit = (s) => (s.onGround || s.radioAlt < 5 ? TAIL_DEG : s.pitch + stallAoa(s) - s.aoa);
/** Angle of attack of the stick shaker, deg. */
function stallAoa(s) {
  const i = Math.min(AC.flaps.length - 2, Math.floor(s.flaps)), a = (/** @type {Record<string, number>} */ t) => t[AC.flaps[i]] + (t[AC.flaps[i + 1]] - t[AC.flaps[i]]) * (s.flaps - i);
  const cl = (2 * AC.massKg * 9.80665) / (1.225 * AC.wingM2 * ((a(AC.vls) / 1.23) * 0.514444) ** 2);
  return cl / AC.clAlpha + a(AC.alpha0) - 2.5;
}
