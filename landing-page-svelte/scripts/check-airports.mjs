// Checks of the real airports: published numbers against coordinates, terrain pictures, texts, and a landing on each runway.
// Run: node scripts/check-airports.mjs
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { AIP_EFFECTIVE, AIRPORT_DATA, AIRPORTS, airportById, CYCLE, EFFECTIVE, LIGHT_AIRPORTS, offset, realRunway } from '../src/labs/shared/world/airports.js';
import { CR_NOTICE } from '../src/labs/shared/world/cr-notice.js';
import { createTerrain, SIZE } from '../src/labs/shared/world/terrain.js';
import { fromRunway, magnetic, runwayLayout, SQ07 } from '../src/labs/shared/world/runway.js';
import { DT, RUNWAY, setRunway, step } from '../src/labs/ldg/lib/sim.js';
import { createInitialState } from '../src/labs/ldg/lib/schema.js';
import { applyScenario, SCENARIO_LIST } from '../src/labs/ldg/lib/scenarios.js';
import { flyReference } from '../src/labs/ldg/lib/pilot.js';
import { createEvents } from '../src/labs/ldg/lib/events.js';
import { createTape, LDG_FIELDS } from '../src/labs/ldg/lib/tape.js';
import { alongFor, BANDS, scoreLanding } from '../src/labs/ldg/lib/scoring.js';
import { createRecorder } from '../src/labs/shared/replay/recorder.js';

import * as THREE from 'three';
import { buildCity, reliefGeometry } from '../src/labs/shared/three/site.js';
import { runwayFrame } from '../src/labs/shared/world/runway.js';

let ok = 0, failed = 0;
function check(name, fn) { try { fn(); ok++; console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); } }
const near = (v, want, tol, what = '') => assert.ok(Math.abs(v - want) <= tol, `${what} ${v} is not ${want} ± ${tol}`);
const FT = 0.3048, RAD = Math.PI / 180, real = AIRPORTS.filter((a) => a.icao), all = [...real, ...LIGHT_AIRPORTS];
const turn = (a, b) => ((a - b + 540) % 360) - 180;

/** Reads the 8-bit RGB pictures of scripts/build-airport-terrain.mjs (every row uses the "Up" filter). */
function picture(id) {
  const b = readFileSync(new URL(`../src/labs/shared/world/terrain/${id.toLowerCase()}.png`, import.meta.url)), idat = [];
  for (let at = 8; at < b.length;) { const len = b.readUInt32BE(at); if (b.toString('latin1', at + 4, at + 8) === 'IDAT') idat.push(b.subarray(at + 8, at + 8 + len)); at += len + 12; }
  assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20), b[24], b[25]], [SIZE, SIZE, 8, 2]);
  const raw = inflateSync(Buffer.concat(idat)), row = SIZE * 3, px = new Uint8Array(row * SIZE);
  for (let y = 0; y < SIZE; y++) { assert.equal(raw[y * (row + 1)], 2); for (let x = 0; x < row; x++) px[y * row + x] = raw[y * (row + 1) + 1 + x] + (y ? px[(y - 1) * row + x] : 0); }
  return createTerrain(px, 3, id);
}
const terrain = Object.fromEntries(all.map((a) => [a.id, picture(a.id)]));
/** Position from the centre of the picture of a point of the landing runway. */
const ground = (a, along, cross = 0) => { const [x, y] = offset(a.site.ref, a.runway), p = fromRunway(a.runway, along, cross, { x: 0, y: 0 }); return [x + p.x, y + p.y]; };

