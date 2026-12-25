// What the visitor has completed in the study page: tours and best round of questions of each part (pure: the storage is a parameter).
import { noteProgress } from '../../shared/pilot/note.js';
/** Where it is kept, by aircraft. */
export const KEYS = { ovh: 'qubits.ovh.progress.v1', ovh320: 'qubits.ovh320.progress.v1' };
/** tours: finished; own: finished without "Do it for me", the ones that give points. @typedef {{ tours: Record<string, true>, own: Record<string, true>, best: Record<string, number> }} Progress */
const local = () => { try { return globalThis.localStorage; } catch { return undefined; } };
const read = (/** @type {any} */ storage, /** @type {string} */ key) => { try { const v = JSON.parse(storage?.getItem(key) ?? 'null'); return v && typeof v === 'object' ? v : null; } catch { return null; } };
const flags = (/** @type {any} */ o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => v === true));
/** @param {string} KEY where it is kept @param {string} OLD where the first version kept it */
export function createProgress(KEY, OLD) {
  function write(/** @type {Progress} */ p, /** @type {any} */ storage) { try { storage?.setItem(KEY, JSON.stringify(p)); return !!storage; } catch { return false; /* private window: it lasts for this visit */ } }

  /** @returns {Progress} */
  function loadProgress(storage = local()) {
    const o = read(storage, KEY), old = o ? null : read(storage, OLD);
    if (o) return { tours: flags(o.tours), own: flags(o.own), best: Object.fromEntries(Object.entries(o.best ?? {}).filter(([, n]) => Number.isInteger(n) && n > 0 && n <= 10)) };
    // The first version kept it with the settings, and did not say which part was asked about or whether a tour was helped.
    const tours = Object.fromEntries((Array.isArray(old?.tours) ? old.tours : []).filter((/** @type {any} */ id) => typeof id === 'string').map((/** @type {string} */ id) => [id, true]));
    const p = { tours, own: { ...tours }, best: Number.isInteger(old?.best) && old.best > 0 && old.best <= 10 ? { all: old.best } : {} };
    if (old && ('tours' in old || 'best' in old) && write(p, storage)) { delete old.tours; delete old.best; try { storage?.setItem(OLD, JSON.stringify(old)); } catch { /* it stays where it was */ } }
    return p;
  }
  /** @param {Progress} p @param {string} id @param {boolean} own done without help @returns {Progress} */
  function saveTour(p, id, own, storage = local()) { const next = { ...p, tours: { ...p.tours, [id]: /** @type {true} */ (true) }, own: own ? { ...p.own, [id]: /** @type {true} */ (true) } : p.own }; write(next, storage); noteProgress(); return next; }
  /** Keeps the best round. @param {Progress} p @param {string} scope @param {number} right @returns {Progress} */
  function saveRound(p, scope, right, storage = local()) { if (right <= (p.best[scope] ?? 0)) return p; const next = { ...p, best: { ...p.best, [scope]: right } }; write(next, storage); noteProgress(); return next; }
  return { loadProgress, saveTour, saveRound };
}
