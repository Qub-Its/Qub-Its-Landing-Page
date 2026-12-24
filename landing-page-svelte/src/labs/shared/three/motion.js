// Small pure motion helpers shared by the labs' 3D views (no three import: usable in Node checks).

/** Cubic ease in-out, t clamped to [0, 1]. */
export function easeInOut(t) {
  const x = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** @param {number[]} a @param {number[]} b @param {number} t */
export const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Shortest signed difference b − a between two angles in degrees, in (−180, 180]. */
export function angleDelta(a, b) {
  const d = (((b - a) % 360) + 540) % 360 - 180;
  return d === -180 ? 180 : d;
}

/** Angle (deg, [0, 360)) from a towards b by the shortest way. */
export function lerpAngle(a, b, t) {
  return (((a + angleDelta(a, b) * t) % 360) + 360) % 360;
}

/** Frame-rate independent exponential approach factor: the share of the remaining distance covered in dt. */
export function damp(dt, tau) {
  return tau > 0 ? 1 - Math.exp(-Math.max(0, dt) / tau) : 1;
}
