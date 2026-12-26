// Points, ranks, badges and backup of the visitor against the real content of the trainers (plain node:assert).
// Run from landing-page-svelte/:  node scripts/check-pilot.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONTENT, DIR, FILES } from './build-pilot-items.mjs';
import { ALL, itemOf, LABS, maxOf, measure, nextStep, rankOf, RANKS, totalOf } from '../src/labs/shared/pilot/points.js';
import { BADGES } from '../src/labs/shared/pilot/badges.js';
import { ART, medal } from '../src/labs/shared/pilot/medals.js';
import { NAMES } from '../src/labs/shared/pilot/names.js';
import { readProgress, SOURCES } from '../src/labs/shared/pilot/sources.js';
import { clean, forget, KEY, sync } from '../src/labs/shared/pilot/store.js';
import { exportCode, readCode, restore } from '../src/labs/shared/pilot/backup.js';
import { PROGRESS_EVENT } from '../src/labs/shared/pilot/note.js';
import { LAB, UI } from '../src/labs/logbook/i18n.js';
import { seo } from '../src/seo.js';
import { LEVELS, count } from '../src/labs/mcdu/levels.js';

let passed = 0; const failures = [];
async function check(name, fn) { try { const v = await fn(); passed++; console.log(`  ok   ${name}${v ? ` (${v})` : ''}`); } catch (e) { failures.push(name); console.log(`  FAIL ${name}\n       ${String(e.message).split('\n').join('\n       ')}`); } }
class Memory { constructor(o = {}) { this.m = new Map(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])); this.writes = 0; } getItem(k) { return this.m.get(k) ?? null; } setItem(k, v) { this.writes++; this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } get(k) { return JSON.parse(this.m.get(k) ?? 'null'); } }
const key = (id) => SOURCES[id].key, DAY = '2026-12-25';
const ids = (lab, kind) => CONTENT[lab][kind].map(([id]) => id), flags = (l) => Object.fromEntries(l.map((id) => [id, true])), all = (l, v) => Object.fromEntries(l.map((id) => [id, v]));
/** A browser in which everything is done with the best result. */
const full = () => new Memory({
  [key('c172')]: flags([...ids('c172', 'task'), ...ids('c172', 'lesson')]), [key('c172man')]: all(ids('c172', 'grade'), 'A'),
  [key('mcdu')]: { ...Object.fromEntries(LEVELS.filter((l) => !l.graded).map((l) => [l.id, { done: count(l), solo: true, own: true, aid: false }])), ...all(ids('mcdu', 'grade'), { done: 4, aid: false, grade: 100 }) },
  [key('ldg')]: all(ids('ldg', 'grade'), { grade: 'A', score: 95, sink: 120, n: 1 }), [key('ldgLessons')]: flags(ids('ldg', 'lesson')),
  [key('pfd')]: { done: flags(ids('pfd', 'task')) }, [key('pfdman')]: all(ids('pfd', 'grade'), 'A'), [key('g1000')]: flags(ids('g1000', 'task')),
  [key('tko')]: all(ids('tko', 'grade'), { grade: 'A', score: 95, n: 1 }), [key('tkoLessons')]: flags(ids('tko', 'lesson')), [key('sid')]: all(ids('tko', 'departure'), 'A'),
  [key('ovh')]: { tours: flags(ids('ovh', 'lesson')), own: flags(ids('ovh', 'lesson')), best: all(ids('ovh', 'grade'), 10) },
  [key('ovh320')]: { tours: flags(ids('ovh320', 'lesson')), own: flags(ids('ovh320', 'lesson')), best: all(ids('ovh320', 'grade'), 10) },
  [key('wx')]: { done: flags(ids('wx', 'lesson')), own: flags(ids('wx', 'lesson')), best: all(ids('wx', 'grade'), 'A'), streak: 12 },
  [key('chart')]: { done: flags(ids('chart', 'lesson')), own: flags(ids('chart', 'lesson')), flights: all(ids('chart', 'grade'), 'A') },
  [key('e6b')]: { done: flags(ids('e6b', 'task')) }, [key('practice')]: { streak: 0, best: 12 },
});

