// Reference pilot: flies the approach, flares, lands and stops with the same inputs a person has. Used by the Node
// checks and by ?autopilot=1.
import { AC } from './aircraft-a320.js';
import { rudderAssist } from './laws.js';
import { RUNWAY, setFlaps, setGear, setLever, setReverse, setRudder, setStick } from './sim.js';

const LEAD = 0.3;
const RAD = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Height error to the glide path at the pilot's eye, m (+ = the aircraft is below the path). */
export function belowPath(s) {
  const p = s.pitch * RAD;
  const eye = s.h + AC.eye[0] * Math.sin(p) - AC.eye[2] * Math.cos(p);
  return (RUNWAY.aimM - s.along - AC.eye[0]) * Math.tan(RUNWAY.gpDeg * RAD) - eye;
}

/** Roll stick that brings the aircraft to the centre line: distance → track → bank → stick. */
function rollStick(s) {
  const low = s.radioAlt < 100, to = clamp(-s.cross * (low ? 0.25 : 0.12), -12, 12), track = ((s.track - RUNWAY.hdg + 540) % 360) - 180;
  // While the nose is lined up with the runway, the into-wind bank cancels the push of the sideslip.
  const bank = clamp((to - track) * (low ? 1.5 : 1.2), low ? -4 : -15, low ? 4 : 15) + (s.radioAlt < AC.flareBiasFromFt ? clamp(0.55 * s.slip, -3, 3) : 0);
  return clamp((bank - s.bank) * 0.12 - s.p * 0.03, -1, 1);
}

/**
 * One control update; call it before every step.
 * @param {import('./schema.js').LdgState} s
 * @param {{ idle?: boolean, reverse?: boolean, flare?: boolean, decrab?: boolean }} [o] switches used by the checks
 */
export function flyReference(s, { idle = true, reverse = true, flare = true, decrab = true } = {}) {
  setRudder(s, decrab ? rudderAssist(s) : 0); // no effect while the assist is on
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
    setStick(s, flare ? clamp(0.12 + 0.0016 * (target - ahead) - 0.06 * s.q, -0.2, 1) : 0, rollStick(s));
  } else setStick(s, clamp((-3 + 0.12 * belowPath(s) - s.fpa) * 0.25, -1, 1), rollStick(s));
}

/** Same pilot, handling the thrust as well: holds the approach speed. @param {import('./schema.js').LdgState} s */
function flyManual(s) {
  // Close to the lever setting that keeps this speed on a 3° path; the trend stands for the lag of the engines.
  if (!s.touchdown && s.radioAlt >= 20) setLever(s, clamp(0.28 + 0.03 * (s.speeds.vapp - s.ias) - 0.015 * s.iasTrend, 0.06, 0.8));
  flyReference(s);
}
/** Goes around at 500 ft: thrust, nose, one step of flap, gear. @param {import('./schema.js').LdgState} s */
function flyGoAround(s) {
  const away = s.lever === 1;
  if (!away && s.radioAlt < 500) setLever(s, 1);
  setStick(s, away ? clamp((7 - s.fpa) * 0.2, -0.3, 0.7) : 0, rollStick(s));
  if (away && s.vs > 400 && s.flapSel > 3) setFlaps(s, 3);
  if (away && s.vs > 700) setGear(s, false);
}
/** Who flies each kind of demonstration. @type {Record<string, (s: import('./schema.js').LdgState) => void>} */
export const PILOTS = { land: (s) => flyReference(s), manual: flyManual, goAround: flyGoAround };
