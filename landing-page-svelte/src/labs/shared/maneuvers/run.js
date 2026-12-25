// Runs a manoeuvre while a simulation steps and grades it: phases, samples of the deviations, score and best results.
// Pure JS shared by the flight labs; it knows nothing about any aircraft.
import { noteProgress } from '../pilot/note.js';

/** @typedef {number | {lo: number, hi: number}} Tol  symmetric, or asymmetric (lo = allowed below, hi = allowed above) */
/** @typedef {{ t: number, T: number, start: Record<string, number>, turned: number, minAlt: number, maxAlt: number }} Ctx
 *  t = seconds in the phase, T = seconds in the run, start = values at the beginning, turned = degrees of heading change (+ = right) */
/**
 * @typedef {object} Phase
 * @property {string} id
 * @property {{es: string, en: string}} [say]
 * @property {string[]} [scan]                part ids, in scan order
 * @property {(c: Ctx) => any} target         any of the axes, plus hints for the lab's instructor
 * @property {string[]} score                 axes scored in this phase ([] for transitions)
 * @property {(s: any, c: Ctx) => boolean} until
 */
/** @typedef {'A'|'B'|'C'|'D'} Grade */
/** gradeBy replaces the percentage grade (0 = A … 3 = D) of a complete run.
 *  @typedef {{ id: string, phases: Phase[], maxTime: number, rules?: (s: any, c: Ctx, phase: Phase) => string|null, gradeBy?: (run: any) => 0|1|2|3 }} Maneuver */

export const GRADES = /** @type {Grade[]} */ (['A', 'B', 'C', 'D']);

/** a − b in degrees, −180…180. */
const angleDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
const START = ['alt', 'ias', 'hdg', 'bank'];

/** state − target on one axis ('hdg' the short way round), or null when the target does not have it. */
export function deviation(s, target, axis) {
  if (target?.[axis] == null) return null;
  return axis === 'hdg' ? angleDiff(s.hdg, target.hdg) : s[axis] - target[axis];
}

/** How far a deviation is from zero, in tolerances: up to 1 is inside. @param {number} dev @param {Tol} tol */
const ratio = (dev, tol) => Math.abs(dev) / (typeof tol === 'number' ? tol : dev < 0 ? tol.lo : tol.hi);

/** @param {number} dev @param {Tol} tol */
export function inTol(dev, tol) {
  return typeof tol === 'number' ? Math.abs(dev) <= tol : dev >= -tol.lo && dev <= tol.hi;
}

/**
 * Call tick(s, dt) after every simulation step.
 * @param {Maneuver} man @param {{ axes: string[], sampleS?: number }} o
 */
export function createRun(man, { axes, sampleS = 0.2 }) {
  let i = 0, t = 0, T = 0, turned = 0, lastHdg = /** @type {number|null} */ (null), acc = 0, ended = false, complete = false;
  let minAlt = Infinity, maxAlt = -Infinity, start = /** @type {any} */ (null);
  /** @type {{ T: number, phase: number, dev: Record<string, number>, scored: string[] }[]} */
  const samples = [];
  /** @type {Set<string>} */
  const errors = new Set();
  const ctx = () => ({ t, T, start, turned, minAlt, maxAlt });
  const deviations = (s, target) => {
    const dev = /** @type {Record<string, number>} */ ({});
    for (const a of axes) { const d = deviation(s, target, a); if (d !== null) dev[a] = d; }
    return dev;
  };
  const begin = (s) => { start ??= Object.fromEntries(START.map((k) => [k, s[k]])); };
  const view = (s) => {
    begin(s);
    const phase = man.phases[i], target = phase.target(ctx());
    return { phase, index: i, target, dev: deviations(s, target), t, T, ended, complete };
  };
  return {
    man, samples, errors, view,
    get index() { return i; },
    get ended() { return ended; },
    get complete() { return complete; },
    get time() { return T; },
    get minAlt() { return minAlt; },
    get maxAlt() { return maxAlt; },
    /** @param {any} s @param {number} dt */
    tick(s, dt) {
      if (ended) return;
      begin(s);
      if (lastHdg !== null) turned += angleDiff(s.hdg, lastHdg);
      lastHdg = s.hdg; minAlt = Math.min(minAlt, s.alt); maxAlt = Math.max(maxAlt, s.alt);
      t += dt; T += dt; acc += dt;
      const phase = man.phases[i], c = ctx(), rule = man.rules?.(s, c, phase);
      if (rule) errors.add(rule);
      // Tolerance for the rounding of dt: 24 steps of 1/120 s are one sample, not almost one.
      if (acc >= sampleS - 1e-9) { acc -= sampleS; samples.push({ T, phase: i, dev: deviations(s, phase.target(c)), scored: phase.score }); }
      if (phase.until(s, c)) {
        if (i + 1 < man.phases.length) { i++; t = 0; } else ended = complete = true;
      } else if (T >= man.maxTime) ended = true;
    },
  };
}

