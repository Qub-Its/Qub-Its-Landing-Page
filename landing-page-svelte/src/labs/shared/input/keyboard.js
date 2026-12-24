// Keyboard as a set of held keys, by position (event.code).
const FIELD = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';
/** Fields without text use only a few keys. */
const NO_TEXT = '[type="checkbox"], [type="radio"], [type="range"], [type="button"]';
const OWN_KEY = /^(Arrow|Space$|Enter$|Home$|End$|Page)/;
const PRESSABLE = 'button, a, summary';
const closest = (/** @type {any} */ el, /** @type {string} */ q) => !!el?.closest?.(q);

/**
 * @param {{ target: any, wants: (code: string, shift: boolean) => boolean, onrelease: () => void }} o
 *   wants = whether the page should not see that key; onrelease = called when every key has to be let go
 */
export function createKeyboard({ target, wants, onrelease }) {
  const doc = target.document;
  /** @type {Set<string>} */
  const down = new Set(), tapped = new Set(), keys = new Set();
  const clear = () => { down.clear(); tapped.clear(); };
  const release = () => { clear(); onrelease(); };
  const onkeydown = (/** @type {KeyboardEvent} */ e) => {
    // The system keeps the key-up events of a shortcut, so a key held before it would stay down.
    if (e.ctrlKey || e.metaKey || e.altKey) { clear(); return; }
    const field = /** @type {any} */ (e.target)?.closest?.(FIELD);
    if ((field && (!field.matches?.(NO_TEXT) || OWN_KEY.test(e.code))) || ((e.code === 'Enter' || e.code === 'Space') && closest(e.target, PRESSABLE))) return;
    if (wants(e.code, e.shiftKey)) e.preventDefault();
    if (e.repeat || !e.code) return;
    down.add(e.code); tapped.add(e.code);
  };
  const onkeyup = (/** @type {KeyboardEvent} */ e) => { down.delete(e.code); };
  const onhide = () => { if (doc?.hidden) release(); };
  target.addEventListener('keydown', onkeydown); target.addEventListener('keyup', onkeyup); target.addEventListener('blur', release);
  doc?.addEventListener('visibilitychange', onhide);
  return {
    /** Keys held now, plus those pressed and released since the previous read. */
    read() { keys.clear(); for (const k of down) keys.add(k); for (const k of tapped) keys.add(k); tapped.clear(); return keys; },
    /** A copy of the keys held now. */
    held: () => new Set(down),
    clear,
    destroy() {
      target.removeEventListener('keydown', onkeydown); target.removeEventListener('keyup', onkeyup); target.removeEventListener('blur', release);
      doc?.removeEventListener('visibilitychange', onhide);
    },
  };
}