console.log('content');
await check('the lists match the trainers (if not: node scripts/build-pilot-items.mjs)', () => { for (const [f, text] of Object.entries(FILES)) assert.ok(readFileSync(join(DIR, f), 'utf8') === text, `${f} is out of date`); });
await check('every item once, with a name in both languages', () => { assert.equal(new Set(ALL.map((x) => x.key)).size, ALL.length); for (const x of ALL) for (const l of ['es', 'en']) assert.ok(NAMES[x.lab][x.kind][x.id]?.[l]?.trim(), `${x.key}.${l}`); return `${ALL.length} items`; });
await check('the keys are the ones that the trainers use', () => {
  const files = ['c172/content/lessons.js', 'c172/lib/maneuvers.js', 'mcdu/progress.js', 'ldg/lib/progress.js', 'pfd/content/exercises.js', 'pfd/lib/maneuvers.js', 'g1000/lib/course.js', 'tko/lib/progress.js', 'tko/lib/departure.svelte.js', 'e6b/content/exercises.js', 'e6b/components/Practice.svelte', 'ovh/lib/progress.js', 'wx/lib/progress.js', 'chart/lib/progress.js'];
  const text = files.map((f) => readFileSync(join(DIR, '../..', f), 'utf8')).join('\n'); for (const s of Object.values(SOURCES)) assert.ok(text.includes(`'${s.key}'`), s.key);
});

