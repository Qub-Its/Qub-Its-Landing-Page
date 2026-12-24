// Response curves and axis calibration (pure, no allocation).
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Silent up to dz, then rescaled so that ±1 is still reached. */
export function deadzone(v, dz) {
  const a = Math.abs(v);
  return a > dz ? Math.sign(v) * Math.min(1, (a - dz) / (1 - dz)) : 0;
}

/** The same for the two axes of one stick: it keeps the stick's direction. @param {{x: number, y: number}} out */
export function radialDeadzone(x, y, dz, out) {
  const m = Math.hypot(x, y), k = m > dz ? (m - dz) / (1 - dz) / m : 0;
  // Each axis is limited on its own: sticks reach past the unit circle, and full pull has to stay full with some roll.
  out.x = clamp(x * k, -1, 1); out.y = clamp(y * k, -1, 1);
  return out;
}

/** Softer around the centre, same ends. */
export const expo = (v, e) => (1 - e) * v + e * v * v * v;

/** Whether the axis rests at one end of its travel (a trigger, a throttle lever, a brake pedal). */
export const isUnipolar = ({ rest = 0, min = -1, max = 1 }) => Math.min(Math.abs(rest - min), Math.abs(max - rest)) < 0.1 * (max - min);

/**
 * Raw reading → −1…1 around the rest position, or 0…1 for an axis that rests at one end.
 * @param {number} raw @param {{ rest?: number, min?: number, max?: number, invert?: boolean }} calib
 */
export function normalizeAxis(raw, calib) {
  const { rest = 0, min = -1, max = 1, invert = false } = calib;
  if (!Number.isFinite(raw) || !(max > min)) return 0;
  if (isUnipolar(calib)) {
    const v = clamp((raw - min) / (max - min), 0, 1);
    return (rest - min > max - rest) !== invert ? 1 - v : v;
  }
  const v = clamp(raw >= rest ? (raw - rest) / (max - rest) : (raw - rest) / (rest - min), -1, 1);
  return invert ? -v : v;
}
