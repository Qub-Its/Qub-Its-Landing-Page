// The visitor's score in localStorage: the best points of every item, the badges and the stamps, all kept for ever once won.
// It is worked out again from the progress of the trainers, so what was done before the points existed counts, and repeating
// a level (which erases its progress) takes nothing away. Pure: the storage and the date are parameters.
import { BADGES, airportsOf, earned } from './badges.js';
import { AIRPORT_IDS } from './items.js';
import { itemOf, measure, rankOf, totalOf } from './points.js';
import { entries, local, readJson, readProgress, SOURCES, writeJson } from './sources.js';

export const KEY = 'qubits.pilot.v1';
/** Sent by the trainers after they store progress. */
export { PROGRESS_EVENT } from './note.js';
/** @typedef {{ best: Record<string, number>, badges: Record<string, string>, stamps: Record<string, string> }} Pilot */

const date = (/** @type {any} */ v) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : undefined);
const only = (/** @type {Record<string, any>} */ o, /** @type {(id: string) => any} */ known) => Object.fromEntries(Object.entries(o).filter(([id]) => known(id)));
/** The valid part of a stored score. @param {any} o @returns {Pilot} */
export const clean = (o) => ({
  best: Object.fromEntries(Object.entries(entries(o?.best, (v) => (Number.isInteger(v) && v > 0 ? v : undefined))).flatMap(([k, v]) => { const x = itemOf(k); return x ? [[k, Math.min(v, x.max)]] : []; })),
  badges: only(entries(o?.badges, date), (id) => BADGES.some((b) => b.id === id)),
  stamps: only(entries(o?.stamps, date), (id) => AIRPORT_IDS.includes(id)),
});
/** The better of two scores; of two dates, the first. @param {Pilot} a @param {Pilot} b @returns {Pilot} */
export function merge(a, b) {
  const both = (/** @type {any} */ x, /** @type {any} */ y, /** @type {(p: any, q: any) => any} */ f) => Object.fromEntries(Object.keys({ ...x, ...y }).map((k) => [k, k in x && k in y ? f(x[k], y[k]) : x[k] ?? y[k]]));
  const first = (/** @type {string} */ p, /** @type {string} */ q) => (p < q ? p : q);
  return { best: both(a.best, b.best, Math.max), badges: both(a.badges, b.badges, first), stamps: both(a.stamps, b.stamps, first) };
}
const today = () => { const d = new Date(), two = (/** @type {number} */ n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };

/**
 * Brings the score up to date with the progress of the trainers.
 * @returns {{ pilot: Pilot, total: number, rank: number, gained: number, promoted: boolean, badges: string[], stamps: string[], isNew: boolean }}
 *   gained, promoted, badges and stamps: what is new since the last time; isNew: there was no score yet
 */
export function sync(storage = local(), day = today()) {
  const raw = readJson(storage, KEY), old = clean(raw), p = readProgress(storage), stamps = Object.fromEntries(airportsOf(p).map((id) => [id, day]));
  let pilot = merge(old, { best: measure(p), badges: {}, stamps });
  pilot = merge(pilot, { best: {}, stamps: {}, badges: Object.fromEntries(earned({ p, best: pilot.best, stamps: pilot.stamps }).map((id) => [id, day])) });
  const total = totalOf(pilot.best), before = totalOf(old.best), added = (/** @type {'badges'|'stamps'} */ k) => Object.keys(pilot[k]).filter((id) => !old[k][id]);
  const text = JSON.stringify(pilot), changed = text !== JSON.stringify(raw);
  // Nothing is written for a visitor who has not earned anything yet.
  if (changed && (raw || total)) writeJson(storage, KEY, pilot);
  return { pilot, total, rank: rankOf(total), gained: total - before, promoted: rankOf(total) > rankOf(before), badges: added('badges'), stamps: added('stamps'), isNew: !raw };
}
/** Forgets the score and the progress of every trainer, which would bring it back. The settings stay. */
export function forget(storage = local()) {
  for (const key of [KEY, ...Object.values(SOURCES).map((s) => s.key), 'qubits.g1000.pos.v1']) try { storage?.removeItem(key); } catch { /* storage unavailable: there is nothing to forget */ }
}
