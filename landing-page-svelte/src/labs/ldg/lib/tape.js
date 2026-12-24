// What the replay keeps of a flight, how often, and the flight state rebuilt from it (pure).
import { FT, MS_TO_FPM, KT, AC } from './aircraft-a320.js';
import { createInitialState } from './schema.js';
import { refresh, RUNWAY } from './sim.js';

export const LDG_FIELDS = ['t', 'x', 'y', 'h', 'pitch', 'bank', 'hdg', 'ias', 'gs', 'vs', 'stickPitch', 'stickRoll', 'rudder', 'lever', 'thr', 'rev', 'flaps', 'gear',
  'spoilers', 'brake', 'legN', 'legL', 'legR', 'nz', 'windX', 'windY', 'athr', 'armed'];

/** @typedef {ReturnType<typeof import('../../shared/replay/recorder.js').createRecorder>} Recorder */
/** @typedef {import('./schema.js').LdgState} LdgState */

/** One row in the order of LDG_FIELDS. @param {LdgState} s @param {Float32Array} d @param {number} o */
function write(s, d, o) {
  const l = s.legs;
  d[o] = s.t; d[o + 1] = s.x; d[o + 2] = s.y; d[o + 3] = s.h; d[o + 4] = s.pitch; d[o + 5] = s.bank; d[o + 6] = s.hdg; d[o + 7] = s.ias; d[o + 8] = s.gs; d[o + 9] = s.vs;
  d[o + 10] = s.stick.pitch; d[o + 11] = s.stick.roll; d[o + 12] = s.rudder; d[o + 13] = s.lever; d[o + 14] = s.thr; d[o + 15] = s.rev; d[o + 16] = s.flaps; d[o + 17] = s.gear;
  d[o + 18] = s.spoilers; d[o + 19] = Math.max(s.brake.l, s.brake.r, s.autobrakeOn ? 0.5 : 0); d[o + 20] = l.n.c; d[o + 21] = l.l.c; d[o + 22] = l.r.c; d[o + 23] = s.nz;
  d[o + 24] = s.windNow.x; d[o + 25] = s.windNow.y; d[o + 26] = s.athr.on ? 1 : 0; d[o + 27] = s.spoilersArmed ? 1 : 0;
}

/** Rows between two that are kept: 30 per second on the approach, 60 at or below 200 ft. */
const EVERY_HIGH = 4, EVERY_LOW = 2, LOW_FT = 200;

/** Feeds a recorder from the simulation loop. @param {Recorder} rec */
export function createTape(rec) {
  let count = 0, state = /** @type {LdgState} */ (/** @type {any} */ (null)), done = false;
  const row = (/** @type {Float32Array} */ d, /** @type {number} */ o) => write(state, d, o);
  return {
    /** A new run: forgets the previous one and keeps the first moment. @param {LdgState} s */
    begin(s) { rec.clear(); count = 0; done = false; state = s; rec.push(row); },
    /** After every step. The last moment of the run is always kept. @param {LdgState} s */
    feed(s) {
      if (done) return;
      state = s;
      if (++count >= (s.radioAlt > LOW_FT ? EVERY_HIGH : EVERY_LOW) || s.outcome) { count = 0; rec.push(row); }
      if (s.outcome) done = true;
    },
  };
}

/** A complete state for stateAt(). @param {{ dir: number, kt: number, gust: number }} wind of the scenario */
export function createReplayState(wind) { const s = createInitialState(); Object.assign(s.wind, wind); return s; }

const row = /** @type {any} */ ({}), side = /** @type {any} */ ({});
/**
 * The flight state at a moment of the recording: the recorded values, and the same derived ones the simulation gives.
 * @param {Recorder} rec @param {number} t @param {LdgState} s from createReplayState()
 */
export function stateAt(rec, t, s) {
  // Track from two nearby positions; the recorded ground speed gives the size of the velocity.
  const a = rec.sample(t - 0.05, side), ax = a.x, ay = a.y, b = rec.sample(t + 0.05, side), dx = b.x - ax, dy = b.y - ay, d = Math.hypot(dx, dy);
  const trend = (rec.sample(t, side).ias - rec.sample(t - 1, side).ias) * 10, r = rec.sample(t, row), h = (r.hdg * Math.PI) / 180, v = r.gs * KT;
  s.t = r.t; s.x = r.x; s.y = r.y; s.h = r.h; s.pitch = r.pitch; s.bank = r.bank; s.hdg = r.hdg; s.nz = r.nz;
  s.vx = v * (d > 0.01 ? dx / d : Math.sin(h)); s.vy = v * (d > 0.01 ? dy / d : Math.cos(h)); s.vz = r.vs / MS_TO_FPM;
  s.stick.pitch = r.stickPitch; s.stick.roll = r.stickRoll; s.rudder = r.rudder; s.lever = r.lever; s.thr = r.thr; s.rev = r.rev;
  s.flaps = r.flaps; s.flapSel = Math.round(r.flaps); s.gear = r.gear; s.gearSel = r.gear > 0.5; s.spoilers = r.spoilers; s.spoilersArmed = r.armed > 0.5; s.athr.on = r.athr > 0.5;
  s.autobrakeOn = r.brake > 0.1; s.brake.l = s.brake.r = r.brake;
  s.legs.n.c = r.legN; s.legs.l.c = r.legL; s.legs.r.c = r.legR; s.wow.n = r.legN > 0.01; s.wow.l = r.legL > 0.01; s.wow.r = r.legR > 0.01;
  s.windNow.x = r.windX; s.windNow.y = r.windY;
  refresh(s);
  s.ias = r.ias; s.iasTrend = Math.min(60, Math.max(-60, trend));
  return s;
}

/**
 * Every time a main wheel reaches the runway, for the tyre smoke.
 * @param {Recorder} rec @returns {{ t: number, side: -1|1, x: number, y: number, vx: number, vy: number, strength: number }[]}
 */
export function wheelContacts(rec) {
  const out = [], f = (/** @type {string} */ k) => rec.fields.indexOf(k), L = f('legL'), R = f('legR'), VS = f('vs');
  for (let i = 1; i < rec.n; i++) for (const [col, sign] of /** @type {const} */ ([[L, -1], [R, 1]])) {
    const o = i * rec.stride, p = o - rec.stride;
    if (!(rec.data[o + col] > 0 && rec.data[p + col] <= 0)) continue;
    const s = rec.sample(rec.data[o], row), h = (s.hdg * Math.PI) / 180, [fwd, right] = AC.gear[sign < 0 ? 'l' : 'r'].at, v = s.gs * KT;
    // The struts have already slowed the descent in this row: the row before has the arrival.
    const strength = Math.min(1, Math.max(0, (-rec.data[p + VS] - 20) / 500 + 0.25));
    if (rec.data[p + VS] < -20) out.push({ t: s.t, side: sign, x: s.x + fwd * Math.sin(h) + right * Math.cos(h), y: s.y + fwd * Math.cos(h) - right * Math.sin(h), vx: v * Math.sin(h), vy: v * Math.cos(h), strength });
  }
  return out;
}

/** Height of the wheels on the 3° path, ft: the path is flown with the pilot's eye, about 4.6 m above them. */
export const pathHeight = (/** @type {number} */ along) => ((RUNWAY.aimM - along - AC.eye[0]) * Math.tan((RUNWAY.gpDeg * Math.PI) / 180) - 4.61) / FT;
