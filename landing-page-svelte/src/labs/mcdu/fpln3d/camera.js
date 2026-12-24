// Pure camera math for the 3D flight plan map (no three.js import: runs in Node checks).
// A view is a target point plus spherical coordinates around it: az is measured from +z toward +x, el is the
// elevation above the ground, both in radians.
const rad = Math.PI / 180;
export const EL_MIN = 8 * rad, EL_MAX = 80 * rad;
export const ZOOM_MIN = 0.25, ZOOM_MAX = 2.5; // distance relative to the fitted one

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const easeInOut = (k) => { const t = clamp(k, 0, 1); return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; };

/** Signed shortest difference b − a, in (−period/2, period/2]. */
export function angleDiff(a, b, period = 2 * Math.PI) {
  const d = (((b - a) % period) + period) % period;
  return d > period / 2 ? d - period : d;
}
export const lerpAngle = (a, b, k, period = 2 * Math.PI) => a + angleDiff(a, b, period) * k;

/** Camera position [x, y, z] of a view. */
export function eyeOf({ tx, ty, tz, az, el, dist }) {
  const h = dist * Math.cos(el);
  return [tx + h * Math.sin(az), ty + dist * Math.sin(el), tz + h * Math.cos(az)];
}

export function lerpView(a, b, k) {
  const n = (p, q) => p + (q - p) * k;
  return { tx: n(a.tx, b.tx), ty: n(a.ty, b.ty), tz: n(a.tz, b.tz), az: lerpAngle(a.az, b.az, k), el: n(a.el, b.el), dist: n(a.dist, b.dist) };
}

/** Drag by (dx, dy) pixels on a w×h stage: a full width turns once; dragging down raises the camera. */
export function orbit(view, dx, dy, w, h) {
  return { ...view, az: view.az - (dx / Math.max(1, w)) * 2 * Math.PI, el: clamp(view.el + (dy / Math.max(1, h)) * Math.PI / 2, EL_MIN, EL_MAX) };
}

/** Multiply the distance by `factor`, clamped relative to the fitted distance. */
export function zoom(view, factor, fitDist, min = ZOOM_MIN, max = ZOOM_MAX) {
  return { ...view, dist: clamp(view.dist * factor, fitDist * min, fitDist * max) };
}

/** Carry the user's orbit and zoom over to a new fit (stage resized). */
export function refit(view, oldFit, newFit) {
  return { ...newFit, az: newFit.az + angleDiff(oldFit.az, view.az), el: view.el, dist: newFit.dist * (view.dist / oldFit.dist) };
}

/** View behind and above a plane at [x, y, z] flying `headingDeg`. */
export function chaseView([x, y, z], headingDeg, dist, el = 18 * rad) {
  return { tx: x, ty: y, tz: z, az: -headingDeg * rad, el, dist };
}
