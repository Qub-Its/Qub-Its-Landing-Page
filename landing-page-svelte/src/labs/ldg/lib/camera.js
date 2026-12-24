// Cockpit camera (pure). World output: [x east, y north, h up] in metres and compass angles in degrees.
import { AC } from './aircraft-a320.js';

/** The camera looks this far below the aircraft's longitudinal axis, deg. */
export const LOOK_DOWN = 6;
const RAD = Math.PI / 180;

/** Vertical field of view, deg, widened so the horizontal one is never below 70°. */
export function fovFor(aspect, fovV = 50) {
  const min = (2 * Math.atan(Math.tan(35 * RAD) / Math.max(0.1, aspect))) / RAD;
  return Math.max(fovV, min);
}

/**
 * Pilot's eye in the world. yaw = compass heading of the view, pitch + up, roll + = right side down.
 * @param {{x: number, y: number, h: number, pitch: number, bank: number, hdg: number}} sample
 * @param {{yaw: number, pitch: number}} look head turned right / up, deg
 * @param {{horizonLock?: boolean}} opts
 * @param {{pos: number[], yaw: number, pitch: number, roll: number}} out
 */
export function eyePose(sample, look, opts, out) {
  const p = sample.pitch * RAD, b = sample.bank * RAD, h = sample.hdg * RAD;
  const sp = Math.sin(p), cp = Math.cos(p), sb = Math.sin(b), cb = Math.cos(b), sh = Math.sin(h), ch = Math.cos(h);
  // Eye offset: fwd / right / up in the body, then pitched and banked into (ahead, right, up).
  const [F, R, D] = AC.eye, U = -D;
  const right = R * cb + U * sb, lift = U * cb - R * sb;
  const ahead = F * cp - lift * sp, up = F * sp + lift * cp;
  out.pos[0] = sample.x + ahead * sh + right * ch; out.pos[1] = sample.y + ahead * ch - right * sh; out.pos[2] = sample.h + up;
  // View axes in the body (forward f, up u) after turning the head, then the same rotation into the heading frame.
  const ly = look.yaw * RAD, lp = (look.pitch - LOOK_DOWN) * RAD, sy = Math.sin(ly), cy = Math.cos(ly), sq = Math.sin(lp), cq = Math.cos(lp);
  const b2 = opts.horizonLock ? 0 : b, s2 = Math.sin(b2), c2 = Math.cos(b2);
  const turn = (f, r, u, k) => { const l = u * c2 - r * s2; return k === 0 ? f * cp - l * sp : k === 1 ? r * c2 + u * s2 : f * sp + l * cp; };
  const ff = cq * cy, fr = cq * sy, fu = sq, uf = -sq * cy, ur = -sq * sy, uu = cq;
  const fa = turn(ff, fr, fu, 0), fb = turn(ff, fr, fu, 1), fz = turn(ff, fr, fu, 2);
  const ua = turn(uf, ur, uu, 0), ub = turn(uf, ur, uu, 1), uz = turn(uf, ur, uu, 2);
  const yaw = Math.atan2(fb, fa);
  out.pitch = Math.asin(Math.min(1, Math.max(-1, fz))) / RAD;
  // Roll: how far the view's up vector leans to the right of vertical.
  const cPitch = Math.max(1e-6, Math.hypot(fa, fb)), lean = ub * Math.cos(yaw) - ua * Math.sin(yaw);
  out.roll = Math.atan2(lean, uz / cPitch) / RAD;
  out.yaw = (sample.hdg + yaw / RAD + 360) % 360;
  return out;
}
