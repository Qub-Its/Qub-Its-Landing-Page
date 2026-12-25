// What the single button of the touch screen does at each moment (pure).
import { V } from './aircraft-737.js';
import { ACCEL_FT, FLAP_KT } from './director.js';

/** Action of the shared input layer behind each one; `brake` is held, the others are pressed. */
export const TOUCH_INPUT = { toga: 'toga', idle: 'throttleIdle', brake: 'brake', gear: 'gearToggle', flaps: 'flapsUp' };
/** @param {import('./schema.js').TkoState} s @returns {keyof typeof TOUCH_INPUT|null} */
export function touchAction(s) {
  if (s.phase === 'reject') return 'brake';
  if (s.onGround && !s.liftoff) return s.lever < 0.9 ? 'toga' : s.ias < V.v1 ? 'idle' : null; // after V1 the takeoff goes on
  if (s.gearSel) return s.vs > 300 && s.radioAlt > 35 ? 'gear' : null;
  // Each step at its speed; the button may be used a little early, as with the keys.
  return s.radioAlt > ACCEL_FT && s.flapSel > 0 && s.ias >= (s.flapSel > 1 ? FLAP_KT['1'] : FLAP_KT.UP) - 2 ? 'flaps' : null;
}
