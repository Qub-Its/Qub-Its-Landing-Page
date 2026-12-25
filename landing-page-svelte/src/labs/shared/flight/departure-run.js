// Follows a flight along a published departure and grades it (pure).
import { createRoute, LOST_NM, ROUTE_NM, turnBy } from './route.js';

/** What is allowed beyond a limit before it counts: ft and kt. */
export const ALT_TOL = 100, TOP_TOL = 300, KT_TOL = 10, BANK_MAX = 35;
/** Seconds beyond the speed limit before it counts. */
const FAST_S = 5;
const NM = 1852;

/** @typedef {'earlyTurn'|'fast'|'top'|'bank'|'route'|'low'|'high'} Fault */
/** @typedef {{ fix: string, alt: number, ias: number, minFt: number|null, maxFt: number|null, maxKt: number|null, ok: boolean }} Crossing */
/** @typedef {{ grade: 'A'|'B'|'C'|'D', complete: boolean, lost: boolean, worstNm: number, insidePct: number, turnFt: number|null, bank: number, faults: Fault[], crossings: Crossing[], time: number }} DepartureResult */

/**
 * @param {import('../world/departures.js').Departure} dep
 * @param {{ height?: ((x: number, y: number) => number)|null }} [o] height of the ground above the airport, m, at metres from the threshold
 */
export function createDepartureRun(dep, { height = null } = {}) {
  const route = createRoute(dep), first = dep.legs[0];
  /** @type {Set<Fault>} */
  const faults = new Set();
  /** @type {Crossing[]} */
  const crossings = [];
  /** Where it has been, for the map. @type {{ x: number, y: number }[]} */
  const trace = [];
  let ground = height, leg = 0, worst = 0, inside = 0, total = 0, bank = 0, turnFt = /** @type {number|null} */ (null), straightFt = 0, fast = 0, t0 = 0, time = 0, hit = false;

  return {
    dep, route, trace, crossings, faults,
    get guide() { return route.guide; },
    /** The aircraft flew into a hill. */
    get hit() { return hit; },
    /** The terrain arrives after the flight has begun. @param {(x: number, y: number) => number} fn */
    setGround(fn) { ground = fn; },
    /** Call it after every simulation step. @param {import('./route.js').Fly & { h: number, bank: number, t: number }} s @param {number} dt */
    update(s, dt) {
      const g = route.guide;
      if (g.done || g.lost || hit) return;
      route.update(s);
      const last = trace[trace.length - 1];
      if (!last || Math.hypot(s.x - last.x, s.y - last.y) > 120) trace.push({ x: s.x, y: s.y });
      if (s.onGround) { t0 = s.t; return; }
      time = s.t - t0; bank = Math.max(bank, Math.abs(s.bank));
      if (Math.abs(s.bank) > BANK_MAX) faults.add('bank');
      if (ground && s.h < ground(s.x, s.y) - 1) { hit = true; return; }
      const away = Math.abs(turnBy(s.track, dep.runway.hdg));
      if (turnFt === null && away < 3) straightFt = s.alt;
      if (turnFt === null && s.radioAlt > 50 && away > 12) {
        turnFt = straightFt; // where the turn began, not where it was noticed
        if (g.leg === 0 && s.alt < /** @type {number} */ (first.untilFt) - 20) faults.add('earlyTurn');
      }
      if (s.ias > g.maxKt + KT_TOL) { fast += dt; if (fast > FAST_S) faults.add('fast'); } else fast = 0;
      if (s.alt > dep.topFt + TOP_TOL) faults.add('top');
      if (g.leg > 0) {
        const off = Math.abs(g.crossM) / NM; worst = Math.max(worst, off); total += dt; if (off <= ROUTE_NM) inside += dt;
        if (off > ROUTE_NM) faults.add('route');
      }
      const now = g.done ? dep.legs.length : g.leg;
      while (leg < now) {
        const l = dep.legs[leg++];
        if (!l.fix) continue;
        const low = !!l.minFt && s.alt < l.minFt - ALT_TOL, high = !!l.maxFt && s.alt > l.maxFt + ALT_TOL;
        if (low) faults.add('low'); if (high) faults.add('high');
        crossings.push({ fix: l.fix, alt: s.alt, ias: s.ias, minFt: l.minFt ?? null, maxFt: l.maxFt ?? null, maxKt: l.maxKt ?? null, ok: !low && !high && !(l.maxKt && s.ias > l.maxKt + KT_TOL) });
      }
    },
    /** One letter less for each fault, and D when the last fix was not reached. @returns {DepartureResult} */
    result() {
      const g = route.guide, complete = g.done, n = complete ? Math.min(3, faults.size + (worst > 2 * ROUTE_NM ? 1 : 0)) : 3;
      return { grade: /** @type {const} */ (['A', 'B', 'C', 'D'])[n], complete, lost: g.lost, worstNm: Math.min(worst, LOST_NM), insidePct: total ? Math.round((100 * inside) / total) : 0, turnFt, bank, faults: [...faults], crossings, time };
    },
  };
}
