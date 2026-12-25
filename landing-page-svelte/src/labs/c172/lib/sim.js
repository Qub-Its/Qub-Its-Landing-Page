// Flight model of the C172: a point mass with angle of attack, bank and sideslip (spec: docs/superpowers/plans/
// 2026-12-24-c172-simulator.md, "Flight model"). The yoke and the trim wheel command an angle of attack, so hands off the
// aeroplane keeps its trimmed speed. Pure JS, no allocation per step.
import { sigma } from '../../shared/flight/atmosphere.js';
import { classifySink } from '../../shared/flight/touchdown.js';
import {
  ALPHA0, ALPHA_STALL, BETA_MAX, CD0, CD_FLAP, CD_IDLE_PROP, CD_SLIP, FLAP_TRIM, FLAPS, FT, G, K_INDUCED, KT, MASS_KG, MU_BRAKE, MU_ROLL, RHO0, RPM,
  THRUST_FULL, TOUCHDOWN, TRIM_ALPHA, V, VS_BY_FLAP, WEIGHT_N, WING_M2, YOKE_ALPHA, YOKE_PULL_EXTRA,
} from './aircraft.js';
import { AIRPORT, groundFt, onRunway, RUNWAY } from './world.js';

/** @typedef {import('./schema.js').C172State} C172State */
const RAD = Math.PI / 180, MS_FPM = 60 / FT;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const wrap360 = (d) => ((d % 360) + 360) % 360;
const angleDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
/** Share of the remaining distance covered in dt by a first-order lag. */
const lag = (dt, tau) => 1 - Math.exp(-dt / tau);

/** Reads a per-flap table at any angle between the notches. */
function byFlap(table, deg) {
  const f = clamp(deg, 0, 30), i = Math.min(2, Math.floor(f / 10)), a = table[i * 10];
  return a + ((table[(i + 1) * 10] - a) * (f - i * 10)) / 10;
}
export const clMax = (/** @type {number} */ flapDeg) => WEIGHT_N / (0.5 * RHO0 * (byFlap(VS_BY_FLAP, flapDeg) * KT) ** 2 * WING_M2);
const slopeOf = (flap) => clMax(flap) / (byFlap(ALPHA_STALL, flap) - byFlap(ALPHA0, flap));

function thrustTable(tas) {
  const T = THRUST_FULL;
  for (let i = 1; i < T.length; i++) if (tas <= T[i][0]) return T[i - 1][1] + ((T[i][1] - T[i - 1][1]) * (tas - T[i - 1][0])) / (T[i][0] - T[i - 1][0]);
  return T[T.length - 1][1];
}
const rpmFull = (tas) => clamp(RPM.static + 3.2 * tas, RPM.static, RPM.max);
const powerFraction = (s) => Math.min(1, (s.rpm / rpmFull(s.tas)) ** 3);
const dynamicPressure = (ias) => 0.5 * RHO0 * (ias * KT) ** 2;

function clOf(s) {
  const top = byFlap(ALPHA_STALL, s.flaps), max = clMax(s.flaps);
  return s.aoa <= top ? slopeOf(s.flaps) * (s.aoa - byFlap(ALPHA0, s.flaps)) : max * (1 - 0.4 * clamp((s.aoa - top) / 6, 0, 1));
}
function dragOf(s, cl) {
  const cd = CD0 + byFlap(CD_FLAP, s.flaps) + CD_IDLE_PROP * (1 - powerFraction(s)) + K_INDUCED * cl * cl + CD_SLIP * s.slip * s.slip;
  return dynamicPressure(s.ias) * WING_M2 * cd;
}
/** Physical quantities of a state, for the checks and the instructor. */
export const phys = {
  sigma: (/** @type {C172State} */ s) => sigma(s.alt),
  thrustN: (/** @type {C172State} */ s) => powerFraction(s) * (1.13 * sigma(s.alt) - 0.13) * thrustTable(s.tas),
  dragN: (/** @type {C172State} */ s) => dragOf(s, clOf(s)),
  liftN: (/** @type {C172State} */ s) => dynamicPressure(s.ias) * WING_M2 * clOf(s),
};
/** Stall speed at the present load factor, KIAS. */
export const stallSpeed = (/** @type {C172State} */ s) => byFlap(VS_BY_FLAP, s.flaps) * Math.sqrt(Math.max(0, s.g));

