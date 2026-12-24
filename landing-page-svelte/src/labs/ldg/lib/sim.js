// Force-based flight model of the landing simulator (plain JS, no DOM, no runes). Units and axes: schema.js.
// Phase 0: vertical plane only (bank, heading and cross stay at the runway's, no wind). Task 1.4 adds the rest.
import { AC, FLAPS, FT, G, GROUND_EFFECT, KT, MS_TO_FPM, RHO0, SINK_BANDS, TYRE } from './aircraft-a320.js';
import { sigma } from '../../shared/flight/atmosphere.js';
import { legForce } from '../../shared/flight/gear.js';
import { makeTouchdown } from '../../shared/flight/touchdown.js';
import { SQ07, ilsDeviation, runwayFrame, fromRunway } from '../../shared/world/runway.js';
import { autothrust, groundSystems, mem, pitchLaw, resetMem } from './laws.js';

/** @typedef {import('./schema.js').LdgState} LdgState */
export const DT = 1 / 120;
export const RUNWAY = SQ07.runway;

const DEG = 180 / Math.PI, W = AC.massKg * G, S = AC.wingM2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const table = (/** @type {Record<string, number>} */ o) => FLAPS.map((k) => o[k]);
const T_A0 = table(AC.alpha0), T_CD = table(AC.cdFlap), T_VLS = table(AC.vls), T_VFE = table(AC.vfe);
const T_CLM = T_VLS.map((v) => (2 * W) / (RHO0 * S * ((v / 1.23) * KT) ** 2));
const at = (t, f) => { const i = Math.min(3, Math.max(0, Math.floor(f))); return t[i] + (t[i + 1] - t[i]) * (f - i); };

// Reused objects: a step allocates nothing (except the single Touchdown record).
const frame = { along: 0, cross: 0 }, ils = { loc: 0, gs: 0 };
const air = { qS: 0, V: 0, qbar: 0, clMax: 0, alpha0: 0, alphaMax: 0, clGain: 1, lossK: 1, thrustUp: 0 };
const acc = { fx: 0, fy: 0, fz: 0, mPitch: 0, mRoll: 0, mYaw: 0 };
const ctx = { h: 0, pitch: 0, bank: 0, hdg: 0, vx: 0, vy: 0, vz: 0, q: 0, p: 0, r: 0, steerDeg: 0, brake: 0, strokeM: AC.strokeM, bottomK: AC.bottomK,
  mu: { roll: TYRE.roll, brake: TYRE.brakeDry, side: TYRE.sideDry, satDeg: TYRE.satDeg } };

const clMax = (flaps) => at(T_CLM, flaps);

/** Height of a body point above the centre of gravity, m (wings level or banked). */
function rise(at3, pitchDeg, bankDeg) {
  const p = pitchDeg / DEG, b = bankDeg / DEG;
  return at3[0] * Math.sin(p) + (-at3[1] * Math.sin(b) - at3[2] * Math.cos(b)) * Math.cos(p);
}
/** Heights above the runway of the wheels (gear extended, unloaded), the tail and the pilot's eye, m. For checks and views. */
export function wheelHeights(s) {
  const g = AC.gear;
  return { n: s.h + rise(g.n.at, s.pitch, s.bank), l: s.h + rise(g.l.at, s.pitch, s.bank), r: s.h + rise(g.r.at, s.pitch, s.bank),
    tail: s.h + rise(AC.tail, s.pitch, s.bank), eye: s.h + rise(AC.eye, s.pitch, s.bank) };
}
const mainHeight = (s) => s.h + Math.min(rise(AC.gear.l.at, s.pitch, s.bank), rise(AC.gear.r.at, s.pitch, s.bank));

