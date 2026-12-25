// The preferences of the settings screen, reactive and stored. The ones that existed before (sound, radio, rudder assist,
// full screen) stay with the part of the page that uses them.
import { cleanPrefs, loadSettings, saveSettings } from './settings.js';

export const prefs = $state(cleanPrefs(loadSettings()));

/** @template {keyof import('./settings.js').Prefs} K @param {K} key @param {import('./settings.js').Prefs[K]} value */
export function setPref(key, value) {
  /** @type {any} */ (prefs)[key] = value;
  saveSettings(key === 'athr' || key === 'autobrake' ? { assists: { ...loadSettings().assists, [key]: value } } : { [key]: value });
}
export function resetPrefs() { const d = cleanPrefs({}); for (const k of /** @type {(keyof typeof d)[]} */ (Object.keys(d))) setPref(k, d[k]); }
