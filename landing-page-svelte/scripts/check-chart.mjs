// Checks the machinery of the navigation chart course: places on the board, airspace, camera, games and progress.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { AIRPORT } from '../src/labs/chart/content/places.js';
import { ZONES } from '../src/labs/chart/data/airspace.js';
import { classAt, clip, legOf, meets, withMast, zonesOver } from '../src/labs/chart/lib/airspace.js';
import { between, FAR, FLATTEST, HOME, limit, metresPerPx, NEAR, pan, turn, zoom } from '../src/labs/chart/lib/camera.js';
import { COLS, EAST, EDITION, formatLatLon, inside, milesBetween, NORTH, ROWS, SOUTH, toLatLon, toMetres, WEST } from '../src/labs/chart/lib/geo.js';
import { ahead, arrowsOf, bearing, beside, deg3, drift, magnetic, navlog, planeOf, turnTo } from '../src/labs/chart/lib/plotter.js';
import { loadProgress, saveLesson } from '../src/labs/chart/lib/progress.js';
import { describe, isRight, makeRound, RULES } from '../src/labs/chart/lib/rounds.js';

const data = join(import.meta.dirname, '../src/labs/chart/data');
let passed = 0, failed = 0;
const near = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ tol, note = '') => assert.ok(Math.abs(a - b) <= tol, `${note} ${a} ≠ ${b} ± ${tol}`);
function check(/** @type {string} */ name, /** @type {() => string|void} */ fn) { try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${/** @type {Error} */ (e).message}`); } }

check('positions go to metres and back, and are written as on a chart', () => {
  for (const p of [{ lat: 33, lon: -117 }, { lat: 32.62, lon: -116.7 }]) { const q = toLatLon(toMetres(p)); near(q.lat, p.lat, 1e-9); near(q.lon, p.lon, 1e-9); }
  assert.equal(formatLatLon({ lat: 33 + 2 / 60, lon: -116 - 55 / 60 }), '33° 02′ N, 116° 55′ W'); assert.equal(formatLatLon({ lat: 32.9999, lon: -117 }), '33° 00′ N, 117° 00′ W');
  // A minute of latitude is a mile, within the difference between the sphere and the nautical mile.
  near(milesBetween(toMetres({ lat: 32.8, lon: -117 }), toMetres({ lat: 33.3, lon: -117 })), 30, 0.1);
});
check('airports are where the FAA publishes them', () => {
  const known = { MYF: [32.8157, -117.1396], SEE: [32.8262, -116.9724], RNM: [33.0392, -116.9153], SDM: [32.5723, -116.9802] };
  for (const [c, [lat, lon]] of Object.entries(known)) { const d = milesBetween(AIRPORT[c].at, toMetres({ lat, lon })); assert.ok(d < 0.3, `${c}: ${d.toFixed(2)} NM away`); }
});
check('every piece of the picture is there and light', () => {
  const files = readdirSync(data).filter((f) => f.endsWith('.webp')); assert.equal(files.length, COLS * ROWS + 1);
  let sum = 0; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const f = join(data, `${r}${c}.webp`); assert.ok(existsSync(f), f); const n = statSync(f).size; sum += n; assert.ok(n < 170e3, `${r}${c}: ${n}`); }
  assert.ok(statSync(join(data, 'chart.webp')).size < 320e3); assert.ok(EDITION.from < EDITION.to); return `${Math.round(sum / 1000)} kB in ${COLS * ROWS} pieces`;
});
check('the airspace is the one printed on the chart', () => {
  assert.equal(new Set(ZONES.map((z) => z.id)).size, ZONES.length);
  for (const z of ZONES) { assert.ok(z.top > z.floor && z.line.length >= 6 && z.line.length % 2 === 0, z.id); assert.ok(describe(z, 'es') !== describe(z, 'en')); }
  const tops = { SEE: 2400, RNM: 3799, MYF: 2900 }; for (const [c, top] of Object.entries(tops)) { const d = zonesOver(AIRPORT[c].at).find((z) => z.cls === 'D'); near(d?.top ?? 0, top, 1, c); }
  const see = AIRPORT.SEE.at; assert.deepEqual([1000, 3500, 6000, 10500].map((a) => classAt(see, a)), ['D', 'none', 'B', 'none']); assert.equal(classAt(AIRPORT.SAN.at, 500), 'B');
  return `${ZONES.length} volumes`;
});
check('a route says what it meets, and the ground counts first', () => {
  const a = AIRPORT.SEE.at, b = AIRPORT.RNM.at; assert.ok(meets(legOf(a, b, 2000)).includes('D')); assert.ok(!meets(legOf(a, b, 20000)).length); assert.ok(meets(legOf(a, b, 2000, () => 900)).includes('ground'));
});
check('outlines are cut at the edge of the board', () => { for (const z of ZONES) for (const p of clip(z.line, [WEST, SOUTH, EAST, NORTH])) assert.ok(p[0] >= WEST - 1 && p[0] <= EAST + 1 && p[1] >= SOUTH - 1 && p[1] <= NORTH + 1, z.id); });
check('the view stays on the board, and dragging carries the ground with the finger', () => {
  const far = limit({ e: 1e6, n: -1e6, dist: 1, yaw: -30, pitch: 0 }); assert.deepEqual(far, { e: EAST, n: SOUTH, dist: NEAR, yaw: 330, pitch: FLATTEST }); assert.equal(zoom(HOME, 1e-6).dist, FAR);
  const v = { e: 0, n: 0, dist: 40000, yaw: 0, pitch: 90 }, p = pan(v, 100, 0, 700); near(p.e, -100 * metresPerPx(v, 700), 1); near(p.n, 0, 1); near(pan({ ...v, yaw: 90 }, 100, 0, 700).e, 0, 1);
  near(turn({ ...v, yaw: 350 }, 20, 0).yaw, 10, 1e-9); const m = between({ ...v, yaw: 350 }, { ...v, yaw: 10 }, 0.5).yaw; assert.ok(m < 1 || m > 359, `the short way round: ${m}`);
  const end = { e: 5000, n: 6000, dist: 9000, yaw: 20, pitch: 40 }, last = between(v, end, 1); for (const k of /** @type {const} */ (['e', 'n', 'dist', 'yaw', 'pitch'])) near(last[k], end[k], 1e-6, k);
});
check('every game gives its number of questions, each with an answer that is right', () => {
  for (const [kind, rule] of Object.entries(RULES)) {
    assert.ok(rule.pass < rule.n); const seen = new Set();
    for (let seed = 0; seed < 300; seed++) {
      const all = makeRound(/** @type {any} */ (kind), seed); assert.equal(all.length, rule.n, `${kind} ${seed}`);
      for (const q of all) {
        seen.add(q.ask.es + JSON.stringify(q.near ?? q.look ?? q.plane?.at ?? q.log ?? "")); assert.ok(q.ask.es && q.ask.en && q.why.es && q.why.en); assert.ok(!/undefined|NaN|\bde el /.test(`${q.ask.es}${q.ask.en}${q.why.es}${q.why.en}`), q.why.es);
        if (q.options) { assert.equal(new Set(q.options.map((o) => o.es)).size, q.options.length, `${kind} ${seed}: two equal options`); assert.ok(isRight(q, /** @type {number} */ (q.right))); assert.ok(!isRight(q, (/** @type {number} */ (q.right) + 1) % q.options.length)); }
        else { assert.ok(q.near && inside(q.near)); assert.ok(isRight(q, q.near)); assert.ok(!isRight(q, [q.near[0] + 15000, q.near[1]])); }
      }
    }
    assert.ok(seen.size > rule.n * 2, `${kind}: only ${seen.size} different questions`);
  }
});
check('progress: help finishes the lesson without points, points are never lost, bad data is ignored', () => {
  const box = new Map(), storage = /** @type {any} */ ({ getItem: (/** @type {string} */ k) => box.get(k) ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => box.set(k, v) });
  let p = saveLesson(loadProgress(storage), 'scale', false, storage); assert.deepEqual(p, { done: { scale: true }, own: {} });
  p = saveLesson(p, 'scale', true, storage); p = saveLesson(p, 'scale', false, storage); assert.deepEqual(loadProgress(storage), { done: { scale: true }, own: { scale: true } });
  for (const bad of ['{', 'null', '[]', '{"done":7,"own":{"a":1}}']) assert.deepEqual(loadProgress(/** @type {any} */ ({ getItem: () => bad })), { done: {}, own: {} });
});
check('a mast counts until 500 ft over its tip, and only near it', () => { const m = { at: AIRPORT.SEE.at, ft: 2000 }, h = withMast(null, m); near(h(...m.at), 2500 * 0.3048, 1e-6); assert.equal(h(m.at[0] + 1000, m.at[1]), 0); });
check('courses are measured from true north, clockwise, and said in three figures', () => {
  for (const [to, d] of /** @type {const} */ ([[[0, 1], 0], [[1, 0], 90], [[0, -1], 180], [[-1, 0], 270]])) near(bearing([0, 0], [to[0], to[1]]), d, 1e-9);
  const { RNM, SEE } = AIRPORT, tc = bearing(RNM.at, SEE.at); near(tc, 193, 0.5); near(milesBetween(RNM.at, SEE.at), 13.1, 0.1); near(magnetic(tc), 182, 0.5); near(turnTo(350, 10), 20, 1e-9); near(turnTo(10, 350), -20, 1e-9);
  assert.deepEqual([0, 7, 359.7, -10].map(deg3), ['360°', '007°', '360°', '350°']); const p = ahead(RNM.at, tc, 5), b = beside(p, RNM.at, SEE.at); near(b.along, 5, 1e-6); near(b.side, 0, 1e-6); assert.ok(beside([RNM.at[0] - 5000, 20000], RNM.at, SEE.at).side > 0, 'flying south, west is on the right');
});
check('the wind triangle closes: with the heading of the log, the drift ends at the destination', () => {
  const { RNM, SEE } = AIRPORT;
  for (const wdir of [30, 120, 240, 310]) for (const wspd of [10, 25]) { const o = { from: RNM.at, to: SEE.at, tas: 100, wdir, wspd, gph: 8.5 }, p = navlog(o), { end } = drift(RNM.at, p.th, { dir: wdir, kt: wspd, tas: 100, min: p.min }); assert.ok(milesBetween(end, SEE.at) < 0.01, `${wdir}/${wspd}: ${milesBetween(end, SEE.at)}`); near(p.gal, (p.min / 60) * 8.5, 1e-9); }
  const calm = navlog({ from: RNM.at, to: SEE.at, tas: 100, wdir: 0, wspd: 0, gph: 8.5 }); near(calm.gs, 100, 1e-9); near(calm.wca, 0, 1e-9);
});
check('an aeroplane under way is where the clock says, and stops at the end', () => {
  const leg = /** @type {[[number, number], [number, number]]} */ ([[0, 0], [0, 18520]]), show = { trip: { leg, gs: 120 } }; near(planeOf(show, 0, 2.5)?.at[1] ?? 0, 9260, 1e-6); near(planeOf(show, 0, 60)?.at[1] ?? 0, 18520, 1e-6); assert.equal(planeOf({}, 0, 0), null); assert.deepEqual(arrowsOf(show, 0).map((x) => x.kind), ["route", "beam"]);
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
