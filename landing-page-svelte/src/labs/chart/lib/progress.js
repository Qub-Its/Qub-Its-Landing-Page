// Lessons finished and best grades of the flights (pure: the storage is a parameter). done: finished; own: finished without "Show me", the ones that give points.
import { noteProgress } from '../../shared/pilot/note.js';
const KEY = 'qubits.chart.progress.v1';
/** @typedef {{ done: Record<string, true>, own: Record<string, true>, flights: Record<string, string> }} Progress */
const local = () => { try { return globalThis.localStorage; } catch { return undefined; } };
const flags = (/** @type {any} */ o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => v === true));
const grades = (/** @type {any} */ o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => ['A', 'B', 'C', 'D'].includes(/** @type {string} */ (v))));
/** @returns {Progress} */
export function loadProgress(storage = local()) { try { const o = JSON.parse(storage?.getItem(KEY) ?? 'null'); return { done: flags(o?.done), own: flags(o?.own), flights: grades(o?.flights) }; } catch { return { done: {}, own: {}, flights: {} }; } }
/** @param {Progress} p @param {string} id @param {boolean} own without help @returns {Progress} */
export function saveLesson(p, id, own, storage = local()) {
  const yes = /** @type {true} */ (true), next = { ...p, done: { ...p.done, [id]: yes }, own: own ? { ...p.own, [id]: yes } : p.own };
  return store(next, storage);
}
function store(/** @type {Progress} */ next, /** @type {any} */ storage) {
  try { storage?.setItem(KEY, JSON.stringify(next)); } catch { /* private window: it lasts for this visit */ }
  noteProgress(); return next;
}
/** Keeps the best grade. @param {Progress} p @param {string} id @param {string} grade @returns {Progress} */
export const saveFlight = (p, id, grade, storage = local()) => store({ ...p, flights: { ...p.flights, [id]: p.flights[id] && p.flights[id] < grade ? p.flights[id] : grade } }, storage);
