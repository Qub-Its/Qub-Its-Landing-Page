// Lessons finished (pure: the storage is a parameter). done: finished; own: finished without "Show me", the ones that give points.
import { noteProgress } from '../../shared/pilot/note.js';
const KEY = 'qubits.chart.progress.v1';
/** @typedef {{ done: Record<string, true>, own: Record<string, true> }} Progress */
const local = () => { try { return globalThis.localStorage; } catch { return undefined; } };
const flags = (/** @type {any} */ o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => v === true));
/** @returns {Progress} */
export function loadProgress(storage = local()) { try { const o = JSON.parse(storage?.getItem(KEY) ?? 'null'); return { done: flags(o?.done), own: flags(o?.own) }; } catch { return { done: {}, own: {} }; } }
/** @param {Progress} p @param {string} id @param {boolean} own without help @returns {Progress} */
export function saveLesson(p, id, own, storage = local()) {
  const yes = /** @type {true} */ (true), next = { done: { ...p.done, [id]: yes }, own: own ? { ...p.own, [id]: yes } : p.own };
  try { storage?.setItem(KEY, JSON.stringify(next)); } catch { /* private window: it lasts for this visit */ }
  noteProgress(); return next;
}
