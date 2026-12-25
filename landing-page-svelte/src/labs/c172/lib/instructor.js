// The instructor: flies a target with the same yoke, throttle, trim and flaps the visitor has. It flies the
// demonstrations, and the checks use it to prove that every lesson and manoeuvre can be flown. Pure JS.
import { FLAPS, V, VS_BY_FLAP } from './aircraft.js';
import { setBrake, setFlaps, setThrottle, setTrim, setYoke } from './sim.js';
import { glidepathDev, RUNWAY, runwayFrame } from './world.js';

/**
 * @typedef {{ alt?: number, vs?: number, ias?: number, hdg?: number, bank?: number, bankMax?: number, throttle?: number, flaps?: number, hands?: boolean, vr?: number, brake?: number,
 *   law?: 'cruise'|'climb'|'approach'|'flare'|'takeoff'|'stall'|'recover' }} Target
 *   cruise = altitude or vertical speed with the yoke, speed with the throttle; climb = speed with the yoke, throttle as given;
 *   hands = the yoke and the trim are left alone;
 *   approach = speed and glidepath to the runway; flare = land, brake and stop; takeoff = from the roll to the climb;
 *   vr = speed at which takeoff raises the nose; brake = held on the ground;
 *   stall = idle and hold altitude until it stalls; recover = lower the nose, full power, flaps up in stages
 */
/** @typedef {{ pitch: number, roll: number, throttle: number, trim: number, flaps: number, brake: number }} Command */

const RAD = Math.PI / 180;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const angleDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;

/** Integrals of the running law, per state. @type {WeakMap<object, { law: string, t: number, pitch: number, path: number, thr: number, unstalled: number, ias: number, accel: number, frame: {along: number, cross: number} }>} */
const memory = new WeakMap();