/** Fills `air` for the current state. V, aoa and qbar from the velocity relative to the air. */
function airData(s) {
  const th = s.hdg / DEG, u = s.vx * Math.sin(th) + s.vy * Math.cos(th);
  const V = Math.hypot(u, s.vz), fl = s.flaps;
  air.V = V; air.qbar = 0.5 * RHO0 * sigma(s.h / FT + RUNWAY.elevFt) * V * V; air.qS = air.qbar * S;
  air.clMax = clMax(fl); air.alpha0 = at(T_A0, fl); air.alphaMax = air.clMax / AC.clAlpha + air.alpha0;
  const phi = groundPhi(s.h);
  air.clGain = 1 + GROUND_EFFECT.liftGain * (1 - phi); air.lossK = 1 - AC.spoilerLiftLoss * s.spoilers;
  return phi;
}
function groundPhi(h) {
  const r = (16 * Math.max(0.5, h - AC.wingDownM)) / AC.spanM;
  return (r * r) / (1 + r * r);
}
function liftCoefficient(aoa) {
  const cl = AC.clAlpha * (aoa - air.alpha0);
  // Past alpha-max the lift falls by a quarter per degree, down to half.
  return cl <= air.clMax ? cl : air.clMax * Math.max(0.5, 1 - 0.25 * (aoa - air.alphaMax));
}
const liftN = (s) => { airData(s); return air.qS * liftCoefficient(s.aoa) * air.clGain * air.lossK; };
function drag(s, phi, cl) {
  return air.qS * (AC.cd0 + at(T_CD, s.flaps) + AC.cdGear * s.gear + AC.cdSpoiler * s.spoilers + AC.kInduced * phi * cl * cl);
}
const dragN = (s) => { const phi = airData(s); return drag(s, phi, liftCoefficient(s.aoa) * air.clGain * air.lossK); };
const thrustN = (s) => AC.thrustMaxN * (s.thr - AC.reverseMax * s.rev) * Math.max(0, 1 - (s.tas * KT) / AC.thrustLapseMs);

export const phys = { clMax, liftN, dragN, thrustN, wheelHeights };

/** Display fields from position, velocity and attitude. */
function derive(s) {
  const th = s.hdg / DEG, u = s.vx * Math.sin(th) + s.vy * Math.cos(th), g = Math.hypot(s.vx, s.vy);
  const V = Math.hypot(u, s.vz);
  s.tas = V / KT; s.gs = g / KT; s.ias = s.tas * Math.sqrt(sigma(s.h / FT + RUNWAY.elevFt)); s.vs = s.vz * MS_TO_FPM;
  s.fpa = V > 1 ? Math.atan2(s.vz, Math.max(0.1, g)) * DEG : 0;
  s.track = g > 1 ? (Math.atan2(s.vx, s.vy) * DEG + 360) % 360 : s.hdg;
  s.aoa = V > 1 ? s.pitch - s.fpa : 0;
  s.slip = 0;
  const wheels = mainHeight(s);
  s.radioAlt = Math.max(0, wheels / FT); s.alt = RUNWAY.elevFt + s.radioAlt;
  runwayFrame(RUNWAY, s.x, s.y, frame); s.along = frame.along; s.cross = frame.cross;
  // The guidance is measured at the pilot's eye (close to the real antennas), like the PAPI.
  ilsDeviation(RUNWAY, s.along + AC.eye[0], s.cross, s.h + rise(AC.eye, s.pitch, s.bank), ils);
  s.locDev = ils.loc; s.gsDev = ils.gs;
  const v = s.speeds; v.vls = at(T_VLS, s.flaps); v.vapp = v.vls + 5; v.vmax = at(T_VFE, s.flaps);
  const vs1g = v.vls / 1.23; v.vaMax = vs1g; v.vaProt = vs1g / Math.sqrt(0.92);
  s.n1 = 20 + 80 * Math.pow(s.rev > 0.05 ? s.rev * AC.reverseMax : s.thr, 0.75);
}

/** Recomputes every derived field after the state has been written by hand. @param {LdgState} s */
export function refresh(s) { derive(s); s.onGround = s.wow.l || s.wow.r; }

/** Equilibrium on a path: sets pitch, velocity, thr, lever and athr.target for (ias, fpa) with the current flaps and gear. */
export function trimFor(s, { ias, fpa = -3 }) {
  const g = fpa / DEG, V = (ias * KT) / Math.sqrt(sigma(s.h / FT + RUNWAY.elevFt)), th = s.hdg / DEG;
  s.vx = V * Math.cos(g) * Math.sin(th); s.vy = V * Math.cos(g) * Math.cos(th); s.vz = V * Math.sin(g);
  const phi = airData(s);
  let T = 0, aoa = 5;
  for (let i = 0; i < 30; i++) {
    const cl = (W * Math.cos(g) - T * Math.sin(aoa / DEG)) / (air.qS * air.clGain * air.lossK);
    aoa = cl / AC.clAlpha + air.alpha0;
    T = (drag(s, phi, cl * air.clGain * air.lossK) + W * Math.sin(g)) / Math.cos(aoa / DEG);
  }
  s.pitch = fpa + aoa;
  s.thr = s.lever = clamp(T / (AC.thrustMaxN * (1 - V / AC.thrustLapseMs)), AC.idleFlight, 1);
  s.athr.target = ias;
  s.q = s.p = s.r = 0; s.nz = Math.cos(g); s.iasTrend = 0;
  resetMem(s);
  const m = mem(s); m.thrTrim = s.thr; m.fpaRef = fpa;
  refresh(s);
}