/**
 * @param {ReturnType<typeof createRun>} run @param {{ tol: Record<string, Tol> }} o tolerance of every scored axis
 * @returns {{ grade: Grade, complete: boolean, time: number, pct: number|null,
 *   axes: Record<string, { pct: number, mean: number, worst: number, phase: number }>, errors: string[],
 *   tips: { axis: string, dir: 'low'|'high', phase: string }[] }}
 */
export function scoreRun(run, { tol }) {
  /** @type {Record<string, { pct: number, mean: number, worst: number, phase: number }>} */
  const axes = {};
  for (const row of run.samples) for (const a of row.scored) if (row.dev[a] != null) axes[a] ??= { pct: 0, mean: 0, worst: 0, phase: 0 };
  for (const [a, out] of Object.entries(axes)) {
    let n = 0, inside = 0, sum = 0, far = -1;
    for (const r of run.samples) {
      const d = r.dev[a];
      if (d == null || !r.scored.includes(a)) continue;
      n++; sum += d; if (inTol(d, tol[a])) inside++;
      const k = ratio(d, tol[a]); if (k > far) { far = k; out.worst = d; out.phase = r.phase; }
    }
    out.pct = Math.round((inside / n) * 100); out.mean = sum / n;
  }
  const list = Object.values(axes), pct = list.length ? Math.min(...list.map((x) => x.pct)) : null;
  let g = 3;
  if (run.complete) g = run.man.gradeBy ? run.man.gradeBy(run) : pct === null ? 3 : pct >= 90 ? 0 : pct >= 75 ? 1 : pct >= 55 ? 2 : 3;
  const tips = Object.entries(axes).filter(([a, x]) => !inTol(x.worst, tol[a])).sort(([a, x], [b, y]) => ratio(y.worst, tol[b]) - ratio(x.worst, tol[a]))
    .map(([axis, x]) => ({ axis, dir: /** @type {'low'|'high'} */ (x.worst < 0 ? 'low' : 'high'), phase: run.man.phases[x.phase].id }));
  return { grade: GRADES[Math.min(3, g + run.errors.size)], complete: run.complete, time: run.time, pct, axes, errors: [...run.errors], tips };
}

const local = () => { try { return globalThis.localStorage; } catch { return undefined; } };
/** Best grade of each manoeuvre in the browser's storage. @param {string} key @param {(id: string) => boolean} isKnownId */
export function createBestStore(key, isKnownId) {
  return {
    /** @returns {Record<string, Grade>} */
    load(storage = local()) {
      try {
        const o = JSON.parse(storage?.getItem(key) ?? 'null');
        return Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([id, g]) => isKnownId(id) && GRADES.includes(g)));
      } catch { return {}; }
    },
    /** Keeps the better of the stored and the new grade. @param {Record<string, Grade>} best @param {string} id @param {Grade} grade @returns {Record<string, Grade>} */
    save(best, id, grade, storage = local()) {
      const old = best[id], next = { ...best, [id]: old && GRADES.indexOf(old) <= GRADES.indexOf(grade) ? old : grade };
      try { storage?.setItem(key, JSON.stringify(next)); } catch { /* storage unavailable: it lasts for this visit */ }
      noteProgress();
      return next;
    },
  };
}
