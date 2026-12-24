// Stored preferences of the landing simulator. Storage can be missing or full: the defaults always work.
const KEY = 'qubits.ldg.settings.v1';
const DEFAULTS = { sound: true, view: 'cabin' };
export function loadSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { ...DEFAULTS }; }
}
/** @param {Partial<typeof DEFAULTS>} patch */
export function saveSettings(patch) { try { localStorage.setItem(KEY, JSON.stringify({ ...loadSettings(), ...patch })); } catch { /* not stored */ } }
