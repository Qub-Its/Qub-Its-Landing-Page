// Checks the lessons of the navigation chart course: "Show me" solves every task, no task starts solved, both languages are complete.
import assert from 'node:assert/strict';
import { LESSONS, tapOk } from '../src/labs/chart/content/lessons.js';
import { AIRPORT, AIRPORTS, nearest, PLACES } from '../src/labs/chart/content/places.js';
import { ZONES } from '../src/labs/chart/data/airspace.js';
import { KINDS, UI } from '../src/labs/chart/i18n.js';
import { FAR, FLATTEST, NEAR } from '../src/labs/chart/lib/camera.js';
import { inside } from '../src/labs/chart/lib/geo.js';
import { zonesOver } from '../src/labs/chart/lib/airspace.js';
import { ahead } from '../src/labs/chart/lib/plotter.js';
import { ABEAM, ABEAM_MIN, FLOORS, PLAN, WITH_RESERVE } from '../src/labs/chart/content/navigation.js';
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
  for (const { s, id } of steps) { assert.ok([s.tap, s.pick, s.alt, s.dial, s.clock, s.round].filter(Boolean).length <= 1, id); if (s.pick) { assert.ok(s.why, `${id}: no reason`); assert.ok(s.pick.length >= 2); for (const lang of /** @type {const} */ (['es', 'en'])) assert.equal(new Set(s.pick.map((o) => o[lang])).size, s.pick.length, id); } }
});
check('"Show me" solves every task and no task starts solved', () => {
  for (const { s, id } of steps) {
    if (s.tap) { assert.ok(inside(s.tap.demo) && tapOk(s, s.tap.demo), id); const wrong = [[-40000, 40000], [40000, -28000], [0, 0]].filter((p) => !tapOk(s, /** @type {[number, number]} */ (p))); assert.ok(wrong.length, `${id}: any place is right`); }
    if (s.alt) { assert.ok(s.alt.ok(s.alt.demo), id); assert.ok(!s.alt.ok(s.alt.from), id); assert.ok(s.alt.demo % 100 === 0 && s.alt.demo <= 6000, `${id}: out of the slider`); }
    if (s.dial) { assert.ok(s.dial.ok(s.dial.demo) && !s.dial.ok(s.dial.from), id); let right = 0; for (let d = 0; d < 360; d++) right += s.dial.ok(d) ? 1 : 0; assert.ok(right >= 2 && right <= 15, `${id}: ${right} answers`); assert.ok(s.show?.rose && (s.show.reach || s.show.wind), id); }
    if (s.clock) { assert.ok(s.clock.ok(s.clock.demo) && !s.clock.ok(0) && !s.clock.ok(s.clock.max) && s.clock.demo <= s.clock.max, id); assert.ok(s.show?.trip, id); }
    assert.ok(!s.log?.some((r) => r.after) || s.pick, `${id}: a figure that never shows`);
  }
});
check('every view and everything shown is on the board', () => {
  for (const { s, id } of steps) {
    const [e, n, d, , pitch] = s.view; assert.ok(inside([e * 1000, n * 1000]) && d * 1000 >= NEAR && d * 1000 <= FAR && pitch >= FLATTEST && pitch <= 90, id); const { rings = [], from, plane, leg = [], route = [], rose, zones } = s.show ?? {};
    for (const p of [...rings, ...(from ? [from] : []), ...(plane ? [plane] : []), ...leg, ...route, ...(rose ? [rose] : [])]) assert.ok(inside(p), id); if (Array.isArray(zones)) for (const z of zones) assert.ok(ZONES.some((q) => q.id === z), `${id}: ${z}`);
  }
});
check('everything that can be touched has its card in both languages', () => {
  for (const p of [...AIRPORTS, ...PLACES]) {
    assert.ok(inside(p.at)); const found = nearest(p.at, 1500); assert.ok(found, String(p.at));
    for (const lang of /** @type {const} */ (['es', 'en'])) { const c = KINDS[lang][found.kind]({ ...found, feet: String, mef: '4¹', shelf: '100/48' }); assert.ok(c.title && c.kind && !/undefined|NaN/.test(JSON.stringify(c)), `${lang} ${found.kind}: ${JSON.stringify(c)}`); }
  }
  return `${AIRPORTS.length + PLACES.length} things`;
});
check('the figures written in the navigation lessons are the ones of the model', () => {
  assert.deepEqual([PLAN.tc, PLAN.th, PLAN.mh, PLAN.gs, PLAN.min, PLAN.nm].map(Math.round), [193, 201, 190, 85, 9, 13]); assert.ok(Math.abs(WITH_RESERVE - 5.6) < 0.05); assert.equal(Math.round(ABEAM_MIN), 5);
  assert.ok(ABEAM.along.toFixed(0) === '7' && ABEAM.side.toFixed(1) === '-1.3'); assert.equal(Math.round((1.3 * 60) / 7), 11);
  // What the lesson says of the class B over the route, against the airspace itself.
  const floors = new Set(Array.from({ length: 40 }, (_, i) => zonesOver(ahead(AIRPORT.RNM.at, PLAN.tc, (PLAN.nm * i) / 40)).filter((z) => z.cls === 'B').map((z) => z.floor)[0])); for (const f of FLOORS) { assert.ok(floors.has(f.ft), `no floor of ${f.ft} on the route`); assert.equal(zonesOver(f.at).find((z) => z.cls === 'B')?.floor, f.ft); } assert.equal(Math.min(...[...floors].filter((f) => f !== undefined)), Math.min(...FLOORS.map((f) => f.ft)));
  const keys = new Set(steps.flatMap(({ s }) => (s.log ?? []).map((r) => r.key))); for (const k of keys) for (const lang of /** @type {const} */ (['es', 'en'])) assert.ok(UI[lang].log[/** @type {'tc'} */ (k)], k);
});
check('the page has the same words in both languages, and says it is not for navigation', () => {
  const keys = (/** @type {any} */ o, p = '') => /** @type {string[]} */ (Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [p + k]))); assert.deepEqual(keys(UI.es), keys(UI.en)); assert.deepEqual(Object.keys(KINDS.es), Object.keys(KINDS.en));
  assert.match(UI.es.legal, /no usar para navegar/); assert.match(UI.en.legal, /not for navigation/);
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
