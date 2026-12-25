// Moments of a takeoff, in the order they happen: for the calls, the marks of the replay and the grade. Pure JS.
import { FLAPS_TAKEOFF, V } from './aircraft-737.js';

/** @typedef {{ t: number, id: string, data: any }} TkoEvent */
/** @param {(e: TkoEvent) => void} emit each one once per run */
export function createEvents(emit) {
  /** @type {Set<string>} */
  const done = new Set();
  const once = (/** @type {any} */ s, /** @type {string} */ id, /** @type {any} */ when, data = null) => { if (when && !done.has(id)) { done.add(id); emit({ t: s.t, id, data }); } };
  return {
    /** Call it after every step. @param {import('./schema.js').TkoState} s */
    update(s) {
      const rolling = s.onGround && s.phase !== 'reject';
      once(s, 'kt80', rolling && s.ias >= 80); once(s, 'v1', rolling && s.ias >= V.v1); once(s, 'rotate', rolling && s.ias >= V.vr);
      once(s, 'reject', s.phase === 'reject' && !s.liftoff);
      if (s.liftoff) {
        once(s, 'liftoff', true, { ...s.liftoff, from: s.rotation }); once(s, 'ft35', s.at35, s.at35); once(s, 'positiveRate', s.vs > 300 && s.radioAlt > 35);
        once(s, 'gearLever', !s.gearSel); once(s, 'gearUp', s.gear === 0); once(s, 'flapsUp', s.flaps === 0);
      }
      once(s, 'flapsMove', s.flapSel < FLAPS_TAKEOFF, { ft: s.radioAlt, kt: s.ias, ground: s.onGround });
      if (s.outcome) once(s, `end:${s.outcome}`, true);
    },
    reset() { done.clear(); },
  };
}
