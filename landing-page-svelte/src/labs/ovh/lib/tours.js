// Guided tours of an overhead (pure). A step is done when the visitor has made its moves and its lights are as it says.
// scripts/check-overhead-page.mjs and check-a320-overhead-page.mjs play every step.

/** @typedef {{ es: string, en: string }} L10n */
/** @typedef {{ show: string, do?: [string, string][], lit?: string[], out?: string[], ctx?: Record<string, any>, whole?: boolean, say: L10n }} Step
 *   show = item in the middle of the picture; do = moves that it asks for; lit, out = lights that must be on or off afterwards; ctx = what changes around the aircraft as it begins; whole = the whole forward plate, because it speaks of all of it */
/** @typedef {{ id: string, name: L10n, about: L10n, from: string, steps: Step[] }} Tour */

export const t = (/** @type {string} */ es, /** @type {string} */ en) => ({ es, en });
/** @param {string} show @param {L10n} say @param {[string, string][]} [moves] @param {Partial<Step>} [more] @returns {Step} */
export const step = (show, say, moves, more = {}) => ({ show, say, ...(moves ? { do: moves } : {}), ...more });

/** Whether a step is complete. @param {Step} step @param {Set<string>} made moves of this step already made, as "id=position" @param {any} s @param {Record<string, string>} lights */
export const stepDone = (step, made, s, lights) => (step.do ?? []).every(([id, to]) => s.sw[id] === to || made.has(`${id}=${to}`)) && (step.lit ?? []).every((id) => lights[id] !== 'off') && (step.out ?? []).every((id) => lights[id] === 'off');