/** What the model remembers between steps and is not part of the state. @type {WeakMap<object, {rollRate: number, fpaRate: number, rolled: number, betaRate: number, vx: number, vy: number, sx: number, sy: number}>}
 *  vx, vy = velocity over the ground, m/s; sx, sy = the part of it left over from before a lift-off or a touchdown, fading away */
const memory = new WeakMap();
function mem(s) {
  let m = memory.get(s);
  if (!m) memory.set(s, (m = { rollRate: 0, fpaRate: 0, rolled: 0, betaRate: 0, vx: 0, vy: 0, sx: 0, sy: 0 }));
  return m;
}
/** Forgets the rates (after the state has been replaced). */
export function resetMemory(/** @type {C172State} */ s) { memory.delete(s); }

const trimAlpha = (s) => TRIM_ALPHA[0] + ((TRIM_ALPHA[1] - TRIM_ALPHA[0]) * (s.trim + 1)) / 2 + FLAP_TRIM * (byFlap(ALPHA0, s.flaps) - ALPHA0[0]);
const yokeAlpha = (p) => YOKE_ALPHA * p + (p > 0 ? YOKE_PULL_EXTRA * p * p : 0);

/** Advances the simulation in place. @param {C172State} s @param {number} dt seconds, at most 0.05 */
export function step(s, dt) {
  if (s.paused || s.crashed) return;
  dt = clamp(dt, 0, 0.05);
  if (!(dt > 0)) return;
  const m = mem(s);
  s.t += dt;

  // Engine and flaps
  const rpmTarget = RPM.idle + (rpmFull(s.tas) - RPM.idle) * Math.pow(s.throttle, 0.8);
  s.rpm += (rpmTarget - s.rpm) * lag(dt, 0.6);
  s.flaps += clamp(s.flapSel - s.flaps, -5 * dt, 5 * dt);
  const pf = powerFraction(s), thrust = phys.thrustN(s);

  // Rudder and ball: power turns the nose left, rolling swings it the other way, and on the wheels it turns into the wind.
  const demand = 0.5 * pf * clamp(1.4 - s.ias / 70, 0, 1) + (s.onGround ? 0.025 * windFromLeft(s) * clamp(s.ias / 30, 0, 1) : 0.012 * m.rollRate);
  if (s.autoRudder) s.rudder = clamp(demand, -1, 1);
  const slip = s.slip;
  s.slip += (clamp(demand - s.rudder, -1, 1) - s.slip) * lag(dt, 0.5);
  m.betaRate = (BETA_MAX * (s.slip - slip)) / dt;

  if (s.onGround) roll(s, m, dt, thrust); else fly(s, m, dt, thrust);

  s.vsiShown += (s.vs - s.vsiShown) * lag(dt, 4);
  warnings(s);
  for (const k of NUMERIC) if (!Number.isFinite(s[k])) s[k] = 0;
}
const NUMERIC = /** @type {const} */ (['x', 'y', 'alt', 'agl', 'ias', 'tas', 'gs', 'fpa', 'aoa', 'pitch', 'bank', 'hdg', 'track', 'vs', 'vsiShown', 'turnRate', 'slip', 'g', 'rpm', 'flaps', 'rudder']);

/** Flags that depend only on the present state. */
function warnings(s) {
  const top = byFlap(ALPHA_STALL, s.flaps);
  s.stalled = !s.onGround && (s.aoa > top || (s.stalled && s.aoa > top - 2));
  s.stallWarn = s.stalled || (!s.onGround && clOf(s) >= 0.78 * clMax(s.flaps));
  s.overspeed = s.ias > V.ne;
  s.flapOverspeed = s.flaps > 0.5 && s.ias > (s.flaps > 10.5 ? V.fe : V.fe10);
}

