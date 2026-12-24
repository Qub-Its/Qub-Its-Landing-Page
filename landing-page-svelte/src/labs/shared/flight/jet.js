// Force-based airliner model shared by the flight labs (plain JS, no DOM, no runes). Units and axes: ldg/lib/schema.js.
import { sigma } from './atmosphere.js';
import { legForce } from './gear.js';
import { autothrust, groundSystems, mem, resetMem, rudderAssist } from './jet-systems.js';
import { classifySink, makeTouchdown } from './touchdown.js';
import { createWind } from './wind.js';
import { fromRunway, ilsDeviation, runwayFrame } from '../world/runway.js';

export const DT = 1 / 120;
const G = 9.80665, RHO0 = 1.225, KT = 0.514444, FT = 0.3048, MS_TO_FPM = 196.8504, DEG = 180 / Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const LIMITS = /** @type {const} */ ([['x', 1e6], ['y', 1e6], ['h', 2e4], ['vx', 400], ['vy', 400], ['vz', 200], ['pitch', 89], ['bank', 89], ['hdg', 360], ['q', 60], ['p', 60], ['r', 60], ['nz', 20], ['thr', 1]]);

/** @typedef {import('./jet-systems.js').Mem} Mem */
/** @typedef {(s: any, m: Mem, air: import('./jet-systems.js').Air) => number} Law  commanded rate, deg/s */
/**
 * One aircraft on one runway. Every function takes the state `s` (the shape of LdgState), so one model can serve several.
 * @param {{ aircraft: typeof import('../../ldg/lib/aircraft-a320.js').AC | any, runway: import('../world/runway.js').Runway,
 *   laws: { pitch: Law, roll: Law, yaw: Law, ground?: typeof groundSystems }, outcomes: (s: any, m: Mem) => string|null }} o
 *   aircraft = the numbers, in the shape of the A320's; its flap tables may have any number of positions. outcomes = how a
 *   run ends for this lab; crash, tail strike, leaving the runway, overrun and gear up are decided here.
 */
