// Pure maths of the exploded-architecture scene: where each LRU sits at explosion progress p, and where a data
// pulse is along a flow path. No three.js here so it is testable in Node.
import { LRUS } from '../content/lru.js';
import { ease, lerp3 } from './camera.js';

/** Packed position: every LRU tucked behind the panel. */
export const packed = (lru) => /** @type {[number, number, number]} */ ([lru.pos[0] * 0.25, 0.6 + lru.pos[1] * 0.15, -0.4]);

/** LRU centre at explosion progress p ∈ [0, 1] (eased, staggered by index so they fly out one after another). */
export function lruAt(lru, p) {
  const i = LRUS.indexOf(lru);
  const local = Math.max(0, Math.min(1, p * 1.6 - (i / LRUS.length) * 0.6));
  return lerp3(packed(lru), lru.pos, ease(local));
}

const POS = new Map(LRUS.map((l) => [l.id, l.pos]));

/** Distance from the start of a path to each of its nodes. */
const LENGTHS = new Map();
function lengths(path) {
  const id = path.join('>');
  let cum = LENGTHS.get(id);
  if (!cum) {
    cum = [0];
    for (let k = 1; k < path.length; k++) {
      const a = /** @type {number[]} */ (POS.get(path[k - 1])), b = /** @type {number[]} */ (POS.get(path[k]));
      cum.push(cum[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
    }
    LENGTHS.set(id, cum);
  }
  return cum;
}

/** Point along a polyline of LRU ids at t ∈ [0, 1] (exploded positions, constant speed: t is the share of its length). */
export function flowPoint(path, t) {
  const cum = lengths(path);
  const d = Math.max(0, Math.min(1, t)) * cum[cum.length - 1];
  let k = 0;
  while (k < path.length - 2 && d > cum[k + 1]) k++;
  const len = cum[k + 1] - cum[k];
  return lerp3(/** @type {any} */ (POS.get(path[k])), /** @type {any} */ (POS.get(path[k + 1])), len ? (d - cum[k]) / len : 0);
}

/**
 * Grows a box around its centre to at least `min` per axis, so a cue on one small unit is framed with its
 * neighbours in view instead of filling the picture with one face.
 * @param {{min: number[], max: number[]}} box
 * @param {number[]} min
 */
export function padBox(box, min) {
  const lo = [...box.min], hi = [...box.max];
  for (let i = 0; i < 3; i++) {
    const grow = ((min[i] ?? 0) - (hi[i] - lo[i])) / 2;
    if (grow > 0) { lo[i] -= grow; hi[i] += grow; }
  }
  return { min: /** @type {[number, number, number]} */ (lo), max: /** @type {[number, number, number]} */ (hi) };
}

/**
 * Screen positions for the unit labels: above its unit, or below when that would cover a label already placed
 * (earlier items win); null when neither fits. Pixels, y down.
 * @param {{id: string, x: number, top: number, bottom: number, w: number}[]} items x = unit centre, top/bottom = its box
 * @param {number} [h] label height
 * @param {number} [gap] distance from the unit
 * @returns {Record<string, {x: number, y: number}|null>} left/top corner of each label
 */
export function placeLabels(items, h = 16, gap = 4) {
  /** @type {{x: number, y: number, w: number}[]} */
  const placed = [];
  /** @type {Record<string, {x: number, y: number}|null>} */
  const out = {};
  const hits = (x, y, w) => placed.some((p) => x < p.x + p.w + 2 && p.x < x + w + 2 && y < p.y + h + 1 && p.y < y + h + 1);
  for (const it of items) {
    const x = it.x - it.w / 2;
    const y = [it.top - gap - h, it.bottom + gap].find((c) => !hits(x, c, it.w));
    out[it.id] = y == null ? null : { x, y };
    if (y != null) placed.push({ x, y, w: it.w });
  }
  return out;
}