console.log('points');
await check('everything done: every point, every badge, the highest rank', () => { const r = sync(full(), DAY); for (const lab of LABS) assert.equal(totalOf(r.pilot.best, lab), maxOf(lab), lab); assert.equal(r.total, maxOf()); assert.equal(r.rank, RANKS.length - 1); assert.deepEqual(Object.keys(r.pilot.badges).sort(), BADGES.map((b) => b.id).sort()); assert.equal(nextStep(r.pilot.best), null); return `${r.total} points: ${LABS.map((l) => `${l} ${maxOf(l)}`).join(', ')}`; });
await check('a new visitor: nothing is written', () => { const m = new Memory(), r = sync(m, DAY); assert.equal(r.total, 0); assert.equal(r.gained, 0); assert.equal(m.writes, 0); assert.equal(nextStep(r.pilot.best).key, 'c172.task.find-attitude'); });
await check('progress from before the points counts, once', () => { const m = new Memory({ [key('mcdu')]: { fuel: { done: 5 }, basics: { done: 3 } }, [key('e6b')]: { done: { 'know-faces': true } } }); let r = sync(m, DAY); assert.equal(r.total, 50); assert.ok(r.isNew); assert.equal(r.gained, 50); const w = m.writes; r = sync(m, DAY); assert.equal(r.gained, 0); assert.equal(m.writes, w, 'written without a change'); });
await check('only an improvement adds points, and nothing takes them away', () => {
  const m = new Memory({ [key('ldg')]: { final15: { grade: 'C', score: 60, sink: 400, n: 1 } } }); assert.equal(sync(m, DAY).total, 40);
  m.setItem(key('ldg'), JSON.stringify({ final15: { grade: 'B', score: 80, sink: 250, n: 2 } })); assert.equal(sync(m, DAY).gained, 30);
  m.setItem(key('ldg'), '{}'); const r = sync(m, DAY); assert.equal(r.total, 70); assert.equal(r.gained, 0);
});
await check('an MCDU level that was shown gives nothing, on its own 40, without hints 60', () => {
  const p = (b) => measure(readProgress(new Memory({ [key('mcdu')]: { fuel: b } })))['mcdu.level.fuel'] ?? 0;
  assert.equal(p({ done: 5, aid: true }), 0); assert.equal(p({ done: 5, own: true, aid: false }), 40); assert.equal(p({ done: 5, solo: true, own: true, aid: false }), 60); assert.equal(p({ done: 4, aid: false }), 0); assert.equal(p({ done: 5 }), 40);
  assert.equal(measure(readProgress(new Memory({ [key('mcdu')]: { 'flight-kmia': { done: 4, grade: 0 } } })))['mcdu.grade.flight-kmia'], undefined);
});
await check('the progress that the MCDU trainer stores', async () => {
  const m = globalThis.localStorage = new Memory(), { load, save } = await import('../src/labs/mcdu/progress.js'), at = () => measure(readProgress(m))['mcdu.level.fuel'] ?? 0, a = load();
  try {
    save(a, 'fuel', 3, { aid: true }); save(a, 'fuel', 1, { aid: false }); assert.equal(a.fuel.aid, true, 'a new run that is behind hides the help'); save(a, 'fuel', 5, { aid: true, own: false }); assert.equal(at(), 0);
    save(a, 'fuel', 1, { aid: false }); assert.equal(at(), 0); save(a, 'fuel', 5, { own: true, aid: false }); assert.equal(at(), 40); save(a, 'fuel', 5, { solo: true, own: true }); assert.equal(at(), 60); save(a, 'flight-kmia', 4, { grade: 90 }); assert.equal(load()['flight-kmia'].grade, 90);
  } finally { delete globalThis.localStorage; }
});
await check('737 overhead: tours without help, best round of each part, and the first version', async () => {
  const { createProgress, KEYS } = await import('../src/labs/ovh/lib/progress.js'), { loadProgress, saveRound, saveTour } = createProgress(KEYS.ovh, 'qubits.ovh.v1'), m = new Memory({ 'qubits.ovh.v1': { sound: false, tours: ['fuel'], best: 8 } }), at = () => { const b = measure(readProgress(m)); return [b['ovh.lesson.fuel'], b['ovh.lesson.air'], b['ovh.grade.all'], b['ovh.grade.fwd']]; };
  let p = loadProgress(m); assert.deepEqual(at(), [30, undefined, 70, undefined]); assert.deepEqual(m.get('qubits.ovh.v1'), { sound: false });
  p = saveTour(p, 'air', false, m); assert.equal(at()[1], undefined); assert.ok(loadProgress(m).tours.air); p = saveTour(p, 'air', true, m); assert.equal(at()[1], 30);
  p = saveRound(p, 'fwd', 6, m); p = saveRound(p, 'fwd', 3, m); p = saveRound(p, 'all', 9, m); assert.deepEqual(at(), [30, 30, 100, 40]); assert.deepEqual(loadProgress(m), p); assert.deepEqual(loadProgress(undefined), { tours: {}, own: {}, best: {} });
  const a320 = createProgress(KEYS.ovh320, 'qubits.ovh320.v1'); a320.saveTour(a320.loadProgress(m), 'fuel', true, m); assert.equal(measure(readProgress(m))['ovh320.lesson.fuel'], 30); assert.equal(at()[0], 30); assert.deepEqual(loadProgress(m), p, 'the two aircraft are apart');
});
await check('the trainers warn after they store', async () => {
  let n = 0; globalThis.document = { dispatchEvent: (e) => { if (e.type === PROGRESS_EVENT) n++; } };
  try {
    const m = new Memory(), once = async (what, f) => { const b = n; await f(); assert.equal(n, b + 1, what); };
    const tko = await import('../src/labs/tko/lib/progress.js'), ldg = await import('../src/labs/ldg/lib/progress.js'), run = await import('../src/labs/shared/maneuvers/run.js'), pfd = await import('../src/labs/pfd/lib/maneuvers.js');
    await once('tko', () => tko.saveProgress({}, 'calm', { grade: 'A', score: 90 }, m)); await once('tko lesson', () => tko.saveLesson({}, 'roll', m)); await once('ldg', () => ldg.saveProgress({}, 'final15', { grade: 'A', score: 90, sink: 100 }, m)); await once('ldg lesson', () => ldg.saveLesson({}, 'path', m));
    await once('best store', () => run.createBestStore('qubits.c172.maneuvers.v1', () => true).save({}, 'level', 'B', m)); await once('pfd manoeuvre', () => pfd.saveBest({}, 'level', 'B', m));
    for (const f of ['c172/content/lessons.js', 'pfd/content/exercises.js', 'e6b/content/exercises.js', 'g1000/lib/course.js']) { const { saveProgress } = await import(`../src/labs/${f}`); await once(f, () => saveProgress({})); }
    assert.equal(sync(m, DAY).total, 100 + 30 + 100 + 30 + 70 + 70);
  } finally { delete globalThis.document; }
});
await check('ranks', () => { assert.equal(rankOf(0), 0); assert.equal(rankOf(499), 0); assert.equal(rankOf(500), 1); assert.equal(rankOf(1e6), 5); assert.ok(RANKS.at(-1).from < maxOf()); assert.ok(LABS.every((l) => maxOf(l) < RANKS[3].from), 'one trainer alone reaches the fourth rank'); });
await check('next step: a weak grade first, then what is nearest its end', () => { assert.equal(nextStep({ 'c172.grade.turn': 10, 'c172.grade.climb': 40 }).key, 'c172.grade.turn'); assert.equal(nextStep({ 'e6b.task.know-faces': 10, 'e6b.task.know-speed-index': 10 }).key, 'e6b.task.know-decimal'); });

