// Checks for the shared airliner model: the A320 flies exactly as recorded, and the model accepts other aircraft and runways.
// Run from landing-page-svelte/:  node scripts/check-jet.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AC, FLAPS } from '../src/labs/ldg/lib/aircraft-a320.js';
import { pitchLaw, rollLaw, yawLaw } from '../src/labs/ldg/lib/laws.js';
import { createInitialState } from '../src/labs/ldg/lib/schema.js';
import * as SIM from '../src/labs/ldg/lib/sim.js';
import { SQ07 } from '../src/labs/shared/world/runway.js';
import { flyTrace, SCENARIO_IDS } from './lib/ldg-trace.mjs';

let passed = 0, failed = 0;
async function check(name, fn) {
  try { const note = await fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const near = (a, b, tol, m = '') => assert.ok(Math.abs(a - b) <= tol, `${m} ${a}, expected ${b} ± ${tol}`);
const core = () => import('../src/labs/shared/flight/jet.js');
const laws = { pitch: pitchLaw, roll: rollLaw, yaw: yawLaw }, outcomes = () => null;
const RW2 = { id: '28R', hdg: 283.6, lengthM: 3618, widthM: 60, aimM: 400, elevFt: 11, gpDeg: 3, displacedM: 90 };
const make = async (/** @type {any} */ o = {}) => (await core()).createJet({ aircraft: AC, runway: SQ07.runway, laws, outcomes, ...o });

console.log('A320');
const trace = JSON.parse(readFileSync(new URL('./fixtures/ldg-trace.json', import.meta.url), 'utf8'));
for (const id of SCENARIO_IDS) await check(`${id}: exactly the recorded flight`, () => {
  const now = JSON.parse(JSON.stringify(flyTrace(id))), was = trace[id];
  assert.equal(now.length, was.length);
  for (let i = 0; i < was.length; i++) assert.deepEqual(now[i], was[i], `row ${i}`);
  return `${was.length} rows, ${was.at(-1).at(-1)}`;
});

console.log('Other aircraft and runways');
await check('nine flap positions: first, middle and last entries of the tables', async () => {
  const flaps = ['UP', '1', '2', '5', '10', '15', '25', '30', '40'], of = (v) => Object.fromEntries(flaps.map((k, i) => [k, v[i]]));
  const vls = [200, 180, 170, 160, 155, 150, 145, 140, 135], vfe = [340, 250, 249, 248, 210, 200, 190, 175, 166];
  const jet = await make({ aircraft: { ...AC, flaps, vls: of(vls), vfe: of(vfe), alpha0: of(vls.map((v) => -v / 20)), cdFlap: of(vls.map((_, i) => i / 100)) } });
  const s = createInitialState();
  for (const i of [0, 4, 8]) { s.flaps = i; jet.refresh(s); near(s.speeds.vls, vls[i], 1e-9, 'vls'); near(s.speeds.vmax, vfe[i], 1e-9, 'vmax'); }
  s.flaps = 6.5; jet.refresh(s); near(s.speeds.vls, 142.5, 1e-9, 'between two');
  jet.setFlaps(s, 20); assert.equal(s.flapSel, 8); jet.setFlaps(s, -3); assert.equal(s.flapSel, 0);
  assert.equal(FLAPS.length, 5);
});
await check('thrust falls with altitude only when the aircraft asks for it', async () => {
  const flat = await make(), falls = await make({ aircraft: { ...AC, thrustSigmaExp: 0.7 } }), s = createInitialState();
  s.thr = 1; s.tas = 0; s.h = 0; near(flat.phys.thrustN(s), falls.phys.thrustN(s), 1e-6);
  s.h = 3048; assert.equal(flat.phys.thrustN(s), AC.thrustMaxN); near(falls.phys.thrustN(s) / AC.thrustMaxN, 0.738 ** 0.7, 0.005);
});
await check('placeOnRunway: lined up, at rest, and stays put with the brakes held', async () => {
  const jet = await make(), s = createInitialState();
  jet.placeOnRunway(s); near(s.along, 30, 1e-6, 'along'); near(s.cross, 0, 1e-6, 'cross'); assert.equal(s.hdg, 70); assert.equal(s.gs, 0); assert.ok(s.onGround && s.wow.n);
  const { x, y, h, pitch } = s;
  let far = 0;
  for (let i = 0; i < 1200; i++) { jet.setBrakes(s, 1, 1); jet.step(s, 1 / 120); far = Math.max(far, Math.hypot(s.x - x, s.y - y, s.h - h)); }
  assert.ok(far < 0.05, `moved ${far}`); near(s.pitch, pitch, 0.2, 'pitch'); assert.equal(s.outcome, null); assert.equal(s.touchdown, null);
  return `${(far * 1000).toFixed(1)} mm, pitch ${s.pitch.toFixed(2)}°`;
});
await check('the roll starts at the physical end of a runway with a displaced threshold', async () => {
  const jet = await make({ runway: RW2 }), s = createInitialState(); jet.placeOnRunway(s); near(s.along, -60, 1e-6); near(s.alt, 11, 0.5);
  jet.placeOnRunway(s, 500); near(s.along, 500, 1e-6);
});
await check('two aircraft on two runways do not affect each other', async () => {
  const run = async (both) => {
    const a = await make(), b = await make({ runway: RW2 }), s = createInitialState(), z = createInitialState();
    a.placeOnRunway(s); b.placeOnRunway(z); a.setLever(s, 1); b.setLever(z, 0.6);
    for (let i = 0; i < 2400; i++) { a.step(s, 1 / 120); if (both) { b.step(z, 1 / 120); a.refresh(z); } }
    return [s.x, s.y, s.h, s.ias, s.along, s.cross];
  };
  const alone = await run(false); assert.deepEqual(await run(true), alone); assert.ok(alone[3] > 60);
});
await check('the runway in use can be changed, and the A320 lab follows it', () => {
  const s = createInitialState(), same = SIM.RUNWAY, was = { ...SQ07.runway };
  try {
    SIM.setRunway(RW2); assert.equal(SIM.RUNWAY, same); assert.deepEqual(SIM.RUNWAY, RW2);
    SIM.placeOnPath(s, -1852); SIM.trimFor(s, { ias: 139 }); near(s.along, -1852, 1e-6); near(s.hdg, 283.6, 1e-9); near(s.locDev, 0, 1e-6);
    s.hdg = 285; s.radioAlt = 10; s.onGround = false; near(SIM.rudderAssist(s), -0.21, 1e-9, 'the assist lines up with this runway');
    SIM.setRunway(SIM.RUNWAY); assert.deepEqual(SIM.RUNWAY, RW2);
  } finally { SIM.setRunway(SQ07.runway); }
  assert.deepEqual(SIM.RUNWAY, was); assert.deepEqual(SQ07.runway, was);
});

console.log(`\n${passed} ok, ${failed} failed`);
process.exit(failed ? 1 : 0);
