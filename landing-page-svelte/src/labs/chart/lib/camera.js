// How the board is seen (pure). A view: the place it looks at (e, n, metres), the distance to it, and in degrees the
// direction it looks towards (yaw: 0 = north up) and how steeply (pitch: 90 = straight down, as a chart on the table).
import { EAST, NORTH, SOUTH, WEST } from './geo.js';
/** @typedef {{ e: number, n: number, dist: number, yaw: number, pitch: number }} View */
export const FOV = 38, NEAR = 5000, FAR = 125000, FLATTEST = 18;
const RAD = Math.PI / 180, clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.min(b, Math.max(a, v));
/** @type {View} */
export const HOME = { e: 4000, n: 5500, dist: 92000, yaw: 0, pitch: 52 };

/** @param {View} v @returns {View} */
export const limit = (v) => ({ e: clamp(v.e, WEST, EAST), n: clamp(v.n, SOUTH, NORTH), dist: clamp(v.dist, NEAR, FAR), yaw: ((v.yaw % 360) + 360) % 360, pitch: clamp(v.pitch, FLATTEST, 90) });
/** Metres that one pixel covers at the place looked at. @param {View} v @param {number} height of the picture, px */
export const metresPerPx = (v, height) => (2 * v.dist * Math.tan((FOV / 2) * RAD)) / Math.max(1, height);
/** Drag: the chart follows the finger. @param {View} v @param {number} dx px @param {number} dy px @param {number} height px */
export function pan(v, dx, dy, height) {
  const k = metresPerPx(v, height), x = dx * k, y = (dy * k) / Math.max(0.45, Math.sin(v.pitch * RAD)), s = Math.sin(v.yaw * RAD), c = Math.cos(v.yaw * RAD);
  return limit({ ...v, e: v.e - x * c + y * s, n: v.n + x * s + y * c });
}
export const zoom = (/** @type {View} */ v, /** @type {number} */ k) => limit({ ...v, dist: v.dist / k });
export const turn = (/** @type {View} */ v, /** @type {number} */ yaw, /** @type {number} */ pitch) => limit({ ...v, yaw: v.yaw + yaw, pitch: v.pitch + pitch });
/** Between two views, the short way round. @param {View} a @param {View} b @param {number} k 0…1 @returns {View} */
export function between(a, b, k) {
  const s = k * k * (3 - 2 * k), mix = (/** @type {number} */ p, /** @type {number} */ q) => p + (q - p) * s, d = ((b.yaw - a.yaw + 540) % 360) - 180;
  return { e: mix(a.e, b.e), n: mix(a.n, b.n), dist: Math.exp(mix(Math.log(a.dist), Math.log(b.dist))), yaw: (a.yaw + d * s + 360) % 360, pitch: mix(a.pitch, b.pitch) };
}
/** The camera from the place looked at: metres east, up, north. @param {View} v */
export function eye(v) { const flat = v.dist * Math.cos(v.pitch * RAD), a = v.yaw * RAD; return [-flat * Math.sin(a), v.dist * Math.sin(v.pitch * RAD), -flat * Math.cos(a)]; }
