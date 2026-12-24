// Moments of a takeoff, in the order they happen: for the calls on screen and, later, the sounds and the grade. Pure JS.
import { V } from './aircraft-737.js';

/** @typedef {{ t: number, id: string }} TkoEvent */
/** @param {(e: TkoEvent) => void} emit each one once per run */
export function createEvents(emit) {
  /** @type {Set<string>} */
  const done = new Set();
  const once = (s, id, when) => { if (when && !done.has(id)) { done.add(id); emit({ t: s.t, id }); } };
  return {
    /** Call it after every step. @param {import('./schema.js').TkoState} s */
    update(s) {
      const rolling = s.onGround && s.phase !== 'reject';
      once(s, 'kt80', rolling && s.ias >= 80); once(s, 'v1', rolling && s.ias >= V.v1); once(s, 'rotate', rolling && s.ias >= V.vr);
      once(s, 'reject', s.phase === 'reject' && !s.liftoff);
      if (s.liftoff) {
        once(s, 'liftoff', true); once(s, 'positiveRate', s.vs > 300 && s.radioAlt > 35);
        once(s, 'gearUp', s.gear === 0); once(s, 'flapsUp', s.flaps === 0);
      }
      if (s.outcome) once(s, s.outcome, true);
    },
    reset() { done.clear(); },
  };
}
