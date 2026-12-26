// Checks of the C172 at a real airport (Pavas, MRPV): frame, dials, ground, situations, and that the practice runway comes back unchanged.
// Run: node scripts/check-c172-airport.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { LIGHT_AIRPORTS, offset } from '../src/labs/shared/world/airports.js';
import { fromRunway } from '../src/labs/shared/world/runway.js';
import { createTerrain, SIZE } from '../src/labs/shared/world/terrain.js';
import { createDeckPose, deckPose } from '../src/labs/c172/lib/deck-pose.js';
import { sceneFor } from '../src/labs/c172/lib/outside.js';
import { applyScenario, SCENARIO_LIST, scenarioName, setCrosswind } from '../src/labs/c172/lib/scenarios.js';
import { createInitialState } from '../src/labs/c172/lib/schema.js';
import { refresh, setThrottle, setYoke, step } from '../src/labs/c172/lib/sim.js';
import { AIRPORT, asSeen, groundFt, knownAirport, PATTERN, RUNWAY, setAirport, setGround, toTrue } from '../src/labs/c172/lib/world.js';
import { UI } from '../src/labs/c172/i18n.js';

let ok = 0, failed = 0;
function check(name, fn) { try { const r = fn(); ok++; console.log(`  ok   ${name}${r ? ` (${r})` : ''}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); } }
const near = (v, want, tol, what = '') => assert.ok(Math.abs(v - want) <= tol, `${what} ${v} is not ${want} ± ${tol}`);
const real = LIGHT_AIRPORTS[0], DT = 1 / 60;
/** Same reader as check-airports.mjs. */
function picture(id) {
  const b = readFileSync(new URL(`../src/labs/shared/world/terrain/${id.toLowerCase()}.png`, import.meta.url)), idat = [];
  for (let at = 8; at < b.length;) { const len = b.readUInt32BE(at); if (b.toString('latin1', at + 4, at + 8) === 'IDAT') idat.push(b.subarray(at + 8, at + 8 + len)); at += len + 12; }
  const raw = inflateSync(Buffer.concat(idat)), row = SIZE * 3, px = new Uint8Array(row * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < row; x++) px[y * row + x] = raw[y * (row + 1) + 1 + x] + (y ? px[(y - 1) * row + x] : 0);
  return createTerrain(px, 3, id);
}
const home = SCENARIO_LIST.map(({ id }) => structuredClone(applyScenario(createInitialState(), id)));
const terrain = picture('MRPV'), [ox, oy] = offset(real.site.ref, real.runway);
setAirport('MRPV'); setGround('MRPV', (x, y) => terrain.height(x + ox, y + oy));
const at = (id) => applyScenario(createInitialState(), id);

check('the far end of the runway falls where the AIP puts it', () => { const p = fromRunway(real.runway, 1566, 0, { x: 0, y: 0 }), [x, y] = toTrue(1566, 0); near(x, p.x, 0.01); near(y, p.y, 0.01); assert.equal(RUNWAY.hdg, 90); near(RUNWAY.lengthM, 1566, 0.1); });
check('lined up, the dials show the magnetic course of runway 10 and the views its true course', () => { const s = at('runway'); near(s.hdg + s.compass, 96.5, 0.5); near(-deckPose(s, createDeckPose()).card, 96.5, 0.5); near(asSeen(s).hdg, 94.6, 0.5); near(s.alt, 3238, 0.1); near(s.agl, 0, 0.1); near(asSeen(s).level, 0, 0.1); });
check('no glide path lights through the windshield', () => assert.equal(sceneFor(at('final')).lights, null));
check('a crosswind keeps its side', () => { const s = setCrosswind(at('runway'), 8); near(((asSeen(s).wind.dir - asSeen(s).hdg + 540) % 360) - 180, 90, 0.1); });
for (const { id } of SCENARIO_LIST.filter((x) => x.id !== 'runway')) check(`${id}: a minute without touching anything stays clear of the ground`, () => { const s = at(id); let low = Infinity; for (let i = 0; i < 60 / DT; i++) { step(s, DT); low = Math.min(low, s.agl); } assert.equal(s.crashed, null); assert.ok(low > 150, `${low} ft`); return `${Math.round(low)} ft at the lowest`; });
check('the circuit is on the right, at 4,700 ft', () => { const s = at('downwind'); assert.ok(s.y < 0); near(s.alt, 4700, 0.1); assert.equal(PATTERN.side, 'right'); });
check('it takes off within the runway, with a longer run than at sea level', () => {
  const run = (id) => { setAirport(id); const s = at('runway'); setThrottle(s, 1); for (let i = 0; i < 90 / DT && s.onGround; i++) { setYoke(s, s.ias > 55 ? 0.5 : 0, 0); step(s, DT); } assert.ok(!s.onGround && !s.crashed); return s.x - 30; };
  const low = run('SQ01'), high = run('MRPV'); assert.ok(high > low * 1.05 && high < 1100, `${low} ${high}`); return `${Math.round(low)} m and ${Math.round(high)} m`;
});
check('height is measured from the ground below, and a hill ends the flight', () => {
  const s = at('cruise'); let up = null, down = null;
  for (let d = 1000; d < 16000; d += 200) for (let a = 0; a < 360; a += 10) { const x = d * Math.sin(a / 57.3), y = d * Math.cos(a / 57.3), g = groundFt(x, y); if (g > 1500 && !up) up = [x, y, g]; if (g < -400 && !down) down = [x, y, g]; }
  Object.assign(s, { x: down[0], y: down[1], alt: AIRPORT.elevFt - 100 }); refresh(s); assert.ok(s.agl > 250 && asSeen(s).level < 0); step(s, DT); assert.equal(s.crashed, null);
  Object.assign(s, { x: up[0], y: up[1], alt: AIRPORT.elevFt + up[2] - 50 }); refresh(s); step(s, DT); step(s, DT); assert.equal(s.crashed, 'hill');
  for (const l of ['es', 'en']) assert.ok(UI[l].crashed.hill && UI[l].crashedTip.hill && UI[l].notNav);
});
check('the cruise says its altitude', () => { const c = SCENARIO_LIST.find((x) => x.id === 'cruise'); assert.equal(scenarioName(c, 'es', 'MRPV'), 'Crucero a 6500 ft'); assert.equal(scenarioName(c, 'en', 'SQ01'), 'Cruise at 3,000 ft'); });
check('an unknown airport is the practice runway', () => { assert.equal(knownAirport('KSFO'), 'SQ01'); assert.equal(knownAirport(null), 'SQ01'); assert.equal(knownAirport('MRPV'), 'MRPV'); });
check('back at the practice runway everything is as before', () => { setAirport('SQ01'); SCENARIO_LIST.forEach(({ id }, i) => assert.deepEqual(structuredClone(at(id)), home[i])); assert.ok(sceneFor(at('final')).lights); const s = at('final'); assert.equal(asSeen(s), s); });

console.log(`\n${ok} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
