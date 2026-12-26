// What the visitor has completed in the weather course (pure: the storage is a parameter).
import { noteProgress } from '../../shared/pilot/note.js';
const KEY = 'qubits.wx.progress.v1', LETTERS = ['A', 'B', 'C', 'D'];
/** done: finished lessons; own: finished without "Show me", the ones that give points; best: best letter of each flight; streak: longest run of right answers in the practice. @typedef {{ done: Record<string, true>, own: Record<string, true>, best: Record<string, string>, streak: number }} Progress */
const local = () => { try { return globalThis.localStorage; } catch { return undefined; } };
const flags = (/** @type {any} */ o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v === true));
/** @returns {Progress} */
export function loadProgress(storage = local()) { let o; try { o = JSON.parse(storage?.getItem(KEY) ?? 'null'); } catch { /* damaged: start again */ } return { done: flags(o?.done), own: flags(o?.own), best: Object.fromEntries(Object.entries(o?.best ?? {}).filter(([, v]) => LETTERS.includes(/** @type {string} */ (v)))), streak: Number.isInteger(o?.streak) && o.streak > 0 ? o.streak : 0 }; }
function write(/** @type {Progress} */ p, /** @type {any} */ storage) { try { storage?.setItem(KEY, JSON.stringify(p)); } catch { /* private window: it lasts for this visit */ } }
/** @param {Progress} p @param {string} id @param {boolean} own done without help */
export function saveLesson(p, id, own, storage = local()) { const next = { ...p, done: { ...p.done, [id]: /** @type {true} */ (true) }, own: own ? { ...p.own, [id]: /** @type {true} */ (true) } : p.own }; write(next, storage); noteProgress(); return next; }
/** Keeps the best letter. @param {Progress} p @param {string} id @param {string} letter */
export function saveFlight(p, id, letter, storage = local()) { if (p.best[id] && p.best[id] <= letter) return p; const next = { ...p, best: { ...p.best, [id]: letter } }; write(next, storage); noteProgress(); return next; }
/** @param {Progress} p @param {number} n */
export function saveStreak(p, n, storage = local()) { if (n <= p.streak) return p; const next = { ...p, streak: n }; write(next, storage); return next; }
