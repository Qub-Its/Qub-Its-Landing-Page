// Grade of a takeoff from its recording (pure). Bands, weights and points are the whole marking scheme.
import { V } from './aircraft-737.js';
import { ACCEL_FT } from './director.js';
import { createReplayState, stateAt } from './tape.js';

/** Limits of A, B and C: a largest size or a [lowest, highest] pair. */
export const BANDS = {
  start: { A: [-1, 7], B: [-4, 11], C: [-8, 17] }, // kt from VR when the nose had come up 1°, about 3 kt after the pull
  rate: { A: [1.8, 3.2], B: [1.3, 4], C: [0.9, 5] }, // deg/s
  attitude: { A: [-90, 9], B: [-90, 9.8], C: [-90, 10.5] }, // deg at lift-off; the tail touches at 11
  centre: { A: 3, B: 7, C: 12 }, // m, the largest distance during the roll
  speed35: { A: [0, 20], B: [-3, 25], C: [-6, 35] }, // kt from V2 at 35 ft
  climb: { A: [85, 100], B: [70, 100], C: [50, 100] }, // % of the time at V2 + 10…25
  gear: { A: [0, 8], B: [-60, 15], C: [-60, 30] }, // s after the positive rate
  flaps: { A: [1000, 1e9], B: [800, 1e9], C: [400, 1e9] }, // ft at the first retraction
};
export const WEIGHTS = { start: 15, rate: 20, attitude: 10, centre: 15, speed35: 10, climb: 15, gear: 5, flaps: 10 };
export const POINTS = { A: 100, B: 80, C: 55, D: 25 };
/** Lowest score of each grade. */
export const LIMITS = { A: 88, B: 72, C: 55 };
/** Speed of the first climb, kt from V2, and the height from which it counts, ft. */
const CLIMB = { lo: 10, hi: 25, fromFt: 200 };
export const FAULT_IDS = ['rotEarly', 'rotLate', 'rateFast', 'rateSlow', 'attitudeHigh', 'offCentre', 'slow35', 'fast35', 'climbSlow', 'climbFast', 'gearEarly', 'gearLate', 'gearForgot', 'flapsGround', 'flapsLow', 'flapsForgot',
  'tailStrike', 'offRunway', 'overrun', 'crash', 'gearUp'];

/** @typedef {'A'|'B'|'C'|'D'} Letter */
/** @typedef {keyof typeof WEIGHTS} Category */
/** @param {any} band @param {number} v @returns {Letter} */
export function letterFor(band, v) {
  for (const k of /** @type {const} */ (['A', 'B', 'C'])) { const b = band[k]; if (Array.isArray(b) ? v >= b[0] && v <= b[1] : Math.abs(v) <= b) return k; }
  return 'D';
}

/**
 * @param {{ recorder: import('./tape.js').Recorder, outcome: string, wind: { dir: number, kt: number, gust: number }, assists?: { rudder: boolean } }} run
 * @returns grade: null after a rejected takeoff or a tail strike; categories: those that could be judged; faults: ids of the tips, worst first
 */
export function scoreTakeoff({ recorder: rec, outcome, wind, assists = { rudder: true } }) {
  const s = createReplayState(wind), ev = (/** @type {string} */ id) => rec.events.find((e) => e.id === id), off = ev('liftoff'), at35 = ev('ft35')?.data;
  /** @type {Partial<Record<Category, { value: number|null, letter: Letter }>>} */
  const categories = {};
  /** @type {Map<string, number>} */
  const faults = new Map();
  /** @param {Category} id @param {number|null} value @param {string} [low] fault when it is below the band @param {string} [high] @param {Letter} [letter] */
  const put = (id, value, low, high, letter = letterFor(BANDS[id], value ?? 0)) => {
    categories[id] = { value, letter };
    const a = BANDS[id].A, fault = Array.isArray(a) && (value ?? 0) < a[0] ? low : high;
    if (letter !== 'A' && fault) faults.set(fault, (WEIGHTS[id] * (100 - POINTS[letter])) / 100);
  };

  // ---- the roll ----
  let far = 0, inside = 0, all = 0, sum = 0;
  const rolled = off?.t ?? rec.t1, to = Math.min(ev('flapsMove')?.t ?? Infinity, rec.t1);
  for (let t = rec.t0; t <= rolled; t += 0.1) far = Math.max(far, Math.abs(stateAt(rec, t, s).cross));
  put('centre', far, undefined, 'offCentre');

  if (off) {
    // ---- the rotation ----
    const from = off.data.from ?? off.data;
    put('start', from.ias - V.vr, 'rotEarly', 'rotLate'); put('rate', off.data.rate, 'rateSlow', 'rateFast'); put('attitude', off.data.pitch, undefined, 'attitudeHigh');
    // ---- the climb: what the run did not reach is not judged ----
    if (at35) put('speed35', at35.ias - V.v2, 'slow35', 'fast35');
    for (let t = off.t; t <= to; t += 0.2) {
      stateAt(rec, t, s);
      if (s.radioAlt < CLIMB.fromFt) continue;
      if (s.radioAlt > ACCEL_FT) break;
      const d = s.ias - V.v2; all++; sum += d; if (d >= CLIMB.lo && d <= CLIMB.hi) inside++;
    }
    if (all > 10) put('climb', Math.round((inside / all) * 100), sum / all < (CLIMB.lo + CLIMB.hi) / 2 ? 'climbSlow' : 'climbFast');
    const up = ev('positiveRate'), lever = ev('gearLever'), flaps = ev('flapsMove');
    if (lever && up) put('gear', lever.t - up.t, 'gearEarly', 'gearLate'); else if (up && outcome === 'complete') put('gear', null, undefined, 'gearForgot', 'D');
    if (flaps) put('flaps', Math.round(flaps.data.ft), flaps.data.ground ? 'flapsGround' : 'flapsLow'); else if (outcome === 'complete') put('flaps', null, 'flapsForgot', 'flapsForgot', 'C');
  }
  if (FAULT_IDS.includes(outcome)) faults.set(outcome, 99);

  // ---- grade: over what could be judged, and the caps apply to the number too ----
  let got = 0, of = 0;
  for (const [id, x] of Object.entries(categories)) { const w = WEIGHTS[/** @type {Category} */ (id)]; got += w * POINTS[x.letter]; of += w; }
  let score = 0, grade = /** @type {Letter|null} */ (null);
  if (outcome !== 'stopped' && outcome !== 'tailStrike') {
    score = Math.round(got / of);
    if (outcome !== 'complete') score = Math.min(score, 25); else if (Object.values(categories).some((x) => x.letter === 'D')) score = Math.min(score, LIMITS.A - 1);
    grade = score >= LIMITS.A ? 'A' : score >= LIMITS.B ? 'B' : score >= LIMITS.C ? 'C' : 'D';
  }
  stateAt(rec, rec.t1, s);
  return {
    outcome, grade, score, categories, faults: [...faults].sort((a, b) => b[1] - a[1]).map(([id]) => id), assists, full: rec.full,
    /** Where and how fast the wheels left the runway, and where the run ended. */
    stats: { liftoffM: off?.data.along ?? null, liftoffKt: off?.data.ias ?? null, endM: s.along },
  };
}
/** @typedef {ReturnType<typeof scoreTakeoff>} Result */
