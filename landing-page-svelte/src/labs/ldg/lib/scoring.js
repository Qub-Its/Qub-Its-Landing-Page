// Grade of a landing from its recording (pure). Bands, weights and points are the whole marking scheme.
import { createRun, scoreRun } from '../../shared/maneuvers/run.js';
import { createReplayState, stateAt } from './tape.js';

export const BANDS = {
  sink: { A: 180, B: 360, C: 600 }, // ft/min, the hardest contact
  g: { A: 1.75, B: 2.4, C: 3.2 }, // peak load factor; set so that a clean contact gets the same letter as its sink rate
  along: { A: [300, 600], B: [200, 750], C: [100, 900] }, // m past the threshold, for an aiming point at 400 m: see alongFor()
  cross: { A: 3, B: 7.5, C: 15 }, // m from the centre line
  pitch: { A: [3, 8], B: [2, 9.5], C: [1, 11] }, // deg
  bank: { A: 2, B: 4, C: 7 }, // deg
  crab: { A: 3, B: 5, C: 10 }, // deg, heading − track
  speed: { A: [-8, 3], B: [-12, 8], C: [-18, 15] }, // IAS − VAPP, kt
  float: { A: 7, B: 10, C: 14 }, // s from 50 ft to the touchdown
  gate: { ias: [-5, 10], sink: 1000, dots: 1, bank: 7 }, // stabilised at 500 ft
  nose: { A: 250, B: 450 }, // nose-wheel sink rate, ft/min
};
/** The touchdown bands move with the aiming point of the runway. @param {number} aimM */
export const alongFor = (aimM) => /** @type {typeof BANDS.along} */ (Object.fromEntries(Object.entries(BANDS.along).map(([k, v]) => [k, v.map((m) => Math.round(m + aimM - 400))])));
export const WEIGHTS = { sink: 30, along: 15, cross: 15, pitch: 10, gate: 10, bank: 5, crab: 5, speed: 5, rollout: 5 };
export const POINTS = { A: 100, B: 80, C: 55, D: 25 };
/** Lowest score of each grade. */
export const LIMITS = { A: 88, B: 72, C: 55 };
export const FAULT_IDS = ['sinkHard', 'sinkFirm', 'flareLate', 'flareHigh', 'long', 'short', 'fast', 'slow', 'float', 'offCentre', 'crabbed', 'drift', 'bankTouch', 'pitchHigh', 'flat',
  'bounce', 'noseSlam', 'noSpoilers', 'noReverse', 'thrustLate', 'unstable', 'continuedUnstable', 'tailStrike', 'offRunway', 'overrun', 'gearUp', 'crash'];

/** @typedef {'A'|'B'|'C'|'D'} Letter */
/** @typedef {keyof typeof WEIGHTS} Category */
/** @typedef {import('./tape.js').Recorder} Recorder */
/** @typedef {{ recorder: Recorder, outcome: string, wind: { dir: number, kt: number, gust: number }, lengthM: number, aimM?: number, gpDeg?: number, assists?: { rudder: boolean } }} Run */

/** @param {any} band limits of A, B and C: a largest size or a [lowest, highest] pair @param {number} v @returns {Letter} */
export function letterFor(band, v) {
  for (const k of /** @type {const} */ (['A', 'B', 'C'])) { const b = band[k]; if (b !== undefined && (Array.isArray(b) ? v >= b[0] && v <= b[1] : Math.abs(v) <= b)) return k; }
  return 'D';
}
/** The lower of several letters. @param {...Letter} l @returns {Letter} */
const worst = (...l) => /** @type {Letter} */ (l.sort().at(-1));

/** Fixed tolerances of the approach, down to 100 ft. */
const APPROACH_TOL = { ias: { lo: 5, hi: 10 }, gsDev: 1, locDev: 1, vs: 300, bank: 7 };
const APPROACH_AXES = Object.keys(APPROACH_TOL);

/** Share of the approach inside each tolerance. @param {Recorder} rec @param {any} s @param {number} end s @param {number} gpDeg */
function approach(rec, s, end, gpDeg) {
  const target = { ias: 0, gsDev: 0, locDev: 0, vs: 0, bank: 0 }, DT = 0.2, perKt = 5.31 * (Math.tan((gpDeg * Math.PI) / 180) / Math.tan(Math.PI / 60));
  const run = createRun({ id: 'approach', maxTime: 1e9, phases: [{ id: 'final', target: () => target, score: APPROACH_AXES, until: () => false }] }, { axes: APPROACH_AXES, sampleS: DT });
  for (let t = rec.t0; t <= end; t += DT) {
    stateAt(rec, t, s);
    // Sink rate that keeps the path at this ground speed: 5.31 ft/min per knot at 3°.
    target.ias = s.speeds.vapp; target.vs = -perKt * s.gs;
    run.tick(s, DT);
  }
  const { axes, pct } = scoreRun(run, { tol: APPROACH_TOL });
  return { pct, axes: Object.fromEntries(Object.entries(axes).map(([k, a]) => [k, a.pct])) };
}

