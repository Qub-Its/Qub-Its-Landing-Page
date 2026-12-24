// Render interpolation for the fixed-step simulation. The sim advances at 30 Hz; screens refresh at 60–120 Hz, so
// the views draw a blend of the two latest sim steps instead of the raw steps. Pure JS (Node checks).
import { lerpAngle } from '../../shared/three/motion.js';

/** Continuous quantities worth blending. Everything else (modes, targets, flags) is read from the live state. */
export const LINEAR = ['pitch', 'bank', 'fpa', 'aoa', 'ias', 'iasTrend', 'mach', 'alt', 'vs', 'n1'];
export const ANGLES = ['hdg', 'track'];
export const NULLABLE = ['radioAlt'];
export const FIELDS = [...LINEAR, ...ANGLES, ...NULLABLE];

/** @returns {Record<string, number|null>} */
export function snapshot(s) {
  const out = {};
  for (const k of FIELDS) out[k] = s[k];
  return out;
}

/**
 * Writes into `out` the blend of two snapshots at a ∈ [0, 1] (0 = prev, 1 = cur). Headings take the short way
 * round; a value that is not a finite number on either side (radio altitude out of range) is not blended.
 */
export function blend(out, prev, cur, a) {
  const t = Math.min(1, Math.max(0, a));
  const ok = (v) => typeof v === 'number' && Number.isFinite(v);
  for (const k of LINEAR) out[k] = ok(prev[k]) && ok(cur[k]) ? prev[k] + (cur[k] - prev[k]) * t : cur[k];
  for (const k of ANGLES) out[k] = ok(prev[k]) && ok(cur[k]) ? lerpAngle(prev[k], cur[k], t) : cur[k];
  for (const k of NULLABLE) out[k] = ok(prev[k]) && ok(cur[k]) ? prev[k] + (cur[k] - prev[k]) * t : cur[k];
  return out;
}