/** Puts the pilot's eye on the glide path with the centre of gravity `along` metres from the threshold (negative = before it). */
export function placeOnPath(s, along) {
  const p = fromRunway(RUNWAY, along, 0, { x: 0, y: 0 });
  s.x = p.x; s.y = p.y; s.hdg = RUNWAY.hdg; s.bank = 0;
  s.h = (RUNWAY.aimM - along - AC.eye[0]) * Math.tan(RUNWAY.gpDeg / DEG) - rise(AC.eye, s.pitch, 0);
}

// ---- pilot inputs ----
const num = (v, a, b) => clamp(Number.isFinite(v) ? v : 0, a, b);
export function setStick(s, pitch, roll) { s.stick.pitch = num(pitch, -1, 1); s.stick.roll = num(roll, -1, 1); }
export function setRudder(s, v) { if (!s.assist.rudder) s.rudder = num(v, -1, 1); }
/** 0…1; reaching idle or TOGA switches the autothrust off. */
export function setLever(s, v) { s.lever = num(v, 0, 1); if (s.lever === 0 || s.lever === 1) s.athr.on = false; }
export function setReverse(s, on) { s.reverseSel = !!on && s.onGround && s.lever < 0.05; }
export function setBrakes(s, l, r) { s.brake.l = num(l, 0, 1); s.brake.r = num(r, 0, 1); if (Math.max(s.brake.l, s.brake.r) > 0.1) s.autobrake = 'OFF'; }
export function setFlaps(s, index) { s.flapSel = Math.round(num(index, 0, 4)); }
export function setGear(s, down) { if (down || !s.onGround) s.gearSel = !!down; }
export function armSpoilers(s, armed) { s.spoilersArmed = !!armed; }
export function setAutobrake(s, mode) { if (mode === 'OFF' || mode === 'LO' || mode === 'MED') s.autobrake = mode; }
export function setAthr(s, on) {
  if (on && !s.athr.on) { const m = mem(s); m.thrTrim = s.thr; m.thrInt = 0; s.athr.target = Math.round(s.ias); }
  s.athr.on = !!on;
}

const toward = (v, target, d) => (v < target ? Math.min(target, v + d) : Math.max(target, v - d));

