// Flight model of the landing simulator: the shared airliner model with the A320's numbers and laws. Units and axes: schema.js.
import { AC } from './aircraft-a320.js';
import { pitchLaw, rollLaw, yawLaw } from './laws.js';
import { createJet } from '../../shared/flight/jet.js';
import { SQ07 } from '../../shared/world/runway.js';

export { DT } from '../../shared/flight/jet.js';

/** How a landing ends, apart from the damage. @param {import('./schema.js').LdgState} s */
function outcomes(s) {
  if (s.touchdown && s.onGround && s.gs < 3) return 'landed';
  return s.lever === 1 && s.vz > 0 && s.radioAlt > s.goAroundFt ? 'goAround' : null;
}

/** RUNWAY is the runway in use; setRunway() replaces its content and keeps the object. */
export const { runway: RUNWAY, setRunway, step, refresh, trimFor, placeOnPath, placeOnRunway, phys, wheelHeights, rudderAssist,
  setStick, setRudder, setLever, setReverse, setBrakes, setFlaps, setGear, armSpoilers, setAutobrake, setAthr } =
  createJet({ aircraft: AC, runway: SQ07.runway, laws: { pitch: pitchLaw, roll: rollLaw, yaw: yawLaw }, outcomes });
