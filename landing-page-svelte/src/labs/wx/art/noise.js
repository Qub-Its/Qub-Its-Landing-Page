// Smooth noise for clouds, hills and grass. Pure and repeatable.
export function rng(/** @type {number} */ seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const N = 256, GRID = new Float32Array(N * N); { const r = rng(20261225); for (let i = 0; i < N * N; i++) GRID[i] = r(); }
/** Value noise, 0 to 1. @param {number} x @param {number} y */
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), i0 = i & 255, i1 = (i + 1) & 255, j0 = (j & 255) * N, j1 = ((j + 1) & 255) * N;
  const p = GRID[j0 + i0], q = GRID[j1 + i0]; return (p + (GRID[j0 + i1] - p) * a) * (1 - b) + (q + (GRID[j1 + i1] - q) * a) * b;
}
/** Several sizes of noise added together, 0 to 1. */
export function fbm(/** @type {number} */ x, /** @type {number} */ y, octaves = 5) {
  let s = 0, a = 0.5, t = 0; for (let k = 0; k < octaves; k++) { s += a * noise(x, y); t += a; a *= 0.5; const nx = x * 1.62 - y * 1.18 + 17.3; y = x * 1.18 + y * 1.62 + 5.1; x = nx; } return s / t;
}
export const clamp = (/** @type {number} */ v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ t) => a + (b - a) * t;
export const smooth = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** @param {number[]} a @param {number[]} b @param {number} t */
export const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export const rgb = (/** @type {number[]} */ c, alpha = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