console.log('Published data');
check('the cycle and its date are known', () => { assert.match(CYCLE, /^\d{4}$/); assert.match(EFFECTIVE, /^\d{4}-\d\d-\d\d$/); });
for (const [icao, a] of Object.entries(AIRPORT_DATA)) for (const id of Object.keys(a.ends)) check(`${icao} ${id}: length and course match the coordinates`, () => {
  const r = realRunway(icao, id), n = ((Number(id.slice(0, 2)) + 17) % 36) + 1, side = { L: 'R', R: 'L' }[id[2]] ?? '', far = a.ends[String(n).padStart(2, '0') + side], [x, y] = offset(a.ends[id], far);
  // Between the two landing thresholds: the whole runway less what is displaced at each end.
  near(Math.hypot(x, y), r.lengthM - far.displacedFt * FT, 30, 'length');
  near(turn(magnetic(r.hdg, r), a.ends[id].magnetic), 0, 1.5, 'magnetic course');
  near(r.aimM * Math.tan(r.gpDeg * RAD) / FT, a.ends[id].tchFt, 0.01, 'height over the threshold');
});
check('the landing runways', () => {
  assert.deepEqual(real.map((a) => [a.id, a.runway.id, a.runway.gpDeg, a.runway.ils?.ident ?? null, a.runway.ils?.freq ?? null]), [['KSFO', '28R', 3, 'IGWQ', '111.70'], ['KJFK', '31L', 3, 'IMOH', '111.35'], ['KSAN', '27', 3.5, null, null], ['MROC', '07', 3, 'IOCO', '109.50']]);
  for (const [i, m] of [3527, 3428, 2314, 3011].entries()) near(real[i].runway.lengthM, m, 2);
  for (const a of real) { near(a.runway.aimM, 330, 15); assert.equal(runwayLayout(a.runway).threshold.stripes, a.id === 'MROC' ? 12 : 16); }
});
check('the other runways of each airport appear once', () => { assert.deepEqual(real.map((a) => a.others.length), [3, 3, 0, 0]); });
check('Costa Rica: notice in both languages with its date, nobody\'s approval claimed, and Pavas only for light aircraft without glide path lights', () => {
  assert.match(AIP_EFFECTIVE, /^\d{4}-\d\d-\d\d$/); assert.deepEqual(all.filter((a) => a.source === 'aip-cr').map((a) => a.id), ['MROC', 'MRPV']); assert.equal(airportById('MRPV'), undefined);
  for (const l of ['es', 'en']) assert.ok(CR_NOTICE[l].text.includes(AIP_EFFECTIVE.slice(0, 4)) && /COCESNA/.test(CR_NOTICE[l].text) && /DGAC/.test(CR_NOTICE[l].text));
  const p = LIGHT_AIRPORTS[0].runway; near(p.lengthM, 1566, 0.1); near(magnetic(p.hdg, p), 96.5, 0.5); assert.equal(runwayLayout(p).papi.length, 0);
});
check('the practice runway comes first and has not changed', () => { assert.equal(AIRPORTS[0].runway, SQ07.runway); assert.equal(airportById('KSFO'), real[0]); assert.equal(airportById('nope'), undefined); });
check('every airport has its texts in both languages', () => { for (const a of [...AIRPORTS, ...LIGHT_AIRPORTS]) for (const l of ['es', 'en']) { assert.ok(a.name[l] && a.text[l]); assert.ok(!/—|--/.test(a.text[l])); } });

