// Checks the lessons of the navigation chart course: "Show me" solves every task, no task starts solved, both languages are complete.
import assert from 'node:assert/strict';
import { LESSONS, tapOk } from '../src/labs/chart/content/lessons.js';
import { AIRPORTS, nearest, PLACES } from '../src/labs/chart/content/places.js';
import { ZONES } from '../src/labs/chart/data/airspace.js';
import { KINDS, UI } from '../src/labs/chart/i18n.js';
import { FAR, FLATTEST, NEAR } from '../src/labs/chart/lib/camera.js';
import { inside } from '../src/labs/chart/lib/geo.js';
import { RULES } from '../src/labs/chart/lib/rounds.js';

let passed = 0, failed = 0;
function check(/** @type {string} */ name, /** @type {() => string|void} */ fn) { try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${/** @type {Error} */ (e).message}`); } }
const steps = LESSONS.flatMap((l) => l.steps.map((s, i) => ({ s, id: `${l.id} ${i + 1}` })));

check('every lesson has a name, a summary and one game, at the end', () => {
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, LESSONS.length);
  for (const l of LESSONS) { for (const t of [l.name, l.about]) assert.ok(t.es && t.en && t.es !== t.en, l.id); assert.deepEqual(l.steps.map((s) => !!s.round), l.steps.map((_, i) => i === l.steps.length - 1), l.id); assert.ok(RULES[/** @type {'coords'} */ (l.steps.at(-1)?.round)]); }
  return `${LESSONS.length} lessons, ${steps.length} steps`;
});
check('texts are in both languages and fit on a phone', () => {
  for (const { s, id } of steps) for (const [k, t] of Object.entries({ say: s.say, hint: s.hint, why: s.why })) { if (!t) continue; for (const lang of /** @type {const} */ (['es', 'en'])) assert.ok(t[lang].length > 8 && t[lang].length <= 330, `${id} ${k} ${lang}: ${t[lang].length}`); assert.notEqual(t.es, t.en, id); }
});
check('each step asks one thing, and a question explains its answer', () => {
  for (const { s, id } of steps) { assert.ok([s.tap, s.pick, s.alt, s.round].filter(Boolean).length <= 1, id); if (s.pick) { assert.ok(s.why, `${id}: no reason`); assert.ok(s.pick.length >= 2); for (const lang of /** @type {const} */ (['es', 'en'])) assert.equal(new Set(s.pick.map((o) => o[lang])).size, s.pick.length, id); } }
});
check('"Show me" solves every task and no task starts solved', () => {
  for (const { s, id } of steps) {
    if (s.tap) { assert.ok(inside(s.tap.demo) && tapOk(s, s.tap.demo), id); const wrong = [[-40000, 40000], [40000, -28000], [0, 0]].filter((p) => !tapOk(s, /** @type {[number, number]} */ (p))); assert.ok(wrong.length, `${id}: any place is right`); }
    if (s.alt) { assert.ok(s.alt.ok(s.alt.demo), id); assert.ok(!s.alt.ok(s.alt.from), id); assert.ok(s.alt.demo % 100 === 0 && s.alt.demo <= 6000, `${id}: out of the slider`); }
  }
});
check('every view and everything shown is on the board', () => {
  for (const { s, id } of steps) {
    const [e, n, d, , pitch] = s.view; assert.ok(inside([e * 1000, n * 1000]) && d * 1000 >= NEAR && d * 1000 <= FAR && pitch >= FLATTEST && pitch <= 90, id); const { rings = [], from, plane, leg = [], zones } = s.show ?? {};
    for (const p of [...rings, ...(from ? [from] : []), ...(plane ? [plane] : []), ...leg]) assert.ok(inside(p), id); if (Array.isArray(zones)) for (const z of zones) assert.ok(ZONES.some((q) => q.id === z), `${id}: ${z}`);
  }
});
check('everything that can be touched has its card in both languages', () => {
  for (const p of [...AIRPORTS, ...PLACES]) {
    assert.ok(inside(p.at)); const found = nearest(p.at, 1500); assert.ok(found, String(p.at));
    for (const lang of /** @type {const} */ (['es', 'en'])) { const c = KINDS[lang][found.kind]({ ...found, feet: String, mef: '4¹', shelf: '100/48' }); assert.ok(c.title && c.kind && !/undefined|NaN/.test(JSON.stringify(c)), `${lang} ${found.kind}: ${JSON.stringify(c)}`); }
  }
  return `${AIRPORTS.length + PLACES.length} things`;
});
check('the page has the same words in both languages, and says it is not for navigation', () => {
  const keys = (/** @type {any} */ o, p = '') => /** @type {string[]} */ (Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [p + k]))); assert.deepEqual(keys(UI.es), keys(UI.en)); assert.deepEqual(Object.keys(KINDS.es), Object.keys(KINDS.en));
  assert.match(UI.es.legal, /no usar para navegar/); assert.match(UI.en.legal, /not for navigation/);
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
