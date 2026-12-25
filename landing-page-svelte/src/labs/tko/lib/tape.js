// What the replay keeps of a takeoff, how often, and the state rebuilt from it (pure). Same idea as the landing simulator's.
import { AC737, KT } from './aircraft-737.js';
import { createInitialState } from './schema.js';
import { refresh } from './sim.js';

const MS_TO_FPM = 60 / 0.3048;
const PHASES = /** @type {const} */ (['set', 'roll', 'rotate', 'climb', 'clean', 'reject']);
export const TKO_FIELDS = ['t', 'x', 'y', 'h', 'pitch', 'bank', 'hdg', 'ias', 'gs', 'vs', 'stickPitch', 'stickRoll', 'rudder', 'lever', 'thr', 'rev', 'flaps', 'gear', 'spoilers', 'brake',
  'legN', 'legL', 'legR', 'nz', 'windX', 'windY', 'n1', 'trim', 'flapSel', 'gearSel', 'phase', 'rto'];
/** Fields that step from one value to the next: never blended. */
const STEPPED = ['flapSel', 'gearSel', 'phase', 'rto'];

/** @typedef {ReturnType<typeof import('../../shared/replay/recorder.js').createRecorder>} Recorder */
/** @typedef {import('./schema.js').TkoState} TkoState */

/** One row in the order of TKO_FIELDS. @param {TkoState} s @param {Float32Array} d @param {number} o */
function write(s, d, o) {
  const l = s.legs;
  d.set([s.t, s.x, s.y, s.h, s.pitch, s.bank, s.hdg, s.ias, s.gs, s.vs, s.stick.pitch, s.stick.roll, s.rudder, s.lever, s.thr, s.rev, s.flaps, s.gear, s.spoilers, Math.max(s.brake.l, s.brake.r),
    l.n.c, l.l.c, l.r.c, s.nz, s.windNow.x, s.windNow.y, s.n1, s.trim, s.flapSel, s.gearSel ? 1 : 0, PHASES.indexOf(s.phase), s.autobrakeOn ? 1 : 0], o);
}

/** Steps between two rows: 60 per second up to 200 ft, 30 above. */
const EVERY_LOW = 2, EVERY_HIGH = 4, LOW_FT = 200;

/** Feeds a recorder from the simulation loop. @param {Recorder} rec */
export function createTape(rec) {
  let count = 0, state = /** @type {TkoState} */ (/** @type {any} */ (null)), done = false;
  const row = (/** @type {Float32Array} */ d, /** @type {number} */ o) => write(state, d, o);
  return {
    /** A new run: forgets the previous one and keeps the first moment. @param {TkoState} s */
    begin(s) { rec.clear(); count = 0; done = false; state = s; rec.push(row); },
    /** After every step. The last moment of the run is always kept. @param {TkoState} s */
    feed(s) {
      if (done) return;
      state = s;
      if (++count >= (s.radioAlt > LOW_FT ? EVERY_HIGH : EVERY_LOW) || s.outcome) { count = 0; rec.push(row); }
      if (s.outcome) done = true;
    },
  };
}

/** A complete state for stateAt(). @param {{ dir: number, kt: number, gust: number }} wind of the run */
export function createReplayState(wind) { const s = createInitialState(); Object.assign(s.wind, wind); return s; }

const row = /** @type {any} */ ({}), side = /** @type {any} */ ({}), STEP_AT = STEPPED.map((f) => TKO_FIELDS.indexOf(f));
/**
 * The state at a moment of the recording: the recorded values, and the same derived ones the simulation gives.
 * @param {Recorder} rec @param {number} t @param {TkoState} s from createReplayState()
 */
export function stateAt(rec, t, s) {
  // Track from two nearby positions; the recorded ground speed gives the size of the velocity.
  const a = rec.sample(t - 0.05, side), ax = a.x, ay = a.y, b = rec.sample(t + 0.05, side), dx = b.x - ax, dy = b.y - ay, d = Math.hypot(dx, dy);
  const trend = (rec.sample(t, side).ias - rec.sample(t - 1, side).ias) * 10, r = rec.sample(t, row), h = (r.hdg * Math.PI) / 180, v = r.gs * KT;
  const from = rec.indexAt(t) * rec.stride; STEPPED.forEach((f, i) => { r[f] = rec.data[from + STEP_AT[i]]; });
  s.t = r.t; s.x = r.x; s.y = r.y; s.h = r.h; s.pitch = r.pitch; s.bank = r.bank; s.hdg = r.hdg; s.nz = r.nz;
  s.vx = v * (d > 0.01 ? dx / d : Math.sin(h)); s.vy = v * (d > 0.01 ? dy / d : Math.cos(h)); s.vz = r.vs / MS_TO_FPM;
  s.stick.pitch = r.stickPitch; s.stick.roll = r.stickRoll; s.rudder = r.rudder; s.lever = r.lever; s.thr = r.thr; s.rev = r.rev; s.reverseSel = r.rev > 0.05; s.n1 = r.n1; s.trim = r.trim;
  s.flaps = r.flaps; s.flapSel = r.flapSel; s.gear = r.gear; s.gearSel = r.gearSel > 0.5; s.spoilers = r.spoilers; s.autobrakeOn = r.rto > 0.5; s.phase = PHASES[r.phase];
  s.brake.l = s.brake.r = r.brake; s.legs.n.c = r.legN; s.legs.l.c = r.legL; s.legs.r.c = r.legR; s.wow.n = r.legN > 0.01; s.wow.l = r.legL > 0.01; s.wow.r = r.legR > 0.01;
  s.windNow.x = r.windX; s.windNow.y = r.windY;
  refresh(/** @type {any} */ (s));
  s.ias = r.ias; s.iasTrend = Math.min(60, Math.max(-60, trend));
  return s;
}

/** Height of the main wheels below the centre of gravity, m. */
export const WHEEL_DOWN = AC737.gear.l.at[2];
