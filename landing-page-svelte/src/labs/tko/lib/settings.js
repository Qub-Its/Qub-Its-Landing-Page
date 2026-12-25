// Preferences of the takeoff simulator, kept in one stored object. Each part of the page reads and writes its own keys.
const KEY = 'qubits.tko.settings.v1';

/** @returns {Record<string, any>} */
export function loadSettings() {
  try { const o = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; }
}
/** Changes some keys and leaves the rest as stored. @param {Record<string, any>} patch */
export function saveSettings(patch) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...loadSettings(), ...patch })); } catch { /* storage unavailable: it lasts for this visit */ }
}
