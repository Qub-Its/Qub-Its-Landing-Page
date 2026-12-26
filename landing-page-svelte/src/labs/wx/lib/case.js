// The decision of a flight, worked out from its reports. Pure: the page asks, this file knows the answer, and
// scripts/check-wx-content.mjs checks that every flight has one.
import { ceiling, readMetar, readTaf, STATIONS, storm, tafAt } from './metar.js';
import { leg } from './map.js';
import { worstCross } from './wind.js';
import { fuel } from './fuel.js';
/** Personal minimums of the flights: a pilot with few hours in a Cessna 172, by day and by sight. */
export const LIMITS = { ceil: 3000, vis: 8000, cross: 12, gust: 25 };
export const CRUISE = 110, GPH = 9;
/** @typedef {'storm'|'ceiling'|'vis'|'cross'|'gust'|'sigmet'|'none'} Issue */
/** @typedef {{ issue: Issue, where: string, when: 'from'|'to'|'way', at: number, maybe: boolean }} Finding */
/** @typedef {{ id: string, module: string, from: string, to: string, depart: number, wait: number, metar: Record<string, string>, taf: Record<string, string>, sigmet?: { text: string, from: number, to: number, route: boolean }, title: any, brief: any, why: any, alt?: string, headwind?: number, third: { kind: 'hour'|'alt'|'fuel', values: any[] } }} Flight times in UTC hours, counted from 00:00 of the day of the reports */

/** What is wrong in some conditions at an airport. @param {import('./metar.js').Conditions} c @param {string} id @returns {Issue[]} worst first */
export function problems(c, id) {
  const out = /** @type {Issue[]} */ ([]), w = c.wind, rwy = STATIONS[id].runway; if (storm(c)) out.push('storm'); if (ceiling(c) < LIMITS.ceil) out.push('ceiling'); if ((c.vis ?? 9999) < LIMITS.vis) out.push('vis');
  if (w && rwy !== undefined) { if ((w.gust ?? w.kt) >= LIMITS.gust) out.push('gust'); if (Math.min(worstCross(rwy, w), worstCross((rwy + 180) % 360, w)) > LIMITS.cross) out.push('cross'); } return out;
}
export const duration = (/** @type {{ from: string, to: string }} */ f) => leg(STATIONS[f.from], STATIONS[f.to]).nm / CRUISE + 0.15;
/** Everything that a flight would meet if it left at that hour. @param {Flight} f @param {number} depart @returns {Finding[]} */
export function findings(f, depart) {
  const out = /** @type {Finding[]} */ ([]), arrive = depart + duration(f), look = (/** @type {string} */ id, /** @type {'from'|'to'} */ when, /** @type {number} */ at) => {
    const m = f.metar[id] && readMetar(f.metar[id]); if (m && at - (m.hour + m.minute / 60) < 1) for (const issue of problems(m, id)) out.push({ issue, where: id, when, at, maybe: false });
    if (f.taf[id]) { const x = tafAt(readTaf(f.taf[id]), Math.floor(at)); for (const issue of problems(x.main, id)) if (!out.some((o) => o.issue === issue && o.where === id)) out.push({ issue, where: id, when, at, maybe: false }); const soon = x.changing ? [{ type: 'BECMG', sky: tafAt(readTaf(f.taf[id]), Math.floor(at) - 1).main }] : []; for (const m2 of [...x.maybe, ...soon]) for (const issue of problems(m2.sky, id)) if (!out.some((o) => o.issue === issue && o.where === id)) out.push({ issue, where: id, when, at, maybe: true }); }
  };
  look(f.from, 'from', depart); look(f.to, 'to', arrive); if (f.sigmet?.route && depart < f.sigmet.to && arrive > f.sigmet.from) out.push({ issue: 'sigmet', where: '', when: 'way', at: depart, maybe: false });
  return out;
}
/** @param {Flight} f @returns {'go'|'wait'|'cancel'} */
export const best = (f) => (!findings(f, f.depart).length ? 'go' : !findings(f, f.wait).length ? 'wait' : 'cancel');
/** The fact that decides: the first problem of leaving now, or none. @param {Flight} f @returns {Issue} */
export const keyFact = (f) => findings(f, f.depart)[0]?.issue ?? 'none';
/** Which of the third question's values are right: exactly one, and the check makes sure of it. hour: a departure without problems; alt: an airport that is fine an hour after the planned arrival; fuel: the smallest load that covers trip, alternate and reserve. @param {Flight} f @returns {any[]} */
export function thirdRight(f) {
  const { kind, values } = f.third; if (kind === 'hour') return values.filter((v) => !findings(f, v).length);
  if (kind === 'alt') return values.filter((id) => { const x = tafAt(readTaf(f.taf[id]), Math.floor(f.depart + duration(f) + 1)); return !problems(x.main, id).length && x.maybe.every((m) => !problems(m.sky, id).length); });
  const need = fuel({ from: f.from, to: f.to, alt: f.alt, headwind: f.headwind }).total; return [Math.min(...values.filter((v) => v >= need))];
}
/** @param {Flight} f @param {{ choice: 'go'|'wait'|'cancel', fact: Issue, third: any }} a */
export function grade(f, a) {
  const right = best(f), real = findings(f, f.depart), unsafe = a.choice !== 'cancel' && findings(f, a.choice === 'go' ? f.depart : f.wait).length > 0, points = { choice: a.choice === right ? 50 : unsafe ? 0 : 25, fact: a.fact === keyFact(f) || real.some((x) => x.issue === a.fact) ? 25 : 0, third: thirdRight(f).includes(a.third) ? 25 : 0 }, score = points.choice + points.fact + points.third;
  return { right, unsafe, points, score, grade: unsafe ? 'D' : score >= 88 ? 'A' : score >= 72 ? 'B' : score >= 55 ? 'C' : 'D' };
}
