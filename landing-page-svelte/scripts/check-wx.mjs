// Checks the sums and the readers of the weather course without a browser.
import assert from 'node:assert/strict';
import { cloudBase, densityAltitude, groundRoll, indicated, isaPressure, isaTemp, stability, trueAltitude } from '../src/labs/wx/lib/air.js';
import { ceiling, explain, readMetar, readTaf, storm, tafAt, writeMetar } from '../src/labs/wx/lib/metar.js';
import { fuel } from '../src/labs/wx/lib/fuel.js';
import { warned } from '../src/labs/wx/lib/warned.js';
import { KINDS, question } from '../src/labs/wx/lib/practice.js';
import { loadProgress, saveFlight, saveLesson, saveStreak } from '../src/labs/wx/lib/progress.js';
import { shuffle } from '../src/labs/wx/lib/shuffle.js';
import { reloadOnce } from '../src/labs/shared/reload.js';
import { pressure } from '../src/labs/wx/art/winds.js';

let passed = 0, failed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); } };
const near = (a, b, by, m) => assert.ok(Math.abs(a - b) <= by, `${m ?? ''} ${a} is not ${b}`);

test('standard atmosphere: published values', () => { near(isaTemp(10000), -4.8, 0.1); near(isaPressure(5000), 843.1, 0.5); near(isaPressure(18000), 506, 1); near(isaPressure(0), 1013.25, 0.01); });
test('altimeter: from high to low the aeroplane is lower than shown', () => { assert.equal(trueAltitude(5000, 1013, 1003), 4700); assert.equal(indicated(4700, 1013, 1003), 5000); assert.ok(trueAltitude(5000, 1003, 1013) > 5000); });
test('density altitude grows with heat, and so does the ground roll', () => { near(densityAltitude(3000, 30), 5520, 60); near(densityAltitude(0, 15), 0, 1); assert.equal(Math.round(groundRoll(0)), 960); assert.ok(groundRoll(5500) > groundRoll(3000)); });
test('cloud base and stability', () => { near(cloudBase(25, 17), 3280, 20); assert.equal(cloudBase(15, 15), 0); assert.deepEqual([1, 2.5, 3.5].map(stability), ['stable', 'conditional', 'unstable']); });

const M = 'METAR MROC 251500Z 07014G25KT 4000 -RA BKN012 OVC040 20/18 Q1014';
test('METAR: reads every group', () => { const m = readMetar(M); assert.equal(m.station, 'MROC'); assert.equal(m.hour, 15); assert.equal(m.vis, 4000); assert.equal(ceiling(m), 1200); assert.equal(m.t, 20); assert.equal(m.td, 18); assert.ok(m.weather.includes('-RA')); assert.ok(!storm(m)); });
test('METAR: written again, it says the same', () => { for (const x of [M, 'METAR MRLB 251800Z 00000KT 9999 FEW035 33/20 Q1010', 'METAR MRPV 251200Z 00000KT 0600 FG VV002 15/15 Q1016']) assert.equal(writeMetar(readMetar(x)), x); });
test('METAR: storms, minus temperatures and American units', () => { assert.ok(storm(readMetar('METAR MRLM 252000Z 05012KT 3000 TSRA BKN015CB 25/24 Q1009'))); const m = readMetar('METAR KDEN 251800Z 31015KT 9999 FEW050 M05/M12 A2992'); assert.equal(m.t, -5); assert.equal(m.td, -12); });
test('METAR: every group has an explanation in both languages', () => { for (const g of readMetar(M).groups) for (const l of ['es', 'en']) { const s = explain(g, l); assert.ok(s && !/undefined|NaN/.test(s), `${g.text} ${l}: ${s}`); } });
test('TAF: BECMG stays, TEMPO only counts while it lasts', () => {
  const f = readTaf('TAF MROC 251030Z 2512/2612 07010KT 9999 SCT035 BECMG 2516/2517 07018G28KT TEMPO 2519/2523 4000 TSRA BKN015CB'), hit = (at) => JSON.stringify(tafAt(f, at));
  assert.ok(!hit(13).includes('TSRA')); assert.ok(hit(20).includes('TSRA')); assert.ok(!hit(24).includes('TSRA')); assert.ok(hit(24).includes('28')); assert.ok(!hit(13).includes('28'));
});