/** @param {import('./schema.js').C172State} s @param {Target} target @param {number} dt @returns {Command} */
export function instructor(s, target, dt) {
  const law = target.law ?? 'cruise';
  let m = memory.get(s);
  // A jump in time means that the state has been replaced.
  if (!m || Math.abs(s.t - m.t) > 0.5) memory.set(s, (m = { law: '', t: s.t, pitch: 0, path: s.fpa, thr: s.throttle, unstalled: 0, ias: s.ias, accel: 0, frame: { along: 0, cross: 0 } }));
  if (m.law !== law) { m.law = law; m.path = s.fpa; m.thr = s.throttle; m.unstalled = 0; m.pitch = s.yoke.pitch; }
  m.t = s.t;
  m.accel += ((s.ias - m.ias) / dt - m.accel) * Math.min(1, dt / 0.5); m.ias = s.ias; // kt/s
  runwayFrame(s.x, s.y, m.frame);

  const cmd = { pitch: 0, roll: 0, throttle: s.throttle, trim: s.trim, flaps: target.flaps ?? s.flapSel, brake: s.onGround ? target.brake ?? 0 : 0 };
  if (target.hands) { cmd.throttle = clamp(target.throttle ?? s.throttle, s.throttle - 0.4 * dt, s.throttle + 0.4 * dt); return cmd; }
  const toRunway = law === 'approach' || law === 'flare';

  // Wings: heading → bank → yoke
  let bank = target.bank;
  if (bank == null) {
    const hdg = toRunway ? RUNWAY.hdg - clamp(m.frame.cross * 0.25, -25, 25) : target.hdg;
    const max = target.bankMax ?? (law === 'flare' ? 5 : law === 'takeoff' ? 15 : 25);
    bank = hdg == null ? 0 : clamp(angleDiff(hdg, s.hdg) * 1.5, -max, max);
  }
  cmd.roll = s.onGround ? clamp(angleDiff((target.hdg ?? RUNWAY.hdg) - clamp(m.frame.cross * 1.5, -10, 10), s.hdg) * 0.2, -1, 1) : clamp((bank - s.bank) * 0.045, -0.8, 0.8);

  /** Yoke that brings the flight path to an angle; the trim wheel slowly takes what the hand is holding. */
  const holdPath = (fpa, trims = true, limit = 1) => {
    const e = fpa - s.fpa;
    m.pitch = clamp(m.pitch + e * 0.12 * dt, -limit, limit);
    cmd.pitch = clamp(m.pitch + e * 0.14, -limit, limit);
    if (trims) { const move = clamp(m.pitch * 0.25, -0.12, 0.12) * dt; cmd.trim = clamp(s.trim + move, -1, 1); m.pitch -= move; }
  };
  const pathFor = (vs) => Math.asin(clamp(vs / (s.tas * 101.27), -0.5, 0.5)) / RAD;
  const holdSpeedByPath = (ias, lo, hi) => {
    const e = s.ias - ias;
    m.path = clamp(m.path + e * 0.1 * dt, lo, hi);
    holdPath(clamp(m.path + e * 0.45, lo, hi));
  };
  const holdSpeedByThrottle = (ias) => {
    const e = ias - s.ias;
    const out = m.thr + e * 0.1 - m.accel * 0.3;
    if (out > 0 && out < 1) m.thr = clamp(m.thr + e * 0.04 * dt, 0, 1);
    cmd.throttle = clamp(out, 0, 1);
  };

  switch (law) {
    case 'climb':
      cmd.throttle = target.throttle ?? 1;
      holdSpeedByPath(target.ias ?? V.y, -8, 12);
      break;
    case 'takeoff':
      cmd.throttle = 1;
      if (s.onGround) cmd.pitch = s.ias < (target.vr ?? V.r) ? 0 : s.pitch < 9 ? 0.6 : 0.1;
      else { m.path = Math.max(m.path, 2); holdSpeedByPath(target.ias ?? V.y, 1, 10); }
      break;
    case 'approach': {
      const dev = glidepathDev(s) ?? 0, far = Math.max(150, RUNWAY.aimM - m.frame.along);
      holdSpeedByThrottle(target.ias ?? 65);
      // Back to the path at a gentle angle: the deviation in metres is what matters close in.
      holdPath(clamp(-RUNWAY.gpDeg - dev * Math.min(2.2, far / 500), -7, 0));
      break;
    }
    case 'flare':
      if (s.onGround) { cmd.throttle = 0; cmd.pitch = s.ias > 45 ? 0.15 : 0; cmd.brake = s.t - (s.touchdown?.t ?? 0) > 1 ? 0.6 : 0; break; }
      cmd.throttle = clamp(s.throttle - 0.5 * dt, 0, 1);
      holdPath(pathFor(-clamp(60 + s.agl * 13, 60, 340)), false);
      cmd.pitch = clamp(cmd.pitch + (pathFor(-clamp(60 + s.agl * 13, 60, 340)) - s.fpa) * 0.15, -0.5, 1);
      break;
    case 'stall':
      cmd.throttle = 0;
      holdPath(s.stalled ? 5 : clamp(((target.alt ?? s.alt) - s.alt) * 0.03, -1, 2), false);
      break;
    case 'recover': {
      cmd.throttle = 1;
      if (!s.stalled) m.unstalled += dt;
      const flapsLeft = s.flapSel > 0;
      if (m.unstalled < 0.4) { cmd.pitch = -0.35; m.pitch = 0; m.path = -2; break; }
      // One notch at a time, with speed in hand and the previous notch already up.
      if (flapsLeft && s.ias > (s.flapSel > 20 ? 50 : 60) && Math.abs(s.flaps - s.flapSel) < 0.5) cmd.flaps = FLAPS[FLAPS.indexOf(s.flapSel) - 1];
      const margin = s.ias - 1.2 * VS_BY_FLAP[s.flapSel];
      holdPath(target.alt == null ? clamp(margin * 0.5, -4, 6) : clamp(Math.min(margin * 0.5, (target.alt - s.alt) * 0.03), -4, 6));
      break;
    }
    default: {
      const vs = target.vs ?? (target.alt == null ? 0 : clamp((target.alt - s.alt) * 6, -500, 500));
      holdPath(pathFor(vs), Math.abs(s.bank) < 20);
      if (target.throttle != null) cmd.throttle = target.throttle; else if (target.ias != null) holdSpeedByThrottle(target.ias);
    }
  }
  return cmd;
}

/** Moves the controls of the simulation. @param {import('./schema.js').C172State} s @param {Command} cmd */
export function applyCommand(s, cmd) {
  setYoke(s, cmd.pitch, cmd.roll); setThrottle(s, cmd.throttle); setTrim(s, cmd.trim); setFlaps(s, cmd.flaps); setBrake(s, cmd.brake);
}
