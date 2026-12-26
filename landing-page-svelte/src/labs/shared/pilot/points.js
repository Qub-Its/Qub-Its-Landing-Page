// Points and ranks shared by all the trainers. Pure.
import { ITEMS, MCDU_STEPS } from './items.js';
/** @typedef {import('./sources.js').Progress} Progress */
/** @typedef {'task'|'lesson'|'level'|'grade'|'departure'} Kind */

export const TASK = 10, LESSON = 30, LEVEL = 40, SOLO = 20;
/** @type {Record<string, number>} */
export const GRADE = { A: 100, B: 70, C: 40, D: 10 };
/** Most points of one item. @type {Record<string, number>} */
export const MAX = { task: TASK, lesson: LESSON, level: LEVEL + SOLO, grade: GRADE.A, departure: GRADE.A };
export const LABS = Object.keys(ITEMS);

export const RANKS = [
  { from: 0, es: 'Alumno piloto', en: 'Student pilot' },
  { from: 500, es: 'Primer vuelo solo', en: 'First solo' },
  { from: 1500, es: 'Piloto privado', en: 'Private pilot' },
  { from: 3000, es: 'Piloto de instrumentos', en: 'Instrument pilot' },
  { from: 4500, es: 'Primer oficial', en: 'First officer' },
  { from: 6000, es: 'Comandante', en: 'Captain' },
];
/** @param {number} total */
export const rankOf = (total) => RANKS.findLastIndex((r) => total >= r.from);

/** Letter of an MCDU flight or a round of questions, from 0 to 100: the limits of the landing simulator. @param {number} n */
const letterOf = (n) => (n >= 88 ? 'A' : n >= 72 ? 'B' : n >= 55 ? 'C' : 'D');

/** Every item of every trainer: `key` is its name in the score. */
export const ALL = LABS.flatMap((lab) => Object.entries(ITEMS[lab]).flatMap(([kind, ids]) => ids.map((id) => ({ key: `${lab}.${kind}.${id}`, lab, kind: /** @type {Kind} */ (kind), id, max: MAX[kind] }))));
const BY_KEY = new Map(ALL.map((x) => [x.key, x]));
export const itemOf = (/** @type {string} */ key) => BY_KEY.get(key);

/** Points of one item with the progress stored now. @param {Progress} p @param {string} lab @param {Kind} kind @param {string} id */
function pointsOf(p, lab, kind, id) {
  switch (`${lab}.${kind}`) {
    case 'c172.task': return p.c172[id] ? TASK : 0;
    case 'c172.lesson': return p.c172[id] ? LESSON : 0;
    case 'c172.grade': return GRADE[p.c172man[id]] ?? 0;
    case 'mcdu.level': {
      const b = p.mcdu[id];
      if (!b || b.done < MCDU_STEPS[id]) return 0;
      // Progress from before the points does not say if it was helped: it counts.
      return b.solo ? LEVEL + SOLO : b.own || b.aid === undefined ? LEVEL : 0;
    }
    case 'mcdu.grade': return p.mcdu[id]?.grade ? GRADE[letterOf(p.mcdu[id].grade)] : 0;
    case 'ldg.lesson': return p.ldgLessons[id] ? LESSON : 0;
    case 'ldg.grade': return GRADE[p.ldg[id]?.grade] ?? 0;
    case 'pfd.task': return p.pfd.done[id] ? TASK : 0;
    case 'pfd.grade': return GRADE[p.pfdman[id]] ?? 0;
    case 'g1000.task': return p.g1000[id] ? TASK : 0;
    case 'tko.lesson': return p.tkoLessons[id] ? LESSON : 0;
    case 'tko.grade': return GRADE[p.tko[id]?.grade] ?? 0;
    case 'tko.departure': return GRADE[p.sid[id]] ?? 0;
    case 'ovh.lesson': case 'ovh320.lesson': return p[/** @type {'ovh'|'ovh320'} */ (lab)].own[id] ? LESSON : 0;
    case 'ovh.grade': case 'ovh320.grade': { const n = p[/** @type {'ovh'|'ovh320'} */ (lab)].best[id]; return n ? GRADE[letterOf(n * 10)] : 0; }
    case 'wx.lesson': return p.wx.own[id] ? LESSON : 0;
    case 'wx.grade': return GRADE[p.wx.best[id]] ?? 0;
    case 'chart.lesson': return p.chart.own[id] ? LESSON : 0;
    case 'chart.grade': return GRADE[p.chart.flights[id]] ?? 0;
    case 'e6b.task': return p.e6b.done[id] ? TASK : 0;
    default: return 0;
  }
}
/** Points of every item with the progress stored now, without the zeros. @param {Progress} p @returns {Record<string, number>} */
export function measure(p) {
  /** @type {Record<string, number>} */
  const out = {};
  for (const x of ALL) { const n = pointsOf(p, x.lab, x.kind, x.id); if (n) out[x.key] = n; }
  return out;
}
/** @param {Record<string, number>} best @param {string} [lab] */
export const totalOf = (best, lab) => ALL.reduce((s, x) => s + (!lab || x.lab === lab ? best[x.key] ?? 0 : 0), 0);
/** @param {string} [lab] */
export const maxOf = (lab) => ALL.reduce((s, x) => s + (!lab || x.lab === lab ? x.max : 0), 0);

/**
 * What to do next: the weakest grade worth improving (C or D); else the next exercise of the trainer in progress that is
 * nearest its end; else the first one of the Cessna.
 * @param {Record<string, number>} best @returns {(typeof ALL[number] & { gain: number, now: number })|null} null when everything is done
 */
export function nextStep(best) {
  const now = (/** @type {typeof ALL[number]} */ x) => best[x.key] ?? 0, step = (/** @type {typeof ALL[number]|undefined} */ x) => (x ? { ...x, now: now(x), gain: x.max - now(x) } : null);
  const weak = ALL.filter((x) => x.max === GRADE.A && now(x) > 0 && now(x) < GRADE.B).sort((a, b) => now(a) - now(b))[0];
  if (weak) return step(weak);
  const share = (/** @type {string} */ lab) => totalOf(best, lab) / maxOf(lab);
  for (const lab of [...LABS].sort((a, b) => share(b) - share(a))) { const x = ALL.find((i) => i.lab === lab && !now(i)); if (x) return step(x); }
  return step(ALL.find((x) => now(x) < x.max));
}
