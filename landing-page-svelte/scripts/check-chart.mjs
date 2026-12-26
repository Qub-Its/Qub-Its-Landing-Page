// Checks the machinery of the navigation chart course: places on the board, airspace, camera, games and progress.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';
import { AIRPORT } from '../src/labs/chart/content/places.js';
import { ZONES } from '../src/labs/chart/data/airspace.js';
import { classAt, clip, legOf, meets, withMast, zonesOver } from '../src/labs/chart/lib/airspace.js';
import { between, FAR, FLATTEST, HOME, limit, metresPerPx, NEAR, pan, turn, zoom } from '../src/labs/chart/lib/camera.js';
import { COLS, EAST, EDITION, formatLatLon, inside, milesBetween, NORTH, ROWS, SOUTH, toLatLon, toMetres, WEST } from '../src/labs/chart/lib/geo.js';
import { ahead, arrowsOf, bearing, beside, deg3, drift, magnetic, navlog, planeOf, turnTo } from '../src/labs/chart/lib/plotter.js';
import { createTerrain, SIZE } from '../src/labs/shared/world/terrain.js';
import { FLIGHTS, SIGHT_NM, SIGHTS } from '../src/labs/chart/content/flights.js';
import { advance, around, divert, gradeOf, LIMITS, offRoute, pending, review, takeOff, warning } from '../src/labs/chart/lib/flight.js';
import { loadProgress, saveFlight, saveLesson } from '../src/labs/chart/lib/progress.js';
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
  let p = saveLesson(loadProgress(storage), 'scale', false, storage); assert.deepEqual(p, { done: { scale: true }, own: {}, flights: {} });
  p = saveLesson(p, 'scale', true, storage); p = saveLesson(p, 'scale', false, storage); assert.deepEqual(loadProgress(storage), { done: { scale: true }, own: { scale: true }, flights: {} });
  for (const bad of ['{', 'null', '[]', '{"done":7,"own":{"a":1}}']) assert.deepEqual(loadProgress(/** @type {any} */ ({ getItem: () => bad })), { done: {}, own: {}, flights: {} });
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