test('northern hemisphere: aloft the wind keeps low pressure on its left; near the ground it also leans towards it', () => {
  const W = 800, H = 500, { p, S } = pressure.field(W, H, 2);
  for (const [x, y] of [[400, 250], [320, 150], [500, 380], [590, 250]]) {
    const gx = p(x + 2, y) - p(x - 2, y), gy = p(x, y + 2) - p(x, y - 2), dir = (turn) => pressure.wind(p, S, turn)(x, y), rise = ([u, v]) => u * gx + v * gy;
    const [u, v] = dir(0); assert.ok(v * gx - u * gy < 0, `low is not on the left at ${x},${y}`); // the screen's y goes down: left of (u, v) is (v, -u)
    near(rise([u, v]) / (Math.hypot(u, v) * Math.hypot(gx, gy)), 0, 0.01, 'aloft it follows the isobars'); assert.ok(rise(dir(0.52)) < 0, 'near the ground it goes towards the low');
  }
});

test('fuel: trip, alternate and reserve add up', () => { const a = fuel({ from: 'MROC', to: 'MRLB', alt: null }), b = fuel({ from: 'MROC', to: 'MRLB', alt: 'MRPV' }), c = fuel({ from: 'MROC', to: 'MRLB', alt: 'MRPV', headwind: 20 }); assert.ok(b.total > a.total && c.total > b.total, JSON.stringify([a, b, c])); });
test('SIGMET: the direct route meets the area and the area moves', () => { assert.ok(warned.area && warned.route && warned.crosses); assert.notDeepEqual(warned.area(0), warned.area(3)); });

test('practice: 2,000 questions with one right answer and no two options alike', () => {
  const seen = new Set();
  for (let seed = 0; seed < 2000; seed++) { const q = question(seed); seen.add(JSON.stringify(q.ask.es)); for (const l of ['es', 'en']) { const o = q.options.map((x) => x[l]); assert.equal(new Set(o).size, o.length, `${seed}: ${o}`); assert.ok(o.length >= 3 && o[q.answer] !== undefined); assert.ok(!/undefined|NaN/.test([q.ask[l], q.why[l], ...o].join()), `${seed} ${l}`); } }
  for (const k of KINDS) assert.deepEqual(question(5, k), question(5, k)); return seen.size;
});
test('mixed options: every one once, always the same for a question', () => { for (const n of [3, 4]) { assert.deepEqual([...shuffle(n, 'a1')].sort(), Array.from({ length: n }, (_, i) => i)); assert.deepEqual(shuffle(n, 'a1'), shuffle(n, 'a1')); } });
test('progress: "Show me" does not count, a grade never gets worse, damaged data starts again', () => {
  const store = (v) => { const m = new Map(v ? [['qubits.wx.progress.v1', v]] : []); return { getItem: (k) => m.get(k) ?? null, setItem: (k, x) => m.set(k, x) }; }, s = store();
  let p = saveLesson(loadProgress(s), 'air.layers', false, s); assert.ok(p.done['air.layers'] && !p.own['air.layers']); p = saveLesson(p, 'air.layers', true, s); p = saveLesson(p, 'air.layers', false, s); assert.ok(p.own['air.layers']);
  p = saveFlight(p, 'dawn', 'B', s); p = saveFlight(p, 'dawn', 'D', s); assert.equal(p.best.dawn, 'B'); p = saveFlight(p, 'dawn', 'A', s); p = saveStreak(p, 4, s); p = saveStreak(p, 2, s); assert.deepEqual(loadProgress(s), p); assert.equal(p.streak, 4); assert.equal(p.best.dawn, 'A');
  for (const bad of ['{', '3', 'null', '{"done":5,"best":{"dawn":"Z"}}']) assert.deepEqual(loadProgress(store(bad)), { done: {}, own: {}, best: {}, streak: 0 });
});
test('a piece that does not arrive: opens the page again once, never in a loop', () => {
  const m = new Map(), store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }, went = [], go = (to) => { went.push(to); };
  assert.equal(reloadOnce('/a', { store, now: 1e6, go }), true); assert.equal(reloadOnce('/a', { store, now: 1e6 + 5000, go }), false); assert.equal(reloadOnce('/b', { store, now: 1e6 + 61000, go }), true); assert.deepEqual(went, ['/a', '/b']);
  assert.equal(reloadOnce('/a', { store: { getItem() { throw new Error('blocked'); }, setItem() {} }, now: 9e6, go }), false);
});

console.log(`\n${passed} passed${failed ? `, ${failed} failed` : ''}`); process.exit(failed ? 1 : 0);
