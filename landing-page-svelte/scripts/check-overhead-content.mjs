// Checks for the texts of the 737 overhead panel. Run from landing-page-svelte/:
//   node scripts/check-overhead-content.mjs
import assert from 'node:assert/strict';
import { ITEMS } from '../src/labs/shared/overhead737/panel.js';
import { PARTS as es } from '../src/labs/shared/overhead737/content/es.js';
import { PARTS as en } from '../src/labs/shared/overhead737/content/en.js';
import { TEXT } from '../src/labs/shared/overhead737/content/ui.js';

let passed = 0, failed = 0;
function check(name, fn) { try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); } }

check('every item has its text in both languages, and no text is left over', () => {
  const used = [...new Set(ITEMS.map((i) => i.text))].sort(); assert.deepEqual(Object.keys(es).sort(), used); assert.deepEqual(Object.keys(en).sort(), used); return `${used.length} texts for ${ITEMS.length} items`;
});
check('names and texts are complete and short enough for a phone', () => {
  for (const [lang, all] of Object.entries({ es, en })) for (const [k, [name, text]] of Object.entries(all)) { assert.ok(name.length > 2 && name.length <= 60, `${lang} ${k}: name of ${name.length}`); assert.ok(text.length > 15 && text.length <= 330, `${lang} ${k}: text of ${text.length}`); assert.ok(/[.!?]$/.test(text), `${lang} ${k}: ends without a full stop`); }
});
check('the translations differ', () => { for (const k of Object.keys(es)) assert.notEqual(es[k][1], en[k][1], k); });
check('MCAS is named in SPEED TRIM FAIL and nowhere else', () => { for (const all of [es, en]) for (const [k, t] of Object.entries(all)) assert.equal(/MCAS/.test(t.join()), k === 'speedTrim', k); });
check('the card has the same words in both languages, with a mark for what is not confirmed', () => {
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, `${p}${k}.`) : [p + k])); assert.deepEqual(keys(TEXT.es).sort(), keys(TEXT.en).sort()); assert.ok(TEXT.es.doubt && TEXT.en.doubt);
  return `${ITEMS.filter((i) => i.source === 'M').length} items marked`;
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
