// Render interpolation between the two latest simulation steps (see the PFD trainer's interp.js). Pure JS.
import { lerpAngle } from '../../shared/three/motion.js';

export const LINEAR = ['x', 'y', 'h', 'pitch', 'bank', 'ias', 'gs', 'vs', 'alt', 'radioAlt', 'fpa', 'aoa', 'slip', 'nz', 'along', 'cross',
  'locDev', 'gsDev', 'iasTrend', 'thr', 'rev', 'n1', 'flaps', 'gear', 'spoilers', 'lever', 'rudder'];
export const ANGLES = ['hdg', 'track'];
export const FIELDS = [...LINEAR, ...ANGLES];

/** Copies FIELDS into `out` (a new object unless one is given, so the loop can reuse it). @returns {Record<string, number>} */
export function snapshot(s, out = /** @type {Record<string, number>} */ ({})) {
  for (const k of FIELDS) out[k] = s[k];
  return out;
}

/** Writes into `out` the blend of two snapshots at a ∈ [0, 1]; angles take the short way round. */
export function blend(out, prev, cur, a) {
  const t = Math.min(1, Math.max(0, a));
  for (const k of LINEAR) out[k] = prev[k] + (cur[k] - prev[k]) * t;
  for (const k of ANGLES) out[k] = lerpAngle(prev[k], cur[k], t);
  return out;
}
