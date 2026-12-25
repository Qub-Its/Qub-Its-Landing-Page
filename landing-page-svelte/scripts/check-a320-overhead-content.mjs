// Checks for the texts of the A320 overhead panel. Run from landing-page-svelte/:
//   node scripts/check-a320-overhead-content.mjs
import assert from 'node:assert/strict';
import { ITEMS, MODULES } from '../src/labs/shared/overhead320/panel.js';
import { PARTS as es } from '../src/labs/shared/overhead320/content/es.js';
import { PARTS as en } from '../src/labs/shared/overhead320/content/en.js';
import { MORE as moreEs } from '../src/labs/shared/overhead320/content/more.es.js';
import { MORE as moreEn } from '../src/labs/shared/overhead320/content/more.en.js';
import { FROM, related, SOURCES, sourcesOf } from '../src/labs/shared/overhead320/help.js';
import { TEXT } from '../src/labs/shared/overhead320/content/ui.js';

let passed = 0, failed = 0;
function check(name, fn) { try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); } }

check('every item has its text in both languages, and no text is left over', () => {
  const used = [...new Set(ITEMS.map((i) => i.text))].sort(); assert.deepEqual(Object.keys(es).sort(), used); assert.deepEqual(Object.keys(en).sort(), used); return `${used.length} texts for ${ITEMS.length} items`;
});
check('names and texts are complete and short enough for a phone', () => {
  for (const [lang, all] of Object.entries({ es, en })) for (const [k, [name, text]] of Object.entries(all)) { assert.ok(name.length > 2 && name.length <= 60, `${lang} ${k}: name of ${name.length}`); assert.ok(text.length > 15 && text.length <= 330, `${lang} ${k}: text of ${text.length}`); assert.ok(/[.!?]$/.test(text), `${lang} ${k}: ends without a full stop`); }
});
check('the translations differ', () => { for (const k of Object.keys(es)) assert.notEqual(es[k][1], en[k][1], k); });
check('the neo is explained where it differs, and nothing of the other aircraft slipped in', () => { for (const all of [es, en]) { assert.match(all.ctrPump[1], /neo/); for (const [k, t] of Object.entries(all)) assert.ok(!/MCAS|737|Boeing/.test(t.join()), k); } assert.match(moreEs.man[0], /N1 MODE/); });
check('the card has the same words in both languages, with a mark for what is not confirmed', () => {
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, `${p}${k}.`) : [p + k])); assert.deepEqual(keys(TEXT.es).sort(), keys(TEXT.en).sort()); assert.ok(TEXT.es.doubt && TEXT.en.doubt);
  return `${ITEMS.filter((i) => i.source === 'M').length} items marked`;
});
check('the long help covers every item and every position, in both languages', () => {
  let n = 0;
  for (const [lang, all] of Object.entries({ es: moreEs, en: moreEn })) {
    assert.deepEqual(Object.keys(all).sort(), Object.keys(es).sort(), lang);
    for (const [k, [text, at = {}]] of Object.entries(all)) {
      assert.ok(text.length > 20 && text.length <= 330 && /[.!?]$/.test(text), `${lang} ${k}: ${text.length}`);
      const used = [...new Set(ITEMS.filter((i) => i.text === k && i.kind !== 'dial').flatMap((i) => i.positions ?? []))].sort(); assert.deepEqual(Object.keys(at).sort(), used, `${lang} ${k}: positions`);
      for (const [p, v] of Object.entries(at)) { n++; assert.ok(v.length > 2 && v.length <= 110 && /[.!?]$/.test(v), `${lang} ${k} ${p}`); }
    }
  }
  for (const k of Object.keys(moreEs)) assert.notEqual(moreEs[k][0], moreEn[k][0], k); return `${n / 2} positions`;
});
check('every item has sources, and its related items exist, are others and are on its own side', () => {
  for (const m of MODULES) assert.ok(FROM[m.id]?.length, `${m.id}: no sources`); assert.equal(Object.keys(FROM).length, MODULES.length);
  const used = new Set(Object.values(FROM).flat()); assert.deepEqual([...used].sort(), Object.keys(SOURCES).sort());
  for (const [name, url] of Object.values(SOURCES)) assert.ok(name.length < 70 && URL.canParse(url), url);
  const side = (id) => (/^agent/.test(id) ? Number(id[5]) || 0 : /^tk/.test(id) ? { L: 1, C: 0, R: 2 }[id[2]] : /[1L]$/.test(id) ? 1 : /[2R]$/.test(id) ? 2 : 0); let n = 0;
  for (const i of ITEMS) { assert.ok(sourcesOf(i).length); const near = related(i); n += near.length ? 1 : 0; assert.equal(new Set(near.map((q) => q.id)).size, near.length, i.id); for (const q of near) { assert.ok(q && q.id !== i.id, i.id); if (/^(gen|bleed|pack|irs|fire|pump|tk|land)/.test(i.id) && side(i.id) && side(q.id)) assert.equal(side(q.id), side(i.id), `${i.id} with ${q.id}`); } }
  return `${n} of ${ITEMS.length} with related items`;
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
