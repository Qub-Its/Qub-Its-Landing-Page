// Checks for the landing simulator's replay and debrief: recorder, shared run engine, scoring, tips and cameras.
// Run from landing-page-svelte/:  node scripts/check-ldg-replay.mjs
import assert from 'node:assert/strict';
import { createRecorder, fromJSON } from '../src/labs/shared/replay/recorder.js';
import { createBestStore, createRun, deviation, inTol, scoreRun } from '../src/labs/shared/maneuvers/run.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const near = (a, b, eps, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} ≉ ${b}`);
const within = (v, a, b, msg = '') => assert.ok(v >= a && v <= b, `${msg}: ${v} outside ${a}…${b}`);

console.log('Recorder');
const small = (rows, o = {}) => { const r = createRecorder({ fields: ['t', 'x', 'hdg'], ...o }); for (const row of rows) r.push(row); return r; };
check('push and sample: exact on a row, midpoint between rows, clamped at the ends', () => {
  const r = small([[0, 1.25, 10], [1, 2.25, 20]]);
  assert.deepEqual(r.sample(1, {}), { t: 1, x: 2.25, hdg: 20 }); assert.deepEqual(r.sample(0.5, {}), { t: 0.5, x: 1.75, hdg: 15 });
  assert.deepEqual(r.sample(-5, {}), { t: 0, x: 1.25, hdg: 10 }); assert.deepEqual(r.sample(99, {}), { t: 1, x: 2.25, hdg: 20 });
});
check('push with a writer gives the same as an array', () => {
  const r = small([]); r.push((out, o) => { out[o] = 3; out[o + 1] = 4; out[o + 2] = 5; }); assert.deepEqual(r.sample(3, {}), { t: 3, x: 4, hdg: 5 });
});
check('heading 359 → 1 goes through 0', () => { const h = small([[0, 0, 359], [1, 0, 1]]).sample(0.5, {}).hdg; near(Math.min(h, 360 - h), 0, 1e-4); });
check('30 and 60 rows per second in one recording are sampled by time', () => {
  const r = small([]); let t = 0;
  for (; t < 1; t += 1 / 30) r.push([t, t * 7, 0]);
  for (; t < 2; t += 1 / 60) r.push([t, t * 7, 0]);
  for (let q = 0; q < 1.95; q += 0.0137) near(r.sample(q, {}).x, q * 7, 1e-5);
});
check('indexAt agrees with a linear search and is fast', () => {
  const r = small([]); for (let i = 0; i < 20000; i++) r.push([i * 0.01 + (i % 3) * 0.001, i, 0]);
  for (let q = -1; q < 202; q += 0.77) { let i = 0; while (i + 1 < r.n && r.data[(i + 1) * r.stride] <= q) i++; assert.equal(r.indexAt(q), i); }
});
check('it grows without losing rows, and when full it stops without throwing', () => {
  const r = small([], { capacity: 9000 }); let ok = 0;
  for (let i = 0; i < 9500; i++) if (r.push([i, i * 2, 0])) ok++;
  assert.equal(ok, 9000); assert.equal(r.n, 9000); assert.ok(r.full); assert.equal(r.t1, 8999); assert.equal(r.sample(4500, {}).x, 9000);
});
check('toJSON → text → fromJSON is identical; damaged data is rejected', () => {
  const r = small([[0, 1 / 3, 359], [0.5, -2e7, 0.1]]); r.mark('touchdown', 0.25, { vs: 151 });
  const o = JSON.parse(JSON.stringify(r.toJSON({ kind: 'test' }))), b = fromJSON(o);
  assert.equal(o.kind, 'test'); assert.deepEqual([...b.data.subarray(0, 6)], [...r.data.subarray(0, 6)]); assert.deepEqual(b.events, r.events);
  assert.throws(() => fromJSON({ ...o, n: 3 })); assert.throws(() => fromJSON({ v: 2 }));
});
check('clear starts again', () => { const r = small([[5, 1, 1]]); r.mark('a', 5); r.clear(); assert.equal(r.n, 0); assert.equal(r.events.length, 0); r.push([0, 9, 9]); assert.equal(r.t0, 0); });

console.log('Run engine');
const two = (o = {}) => ({ id: 'two', maxTime: 10, phases: [
  { id: 'go', target: () => ({ alt: 100 }), score: [], until: (s) => s.alt >= 100 },
  { id: 'hold', target: () => ({ alt: 100, hdg: 10 }), score: ['alt', 'hdg'], until: (s, c) => c.t >= 2 }], ...o });
const state = (o = {}) => ({ alt: 100, ias: 100, hdg: 10, bank: 0, ...o });
const play = (man, fly, dt = 1 / 120) => { const r = createRun(man, { axes: ['alt', 'hdg'] }), s = state(); for (let i = 0; !r.ended && i < 1e5; i++) { fly?.(s, i * dt, r); r.tick(s, dt); } return r; };
const TOL = { alt: { lo: 5, hi: 20 }, hdg: 5 };
check('deviation: heading the short way, null without a target; tolerance on both sides', () => {
  assert.equal(deviation({ hdg: 358 }, { hdg: 2 }, 'hdg'), -4); assert.equal(deviation({ alt: 5 }, {}, 'alt'), null);
  assert.ok(inTol(-5, 5) && !inTol(5.1, 5)); assert.ok(inTol(20, TOL.alt) && !inTol(21, TOL.alt) && inTol(-5, TOL.alt) && !inTol(-6, TOL.alt));
});
check('phases advance on until; one sample every 0.2 s; a clean run is an A', () => {
  const r = play(two(), (s, t) => { s.alt = Math.min(100, 50 + 50 * t); }), g = scoreRun(r, { tol: TOL });
  assert.ok(r.complete); assert.equal(r.index, 1); near(r.time, 3, 0.02); assert.equal(r.samples.length, 15); assert.equal(g.grade, 'A'); assert.equal(g.pct, 100); assert.deepEqual(g.tips, []); near(r.minAlt, 50, 1e-9);
});
check('maxTime ends it incomplete, grade D', () => { const r = play(two(), (s) => { s.alt = 0; }); assert.ok(r.ended && !r.complete); near(r.time, 10, 0.02); assert.equal(scoreRun(r, { tol: TOL }).grade, 'D'); });
check('an asymmetric tolerance only counts the side that is out', () => {
  const at = (alt) => scoreRun(play(two(), (s, t, r) => { s.alt = r.index ? alt : 100; }), { tol: TOL });
  assert.equal(at(115).pct, 100); const low = at(90); assert.equal(low.pct, 0); assert.equal(low.grade, 'D'); assert.deepEqual(low.tips, [{ axis: 'alt', dir: 'low', phase: 'hold' }]);
});
check('each distinct rule error lowers the grade once; gradeBy replaces the percentage', () => {
  assert.equal(scoreRun(play(two({ rules: () => 'x' })), { tol: TOL }).grade, 'B'); assert.equal(scoreRun(play(two({ gradeBy: () => 2 })), { tol: TOL }).grade, 'C');
});
check('best grades: the better one stays, unknown ids and broken storage are dropped', () => {
  const m = new Map(), store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }, b = createBestStore('k', (id) => id !== 'old');
  let best = b.save({}, 'a', 'B', store); best = b.save(best, 'a', 'C', store); assert.equal(best.a, 'B'); assert.equal(b.save(best, 'a', 'A', store).a, 'A');
  m.set('k', '{"a":"B","old":"A","b":"Z"}'); assert.deepEqual(b.load(store), { a: 'B' }); m.set('k', '{'); assert.deepEqual(b.load(store), {}); assert.deepEqual(b.load(undefined), {});
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