console.log('badges and stamps');
await check('every badge has its own drawing, that needs no fonts or files', () => { assert.equal(new Set(Object.values(ART).map((a) => a[2])).size, Object.keys(ART).length); for (const b of BADGES) assert.ok(ART[b.id], `${b.id} has no drawing in medals.js`); for (const b of BADGES) { const s = medal(b.id); assert.ok(!/NaN|undefined|<text|<image|href/.test(s), b.id); } });
await check('a go-around is not a landing', () => { const r = sync(new Memory({ [key('ldg')]: { 'KSFO:final15': { grade: 'A', score: 100, sink: null, n: 1 } } }), DAY); assert.deepEqual(r.badges, ['goaround']); assert.deepEqual(r.stamps, []); });
await check('stamps: landings and departures with grade C or better, never the practice runway', () => { const r = sync(new Memory({ [key('ldg')]: { final15: { grade: 'A', score: 95, sink: 90, n: 1 }, 'KSFO:final3': { grade: 'C', score: 60, sink: 400, n: 1 }, 'KJFK:final3': { grade: 'D', score: 20, sink: 900, n: 1 } }, [key('sid')]: { KSAN: 'B' } }), DAY); assert.deepEqual(r.stamps.sort(), ['KSAN', 'KSFO']); assert.ok(r.badges.includes('silk') && r.badges.includes('departure') && !r.badges.includes('passport')); });
await check('a badge keeps its date', () => { const m = full(); sync(m, DAY); assert.equal(sync(m, '2027-01-01').pilot.badges.silk, DAY); });

console.log('storage');
await check('damaged data', () => { for (const bad of ['{', '[]', '7', 'null', '"x"', '{"best":[1],"badges":7}', '{"best":{"c172.task.find-asi":1e9,"x":5,"c172.lesson.hold":-3}}']) { const m = new Memory(Object.fromEntries([KEY, ...Object.values(SOURCES).map((s) => s.key)].map((k) => [k, bad]))), r = sync(m, DAY); assert.ok(r.total <= 10, bad); assert.deepEqual(r.badges, []); } });
await check('without storage', () => { assert.equal(sync(undefined, DAY).total, 0); assert.equal(sync({ getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } }, DAY).total, 0); });
await check('size of a complete score', () => { const m = full(); sync(m, DAY); const n = m.getItem(KEY).length; assert.ok(n < 12000, `${n}`); return `${n} characters`; });
await check('erasing leaves the settings', () => { const m = full(); m.setItem('qubits.c172.settings.v1', '{}'); sync(m, DAY); forget(m); assert.deepEqual([...m.m.keys()], ['qubits.c172.settings.v1']); assert.equal(sync(m, DAY).total, 0); });

