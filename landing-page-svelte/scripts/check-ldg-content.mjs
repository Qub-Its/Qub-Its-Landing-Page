// Checks for the landing simulator's help: every control it lists works, and every control that works is listed.
// Run from landing-page-svelte/:  node scripts/check-ldg-content.mjs
import assert from 'node:assert/strict';
import { CONTROLS, keyCaps, padName } from '../src/labs/ldg/content/controls.js';
import { UI } from '../src/labs/ldg/i18n.js';
import { DEFAULT_KEYS, STANDARD_GAMEPAD } from '../src/labs/shared/input/bindings.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const rows = CONTROLS.flatMap((g) => g.rows), ids = (b) => [b ?? []].flat().map((a) => a.replace(/[+-]$/, '')), does = (r) => [r.does].flat();
/** Actions of the shared layer that this simulator does not use (yet), and keys that only repeat a listed one. */
const UNUSED = new Set(['speedbrake', 'apDisconnect', 'trimUp', 'trimDown', 'lookX', 'lookY', 'viewReset', 'aidsToggle', 'mouseYoke']);

check('every listed key and button does what the row says', () => {
  for (const r of rows) {
    for (const code of r.keys ?? []) assert.ok(ids(DEFAULT_KEYS[code]).some((a) => does(r).includes(a)), `${r.en}: ${code}`);
    for (const b of r.pad ?? []) {
      if (b === 'twice4') assert.ok(ids(STANDARD_GAMEPAD.buttons[4]).includes('throttleDown'));
      else if (b === 'both89') assert.ok(STANDARD_GAMEPAD.holds.some((h) => h.buttons.join() === '8,9' && h.action === 'reset'));
      else { const bound = typeof b === 'number' ? STANDARD_GAMEPAD.buttons[b] : STANDARD_GAMEPAD.axes[b.slice(4)]?.action; assert.ok(ids(bound).some((a) => does(r).includes(a)), `${r.en}: ${b}`); }
    }
  }
  return `${rows.length} rows`;
});
check('every key that acts in this simulator is listed', () => {
  let n = 0;
  for (const [code, bound] of Object.entries(DEFAULT_KEYS)) for (const a of ids(bound)) { if (UNUSED.has(a)) continue; n++; assert.ok(rows.some((r) => does(r).includes(a) && r.keys?.includes(code)), `${code} → ${a}`); }
  return `${n} bindings`;
});
check('every controller button that acts is listed', () => {
  for (const [b, bound] of Object.entries(STANDARD_GAMEPAD.buttons)) for (const a of ids(bound)) if (!UNUSED.has(a)) assert.ok(rows.some((r) => does(r).includes(a) && r.pad?.includes(Number(b))), `${b} → ${a}`);
});
check('both languages are complete and every label has a name', () => {
  for (const lang of /** @type {const} */ (['es', 'en'])) {
    for (const g of CONTROLS) assert.ok(g[lang]);
    for (const r of rows) {
      assert.ok(r[lang]); if (r.note) assert.ok(r.note[lang]);
      for (const c of r.keys ?? []) for (const cap of keyCaps(c, lang)) assert.ok(cap && !/^(Key|Digit|Arrow|Bracket)/.test(cap), `${c}: ${cap}`);
      for (const b of r.pad ?? []) assert.ok(padName(b, lang) && !/undefined/.test(padName(b, lang)), String(b));
    }
  }
  const shape = (o) => (Array.isArray(o) ? o.map(shape) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, shape(v)])) : typeof o);
  assert.deepEqual(shape(UI.es), shape(UI.en));
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