function fly(s, m, dt, thrust) {
  const sr = Math.sqrt(sigma(s.alt)), v = Math.max(5, s.tas * KT);

  // Angle of attack: trim wheel plus yoke, with the elevator slower to act at low speed.
  const authority = clamp((s.ias / 60) ** 2, 0.25, 1);
  let target = trimAlpha(s) + yokeAlpha(s.yoke.pitch) - 0.4 * m.fpaRate;
  if (s.stalled) target = Math.min(target, byFlap(ALPHA_STALL, s.flaps) + 4);
  s.aoa = clamp(s.aoa + (target - s.aoa) * lag(dt, 0.35 / authority), -10, 24);

  // Forces and flight path
  const cl = clOf(s), lift = dynamicPressure(s.ias) * WING_M2 * cl, drag = dragOf(s, cl);
  const gam = s.fpa * RAD, phi = s.bank * RAD;
  const gamDot = (lift * Math.cos(phi) - WEIGHT_N * Math.cos(gam)) / (MASS_KG * v);
  m.fpaRate = clamp(gamDot / RAD, -40, 40);
  s.fpa = clamp(s.fpa + m.fpaRate * dt, -80, 80);
  const tas = clamp(v + ((thrust - drag) / MASS_KG - G * Math.sin(gam)) * dt, 5, 200 * KT / sr);
  // The path bends with the bank and, slowly, with the slip; the nose does the same plus the change of sideslip.
  s.turnRate = clamp((lift * Math.sin(phi)) / (MASS_KG * v * Math.max(0.2, Math.cos(gam))) / RAD, -60, 60) - 2.5 * s.slip - m.betaRate;
  s.hdg = wrap360(s.hdg + s.turnRate * dt);
  s.g = lift / WEIGHT_N;

  // Roll. A stalled wing drops on the side away from the ball.
  const rate = 45 * s.yoke.roll * clamp(s.ias / 80, 0.4, 1.15) + (s.stalled && Math.abs(s.slip) > 0.2 ? -15 * Math.sign(s.slip) : 0);
  m.rollRate += (rate - m.rollRate) * lag(dt, 0.2);
  s.bank = clamp(s.bank + m.rollRate * dt, -80, 80);

  // Position
  const g1 = s.fpa * RAD, vs = tas * Math.sin(g1);
  moveOver(s, tas * Math.cos(g1), dt);
  s.alt = clamp(s.alt + (vs / FT) * dt, -200, 20000);
  s.vs = vs * MS_FPM;
  s.tas = tas / KT; s.ias = s.tas * Math.sqrt(sigma(s.alt));
  s.agl = s.alt - AIRPORT.elevFt - groundFt(s.x, s.y);
  s.pitch = clamp(s.fpa + s.aoa * Math.cos(phi), -90, 90);
  if (s.agl <= 0) touch(s, m);
}

const windFromLeft = (s) => s.wind.kt * Math.sin((s.hdg - s.wind.dir) * RAD);
const headwind = (s) => s.wind.kt * Math.cos((s.wind.dir - s.hdg) * RAD);

/** Moves by the air speed along the nose, turned by the sideslip, plus the wind. */
function moveOver(s, along, dt) {
  const m = mem(s), h = (s.hdg + BETA_MAX * s.slip) * RAD, w = s.wind.dir * RAD, wv = s.wind.kt * KT, keep = Math.exp(-dt / 1.5);
  m.sx *= keep; m.sy *= keep;
  const vx = along * Math.sin(h) - wv * Math.sin(w) + m.sx, vy = along * Math.cos(h) - wv * Math.cos(w) + m.sy;
  m.vx = vx; m.vy = vy;
  s.x += vx * dt; s.y += vy * dt;
  const v = Math.hypot(vx, vy);
  s.gs = v / KT;
  s.track = v > 0.5 ? wrap360(Math.atan2(vx, vy) / RAD) : s.hdg;
}

