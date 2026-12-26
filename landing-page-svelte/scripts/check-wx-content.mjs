// Checks the lessons, flights and words of the weather course: both languages, goals that can be met and one right answer.
import assert from 'node:assert/strict';
import { FLIGHTS } from '../src/labs/wx/content/flights.js';
import { GLOSSARY } from '../src/labs/wx/content/glossary.js';
import { FLIGHT_NAMES, LESSON_IDS, MODULES } from '../src/labs/wx/content/modules.js';
import { SOURCES } from '../src/labs/wx/content/sources.js';
import { NOTES, SCENE_IDS } from '../src/labs/wx/art/scenes.js';
import { UI } from '../src/labs/wx/i18n.js';
import { best, findings, grade, keyFact, thirdRight } from '../src/labs/wx/lib/case.js';
import { readMetar, readTaf } from '../src/labs/wx/lib/metar.js';
import { seo } from '../src/seo.js';

let passed = 0, failed = 0;
const test = (name, fn) => { try { const v = fn(); passed++; console.log(`ok   ${name}${v ? ` (${v})` : ''}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); } };
const both = (x, where) => { for (const l of ['es', 'en']) assert.ok(typeof x?.[l] === 'string' && x[l].trim() && !/undefined|NaN|—/.test(x[l]), `${where}.${l}: ${x?.[l]}`); };
const lessons = []; for (const m of MODULES) lessons.push({ m, list: (await m.load()).default });
const steps = lessons.flatMap(({ list }) => list.flatMap((l) => l.steps.map((s, i) => ({ s, at: `${l.id} ${i + 1}` }))));

test('the index matches the lesson files', () => { for (const { m, list } of lessons) assert.deepEqual(list.map((l) => [l.id, l.title]), m.lessons, m.id); assert.equal(new Set(LESSON_IDS).size, LESSON_IDS.length); return `${LESSON_IDS.length} lessons, ${steps.length} steps`; });
test('every text in both languages', () => { for (const { s, at } of steps) { both(s.say, at); if (s.type !== 'say') both(s.why, `${at} why`); if (s.hint) both(s.hint, `${at} hint`); s.options?.forEach((o, i) => both(o, `${at} option ${i}`)); } });
test('every scene exists and says what is not to scale', () => { for (const { s, at } of steps) assert.ok(SCENE_IDS.includes(s.scene.id), at); for (const id of SCENE_IDS) both(NOTES[id], id); });
test('tasks: not done at the start, done by "Show me", which moves only what is on offer', () => { let n = 0; for (const { s, at } of steps) if (s.type === 'task') { n++; assert.ok(!s.goal(s.scene), `${at} is done before touching anything`); assert.ok(s.goal({ ...s.scene, ...s.demo }), `${at}: Show me does not do it`); for (const k of Object.keys(s.demo)) assert.ok(s.show.includes(k), `${at}: ${k} is not on offer`); } return `${n} tasks`; });
test('questions: three options or more, all different', () => { let n = 0; for (const { s, at } of steps) if (s.type === 'quiz') { n++; for (const l of ['es', 'en']) { const o = s.options.map((x) => x[l]); assert.ok(o.length >= 3 && new Set(o).size === o.length, at); } } return `${n} questions`; });
test('reports in the lessons can be read', () => { for (const { s, at } of steps) for (const [k, read] of [['metar', readMetar], ['taf', readTaf]]) if (s.scene[k]) { const r = read(s.scene[k]); assert.ok(r, at); for (const g of r.groups ?? []) assert.ok(g.kind, `${at}: ${g.text}`); } });

test('flights: names match the index, reports can be read', () => { assert.deepEqual(FLIGHTS.map((f) => [f.id, f.title]), FLIGHT_NAMES); for (const f of FLIGHTS) { both(f.brief, f.id); both(f.why, f.id); assert.ok(MODULES.some((m) => m.id === f.module)); for (const x of Object.values(f.metar)) readMetar(x); for (const x of Object.values(f.taf)) readTaf(x); } });
test('flights: one right answer to each question, and every decision comes up', () => {
  const seen = new Set();
  for (const f of FLIGHTS) { const c = best(f), right = thirdRight(f); seen.add(c); assert.equal(right.length, 1, `${f.id}: ${right}`); assert.equal(new Set(f.third.values).size, 3); const g = grade(f, { choice: c, fact: keyFact(f), third: right[0] }); assert.equal(g.grade, 'A', f.id); assert.equal(g.score, 100); }
  assert.deepEqual([...seen].sort(), ['cancel', 'go', 'wait']); return FLIGHTS.map((f) => `${f.id} ${best(f)}`).join(', ');
});
test('flights: going into danger is never better than a D', () => { for (const f of FLIGHTS) for (const choice of ['go', 'wait']) if (findings(f, choice === 'go' ? f.depart : f.wait).length) { const g = grade(f, { choice, fact: keyFact(f), third: thirdRight(f)[0] }); assert.ok(g.unsafe && g.grade === 'D', `${f.id} ${choice}: ${g.grade}`); } });

test('glossary and sources: both languages, no word twice', () => { for (const g of GLOSSARY) { both(g.word, g.word.en); both(g.say, g.word.en); } for (const l of ['es', 'en']) assert.equal(new Set(GLOSSARY.map((g) => g.word[l])).size, GLOSSARY.length); for (const s of SOURCES) { both(s.name, s.url); assert.equal(new URL(s.url).protocol, 'https:'); } return `${GLOSSARY.length} words, ${SOURCES.length} sources`; });
test('interface: the same texts in both languages', () => { const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`])).sort(); assert.deepEqual(keys(UI.es), keys(UI.en)); });
test('the titles fit a search result', () => { for (const l of ['es', 'en']) { assert.ok(seo.wx[l].title.length <= 60); assert.ok(seo.wx[l].description.length <= 200, `${seo.wx[l].description.length}`); } });

console.log(`\n${passed} passed${failed ? `, ${failed} failed` : ''}`); process.exit(failed ? 1 : 0);
