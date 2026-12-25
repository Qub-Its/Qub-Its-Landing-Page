// Best result and number of attempts of each situation, kept in the browser (pure: the storage is a parameter).
import { noteProgress } from '../../shared/pilot/note.js';
const KEY = 'qubits.ldg.progress.v1', LESSONS_KEY = 'qubits.ldg.lessons.v1', GRADES = ['A', 'B', 'C', 'D'];
/** @typedef {{ grade: string, score: number, sink: number|null, n: number }} Best */
const local = () => { try { return globalThis.localStorage; } catch { return undefined; } };
const count = (/** @type {any} */ v) => Number.isFinite(v) && v >= 0;

/** @param {(id: string) => boolean} isKnownId @returns {Record<string, Best>} */
export function loadProgress(isKnownId, storage = local()) {
  try {
    const o = JSON.parse(storage?.getItem(KEY) ?? 'null');
    return Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([id, b]) => isKnownId(id) && b && GRADES.includes(b.grade) && count(b.score) && (b.sink === null || count(b.sink)) && count(b.n)));
  } catch { return {}; }
}
/** Counts one more attempt and keeps the best score. @param {Record<string, Best>} all @param {string} id @param {{ grade: string|null, score: number, sink: number|null }} r */
export function saveProgress(all, id, r, storage = local()) {
  if (!r.grade) return all;
  const old = all[id], n = (old?.n ?? 0) + 1, best = !old || r.score > old.score ? { grade: r.grade, score: r.score, sink: r.sink, n } : { ...old, n }, next = { ...all, [id]: best };
  try { storage?.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable: it lasts for this visit */ }
  noteProgress();
  return next;
}

/** Finished lessons. @param {(id: string) => boolean} isKnownId @returns {Record<string, true>} */
export function loadLessons(isKnownId, storage = local()) {
  try {
    const o = JSON.parse(storage?.getItem(LESSONS_KEY) ?? 'null');
    return Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([id, v]) => isKnownId(id) && v === true));
  } catch { return {}; }
}
/** @param {Record<string, true>} all @param {string} id @returns {Record<string, true>} */
export function saveLesson(all, id, storage = local()) {
  const next = { ...all, [id]: /** @type {true} */ (true) };
  try { storage?.setItem(LESSONS_KEY, JSON.stringify(next)); } catch { /* storage unavailable: it lasts for this visit */ }
  noteProgress();
  return next;
}
