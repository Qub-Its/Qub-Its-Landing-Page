// Checks of the published departures: the FAA legs against the charts, the drawn route, and the 737 flying each one.
// Run: node scripts/check-departures.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { CYCLE } from '../src/labs/shared/world/airports.data.js';
import { offset } from '../src/labs/shared/world/airports.js';
import { DEPARTURE_CYCLE, departureOf, DEPARTURES } from '../src/labs/shared/world/departures.js';
import { createTerrain, SIZE } from '../src/labs/shared/world/terrain.js';
import { magnetic, SQ07 } from '../src/labs/shared/world/runway.js';
import { createRoute, turnBy } from '../src/labs/shared/flight/route.js';
import { createDepartureRun } from '../src/labs/shared/flight/departure-run.js';
import { mapView, placeLabel } from '../src/labs/shared/departures/map.js';
import { instruction, TEXT } from '../src/labs/shared/departures/i18n.js';
import { createInitialState } from '../src/labs/tko/lib/schema.js';
import * as S from '../src/labs/tko/lib/sim.js';
import { applyScenario } from '../src/labs/tko/lib/scenarios.js';
import { fly } from '../src/labs/tko/lib/pilot.js';

let ok = 0, failed = 0;
function check(name, fn) { try { const note = fn(); ok++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); } }
const near = (v, want, tol, what = '') => assert.ok(Math.abs(v - want) <= tol, `${what} ${v} is not ${want} ± ${tol}`);
const NM = 1852, get = (id) => /** @type {any} */ (departureOf(id));

function ground(dep) {
  const b = readFileSync(new URL(`../src/labs/shared/world/terrain/${dep.icao.toLowerCase()}.png`, import.meta.url)), idat = [];
  for (let at = 8; at < b.length;) { const len = b.readUInt32BE(at); if (b.toString('latin1', at + 4, at + 8) === 'IDAT') idat.push(b.subarray(at + 8, at + 8 + len)); at += len + 12; }
  const raw = inflateSync(Buffer.concat(idat)), row = SIZE * 3, px = new Uint8Array(row * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < row; x++) px[y * row + x] = raw[y * (row + 1) + 1 + x] + (y ? px[(y - 1) * row + x] : 0);
  const t = createTerrain(px, 3), [ox, oy] = offset(dep.airport.site.ref, dep.runway);
  return (x, y) => t.height(x + ox, y + oy);
}

console.log('Published data');
check('airports and departures come from the same cycle', () => assert.equal(DEPARTURE_CYCLE, CYCLE));
check('runways, names, fixes and limits as on the charts of cycle 2613', () => {
  const seen = DEPARTURES.map((d) => [d.icao, d.id, d.name, d.runway.id, d.topFt, ...d.legs.map((l) => [l.fix ?? l.untilFt, l.turn ?? '', l.minFt ?? '', l.maxFt ?? '', l.maxKt ?? '', l.flyOver ? 'over' : ''].join('/'))]);
  assert.deepEqual(seen, [
    ['KSFO', 'TRUKN2', 'TRUKN TWO', '28R', 19000, '520//520//210/', 'TRUKN/R////'],
    ['KJFK', 'SKORR6', 'SKORR SIX', '31L', 5000, '520//520///', 'SKORR/L/2500//210/', 'CESID//2500//250/', 'YNKEE/////'],
    ['KSAN', 'ZZOOO4', 'ZZOOO FOUR', '27', 23000, '415/////', 'JETTI/////over', 'ZZOOO/L/6000/23000/230/', 'CENZA/////'],
  ]);
});
check('courses and distances printed on the charts match the coordinates', () => {
  // Magnetic course and whole nautical miles between two fixes. The charts use a rounded or older variation, hence 3°.
  for (const [icao, a, b, crs, nm] of [['KJFK', 'SKORR', 'CESID', 169, 4], ['KJFK', 'CESID', 'YNKEE', 187, 3], ['KSAN', 'ZZOOO', 'CENZA', 99, 8]]) {
    const d = get(icao), p = d.legs.find((l) => l.fix === a), q = d.legs.find((l) => l.fix === b), dx = q.x - p.x, dy = q.y - p.y;
    near(turnBy(magnetic((Math.atan2(dx, dy) * 180) / Math.PI, d.runway), crs), 0, 3, `${a}-${b}`); near(Math.hypot(dx, dy) / NM, nm, 0.6, `${a}-${b}`);
  }
});
check('the heading of the first leg is that of the runway', () => { for (const d of DEPARTURES) if (d.legs[0].magnetic) near(turnBy(magnetic(d.runway.hdg, d.runway), d.legs[0].magnetic), 0, 1.5, d.icao); });
check('texts in both languages, without long dashes', () => {
  assert.deepEqual(Object.keys(TEXT.es), Object.keys(TEXT.en)); assert.deepEqual(Object.keys(TEXT.es.faults), Object.keys(TEXT.en.faults));
  for (const d of DEPARTURES) for (const l of /** @type {const} */ (['es', 'en'])) { assert.ok(d.text[l]); assert.ok(!/—|--/.test(d.text[l] + JSON.stringify(TEXT[l]))); }
});

