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
 * @param {number[]} [eye] pilot's eye in the body: [fwd, right, down], m
 */
export function eyePose(sample, look, opts, out, eye = AC.eye) {
  const p = sample.pitch * RAD, b = sample.bank * RAD, h = sample.hdg * RAD;
  const sp = Math.sin(p), cp = Math.cos(p), sb = Math.sin(b), cb = Math.cos(b), sh = Math.sin(h), ch = Math.cos(h);
  // Eye offset: fwd / right / up in the body, then pitched and banked into (ahead, right, up).
  const [F, R, D] = eye, U = -D;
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

// ---- replay cameras ----
export const REPLAY_CAMERAS = /** @type {const} */ (['chase', 'side', 'tower', 'wheel', 'orbit', 'top', 'cockpit']);
/** @typedef {typeof REPLAY_CAMERAS[number]} ReplayCamera */
/** Control tower of shared/three/scenery.js: runway metres and height above its roof. */
const TOWER = { along: 1240, cross: -420, h: 41 };
const MIN_H = 0.9; // no camera goes below this height

/**
 * Exterior camera for a moment of the replay. World [x east, y north, h up], metres.
 * @param {ReplayCamera} id
 * @param {{ x: number, y: number, h: number, pitch: number, hdg: number }} s
 * @param {{ hdg: number, along: number, orbit: { yaw: number, pitch: number, dist: number }, lagHdg: number }} ctx
 *   hdg = runway heading; along = where the touchdown was, m past the threshold; orbit = degrees around the aircraft from behind it;
 *   lagHdg = heading of the aircraft a moment ago
 * @param {{ pos: number[], target: number[], fov: number }} out
 */
export function replayRig(id, s, ctx, out) {
  const rs = Math.sin(ctx.hdg * RAD), rc = Math.cos(ctx.hdg * RAD);
  /** Beside the aircraft: metres ahead, right and up, in the frame of a heading. */
  const near = (hdg, ahead, right, up) => { const a = Math.sin(hdg * RAD), b = Math.cos(hdg * RAD); out.pos[0] = s.x + ahead * a + right * b; out.pos[1] = s.y + ahead * b - right * a; out.pos[2] = Math.max(MIN_H, s.h + up); };
  /** At a fixed place by the runway, with the zoom that keeps the aircraft the same size until `widest`. */
  const fixed = (along, cross, h, size, widest) => {
    out.pos[0] = along * rs + cross * rc; out.pos[1] = along * rc - cross * rs; out.pos[2] = h;
    const d = Math.hypot(out.pos[0] - s.x, out.pos[1] - s.y, h - s.h);
    out.fov = Math.min(widest, Math.max(3, (2 * Math.atan(size / (2 * d))) / RAD));
  };
  out.target[0] = s.x; out.target[1] = s.y; out.target[2] = s.h; out.fov = 45;
  if (id === 'side') fixed(ctx.along + 25, 85, 3, 34, 42);
  else if (id === 'tower') fixed(TOWER.along, TOWER.cross, TOWER.h, 60, 40);
  else if (id === 'wheel') { near(ctx.lagHdg, -13, 11, -1.1); pointAhead(s, -1, -1.4, out.target); out.fov = 46; }
  else if (id === 'top') { near(ctx.hdg, -34, 0, 125); out.fov = 42; }
  else if (id === 'orbit') {
    const o = ctx.orbit, cp = Math.cos(o.pitch * RAD);
    near(ctx.hdg + o.yaw, -o.dist * cp, 0, o.dist * Math.sin(o.pitch * RAD));
  } else { near(ctx.lagHdg, -58, 0, 11); pointAhead(s, 12, 1, out.target); out.fov = 46; }
  return out;
}
/** A point ahead of the centre of gravity and above it. */
function pointAhead(s, ahead, up, out) { out[0] = s.x + ahead * Math.sin(s.hdg * RAD); out[1] = s.y + ahead * Math.cos(s.hdg * RAD); out[2] = Math.max(0.5, s.h + up); }

/** Angles of the orbit camera that start from where another camera is, so taking hold of the picture does not jump. */
export function orbitFrom(pos, s, hdg) {
  const dx = s.x - pos[0], dy = s.y - pos[1], dz = pos[2] - s.h, d = Math.hypot(dx, dy, dz);
  return { yaw: (((Math.atan2(dx, dy) / RAD - hdg) % 360) + 360) % 360, pitch: Math.max(-5, Math.min(85, Math.asin(dz / Math.max(1, d)) / RAD)), dist: Math.min(140, Math.max(28, d)) };
}

/** @typedef {{ t: number, id: string }} Moment */
const timeOf = (/** @type {Moment[]} */ events, /** @type {string} */ id) => events.find((e) => e.id === id)?.t;

/** Camera the automatic direction uses at a moment. @param {number} t @param {Moment[]} events @returns {ReplayCamera} */
export function directorCamera(t, events) {
  const td = timeOf(events, 'touchdown') ?? Infinity, low = timeOf(events, 'ra100') ?? Infinity, close = timeOf(events, 'ra30') ?? Infinity;
  if (t < low || t > td + 3) return 'chase';
  return t >= close ? 'wheel' : 'side';
}
/** Speed factor of the automatic direction: slow motion around the first contact. @param {number} t @param {Moment[]} events */
export function directorSpeed(t, events) {
  const td = timeOf(events, 'touchdown');
  return td !== undefined && t >= td - 0.8 && t <= td + 1.6 ? 0.3 : 1;
}
