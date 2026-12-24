// Moments of a run, in the order they happen: used by the replay, the callouts, the sounds and the debrief. Pure JS.
import { AC, MS_TO_FPM } from './aircraft-a320.js';

export const EVENT_IDS = ['gate1000', 'gate500', 'ra100', 'ra50', 'ra30', 'ra20', 'ra10', 'retard', 'threshold', 'flareStart', 'thrustIdle', 'touchdown', 'bounce', 'spoilers',
  'noseDown', 'reversers', 'brakes', 'kt60', 'stopped', 'goAround', 'tailStrike', 'offRunway', 'overrun', 'gearUp', 'crash'];
const HEIGHTS = /** @type {const} */ ([['gate1000', 1000], ['gate500', 500], ['ra100', 100], ['ra50', 50], ['ra30', 30], ['ra20', 20], ['ra10', 10]]);

/** @typedef {{ t: number, id: string, data: any }} LdgEvent */

/**
 * Each event is emitted once per run, except `retard` (20 and 10 ft) and `bounce`. `touchdown` carries the Touchdown record
 * and `bounce` { n, maxFt }; both objects keep being completed after the event.
 * @param {(e: LdgEvent) => void} emit
 */
export function createEvents(emit) {
  /** @type {Set<string>} */
  const done = new Set();
  let ra = NaN, pitch60 = NaN, bounces = 0, nose = 0, leverUp = false;
  let bounce = /** @type {{ n: number, maxFt: number }|null} */ (null);
  const say = (s, id, data = null) => { done.add(id); emit({ t: s.t, id, data }); };
  const once = (s, id, data = null) => { if (!done.has(id)) say(s, id, data); };
  return {
    /** Call it after every step. @param {import('./schema.js').LdgState} s */
    update(s) {
      const before = ra, td = s.touchdown;
      ra = s.radioAlt;
      if (!td) {
        for (const [id, ft] of HEIGHTS) if (before > ft && ra <= ft) {
          once(s, id);
          if ((ft === 20 || ft === 10) && s.lever >= 0.05) say(s, 'retard', { ft });
        }
        if (s.along >= 0) once(s, 'threshold');
        if (ra > 60) pitch60 = s.pitch; else if (s.pitch > pitch60 + 1) once(s, 'flareStart');
        if (s.lever >= 0.05) leverUp = true; else if (leverUp) once(s, 'thrustIdle');
      } else {
        once(s, 'touchdown', td);
        if (s.bounces > bounces) { bounces = s.bounces; bounce = { n: bounces, maxFt: ra }; say(s, 'bounce', bounce); }
        if (bounce) { if (s.onGround) bounce = null; else if (ra > bounce.maxFt) bounce.maxFt = ra; }
        if (s.spoilers > 0.05) once(s, 'spoilers');
        if (s.legs.n.c > 0) once(s, 'noseDown', { vs: Math.max(0, nose) });
        if (s.rev > 0.1) once(s, 'reversers');
        if (s.autobrakeOn || s.brake.l > 0.1 || s.brake.r > 0.1) once(s, 'brakes');
        if (s.gs < 60) once(s, 'kt60');
      }
      // Sink rate of the nose wheel just before it touches: the aircraft's plus the one from lowering the nose.
      nose = -(s.vz + ((s.q * Math.PI) / 180) * AC.gear.n.at[0]) * MS_TO_FPM;
      if (s.outcome) { if (s.outcome === 'landed') once(s, 'stopped', { along: s.along, cross: s.cross }); else once(s, s.outcome); }
    },
    reset() { done.clear(); ra = pitch60 = NaN; bounces = nose = 0; leverUp = false; bounce = null; },
  };
}
