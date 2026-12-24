// Turns a frame of the shared input layer into pilot inputs of this aircraft (pure). View, pause and replay actions are
// not for the aircraft: the page reads those from the same frame.
import { armSpoilers, setAthr, setAutobrake, setBrakes, setFlaps, setGear, setLever, setReverse, setRudder, setStick } from './sim.js';

const BRAKE_S = 0.5; // to full pressure while the brake key or button is held
const NEXT = /** @type {const} */ ({ OFF: 'LO', LO: 'MED', MED: 'OFF' });

/** What applyInput() remembers between frames. */
export const createApplied = () => ({ brake: 0, axis: /** @type {number|null} */ (null) });

/**
 * @param {import('./schema.js').LdgState} s @param {import('../../shared/input/bindings.js').Frame} frame
 * @param {ReturnType<typeof createApplied>} a @param {number} dt s since the previous frame
 */
export function applyInput(s, frame, a, dt) {
  const { axes, hold, level } = frame;
  setStick(s, axes.pitch, axes.roll);
  setRudder(s, axes.yaw);
  if (frame.throttleDelta !== 0) setLever(s, s.lever + frame.throttleDelta);
  // A lever with a position of its own acts once it is moved: where it was at the start says nothing.
  const at = level.throttleAxis;
  if (at === null || a.axis === null) a.axis = at;
  else if (Math.abs(at - a.axis) > 0.005) { a.axis = at; setLever(s, at < 0.02 ? 0 : at > 0.98 ? 1 : at); }
  for (const id of frame.pressed) {
    if (id === 'throttleIdle') setLever(s, 0);
    else if (id === 'toga') setLever(s, 1);
    else if (id === 'flapsDown') setFlaps(s, s.flapSel + 1);
    else if (id === 'flapsUp') setFlaps(s, s.flapSel - 1);
    else if (id === 'gearToggle') setGear(s, !s.gearSel);
    else if (id === 'spoilersArm') armSpoilers(s, !s.spoilersArmed);
    else if (id === 'autobrakeCycle') setAutobrake(s, NEXT[s.autobrake]);
    else if (id === 'athrToggle') setAthr(s, !s.athr.on);
  }
  setReverse(s, hold.reverse);
  a.brake = hold.brake ? Math.min(1, a.brake + dt / BRAKE_S) : 0;
  setBrakes(s, Math.max(a.brake, level.brakeL ?? 0), Math.max(a.brake, level.brakeR ?? 0));
}
