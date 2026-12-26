// Pure maths of the 3D outside view: attitude, height, cameras. No three.js import: it runs in the Node checks.
// World: right-handed, y up, −z = north, +x = east, metres, origin at the aeroplane. Model: nose −z, right wing +x, up +y.
// Euler order 'YXZ' as in three.js: yaw = −heading, pitch = +pitch, roll = −bank.
import { FT, GEAR_M } from '../lib/aircraft.js';
import { AIRPORT } from '../lib/world.js';

const rad = (/** @type {number} */ d) => (d * Math.PI) / 180, num = (/** @type {any} */ v) => (Number.isFinite(v) ? v : 0);

/** Rotation of the aeroplane in radians. */
export function poseFrom(s) { return { yaw: -rad(num(s?.hdg)), pitch: rad(num(s?.pitch)), roll: -rad(num(s?.bank)) }; }

/** Body vector → world, as three.js Euler 'YXZ' (Ry · Rx · Rz). @returns {[number, number, number]} */
export function rotate([x, y, z], { yaw, pitch, roll }) {
  const x1 = x * Math.cos(roll) - y * Math.sin(roll), y1 = x * Math.sin(roll) + y * Math.cos(roll);
  const y2 = y1 * Math.cos(pitch) - z * Math.sin(pitch), z2 = y1 * Math.sin(pitch) + z * Math.cos(pitch);
  return [x1 * Math.cos(yaw) + z2 * Math.sin(yaw), y2, -x1 * Math.sin(yaw) + z2 * Math.cos(yaw)];
}

/** Metres from the centre of gravity down to the ground: the wheels stand on it when agl is 0. */
export function groundDrop(s) { return GEAR_M + Math.max(0, num(s?.agl)) * FT; }
/** The same down to the level of the runway, where the drawing of the world starts: over a valley or a hill the two differ. */
export function levelDrop(s) { return Number.isFinite(s?.level) ? GEAR_M + s.level * FT : groundDrop(s); }

/** Cameras as [right, up, forward] metres in the heading frame of the aeroplane; the tower stands on the field. */
export const CAMERAS = { chase: [0, 3.2, -17], side: [15, 1.6, -1.5], tower: null };
/** Point of the aeroplane that the camera looks at, metres forward of the centre of gravity: seen from the side, its middle. */
export const FOCUS = { chase: 0, side: -1.8 };
/** Eye of the tower camera in world metres of the sim: { x east, y north, z up }. */
export function towerPosition() { const h = AIRPORT.real?.site?.hangars; return h ? { x: h.to + 60, y: -h.rows[0], z: 23 } : { x: 620, y: 150, z: 16 }; }

/** Heading-frame offset → world position. @returns {[number, number, number]} */
export function cameraOffset([r, u, f], hdg) { const h = rad(num(hdg)); return [r * Math.cos(h) + f * Math.sin(h), u, r * Math.sin(h) - f * Math.cos(h)]; }

/** Field of view, in degrees, that keeps the aeroplane readable from the tower. */
export function towerFov(/** @type {number} */ dist) { return Math.min(45, Math.max(0.15, (2 * Math.atan(10 / Math.max(1, dist)) * 180) / Math.PI)); }

/** Lowest points of the aeroplane, m: nose, wing tips, tail and wheels. */
const LOW = [[0, -0.5, -2.4], [5.5, 0.7, 0], [-5.5, 0.7, 0], [0, 0, 5.9], [1.27, -GEAR_M, 0], [-1.27, -GEAR_M, 0]];
/** Metres to raise the drawing so that nothing is under the ground. */
export function liftOut(pose, drop) { return Math.max(0, -drop - Math.min(...LOW.map((p) => rotate(/** @type {any} */ (p), pose)[1]))); }

/** The same camera carried around the aeroplane by a drag: offset, degrees to the right around it and degrees up. @param {number[]} offset @param {number} yaw @param {number} pitch */
export function swing([r, u, f], yaw, pitch) {
  const dist = Math.hypot(r, u, f), az = Math.atan2(r, f) + rad(yaw), el = Math.min(rad(80), Math.max(rad(-8), Math.asin(u / dist) + rad(pitch)));
  return [dist * Math.cos(el) * Math.sin(az), dist * Math.sin(el), dist * Math.cos(el) * Math.cos(az)];
}