function touch(s, m) {
  const ground = groundFt(s.x, s.y);
  const sink = Math.max(0, -s.vs), hit = classifySink(sink, TOUCHDOWN), kind = hit === 'crash' || onRunway(s.x, s.y) ? hit : 'off';
  s.touchdown = { t: s.t, vs: sink, ias: s.ias, pitch: s.pitch, bank: s.bank, crab: angleDiff(s.hdg, RUNWAY.hdg), cross: -s.y, along: s.x, drift: angleDiff(s.track, s.hdg),
    kind: kind === 'smooth' || kind === 'firm' || kind === 'hard' ? (s.pitch < -1 ? 'nose' : kind) : kind };
  s.alt = AIRPORT.elevFt + ground; s.agl = 0;
  if (Math.abs(ground) > 10) { s.touchdown.kind = 'crash'; s.crashed = 'hill'; return; }
  if (s.touchdown.kind === 'crash') { s.crashed = s.stalled ? 'stallGround' : 'hard'; return; }
  if (s.touchdown.kind === 'nose' || s.touchdown.kind === 'off') { s.crashed = s.touchdown.kind; return; }
  if (s.touchdown.kind === 'hard' && s.ias > 1.15 * byFlap(VS_BY_FLAP, s.flaps)) { s.fpa = 2; s.alt += 0.1; s.agl = 0.1; return; }
  s.onGround = true; s.fpa = 0; s.vs = 0; s.g = 1; s.turnRate = 0; m.rollRate = 0; m.fpaRate = 0; m.rolled = 0;
  const speed = Math.max(0, s.tas - headwind(s)) * KT;
  m.sx = m.vx - speed * Math.sin(s.hdg * RAD); m.sy = m.vy - speed * Math.cos(s.hdg * RAD);
}

function roll(s, m, dt, thrust) {
  const sr = Math.sqrt(sigma(s.alt)), authority = clamp((s.ias / 60) ** 2, 0.25, 1);
  m.rolled += dt;
  // Nose wheel: back pressure raises it, otherwise it settles.
  const up = s.ias > 35 ? 6 * s.yoke.pitch * authority : 0;
  s.pitch = clamp(s.pitch + (up > 0 ? up : Math.min(up, -4)) * dt, 0, 12);
  s.aoa = s.pitch;
  const lift = phys.liftN(s), drag = phys.dragN(s), n = Math.max(0, WEIGHT_N - lift);
  const ahead = headwind(s) * KT;
  const a = (thrust - drag - (MU_ROLL + MU_BRAKE * s.brake) * n) / MASS_KG;
  const tas = Math.max(ahead, 0, s.tas * KT + a * dt), ground = tas - ahead;
  // What is left of a sideways touchdown: the tyres scrub it off, and it swings the nose towards the path.
  const keep = Math.exp(-dt / 0.5), h0 = s.hdg * RAD; m.sx *= keep; m.sy *= keep;
  const swing = ground > 5 ? (1.5 * (m.sx * Math.cos(h0) - m.sy * Math.sin(h0))) / ground / RAD : 0;
  // Steering: the ball turns the nose; with the automatic rudder, the yoke steers.
  const steer = s.autoRudder ? 14 * s.yoke.roll * clamp(20 / Math.max(20, s.ias), 0.25, 1) : 0;
  s.turnRate = (steer - 8 * s.slip * clamp(s.ias / 40, 0.2, 1)) * Math.min(1, ground / 2) + swing;
  s.hdg = wrap360(s.hdg + s.turnRate * dt);
  // The upwind wing wants to rise: aileron into the wind keeps it down. The automatic rudder takes care of that too.
  const cross = windFromLeft(s), side = Math.sign(cross);
  const rise = s.autoRudder ? 0 : side * Math.max(0, Math.abs(cross) * 0.3 + side * s.yoke.roll * 6) * Math.min(1, (s.ias / 50) ** 2);
  s.bank += (rise - s.bank) * lag(dt, 0.3); m.rollRate = 0;
  s.tas = tas / KT; s.ias = s.tas * sr; s.gs = ground / KT; s.vs = 0; s.fpa = 0; s.g = 1;
  m.vx = ground * Math.sin(s.hdg * RAD) + m.sx; m.vy = ground * Math.cos(s.hdg * RAD) + m.sy;
  s.track = ground > 0.5 ? wrap360(Math.atan2(m.vx, m.vy) / RAD) : s.hdg;
  s.x += m.vx * dt; s.y += m.vy * dt;
  // The first moments after a touchdown need a clear excess of lift, or a good landing would skip.
  if (lift > WEIGHT_N * (s.touchdown && m.rolled < 1.5 ? 1.15 : 1) && s.pitch > 2) {
    s.onGround = false; s.touchdown = null; s.fpa = 0.2; s.alt += 0.05; s.agl += 0.05; m.fpaRate = 0;
    // It leaves the ground moving as it rolled; the wind takes it over in a moment.
    const vx = m.vx, vy = m.vy; m.sx = m.sy = 0; moveOver(s, tas, 0); m.sx = vx - m.vx; m.sy = vy - m.vy; moveOver(s, tas, 0);
  } else if (s.gs > 20 && !onRunway(s.x, s.y)) s.crashed = 'off';
}