console.log('Terrain');
for (const a of all) {
  const t = terrain[a.id];
  check(`${a.id}: light, and dry along every runway`, () => {
    assert.ok(statSync(new URL(`../src/labs/shared/world/terrain/${a.id.toLowerCase()}.png`, import.meta.url)).size < 150e3);
    for (let d = -200; d <= a.runway.lengthM; d += 50) for (const c of [-30, 0, 30]) { const [x, y] = ground(a, d, c); assert.equal(t.water(x, y), false, `${d}`); assert.ok(Math.abs(t.height(x, y)) < 1.5); }
  });
  check(`${a.id}: the glide path clears the ground`, () => { for (let d = 400; d <= 15000; d += 50) for (const c of [-60, 0, 60]) { const [x, y] = ground(a, -d, c), path = (a.runway.aimM + d) * Math.tan(a.runway.gpDeg * RAD); assert.ok(t.height(x, y) < path - 15, `${d} m out: ground ${t.height(x, y).toFixed(0)}, path ${path.toFixed(0)}`); } });
}
for (const a of all) check(`${a.id}: buildings stand clear of the runways and of the glide path, and the shapes are light`, () => {
  const t = terrain[a.id], rw = a.runway, city = buildCity(THREE, a, t).geometry.attributes.position, f = { along: 0, cross: 0 };
  for (let i = 0; i < city.count; i++) {
    const x = city.getX(i), y = -city.getZ(i), h = city.getY(i); assert.ok(Number.isFinite(x + y + h));
    for (const r of [rw, ...a.others]) { const [ox, oy] = offset(rw, r); runwayFrame(r, x - ox, y - oy, f); if (f.along > -(r.displacedM ?? 0) && f.along < r.lengthM) assert.ok(Math.abs(f.cross) > (a.site.hangars ? 90 : 150), `${Math.round(f.cross)} m from ${r.id}`); }
    runwayFrame(rw, x, y, f); if (f.along < 0 && Math.abs(f.cross) < 150) assert.ok(h < (rw.aimM - f.along) * Math.tan(rw.gpDeg * RAD) - 15);
  }
  const relief = reliefGeometry(THREE, t, ...offset(a.site.ref, rw)); for (const v of relief.attributes.position.array) assert.ok(Number.isFinite(v));
  assert.ok(city.count / 3 + relief.index.count / 3 < (t.below ? 48000 : 45000), // with low ground around, the relief is all the land
     `${city.count / 3 + relief.index.count / 3} triangles`);
});
check('San Francisco: bay under the approach, hills to the west', () => { const a = real[0], t = terrain.KSFO; for (const d of [900, 1500, 3000, 5000]) assert.ok(t.water(...ground(a, -d)), `${d}`); assert.ok(t.height(...offset(a.site.ref, { lat: 37.688, lon: -122.435 })) > 250); });
check('New York: the sea to the south', () => { assert.ok(terrain.KJFK.water(0, -9000)); assert.ok(!terrain.KJFK.water(0, 6000)); });
check('San Diego: the bay to the south and the ocean to the west', () => { assert.ok(terrain.KSAN.water(0, -1800)); assert.ok(terrain.KSAN.water(-12000, 0)); });

check('San José: the ground falls to the west and the volcanoes stand where they are', () => {
  const a = airportById('MROC'), t = terrain.MROC, at = (lat, lon) => t.height(...offset(a.site.ref, { lat, lon })) + a.runway.elevFt * FT;
  assert.ok(t.height(...ground(a, -9000)) < -150); near(at(10.1333, -84.1), 2850, 150, 'Barva'); near(at(9.979, -83.852), 3350, 150, 'Irazú'); near(at(9.9333, -84.0795), 1150, 40, 'San José');
  assert.equal(t.water(0, 0), false);
});

console.log('Landings');
const fly = (id) => {
  const s = createInitialState(); applyScenario(s, id);
  const recorder = createRecorder({ fields: LDG_FIELDS }), tape = createTape(recorder), events = createEvents((e) => recorder.mark(e.id, e.t, e.data)), start = { ...s, wind: { ...s.wind } };
  tape.begin(s);
  while (!s.outcome && s.t < 260) { flyReference(s); step(s, DT); tape.feed(s); events.update(s); }
  return { s, start, r: scoreLanding({ recorder, outcome: s.outcome, wind: { ...s.wind }, lengthM: RUNWAY.lengthM, aimM: RUNWAY.aimM, gpDeg: RUNWAY.gpDeg }) };
};
check('the touchdown bands move with the aiming point', () => { assert.deepEqual(alongFor(400), BANDS.along); assert.deepEqual(alongFor(320).A, [220, 520]); });
for (const a of real) for (const { id } of SCENARIO_LIST.filter((x) => x.mvp)) check(`${a.id}, ${id}: the reference pilot lands with a good grade`, () => {
  setRunway(a.runway);
  try {
    const { s, start, r } = fly(id);
    near(start.cross, 0, 0.1); near(turn(start.track, a.runway.hdg), 0, 0.2); near(start.gsDev, 0, 0.1);
    if (id === 'xwind10') near(turn(start.wind.dir, a.runway.hdg), 90, 1e-6);
    assert.equal(s.outcome, 'landed'); assert.match(r.grade ?? '', /[AB]/, `${r.grade} ${r.score} ${r.faults}`); assert.ok(r.stats.remaining > 400);
    console.log(`         ${r.grade} ${r.score}, ${Math.round(r.categories.sink.value)} ft/min at ${Math.round(r.categories.along.value)} m, ${Math.round(r.stats.remaining)} m left ${r.faults}`);
  } finally { setRunway(SQ07.runway); }
});

console.log(`\n${ok} ok, ${failed} failed`);
process.exit(failed ? 1 : 0);
