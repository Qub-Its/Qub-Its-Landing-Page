// Turns a frame of the shared input layer into pilot inputs of this aircraft (pure). View, pause and restart are for the page.
import { setAutobrake, setBrakes, setFlaps, setGear, setLever, setReverse, setRudder, setStick, setTrim } from './sim.js';

const BRAKE_S = 0.5; // to full pressure while the brake key or button is held
const TRIM_RATE = 5; // kt/s while a trim key is held
/** A key has no half travel: held down on the runway it moves the yoke this far, which gives a normal rotation. */
const KEY_YOKE = 0.6;

/** Pedal given by the touch yoke at full travel. */
const TOUCH_STEER = 0.5;

/** What applyInput() remembers between frames. */
export const createApplied = () => ({ brake: 0, axis: /** @type {number|null} */ (null) });

/**
 * @param {import('./schema.js').TkoState} s @param {import('../../shared/input/bindings.js').Frame} frame
 * @param {ReturnType<typeof createApplied>} a @param {number} dt s since the previous frame
 */
export function applyInput(s, frame, a, dt) {
  const { axes, hold, level } = frame, k = frame.device === 'keyboard' ? KEY_YOKE : 1;
  setStick(s, axes.pitch * k, axes.roll * k);
  // The touch screen has no pedals: on the runway its yoke also steers.
  setRudder(s, axes.yaw || (frame.device === 'pointer' && s.onGround ? axes.roll * TOUCH_STEER : 0));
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
    else if (id === 'autobrakeCycle') setAutobrake(s, s.autobrake === 'OFF' ? 'RTO' : 'OFF');
  }
  // Nose-up trim holds a lower speed.
  if (hold.trimUp !== hold.trimDown) setTrim(s, s.trim + (hold.trimDown ? 1 : -1) * TRIM_RATE * dt);
  setReverse(s, hold.reverse);
  a.brake = hold.brake ? Math.min(1, a.brake + dt / BRAKE_S) : 0;
  setBrakes(s, Math.max(a.brake, level.brakeL ?? 0), Math.max(a.brake, level.brakeR ?? 0));
}