/** Advances the state in place. No-op when paused or once the run has an outcome. @param {LdgState} s @param {number} dt */
export function step(s, dt) {
  if (s.paused || s.outcome || !(dt > 0)) return;
  dt = Math.min(dt, 1 / 30);
  const m = mem(s);
  m.dt = dt;

  // 1. Actuators
  const cmd = Math.max(s.athr.on ? autothrust(s, m, dt) : s.lever, s.onGround ? AC.idleGround : AC.idleFlight);
  s.thr += ((cmd - s.thr) * dt) / (cmd > s.thr && s.thr < AC.spoolLowBelow ? AC.spoolTauLow : AC.spoolTau);
  s.flaps = toward(s.flaps, s.flapSel, dt / AC.flapStepS);
  s.gear = toward(s.gear, s.gearSel ? 1 : 0, dt / AC.gearTravelS);
  groundSystems(s, m, dt);

  // 2–4. Air data, lift, drag, thrust
  const phi = airData(s);
  const cl = liftCoefficient(s.aoa) * air.clGain * air.lossK, L = air.qS * cl, D = drag(s, phi, cl), T = thrustN(s);
  const g = s.fpa / DEG, pit = s.pitch / DEG, hd = s.hdg / DEG, sH = Math.sin(hd), cH = Math.cos(hd);
  air.thrustUp = T * Math.sin(s.aoa / DEG);
  const fu = T * Math.cos(pit) - D * Math.cos(g) - L * Math.sin(g); // along the ground
  const fz = T * Math.sin(pit) - D * Math.sin(g) + L * Math.cos(g);

  // 5. Laws
  const qc = pitchLaw(s, m, air);

  // 6. Landing gear
  acc.fx = fu * sH; acc.fy = fu * cH; acc.fz = fz; acc.mPitch = acc.mRoll = acc.mYaw = 0;
  const legs = s.legs;
  if (s.gear > 0.99) {
    ctx.h = s.h; ctx.pitch = pit; ctx.bank = s.bank / DEG; ctx.hdg = hd; ctx.vx = s.vx; ctx.vy = s.vy; ctx.vz = s.vz;
    ctx.q = s.q / DEG; ctx.p = s.p / DEG; ctx.r = s.r / DEG; ctx.brake = m.brake;
    legForce(legs.n, AC.gear.n, ctx, acc); legForce(legs.l, AC.gear.l, ctx, acc); legForce(legs.r, AC.gear.r, ctx, acc);
  } else { legs.n.c = legs.n.load = legs.l.c = legs.l.load = legs.r.c = legs.r.load = 0; }

  // Contact: decided on the state before this step's integration, so vs is the arrival sink rate.
  const min = 0.05 * W;
  s.wow.n = legs.n.load > min; s.wow.l = legs.l.load > min; s.wow.r = legs.r.load > min;
  const on = s.wow.l || s.wow.r;
  if (s.radioAlt > 3) m.flown = true;
  if (m.flown && !s.touchdown) {
    // Recorded at the first compression, before the struts have slowed the descent.
    if (legs.l.c > 0 || legs.r.c > 0) touchdown(s);
    else if (legs.n.c > 0 && s.pitch < -2) { touchdown(s); s.outcome = 'crash'; }
  }

  // 8. Integrate: velocities first, positions with the mean velocity of the step (exact for a constant acceleration)
  const u0 = Math.hypot(s.vx, s.vy);
  const ax = acc.fx / AC.massKg, ay = acc.fy / AC.massKg, az = acc.fz / AC.massKg - G;
  const qd = (qc - s.q) / AC.tauQ + (acc.mPitch / AC.Iyy) * DEG;
  s.vx += ax * dt; s.vy += ay * dt; s.vz += az * dt; s.q += qd * dt;
  s.x += (s.vx - 0.5 * ax * dt) * dt; s.y += (s.vy - 0.5 * ay * dt) * dt; s.h += (s.vz - 0.5 * az * dt) * dt; s.pitch += (s.q - 0.5 * qd * dt) * dt;
  s.nz = ((acc.fx * sH + acc.fy * cH) * -Math.sin(pit) + acc.fz * Math.cos(pit)) / W;
  const du = (Math.hypot(s.vx, s.vy) - u0) / dt;
  m.decel += ((-du - m.decel) * dt) / 0.2;
  m.accel += ((du / KT - m.accel) * dt) / 1;
  s.iasTrend = clamp(m.accel * 10, -60, 60);
  s.t += dt;

  // 9–10. Systems, records, limits
  s.onGround = on;
  derive(s);
  s.warn.flapOverspeed = s.ias > s.speeds.vmax + 4;
  records(s, m);
  sanitize(s);
}

function touchdown(s) {
  const th = AC.gear.l.at[0] * Math.cos(s.pitch / DEG);
  s.touchdown = makeTouchdown(s, { along: s.along + th, cross: s.cross }, SINK_BANDS);
  if (s.touchdown.along < 0) s.outcome = 'offRunway';
  else if (s.touchdown.kind === 'crash') s.outcome = 'crash';
}

function records(s, m) {
  const td = s.touchdown;
  if (td && s.t - td.t <= 1 && s.nz > td.g) td.g = s.nz;
  if (td) {
    if (!s.onGround && s.radioAlt > 1 && !m.airborneAfterTd) { m.airborneAfterTd = true; s.bounces++; }
    if (s.onGround) m.airborneAfterTd = false;
  }
  const tail = s.h + rise(AC.tail, s.pitch, s.bank);
  if (tail <= 0) s.outcome ??= 'tailStrike';
  // Within 2° of touching the tail with the legs compressed, close to the ground.
  s.warn.pitchLimit = s.radioAlt < 100 && s.pitch > 11.7 - 2;
  if (s.outcome) return;
  if (s.along > RUNWAY.lengthM) { if (s.onGround) s.outcome = 'overrun'; }
  else if (td && s.onGround && s.gs < 3) s.outcome = 'landed';
  if (s.lever === 1 && s.vz > 0 && s.radioAlt > 400) s.outcome = 'goAround';
}

const LIMITS = /** @type {const} */ ([['x', 1e6], ['y', 1e6], ['h', 2e4], ['vx', 400], ['vy', 400], ['vz', 200], ['pitch', 89], ['q', 60], ['nz', 20], ['thr', 1]]);
function sanitize(s) {
  for (const [k, lim] of LIMITS) {
    if (!Number.isFinite(s[k])) s[k] = 0;
    else if (s[k] > lim) s[k] = lim; else if (s[k] < -lim) s[k] = -lim;
  }
}