// ---- controls ----
const unit = (v) => clamp(Number(v) || 0, -1, 1);
export function setYoke(/** @type {C172State} */ s, pitch, roll) { s.yoke.pitch = unit(pitch); s.yoke.roll = unit(roll); }
export function setThrottle(/** @type {C172State} */ s, v) { s.throttle = Math.max(0, unit(v)); }
export function setTrim(/** @type {C172State} */ s, v) { s.trim = unit(v); }
/** Always accepted: flying too fast with flaps is flagged, not refused. */
export function setFlaps(/** @type {C172State} */ s, deg) { if (FLAPS.includes(deg)) s.flapSel = deg; }
/** The next notch down (+1) or up (−1). */
export function moveFlaps(/** @type {C172State} */ s, dir) { s.flapSel = FLAPS[clamp(FLAPS.indexOf(s.flapSel) + dir, 0, 3)]; }
export function setRudder(/** @type {C172State} */ s, v) { if (!s.autoRudder) s.rudder = unit(v); }
export function setBrake(/** @type {C172State} */ s, v) { s.brake = Math.max(0, unit(v)); }

/** Recomputes the derived fields after the state has been written by hand. */
export function refresh(/** @type {C172State} */ s) {
  s.agl = Math.max(0, s.alt - AIRPORT.elevFt - groundFt(s.x, s.y));
  s.tas = s.ias / Math.sqrt(sigma(s.alt));
  const v = s.tas * KT, gam = s.fpa * RAD, phi = s.bank * RAD;
  if (!s.onGround) {
    s.pitch = s.fpa + s.aoa * Math.cos(phi);
    s.vs = v * Math.sin(gam) * MS_FPM;
    const lift = phys.liftN(s);
    s.g = lift / WEIGHT_N; s.turnRate = v > 1 ? (lift * Math.sin(phi)) / (MASS_KG * v * Math.cos(gam)) / RAD : 0;
  } else { s.vs = 0; s.g = 1; s.turnRate = 0; s.aoa = s.pitch; }
  s.vsiShown = s.vs;
  if (s.onGround) { s.gs = Math.max(0, s.tas - headwind(s)); s.track = s.hdg; } else moveOver(s, v * Math.cos(gam), 0);
  warnings(s);
  return s;
}

/** Puts s in equilibrium, wings level, at a speed and a rate of climb: angle of attack, trim, throttle and rpm. */
export function trimFor(/** @type {C172State} */ s, { ias, vs = 0 }) {
  s.ias = ias; s.tas = ias / Math.sqrt(sigma(s.alt));
  const v = s.tas * KT, sin = clamp(vs / MS_FPM / v, -0.5, 0.5), cl = (WEIGHT_N * Math.sqrt(1 - sin * sin)) / (dynamicPressure(ias) * WING_M2);
  s.fpa = Math.asin(sin) / RAD;
  s.aoa = Math.min(byFlap(ALPHA_STALL, s.flaps) - 1, byFlap(ALPHA0, s.flaps) + cl / slopeOf(s.flaps));
  s.trim = 0;
  s.trim = clamp(((s.aoa - trimAlpha(s)) * 2) / (TRIM_ALPHA[1] - TRIM_ALPHA[0]), -1, 1);
  s.yoke.pitch = 0;
  // Throttle by bisection: thrust and propeller drag both depend on the rpm.
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) {
    s.throttle = (lo + hi) / 2;
    s.rpm = RPM.idle + (rpmFull(s.tas) - RPM.idle) * Math.pow(s.throttle, 0.8);
    if (phys.thrustN(s) - phys.dragN(s) - WEIGHT_N * sin < 0) lo = s.throttle; else hi = s.throttle;
  }
  resetMemory(s);
  return refresh(s);
}
