// Best result and attempts of each situation and the lessons done, kept in the browser (pure: the storage is a parameter).
import { noteProgress } from '../../shared/pilot/note.js';
const KEY = 'qubits.tko.progress.v1', LESSONS_KEY = 'qubits.tko.lessons.v1', GRADES = ['A', 'B', 'C', 'D'];
/** @typedef {{ grade: string, score: number, n: number }} Best */
const local = () => { try { return globalThis.localStorage; } catch { return undefined; } };
const count = (/** @type {any} */ v) => Number.isFinite(v) && v >= 0;
/** The entries of a stored object that are valid. @param {string} key @param {(id: string, v: any) => any} ok @returns {Record<string, any>} */
function read(key, ok, storage) {
  try { const o = JSON.parse(storage?.getItem(key) ?? 'null'); return Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([id, v]) => ok(id, v))); } catch { return {}; }
}
function write(key, o, storage) { try { storage?.setItem(key, JSON.stringify(o)); } catch { /* storage unavailable: it lasts for this visit */ } noteProgress(); return o; }

/** @param {(id: string) => boolean} known @returns {Record<string, Best>} */
export const loadProgress = (known, storage = local()) => read(KEY, (id, b) => known(id) && b && GRADES.includes(b.grade) && count(b.score) && count(b.n), storage);
/** Counts one more attempt and keeps the best score. @param {Record<string, Best>} all @param {string} id @param {{ grade: string|null, score: number }} r @returns {Record<string, Best>} */
export function saveProgress(all, id, r, storage = local()) {
  if (!r.grade) return all;
  const old = all[id], n = (old?.n ?? 0) + 1;
  return write(KEY, { ...all, [id]: !old || r.score > old.score ? { grade: r.grade, score: r.score, n } : { ...old, n } }, storage);
}
/** @param {(id: string) => boolean} known @returns {Record<string, true>} */
export const loadLessons = (known, storage = local()) => read(LESSONS_KEY, (id, v) => known(id) && v === true, storage);
/** @param {Record<string, true>} all @param {string} id @returns {Record<string, true>} */
export const saveLesson = (all, id, storage = local()) => write(LESSONS_KEY, { ...all, [id]: true }, storage);
