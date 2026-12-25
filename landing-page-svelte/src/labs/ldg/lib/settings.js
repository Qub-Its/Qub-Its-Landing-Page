// Preferences of the landing simulator, kept in one stored object. Each part of the page reads and writes its own keys.
const KEY = 'qubits.ldg.settings.v1';

/** @returns {Record<string, any>} */
export function loadSettings() {
  try { const o = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; }
}
/** Changes some keys and leaves the rest as stored. @param {Record<string, any>} patch */
export function saveSettings(patch) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...loadSettings(), ...patch })); } catch { /* storage unavailable: it lasts for this visit */ }
}

/** @typedef {{ athr: boolean, autobrake: 'OFF'|'LO'|'MED', quality: 'auto'|'low'|'med'|'high', fov: number, horizonLock: boolean, volume: number, touch: boolean }} Prefs
 *  athr and autobrake: how a free flight starts; fov: degrees added to the view; volume 0…1; touch: on-screen controls also without a touch screen */
const one = (/** @type {any} */ v, /** @type {any[]} */ list, /** @type {any} */ other) => (list.includes(v) ? v : other);
const within = (/** @type {any} */ v, /** @type {number} */ lo, /** @type {number} */ hi, /** @type {number} */ other) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : other);
export const FOV_RANGE = /** @type {const} */ ([-10, 20]);
/** The preferences of the settings screen inside the stored object. @param {Record<string, any>} o @returns {Prefs} */
export const cleanPrefs = (o) => ({
  athr: o.assists?.athr !== false, autobrake: one(o.assists?.autobrake, ['OFF', 'LO', 'MED'], 'MED'), quality: one(o.quality, ['auto', 'low', 'med', 'high'], 'auto'),
  fov: within(o.fov, ...FOV_RANGE, 0), horizonLock: o.horizonLock === true, volume: within(o.volume, 0, 1, 1), touch: o.touch === true,
});
