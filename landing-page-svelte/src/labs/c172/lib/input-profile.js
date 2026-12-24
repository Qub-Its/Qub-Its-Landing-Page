// This lab's changes to the shared default bindings, and how its controls follow a frame of the shared input layer. Pure JS.
import { moveFlaps, setBrake, setRudder, setThrottle, setTrim, setYoke } from './sim.js';

/** Actions of an airliner or of the replay have no use here: their keys go back to the page. */
export const C172_PROFILE = {
  lever: { rate: 0.5, tap: 0.04 },
  keys: Object.fromEntries(['Shift+KeyA', 'KeyX', 'KeyG', 'KeyV', 'Shift+KeyV', 'Comma', 'Period', 'KeyK', 'KeyT', 'Backspace', 'Shift+ArrowRight', 'Shift+ArrowLeft', 'Shift+ArrowUp', 'Shift+ArrowDown', 'Backquote',
    'KeyH', 'Escape', 'Enter', 'KeyM', 'KeyY', 'Space', 'BracketLeft', 'BracketRight', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].map((k) => [k, null])),
  buttons: { 0: 'brake', 1: null, 2: null, 3: null, 4: 'throttleDown', 5: 'throttleUp', 10: null, 11: null, 14: 'trimDown', 15: 'trimUp' },
};

const TRIM_RATE = 0.15, BRAKE_S = 0.5, FULL_S = 3;
export const createApplied = () => ({ brake: 0, full: 0, axis: /** @type {number|null} */ (null) });
/** The faster it flies, the heavier the yoke: the same key press pulls about the same g at 60 and at 120 kt. */
export const feel = (/** @type {number} */ ias) => Math.min(1, Math.max(0.35, (65 / Math.max(1, ias)) ** 1.5));

/**
 * @param {import('./schema.js').C172State} s @param {import('../../shared/input/bindings.js').Frame} frame
 * @param {ReturnType<typeof createApplied>} a @param {number} dt seconds since the previous frame
 */
export function applyInput(s, frame, a, dt) {
  const { axes, hold, level } = frame;
  // Held against the stop, the yoke keeps moving to its full travel: a key can still dive or pull hard.
  a.full = Math.abs(axes.pitch) > 0.95 ? Math.min(FULL_S, a.full + dt) : 0;
  const light = feel(s.ias), gain = light + (1 - light) * Math.max(0, a.full - 0.6) / (FULL_S - 0.6);
  setYoke(s, axes.pitch * gain, axes.roll);
  setRudder(s, axes.yaw);
  if (frame.throttleDelta !== 0) setThrottle(s, s.throttle + frame.throttleDelta);
  // A lever with a position of its own acts once it is moved: where it was at the start says nothing.
  const at = level.throttleAxis;
  if (at === null || a.axis === null) a.axis = at;
  else if (Math.abs(at - a.axis) > 0.005) { a.axis = at; setThrottle(s, at < 0.02 ? 0 : at > 0.98 ? 1 : at); }
  if (hold.trimUp !== hold.trimDown) setTrim(s, s.trim + (hold.trimUp ? 1 : -1) * TRIM_RATE * dt);
  for (const id of frame.pressed) {
    if (id === 'throttleIdle') setThrottle(s, 0);
    else if (id === 'flapsDown') moveFlaps(s, 1);
    else if (id === 'flapsUp') moveFlaps(s, -1);
  }
  a.brake = hold.brake ? Math.min(1, a.brake + dt / BRAKE_S) : 0;
  setBrake(s, Math.max(a.brake, level.brakeL ?? 0, level.brakeR ?? 0));
}
