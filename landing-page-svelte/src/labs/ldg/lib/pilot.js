// Reference pilot: flies the approach, flares, lands and stops with the same inputs a person has. Used by the Node
// checks and by ?autopilot=1. Phase 0: longitudinal.
import { AC } from './aircraft-a320.js';
import { RUNWAY, setLever, setReverse, setStick } from './sim.js';

const LEAD = 0.3;
const RAD = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Height error to the glide path at the pilot's eye, m (+ = the aircraft is below the path). */
export function belowPath(s) {
  const p = s.pitch * RAD;
  const eye = s.h + AC.eye[0] * Math.sin(p) - AC.eye[2] * Math.cos(p);
  return (RUNWAY.aimM - s.along - AC.eye[0]) * Math.tan(RUNWAY.gpDeg * RAD) - eye;
}

/**
 * One control update; call it before every step.
 * @param {import('./schema.js').LdgState} s
 * @param {{ idle?: boolean, reverse?: boolean, flare?: boolean }} [o] switches used by the checks
 */
export function flyReference(s, { idle = true, reverse = true, flare = true } = {}) {
  if (s.touchdown) {
    setStick(s, -0.1, 0);
    if (reverse) setReverse(s, s.gs > 70);
    return;
  }
  if (idle && s.radioAlt < 20 && s.lever > 0) setLever(s, 0);
  if (s.radioAlt < AC.flareBiasFromFt) {
    const target = -(1.5 + 0.25 * s.radioAlt) * 60;
    // The sink rate expected LEAD seconds ahead (1 g more = 1,930 ft/min per second): without it the pull arrives late
    // and the aircraft balloons.
    const ahead = s.vs + 1930 * (s.nz - 1) * LEAD;
    setStick(s, flare ? clamp(0.12 + 0.0016 * (target - ahead) - 0.06 * s.q, -0.2, 1) : 0, 0);
  } else setStick(s, clamp((-3 + 0.12 * belowPath(s) - s.fpa) * 0.25, -1, 1), 0);
}