console.log('backup');
await check('to another browser and back', async () => { const a = full(); sync(a, DAY); const code = await exportCode(a), b = new Memory(); assert.ok(restore(await readCode(` ${code.slice(0, 50)}\n${code.slice(50)} `), b)); assert.deepEqual(clean(b.get(KEY)), clean(a.get(KEY))); assert.deepEqual(readProgress(b), readProgress(a)); assert.equal(sync(b, DAY).gained, 0); return `${code.length} characters`; });
await check('without compression', async () => { const C = globalThis.CompressionStream; delete globalThis.CompressionStream; try { const a = full(), code = await exportCode(a); assert.match(code, /^QUBITS1\.r\./); assert.ok(await readCode(code)); } finally { globalThis.CompressionStream = C; } });
await check('restoring keeps the best of both', async () => {
  const a = new Memory({ [key('ldg')]: { final15: { grade: 'A', score: 95, sink: 100, n: 2 } }, [key('pfdman')]: { level: 'C' }, [key('e6b')]: { done: { 'know-faces': true } } }), b = new Memory({ [key('ldg')]: { final15: { grade: 'C', score: 60, sink: 400, n: 9 } }, [key('pfdman')]: { level: 'B' }, [key('e6b')]: { done: { 'know-ticks': true } } });
  sync(a, '2026-01-01'); sync(b, DAY); restore(await readCode(await exportCode(a)), b);
  assert.deepEqual(b.get(key('ldg')).final15, { grade: 'A', score: 95, sink: 100, n: 9 }); assert.equal(b.get(key('pfdman')).level, 'B'); assert.deepEqual(Object.keys(b.get(key('e6b')).done).sort(), ['know-faces', 'know-ticks']); assert.equal(sync(b, DAY).total, 190); assert.equal(b.get(KEY).badges.silk, '2026-01-01');
});
await check('a bad or made-up code changes nothing and brings no foreign text', async () => {
  const code = await exportCode(full()), raw = (o) => `QUBITS1.r.${Buffer.from(JSON.stringify(o)).toString('base64url')}`;
  for (const bad of ['', 'hello', code.slice(0, -20), `${code}.x`, code.replace('QUBITS1', 'QUBITS9'), 'QUBITS1.z.AAAA', raw([]), raw({ pilot: 1 }), 'x'.repeat(3e5)]) assert.equal(await readCode(bad), null, bad.slice(0, 30));
  const evil = '<img src=x onerror=alert(1)>', c = await readCode(raw({ pilot: { best: { [evil]: 5, __proto__: 1 }, badges: { silk: evil }, stamps: { KSFO: evil } }, progress: { mcdu: { fuel: { done: evil, grade: evil, solo: evil, x: evil }, [evil]: { done: 1 } }, ldg: { final15: { grade: evil, score: 1, n: 1 } }, g1000: { 'l1.adc': evil }, practice: { best: evil } } }));
  assert.ok(!JSON.stringify(c).includes('<')); assert.deepEqual(c.progress.mcdu.fuel, { done: 0 });
});

console.log('texts');
await check('both languages', () => { const shape = (o) => (typeof o === 'object' ? Array.isArray(o) ? o.map(shape) : Object.fromEntries(Object.keys(o).sort().map((k) => [k, shape(o[k])])) : typeof o); assert.deepEqual(shape(UI.es), shape(UI.en)); assert.deepEqual(Object.keys(LAB).sort(), [...LABS].sort()); for (const b of BADGES) for (const l of ['es', 'en']) assert.ok(b[l].length === 2 && b[l].every((s) => s.trim()), b.id); assert.ok(seo.logbook.es.description.length < 200 && seo.logbook.en.description.length < 200); assert.ok(itemOf('c172.grade.turn')); });

console.log(`\n${passed} passed${failures.length ? `, ${failures.length} FAILED: ${failures.join(', ')}` : ''}`);
process.exit(failures.length ? 1 : 0);