export function createJet({ aircraft: AC, runway, laws, outcomes }) {
  /** The runway in use: always the same object, whose content setRunway() replaces. */
  const RUNWAY = /** @type {import('../world/runway.js').Runway} */ ({ ...runway });
  /** @param {import('../world/runway.js').Runway} next */
  function setRunway(next) {
    const copy = { ...next };
    for (const k of Object.keys(RUNWAY)) delete RUNWAY[k];
    Object.assign(RUNWAY, copy);
  }
  const ground = laws.ground ?? groundSystems, W = AC.massKg * G, S = AC.wingM2;
  const LAST = AC.flaps.length - 1, table = (/** @type {Record<string, number>} */ o) => AC.flaps.map((k) => o[k]);
  const T_A0 = table(AC.alpha0), T_CD = table(AC.cdFlap), T_VLS = table(AC.vls), T_VFE = table(AC.vfe);
  const T_CLM = T_VLS.map((v) => (2 * W) / (RHO0 * S * ((v / 1.23) * KT) ** 2));
  const at = (t, f) => { const i = Math.min(LAST - 1, Math.max(0, Math.floor(f))); return t[i] + (t[i + 1] - t[i]) * (f - i); };

  // Reused objects: a step allocates nothing (except the single Touchdown record).
  const frame = { along: 0, cross: 0 }, ils = { loc: 0, gs: 0 };
  const body = { fx: 0, fy: 0, fz: 0, rx: 0, ry: 0, rz: 0, ux: 0, uy: 0, uz: 0 }; // forward, right and up axes in the earth frame
  const air = { x: 0, y: 0, z: 0, u: 0, qS: 0, V: 0, qbar: 0, clMax: 0, alpha0: 0, alphaMax: 0, clGain: 1, lossK: 1, thrustUp: 0 };
  const acc = { fx: 0, fy: 0, fz: 0, mPitch: 0, mRoll: 0, mYaw: 0 };
  const ctx = { h: 0, pitch: 0, bank: 0, hdg: 0, vx: 0, vy: 0, vz: 0, q: 0, p: 0, r: 0, steerDeg: 0, brake: 0, strokeM: AC.strokeM, bottomK: AC.bottomK,
    mu: { roll: AC.tyre.roll, brake: AC.tyre.brakeDry, side: AC.tyre.sideDry, satDeg: AC.tyre.satDeg } };

  const clMax = (flaps) => at(T_CLM, flaps);

  /** Height of a body point above the centre of gravity, m (wings level or banked). */
  function rise(at3, pitchDeg, bankDeg) {
    const p = pitchDeg / DEG, b = bankDeg / DEG;
    return at3[0] * Math.sin(p) + (-at3[1] * Math.sin(b) - at3[2] * Math.cos(b)) * Math.cos(p);
  }
  /** Heights above the runway of the wheels (gear extended, unloaded), the tail and the pilot's eye, m. For checks and views. */
  function wheelHeights(s) {
    const g = AC.gear;
    return { n: s.h + rise(g.n.at, s.pitch, s.bank), l: s.h + rise(g.l.at, s.pitch, s.bank), r: s.h + rise(g.r.at, s.pitch, s.bank),
      tail: s.h + rise(AC.tail, s.pitch, s.bank), eye: s.h + rise(AC.eye, s.pitch, s.bank) };
  }
  const mainHeight = (s) => s.h + Math.min(rise(AC.gear.l.at, s.pitch, s.bank), rise(AC.gear.r.at, s.pitch, s.bank));

  /** Fills `body` from the attitude. */
  function bodyAxes(s) {
    const p = s.pitch / DEG, b = s.bank / DEG, h = s.hdg / DEG;
    const sp = Math.sin(p), cp = Math.cos(p), sb = Math.sin(b), cb = Math.cos(b), sh = Math.sin(h), ch = Math.cos(h);
    body.fx = cp * sh; body.fy = cp * ch; body.fz = sp;
    body.rx = ch * cb + sp * sh * sb; body.ry = -sh * cb + sp * ch * sb; body.rz = -cp * sb;
    body.ux = ch * sb - sp * sh * cb; body.uy = -sh * sb - sp * ch * cb; body.uz = cp * cb;
  }
  /** Velocity relative to the air: components, speed V and the part along the nose u. */
  function airVelocity(s) {
    const w = s.windNow;
    air.x = s.vx - w.x; air.y = s.vy - w.y; air.z = s.vz - w.z;
    air.V = Math.hypot(air.x, air.y, air.z); air.u = air.x * body.fx + air.y * body.fy + air.z * body.fz;
  }
  /** Fills `air` for the current state. */
  function airData(s) {
    bodyAxes(s); airVelocity(s);
    const V = air.V, fl = s.flaps;
    air.qbar = 0.5 * RHO0 * sigma(s.h / FT + RUNWAY.elevFt) * V * V; air.qS = air.qbar * S;
    air.clMax = clMax(fl); air.alpha0 = at(T_A0, fl); air.alphaMax = air.clMax / AC.clAlpha + air.alpha0;
    const phi = groundPhi(s.h);
    air.clGain = 1 + AC.groundLiftGain * (1 - phi); air.lossK = 1 - AC.spoilerLiftLoss * s.spoilers;
    return phi;
  }
  /** Steady wind at the aircraft's height, or the gusts of this run when dt > 0. */
  function updateWind(s, m, dt) {
    if (!(s.wind.kt > 0 || s.wind.gust > 0)) { s.windNow.x = s.windNow.y = s.windNow.z = 0; return; }
    m.wind ??= createWind({ dir: s.wind.dir, kt: s.wind.kt, gust: s.wind.gust, seed: s.seed });
    m.wind.at(s.windNow, s.h, s.t, dt);
  }
  function groundPhi(h) {
    const r = (16 * Math.max(0.5, h - AC.wingDownM)) / AC.spanM;
    return (r * r) / (1 + r * r);
  }
  function liftCoefficient(aoa) {
    const cl = AC.clAlpha * (aoa - air.alpha0);
    if (cl < -0.5 * air.clMax) return -0.5 * air.clMax;
    // Past alpha-max the lift falls by a quarter per degree, down to half.
    return cl <= air.clMax ? cl : air.clMax * Math.max(0.5, 1 - 0.25 * (aoa - air.alphaMax));
  }
  const liftN = (s) => { airData(s); return air.qS * liftCoefficient(s.aoa) * air.clGain * air.lossK; };
  function drag(s, phi, cl) {
    return air.qS * (AC.cd0 + at(T_CD, s.flaps) + AC.cdGear * s.gear + AC.cdSpoiler * s.spoilers + AC.kInduced * phi * cl * cl);
  }
  const dragN = (s) => { const phi = airData(s); return drag(s, phi, liftCoefficient(s.aoa) * air.clGain * air.lossK); };
  /** Share of the sea-level thrust left at a height above the runway. */
    const thin = (h) => (AC.thrustSigmaExp ? Math.pow(sigma(h / FT + RUNWAY.elevFt), AC.thrustSigmaExp) : 1);
    const thrustN = (s) => AC.thrustMaxN * thin(s.h) * (s.thr - AC.reverseMax * s.rev) * Math.max(0, 1 - (s.tas * KT) / AC.thrustLapseMs);

  const phys = { clMax, liftN, dragN, thrustN, wheelHeights };

  /** Display fields from position, velocity and attitude. */
  function derive(s) {
    bodyAxes(s); airVelocity(s);
    const V = air.V, g = Math.hypot(s.vx, s.vy);
    s.tas = V / KT; s.gs = g / KT; s.ias = s.tas * Math.sqrt(sigma(s.h / FT + RUNWAY.elevFt)); s.vs = s.vz * MS_TO_FPM;
    s.fpa = Math.hypot(g, s.vz) > 1 ? Math.atan2(s.vz, Math.max(0.1, g)) * DEG : 0;
    s.track = g > 1 ? (Math.atan2(s.vx, s.vy) * DEG + 360) % 360 : s.hdg;
    s.aoa = V > 1 ? Math.atan2(-(air.x * body.ux + air.y * body.uy + air.z * body.uz), Math.max(1, air.u)) * DEG : 0;
    s.slip = V > 1 ? Math.asin(clamp((air.x * body.rx + air.y * body.ry + air.z * body.rz) / V, -1, 1)) * DEG : 0;
    const wheels = mainHeight(s);
    s.radioAlt = Math.max(0, wheels / FT); s.alt = RUNWAY.elevFt + s.radioAlt;
    runwayFrame(RUNWAY, s.x, s.y, frame); s.along = frame.along; s.cross = frame.cross;
    // The guidance is measured at the pilot's eye (close to the real antennas), like the PAPI.
    ilsDeviation(RUNWAY, s.along + AC.eye[0], s.cross, s.h + rise(AC.eye, s.pitch, s.bank), ils);
    s.locDev = ils.loc; s.gsDev = ils.gs;
    const v = s.speeds; v.vls = at(T_VLS, s.flaps); v.vapp = v.vls + 5 + clamp((s.wind.kt * Math.cos((s.wind.dir - RUNWAY.hdg) / DEG)) / 3, 0, 15); v.vmax = at(T_VFE, s.flaps);
    const vs1g = v.vls / 1.23; v.vaMax = vs1g; v.vaProt = vs1g / Math.sqrt(0.92);
    s.n1 = 20 + 80 * Math.pow(s.rev > 0.05 ? s.rev * AC.reverseMax : s.thr, 0.75);
  }

  /** Recomputes every derived field after the state has been written by hand. @param {any} s */
  function refresh(s) { derive(s); s.onGround = s.wow.l || s.wow.r; }

  /**
   * Equilibrium on a straight path over the ground: sets heading (crabbed into the wind), pitch, velocity, thr, lever and
   * athr.target for (ias, fpa) with the current flaps and gear. @param {any} s
   * @param {{ ias: number, fpa?: number, track?: number }} o track defaults to the current heading
   */
  function trimFor(s, { ias, fpa = -3, track = s.hdg }) {
    resetMem(s);
    const m = mem(s), g = fpa / DEG, V = (ias * KT) / Math.sqrt(sigma(s.h / FT + RUNWAY.elevFt)), t = track / DEG;
    updateWind(s, m, 0);
    const w = s.windNow, dx = Math.cos(g) * Math.sin(t), dy = Math.cos(g) * Math.cos(t), dz = Math.sin(g);
    // Ground speed that gives the wanted airspeed along that path.
    const wd = dx * w.x + dy * w.y + dz * w.z, G0 = wd + Math.sqrt(Math.max(0, wd * wd - (w.x * w.x + w.y * w.y + w.z * w.z) + V * V));
    s.vx = G0 * dx; s.vy = G0 * dy; s.vz = G0 * dz; s.bank = 0;
    s.hdg = wd === 0 && w.x === 0 && w.y === 0 ? track : (Math.atan2(s.vx - w.x, s.vy - w.y) * DEG + 360) % 360;
    const phi = airData(s), ga = Math.asin(clamp(air.z / Math.max(1, V), -1, 1)); // path through the air
    let T = 0, aoa = 5;
    for (let i = 0; i < 30; i++) {
      const cl = (W * Math.cos(ga) - T * Math.sin(aoa / DEG)) / (air.qS * air.clGain * air.lossK);
      aoa = cl / AC.clAlpha + air.alpha0;
      T = (drag(s, phi, cl * air.clGain * air.lossK) + W * Math.sin(ga)) / Math.cos(aoa / DEG);
    }
    s.pitch = ga * DEG + aoa;
    s.thr = s.lever = clamp(T / (AC.thrustMaxN * thin(s.h) * (1 - V / AC.thrustLapseMs)), AC.idleFlight, 1);
    s.athr.target = ias;
    s.q = s.p = s.r = 0; s.nz = Math.cos(g); s.iasTrend = 0;
    m.thrTrim = s.thr; m.fpaRef = fpa;
    refresh(s);
  }

  /** Puts the pilot's eye on the glide path with the centre of gravity `along` metres from the threshold (negative = before it). */
  function placeOnPath(s, along) {
    const p = fromRunway(RUNWAY, along, 0, { x: 0, y: 0 });
    s.x = p.x; s.y = p.y; s.hdg = RUNWAY.hdg; s.bank = 0;
    s.h = (RUNWAY.aimM - along - AC.eye[0]) * Math.tan(RUNWAY.gpDeg / DEG) - rise(AC.eye, s.pitch, 0);
  }

  /**
   * Lined up on the centre line, at rest, with the weight on the struts and the thrust at idle.
   * @param {any} s @param {number} [along] centre of gravity past the threshold, m; by default 30 m past the physical start of the runway
   */
  function placeOnRunway(s, along = 30 - (RUNWAY.displacedM ?? 0)) {
    resetMem(s);
    const m = mem(s), p = fromRunway(RUNWAY, along, 0, { x: 0, y: 0 }), n = AC.gear.n, l = AC.gear.l;
    s.x = p.x; s.y = p.y; s.hdg = RUNWAY.hdg; s.vx = s.vy = s.vz = s.q = s.p = s.r = s.bank = s.pitch = s.rudder = 0;
    s.gear = 1; s.gearSel = true; s.spoilers = s.rev = 0; s.reverseSel = false; s.lever = 0; s.thr = AC.idleGround; s.athr.on = false;
    s.touchdown = s.outcome = null; s.bounces = 0; s.nz = 1; s.iasTrend = 0;
    // The struts share the weight by their distance to the centre of gravity; the pitch follows from their compressions.
    let cn = 0, cm = 0;
    for (let i = 0; i < 20; i++) {
      const t = s.pitch / DEG, arm = (/** @type {number[]} */ at) => at[0] * Math.cos(t) + at[2] * Math.sin(t), an = arm(n.at), am = arm(l.at), load = (W * -am) / (an - am);
      cn = load / n.k; cm = (W - load) / (2 * l.k);
      s.pitch = (Math.asin((cm - cn + (n.at[2] - l.at[2]) * Math.cos(t)) / (n.at[0] - l.at[0]))) * DEG;
    }
    s.h = -cm - rise(l.at, s.pitch, 0);
    s.legs.n.c = cn; s.legs.l.c = s.legs.r.c = cm; s.legs.n.load = cn * n.k; s.legs.l.load = s.legs.r.load = cm * l.k;
    s.wow.n = s.wow.l = s.wow.r = true; m.contact = true;
    updateWind(s, m, 0);
    refresh(s);
  }

  // ---- pilot inputs ----
  const num = (v, a, b) => clamp(Number.isFinite(v) ? v : 0, a, b);
  function setStick(s, pitch, roll) { s.stick.pitch = num(pitch, -1, 1); s.stick.roll = num(roll, -1, 1); }
  function setRudder(s, v) { if (!s.assist.rudder) s.rudder = num(v, -1, 1); }
  /** 0…1; reaching idle or TOGA switches the autothrust off. */
  function setLever(s, v) { s.lever = num(v, 0, 1); if (s.lever === 0 || s.lever === 1) s.athr.on = false; }
  function setReverse(s, on) { s.reverseSel = !!on && s.onGround && s.lever < 0.05; }
  function setBrakes(s, l, r) { s.brake.l = num(l, 0, 1); s.brake.r = num(r, 0, 1); if (Math.max(s.brake.l, s.brake.r) > 0.1) s.autobrake = 'OFF'; }
  function setFlaps(s, index) { s.flapSel = Math.round(num(index, 0, LAST)); }
  function setGear(s, down) { if (down || !s.onGround) s.gearSel = !!down; }
  function armSpoilers(s, armed) { s.spoilersArmed = !!armed; }
  function setAutobrake(s, mode) { if (Object.hasOwn(AC.autobrake, mode)) s.autobrake = mode; }
  function setAthr(s, on) {
    if (on && !s.athr.on) { const m = mem(s); m.thrTrim = s.thr; m.thrInt = 0; s.athr.target = Math.round(s.ias); }
    s.athr.on = !!on;
  }

  const toward = (v, target, d) => (v < target ? Math.min(target, v + d) : Math.max(target, v - d));

  /** Advances the state in place. No-op when paused or once the run has an outcome. @param {any} s @param {number} dt */
  function step(s, dt) {
    if (s.paused || s.outcome || !(dt > 0)) return;
    dt = Math.min(dt, 1 / 30);
    const m = mem(s);
    m.dt = dt;
    updateWind(s, m, dt);
    if (s.assist.rudder) s.rudder = rudderAssist(s, RUNWAY.hdg);

    // 1. Actuators
    const cmd = Math.max(s.athr.on ? autothrust(AC, s, m, dt) : s.lever, s.onGround ? AC.idleGround : AC.idleFlight);
    s.thr += ((cmd - s.thr) * dt) / (cmd > s.thr && s.thr < AC.spoolLowBelow ? AC.spoolTauLow : AC.spoolTau);
    s.flaps = toward(s.flaps, s.flapSel, dt / AC.flapStepS);
    s.gear = toward(s.gear, s.gearSel ? 1 : 0, dt / AC.gearTravelS);
    ground(AC, s, m, dt);

    // 2–4. Air data, lift, drag, side force, thrust
    const phi = airData(s), V = Math.max(1, air.V), slip = s.slip / DEG;
    const cl = liftCoefficient(s.aoa) * air.clGain * air.lossK, L = air.qS * cl, D = drag(s, phi, cl) / V, Y = air.qS * AC.cyBeta * slip, T = thrustN(s);
    const sa = Math.sin(s.aoa / DEG), ca = Math.cos(s.aoa / DEG), F = T + L * sa, U = L * ca; // lift is perpendicular to the airflow
    air.thrustUp = T * sa;
    acc.fx = F * body.fx + U * body.ux + Y * body.rx - D * air.x; acc.fy = F * body.fy + U * body.uy + Y * body.ry - D * air.y; acc.fz = F * body.fz + U * body.uz + Y * body.rz - D * air.z;

    // 5. Laws
    const qc = laws.pitch(s, m, air), pc = laws.roll(s, m, air), rc = laws.yaw(s, m, air);

    // 6. Landing gear
    acc.mPitch = acc.mRoll = acc.mYaw = 0;
    const legs = s.legs;
    if (s.gear > 0.99) {
      ctx.h = s.h; ctx.pitch = s.pitch / DEG; ctx.bank = s.bank / DEG; ctx.hdg = s.hdg / DEG; ctx.vx = s.vx; ctx.vy = s.vy; ctx.vz = s.vz;
      ctx.q = s.q / DEG; ctx.p = s.p / DEG; ctx.r = s.r / DEG;
      ctx.steerDeg = s.rudder * AC.nwsMaxDeg * clamp((AC.nwsZeroAboveKt - s.gs) / (AC.nwsZeroAboveKt - AC.nwsFullBelowKt), 0, 1);
      legForce(legs.n, AC.gear.n, ctx, acc);
      ctx.brake = m.brakeL; legForce(legs.l, AC.gear.l, ctx, acc);
      ctx.brake = m.brakeR; legForce(legs.r, AC.gear.r, ctx, acc);
    } else { legs.n.c = legs.n.load = legs.l.c = legs.l.load = legs.r.c = legs.r.load = 0; }

    // Contact: decided on the state before this step's integration, so vs is the arrival sink rate.
    const min = 0.05 * W;
    s.wow.n = legs.n.load > min; s.wow.l = legs.l.load > min; s.wow.r = legs.r.load > min;
    const on = s.wow.l || s.wow.r;
    if (s.radioAlt > 3) m.flown = true;
    // Every arrival is judged at its first compression, before the struts have slowed the descent.
    const contact = legs.l.c > 0 || legs.r.c > 0;
    if (m.flown && !m.contact) {
      if (contact) impact(s, m);
      else if (legs.n.c > 0 && s.pitch < -2) { impact(s, m); s.outcome = 'crash'; }
    }
    m.contact = contact;

    // 8. Integrate: velocities first, positions with the mean velocity of the step (exact for a constant acceleration)
    const u0 = Math.hypot(s.vx, s.vy), x0 = s.x, y0 = s.y;
    const ax = acc.fx / AC.massKg, ay = acc.fy / AC.massKg, az = acc.fz / AC.massKg - G;
    const qd = (qc - s.q) / AC.tauQ + (acc.mPitch / AC.Iyy) * DEG, pd = (pc - s.p) / AC.tauP + (acc.mRoll / AC.Ixx) * DEG;
    // In flight the heading follows the yaw law; on the wheels, the tyres, the rudder and the fin.
    const rd = on ? ((acc.mYaw + air.qS * AC.spanM * (AC.rudderCn * s.rudder + AC.cnBeta * slip)) / AC.Izz) * DEG - 0.8 * s.r : (rc - s.r) / AC.tauR;
    s.vx += ax * dt; s.vy += ay * dt; s.vz += az * dt; s.q += qd * dt; s.p += pd * dt; s.r += rd * dt;
    s.x += (s.vx - 0.5 * ax * dt) * dt; s.y += (s.vy - 0.5 * ay * dt) * dt; s.h += (s.vz - 0.5 * az * dt) * dt;
    s.pitch += (s.q - 0.5 * qd * dt) * dt; s.bank += (s.p - 0.5 * pd * dt) * dt; s.hdg = (s.hdg + (s.r - 0.5 * rd * dt) * dt + 360) % 360;
    // The tyre model fades out near zero speed, so without this an aircraft held by its brakes would creep.
    if (on && u0 < 0.05 && Math.min(m.brakeL, m.brakeR) > 0.5 && T < 0.8 * AC.tyre.brakeDry * W) { s.vx = s.vy = s.r = 0; s.x = x0; s.y = y0; }
    s.nz = (acc.fx * body.ux + acc.fy * body.uy + acc.fz * body.uz) / W;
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

  /** A main wheel is past the edge of the runway. */
  const offSide = (s) => Math.abs(s.cross) + AC.gear.r.at[1] > RUNWAY.widthM / 2;

  /** The first contact is the touchdown; later ones only add to it when they are harder. */
  function impact(s, m) {
    const along = s.along + AC.gear.l.at[0] * Math.cos(s.pitch / DEG), vs = Math.max(0, -s.vs), kind = classifySink(vs, AC.sinkBands);
    m.impactT = s.t;
    s.touchdown ??= { ...makeTouchdown(s, { along, cross: s.cross }, AC.sinkBands), hardestVs: 0, hardestKind: kind };
    if (vs > s.touchdown.hardestVs) { s.touchdown.hardestVs = vs; s.touchdown.hardestKind = kind; }
    if (along < 0 || offSide(s)) s.outcome = 'offRunway';
    else if (kind === 'crash' || Math.abs(s.bank) >= AC.crashBankDeg) s.outcome = 'crash';
  }

  function records(s, m) {
    const td = s.touchdown;
    if (td && s.t - m.impactT <= 1 && s.nz > td.g) td.g = s.nz;
    if (td) {
      if (!s.onGround && s.radioAlt > 1 && !m.airborneAfterTd) { m.airborneAfterTd = true; s.bounces++; }
      if (s.onGround) m.airborneAfterTd = false;
    }
    // Without the wheels locked down the engines reach the runway first.
    if (!s.outcome && s.gear <= 0.99 && s.h + rise(AC.pod, s.pitch, Math.abs(s.bank)) <= 0) { impact(s, m); s.outcome = 'gearUp'; return; }
    const tail = s.h + rise(AC.tail, s.pitch, s.bank);
    if (tail <= 0) s.outcome ??= 'tailStrike';
    // Within 2° of touching the tail with the legs compressed, close to the ground.
    s.warn.pitchLimit = s.radioAlt < 100 && s.pitch > AC.tailCompressedDeg - 2;
    if (s.outcome) return;
    if (s.along > RUNWAY.lengthM) { if (s.onGround) s.outcome = 'overrun'; }
    else if (s.onGround && offSide(s)) s.outcome = 'offRunway';
    s.outcome ??= outcomes(s, m);
  }

  function sanitize(s) {
    for (const [k, lim] of LIMITS) {
      if (!Number.isFinite(s[k])) s[k] = 0;
      else if (s[k] > lim) s[k] = lim; else if (s[k] < -lim) s[k] = -lim;
    }
  }

  return { runway: RUNWAY, setRunway, step, refresh, trimFor, placeOnPath, placeOnRunway, phys, wheelHeights,
    /** Pedals of the assist, for a pilot that flies without it. */ rudderAssist: (/** @type {any} */ s) => rudderAssist(s, RUNWAY.hdg),
    setStick, setRudder, setLever, setReverse, setBrakes, setFlaps, setGear, armSpoilers, setAutobrake, setAthr };
}