/** Relief of the board, read from its picture without a browser: 8 bits RGB, as in check-airports. */
function picture(id) {
  const b = readFileSync(new URL(`../src/labs/shared/world/terrain/${id.toLowerCase()}.png`, import.meta.url)), idat = [];
  for (let at = 8; at < b.length;) { const len = b.readUInt32BE(at); if (b.toString('latin1', at + 4, at + 8) === 'IDAT') idat.push(b.subarray(at + 8, at + 8 + len)); at += len + 12; }
  assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20), b[24], b[25]], [SIZE, SIZE, 8, 2]);
  const raw = inflateSync(Buffer.concat(idat)), row = SIZE * 3, px = new Uint8Array(row * SIZE);
  for (let y = 0; y < SIZE; y++) { assert.equal(raw[y * (row + 1)], 2); for (let x = 0; x < row; x++) px[y * row + x] = raw[y * (row + 1) + 1 + x] + (y ? px[(y - 1) * row + x] : 0); }
  return createTerrain(px, 3, id);
}
const ground = picture('KSAN').height;
/** Flies a flight: `aim` sets the heading at every step. @param {any} f @param {any} s @param {(s: any) => void} aim @param {(e: any, s: any) => void} [answer] */
function flyOut(f, s, aim, answer = (e, q) => { if (e.kind === 'divert') divert(q, e.to.at); if (e.kind === 'pick') q.eta = q.t + e.make(q).min; if (e.kind === 'fix') { q.fixes.push({ at: q.at, real: q.at, nm: 0 }); q.legT = q.t; if (q.fixes.length === 1) q.eta = q.t + 20; } }) {
  for (let i = 0; i < 4000 && !s.end; i++) { aim(s); advance(f, s, 0.05, ground); const e = pending(f, s); if (e) { answer(e, s); s.fired++; } } return s;
}
const steer = (/** @type {any} */ f, /** @type {any} */ w) => (/** @type {any} */ s) => { s.want.alt = f.alt; s.want.hdg = navlog({ from: s.at, to: s.legs[s.leg + 1], tas: f.tas, wdir: w.dir, wspd: w.kt, gph: 1 }).mh; };
check('a flight flown well gets an A, over the real relief and from every start', () => {
  const out = []; for (const f of FLIGHTS) for (const from of f.starts ?? [undefined]) { const s = flyOut(f, takeOff(f, from), steer(f, f.real)); assert.equal(s.end, 'there', f.id); assert.equal(s.fired, f.events.length, `${f.id}: something never happened`); assert.equal(gradeOf(f, s), 'A', `${f.id} ${JSON.stringify(review(f, s))}`); assert.ok(s.t < f.max - 5); out.push(`${f.id} ${s.t.toFixed(0)} min`); }
  return out.join(', ');
});
check('the plan is enough when the forecast is right, and not when it is wrong', () => {
  for (const id of ['first', 'plans', 'gust']) {
    const f = /** @type {any} */ (FLIGHTS.find((x) => x.id === id)); let leg = -1, w = f.forecast; const s = flyOut(f, takeOff(f), (q) => { if (q.leg !== leg) { leg = q.leg; steer(f, w)(q); } });
    if (id === 'gust') assert.ok(s.route > LIMITS.route, 'the wind has to be noticed'); else assert.equal(gradeOf(f, s), 'A', id);
  }
});
check('faults cost what the page says', () => {
  const [first, gust] = FLIGHTS, good = () => flyOut(first, takeOff(first), steer(first, first.real));
  const bad = good(); bad.faults.plan = 2; assert.equal(gradeOf(first, bad), 'B'); bad.route = 2; assert.equal(gradeOf(first, bad), 'C'); bad.tall = 300; assert.equal(gradeOf(first, bad), 'D');
  const high = flyOut(gust, takeOff(gust), (q) => { steer(gust, gust.real)(q); q.want.alt = 4500; }); assert.ok(high.zoned); assert.equal(review(gust, high).find((r) => r.key === 'zone')?.cost, 2);
  const low = flyOut(first, takeOff(first), (q) => { steer(first, first.real)(q); q.want.alt = 1000; }); assert.equal(low.end, 'ground'); assert.equal(gradeOf(first, low), 'D');
  const s = takeOff(gust); s.at = /** @type {any} */ ([28400, 15000]); s.alt = 3000; s.want = { hdg: 90, alt: 3000 }; assert.equal(warning(gust, s, ground), ''); s.want.alt = 1000; s.alt = 1500; assert.equal(warning(gust, s, ground), 'ground');
  const inB = takeOff(gust); inB.at = /** @type {any} */ ([24700, 24600]); inB.alt = 4000; inB.want = { hdg: 341, alt: 4000 }; assert.equal(warning(gust, inB, ground), "in");
  const out = flyOut(first, takeOff(first), (q) => { q.want.hdg = 80; q.want.alt = 6500; }); assert.equal(out.end, 'out');
});
check('questions of the plan: the right answer is among different ones, and the lines of the log fit', () => {
  for (const f of FLIGHTS) for (const q of f.plan) { for (const l of /** @type {const} */ (['es', 'en'])) { assert.equal(new Set(q.pick.map((o) => o[l])).size, q.pick.length, `${f.id}: ${q.ask[l]}`); assert.ok(q.ask[l].length < 330 && q.why[l].length < 330); } }
  const [a, , , d] = FLIGHTS, zones = new Set(); for (let k = 0; k <= 40; k++) { const g = /** @type {any} */ (FLIGHTS[1]), p = g.legs[k < 20 ? 0 : 1], q = g.legs[k < 20 ? 1 : 2], x = (k % 20) / 20, at = /** @type {any} */ ([p[0] + (q[0] - p[0]) * x, p[1] + (q[1] - p[1]) * x]); for (const z of zonesOver(at)) if (z.cls === 'B') zones.add(z.floor); assert.ok(ground(...at) / 0.3048 < 2100); } assert.equal(Math.min(...zones), 3800);
  // The odd and even rule of both straight flights, and Gillespie as the nearest airport when Ramona closes.
  for (const f of [a, d]) { const mc = magnetic(bearing(f.legs[0], f.legs[1])); assert.ok(mc >= 180 && mc < 360); assert.equal(f.alt, 4500); }
  const line = Array.from({ length: 41 }, (_, i) => ahead(AIRPORT.SEE.at, bearing(AIRPORT.SEE.at, AIRPORT.RNM.at), (milesBetween(AIRPORT.SEE.at, AIRPORT.RNM.at) * i) / 40)); for (const alt of [3000, 4500]) assert.ok(line.some((p) => classAt(p, alt) === 'B')); assert.equal(Math.min(...line.flatMap((p) => zonesOver(p).filter((z) => z.cls === 'B').map((z) => z.floor))), 1800);
});
check('when lost there is always enough to see, and the sights turn with the nose', () => {
  const f = FLIGHTS[2]; for (const from of f.starts ?? []) { const s = takeOff(f, from), n = around(s, SIGHTS, SIGHT_NM); assert.ok(n.length >= 3, String(from)); assert.ok(milesBetween(from, f.legs[1]) > 6); }
  const s = { ...takeOff(f, [0, 0]), hdg: 90 }; const [q] = around(s, [{ at: /** @type {[number, number]} */ ([0, 9260]) }], 8); near(q.side, -90, 1e-6); near(q.nm, 5, 1e-6); near(offRoute([1852, 5000], [0, 0], [0, 9000]), 1, 1e-6);
});
check('the best grade of a flight stays', () => {
  const m = new Map(), st = /** @type {any} */ ({ getItem: (/** @type {string} */ k) => m.get(k) ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => m.set(k, v) }); let p = saveFlight(loadProgress(st), 'first', 'B', st); p = saveFlight(p, 'first', 'D', st); assert.equal(p.flights.first, 'B'); p = saveFlight(saveLesson(p, 'scale', true, st), 'first', 'A', st); assert.deepEqual(loadProgress(st), { done: { scale: true }, own: { scale: true }, flights: { first: 'A' } });
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