/**
 * @param {Run} run
 * @returns grade: null for a go-around that was not needed; categories: empty without a touchdown; faults: ids of the tips, worst first
 */
export function scoreLanding({ recorder: rec, outcome, wind, lengthM, aimM = 400, gpDeg = 3, assists = { rudder: true } }) {
  const s = createReplayState(wind), alongBand = alongFor(aimM), ev = (/** @type {string} */ id) => rec.events.find((e) => e.id === id), all = (/** @type {string} */ id) => rec.events.filter((e) => e.id === id);
  const td = ev('touchdown')?.data ?? null, tdT = ev('touchdown')?.t ?? Infinity;
  /** @type {Partial<Record<Category, { value: number, letter: Letter }>>} */
  const categories = {};
  /** @type {Map<string, number>} */
  const faults = new Map();
  const fault = (/** @type {string} */ id, /** @type {number} */ weight) => faults.set(id, Math.max(weight, faults.get(id) ?? 0));

  // ---- approach ----
  const gateAt = ev('gate500'), reasons = /** @type {string[]} */ ([]);
  let gateStable = /** @type {boolean|null} */ (null);
  if (gateAt) {
    stateAt(rec, gateAt.t, s);
    const g = BANDS.gate, dv = s.ias - s.speeds.vapp;
    if (dv < g.ias[0]) reasons.push('slow'); if (dv > g.ias[1]) reasons.push('fast');
    if (s.vs < -g.sink) reasons.push('sink');
    if (Math.abs(s.gsDev) > g.dots) reasons.push(s.gsDev < 0 ? 'high' : 'low');
    if (Math.abs(s.locDev) > g.dots) reasons.push('side');
    if (Math.abs(s.bank) > g.bank) reasons.push('bank');
    if (s.gear < 0.99 || s.flaps < 2.95) reasons.push('config');
    gateStable = reasons.length === 0;
  }
  const low = ev('ra100')?.t ?? Math.min(tdT, rec.t1);
  const app = approach(rec, s, low, gpDeg);

  // ---- touchdown and roll ----
  let floatS = 0, rollM = 0, stopAlong = 0, maxBankBelow100 = 0;
  const bounces = all('bounce').length;
  const col = (/** @type {string} */ f) => rec.fields.indexOf(f);
  for (let i = rec.indexAt(low); i < rec.n && rec.data[i * rec.stride] <= tdT; i++) maxBankBelow100 = Math.max(maxBankBelow100, Math.abs(rec.data[i * rec.stride + col('bank')]));
  stateAt(rec, rec.t1, s); stopAlong = s.along;
  if (td) {
    const sink = Math.max(td.vs, td.hardestVs ?? 0), vapp = s.speeds.vapp;
    floatS = ev('ra50') ? tdT - /** @type {any} */ (ev('ra50')).t : 0; rollM = stopAlong - td.along;
    const put = (/** @type {Category} */ id, /** @type {number} */ value, /** @type {Letter} */ letter) => { categories[id] = { value, letter }; };
    put('sink', sink, worst(letterFor(BANDS.sink, sink), letterFor(BANDS.g, td.g)));
    put('along', td.along, letterFor(alongBand, td.along)); put('cross', td.cross, letterFor(BANDS.cross, td.cross));
    put('pitch', td.pitch, letterFor(BANDS.pitch, td.pitch)); put('bank', td.bank, letterFor(BANDS.bank, td.bank)); put('crab', td.crab, letterFor(BANDS.crab, td.crab));
    put('speed', td.ias - vapp, letterFor(BANDS.speed, td.ias - vapp));
    put('gate', reasons.length, gateStable === false ? (reasons.length > 1 ? 'D' : 'C') : 'A');

    const nose = ev('noseDown')?.data?.vs ?? 0, noseLetter = letterFor({ ...BANDS.nose, C: Infinity }, nose);
    const stopped = outcome === 'landed', slowed = !!ev('reversers') || !!ev('brakes'), spoilers = !!ev('spoilers');
    const misses = (bounces ? 1 : 0) + (noseLetter !== 'A' ? 1 : 0) + (spoilers && slowed ? 0 : 1) + (stopped ? 0 : 1);
    put('rollout', misses, /** @type {Letter} */ ('ABCD'[Math.min(3, misses)]));

    // ---- what to work on: weighted by the points it cost ----
    const c = /** @type {Record<Category, { value: number, letter: Letter }>} */ (categories), cost = (/** @type {Category} */ id) => (WEIGHTS[id] * (100 - POINTS[c[id].letter])) / 100;
    const flare = ev('flareStart'), flareFt = flare ? stateAt(rec, flare.t, s).radioAlt : 0;
    if (c.sink.letter !== 'A') {
      fault(c.sink.letter === 'B' ? 'sinkFirm' : 'sinkHard', cost('sink') + 1);
      if (!flare || flareFt < 15) fault('flareLate', cost('sink') + 0.5);
    }
    if (flare) {
      let min = Infinity, rise = 0;
      for (let i = rec.indexAt(flare.t); i < rec.n && rec.data[i * rec.stride] <= tdT; i++) { const h = rec.data[i * rec.stride + col('h')]; min = Math.min(min, h); rise = Math.max(rise, h - min); }
      if (rise > 0.3) fault('flareHigh', cost('sink') + 2);
    }
    if (c.along.letter !== 'A') fault(td.along > aimM + 50 ? 'long' : 'short', cost('along'));
    if (c.speed.letter !== 'A') fault(c.speed.value > 0 ? 'fast' : 'slow', cost('speed'));
    const floated = letterFor(BANDS.float, floatS); if (floated !== 'A') fault('float', floated === 'B' ? 2 : 6);
    if (c.cross.letter !== 'A') fault('offCentre', cost('cross'));
    if (c.crab.letter !== 'A') fault('crabbed', cost('crab')); else if (Math.abs(td.drift) > 5) fault('drift', 1.5);
    if (c.bank.letter !== 'A') fault('bankTouch', cost('bank'));
    if (c.pitch.letter !== 'A') fault(td.pitch > 5 ? 'pitchHigh' : 'flat', cost('pitch'));
    if (bounces) fault('bounce', 4); if (noseLetter !== 'A') fault('noseSlam', noseLetter === 'B' ? 1.5 : 3);
    // An aborted run may end before the spoilers and the reversers have had time to come out.
    if (rec.t1 - tdT > 2) { if (!spoilers) fault('noSpoilers', 5); if (!ev('reversers')) fault('noReverse', 0.5); }
    if (all('retard').some((e) => e.data?.ft === 10) || rec.sample(tdT, /** @type {any} */ ({})).lever >= 0.05) fault('thrustLate', 3);
    if (gateStable === false) fault('continuedUnstable', cost('gate') + 1);
  } else if (outcome === 'goAround' && gateStable === false) fault('unstable', 1);
  if (FAULT_IDS.includes(outcome)) fault(outcome, 99);

  // ---- grade ----
  const letters = Object.values(categories).map((x) => x.letter);
  let score = 0, grade = /** @type {Letter|null} */ (null);
  for (const [id, x] of Object.entries(categories)) score += (WEIGHTS[/** @type {Category} */ (id)] * POINTS[x.letter]) / 100;
  if (outcome === 'goAround') { grade = gateStable === false ? 'A' : null; score = grade ? 100 : 0; }
  else {
    // The caps apply to the number too, so grade and score never contradict each other.
    if (outcome !== 'landed') score = Math.min(score, 25);
    else if (categories.sink?.letter === 'D') score = Math.min(score, LIMITS.C - 1);
    else if (letters.includes('D')) score = Math.min(score, LIMITS.B - 1);
    score = Math.round(score);
    grade = score >= LIMITS.A ? 'A' : score >= LIMITS.B ? 'B' : score >= LIMITS.C ? 'C' : 'D';
  }
  return {
    outcome, grade, score, categories, approach: app, gate: { stable: gateStable, reasons },
    faults: [...faults].sort((a, b) => b[1] - a[1]).map(([id]) => id),
    stats: { stopAlong, remaining: Math.max(0, lengthM - stopAlong), rollM, bounces, floatS, maxBankBelow100, g: td?.g ?? 0 },
    touchdown: td, along: alongBand.A, assists, full: rec.full,
  };
}
/** @typedef {ReturnType<typeof scoreLanding>} Result */