console.log('Route');
for (const d of DEPARTURES) check(`${d.icao}: continuous, no sharp corner, over or beside every fix`, () => {
  const { line } = createRoute(d); let turned = 0;
  for (let i = 1; i < line.length; i++) { assert.ok(line[i].d >= line[i - 1].d && line[i].d - line[i - 1].d < 61); near(Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y), line[i].d - line[i - 1].d, 1); }
  for (let i = 2; i < line.length; i++) if (line[i - 1].d - line[i - 2].d > 5 && line[i].d - line[i - 1].d > 5) {
    const c = (k) => (Math.atan2(line[k].x - line[k - 1].x, line[k].y - line[k - 1].y) * 180) / Math.PI, by = turnBy(c(i), c(i - 1)); turned += by; assert.ok(Math.abs(by) < 3, `${by.toFixed(1)}° at ${line[i].d.toFixed(0)}`);
  }
  for (const l of d.legs) if (l.fix) { const m = Math.min(...line.map((p) => Math.hypot(p.x - l.x, p.y - l.y))); assert.ok(m < (l.flyOver ? 60 : 900), `${l.fix} at ${m.toFixed(0)} m`); }
  assert.ok(d.icao === 'KSFO' ? turned > 90 : d.icao === 'KJFK' ? turned < -90 : turned < -150, `${turned}`); return `${(line[line.length - 1].d / NM).toFixed(1)} NM, turns ${turned.toFixed(0)}°`;
});
check('the map shows the whole route, north up and to scale', () => {
  for (const d of DEPARTURES) {
    const { line } = createRoute(d), v = mapView(d, line);
    for (const p of [...line, ...d.legs.filter((l) => l.fix)]) { const [x, y] = v.at(p); assert.ok(x > 0 && x < v.width && y > 0 && y < v.height, `${d.icao} ${x} ${y}`); }
    const [x0, y0] = v.at({ x: 0, y: 0 }), [x1, y1] = v.at({ x: 1000, y: 1000 }); assert.ok(x1 > x0 && y1 < y0); near(x1 - x0, y0 - y1, 1e-9);
    for (const l of d.legs) if (l.fix) { const at = v.at(l), o = placeLabel(at, 54, 16, line.map(v.at), v); assert.ok(at[0] + o.x > 0 && at[0] + o.x < v.width); }
  }
});

console.log('Flights');
/** @param {any} d @param {(s: any, g: any) => void} [act] */
function flight(d, wind = 'calm', act = (s, g) => fly(s, { track: s.liftoff ? g.targetTrack : undefined, alt: g.targetFt, ias: g.targetKt }, S.DT), height = ground(d)) {
  const s = createInitialState(), run = createDepartureRun(d, { height }), said = new Set(); let clear = Infinity;
  applyScenario(s, wind, { runway: d.runway, endFt: null });
  while (!s.outcome && !run.guide.done && !run.guide.lost && !run.hit && s.t < 900) {
    act(s, run.guide); S.step(s, S.DT); run.update(s, S.DT); said.add(instruction(run, s, 'es'));
    if (run.guide.leg > 0) clear = Math.min(clear, s.h - height(s.x, s.y));
  }
  return { s, run, r: run.result(), said, clear };
}
try {
  for (const d of DEPARTURES) for (const wind of ['calm', 'xwind10']) check(`${d.icao}, ${wind}: the reference pilot flies it within its limits`, () => {
    const { s, r, run, said, clear } = flight(d, wind);
    assert.equal(s.outcome, null); assert.equal(run.hit, false); assert.equal(r.grade, 'A', r.faults.join()); assert.ok(r.worstNm < 0.4, `${r.worstNm}`); assert.equal(r.insidePct, 100);
    assert.deepEqual(r.crossings.map((c) => c.fix), d.legs.filter((l) => l.fix).map((l) => l.fix)); assert.ok(r.crossings.every((c) => c.ok));
    assert.ok(r.turnFt >= d.legs[0].untilFt - 5, `turn at ${r.turnFt}`); assert.ok(clear > 100, `ground at ${clear.toFixed(0)} m`); assert.ok(r.bank < 32); for (const t of said) assert.ok(t && !/undefined|NaN|null/.test(t), t);
    return `${(r.time / 60).toFixed(1)} min, ${r.worstNm.toFixed(2)} NM off, ${r.crossings.map((c) => `${c.fix} ${c.alt.toFixed(0)} ft ${c.ias.toFixed(0)} kt`).join(', ')}`;
  });
  check('straight on, never turning: the route is lost and it ends with a D', () => { const { r, s } = flight(get('KJFK'), 'calm', (s) => fly(s, { alt: 5000, ias: 200 }, S.DT)); assert.equal(r.lost, true); assert.equal(r.grade, 'D'); assert.ok(r.faults.includes('route')); assert.ok(s.t < 500); });
  check('turning at 200 ft is an early turn', () => { const { r } = flight(get('KJFK'), 'calm', (s, g) => fly(s, { track: !s.liftoff ? undefined : s.alt < 520 && s.alt > 150 ? 240 : g.targetTrack, alt: g.targetFt, ias: g.targetKt }, S.DT)); assert.ok(r.faults.includes('earlyTurn')); assert.notEqual(r.grade, 'A'); });
  check('through the top altitude and too fast', () => { const { r } = flight(get('KJFK'), 'calm', (s, g) => fly(s, { track: s.liftoff ? g.targetTrack : undefined, alt: 9000, ias: 235 }, S.DT)); assert.ok(r.faults.includes('top') && r.faults.includes('fast'), r.faults.join()); });
  check('too low at ZZOOO', () => { const { r } = flight(get('KSAN'), 'calm', (s, g) => fly(s, { track: s.liftoff ? g.targetTrack : undefined, alt: 3000, ias: g.targetKt }, S.DT)); assert.deepEqual(r.faults, ['low']); assert.equal(r.grade, 'B'); assert.equal(r.crossings.find((c) => c.fix === 'ZZOOO')?.ok, false); });
  check('San Francisco: straight on and low, San Bruno Mountain or the coast hills end the flight', () => { const { run, r } = flight(get('KSFO'), 'calm', (s) => fly(s, { alt: 400, ias: 200 }, S.DT)); assert.equal(run.hit, true); assert.equal(r.grade, 'D'); });
} finally { S.setRunway(SQ07.runway); }

console.log(`\n${ok} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
