// Checks for the 737 takeoff simulator: roll, rotation, climb, rejected takeoff and the inputs. Run from landing-page-svelte/:
//   node scripts/check-tko.mjs
import assert from 'node:assert/strict';
import { FLAPS, FLAPS_TAKEOFF, TAIL_DEG, V, VFE } from '../src/labs/tko/lib/aircraft-737.js';
import { createInitialState } from '../src/labs/tko/lib/schema.js';
import * as S from '../src/labs/tko/lib/sim.js';
import { applyScenario, SCENARIO_LIST } from '../src/labs/tko/lib/scenarios.js';
import { fly } from '../src/labs/tko/lib/pilot.js';
import { createEvents } from '../src/labs/tko/lib/events.js';
import { applyInput, createApplied } from '../src/labs/tko/lib/apply-input.js';
import { createFrame } from '../src/labs/shared/input/bindings.js';
import { SQ07 } from '../src/labs/shared/world/runway.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const between = (v, a, b, m = '') => assert.ok(v >= a && v <= b, `${m} ${v}, expected ${a} to ${b}`);
const { DT } = S, CLIMB = { alt: 9000, ias: V.v2 + 17 };
const ready = (id = 'calm', o = {}) => { const s = createInitialState(); applyScenario(s, id, o); return s; };
/** Steps until `until` or the end of the run. @param {any} s @param {(s: any) => void} act */
function run(s, act, until = (/** @type {any} */ _s) => false, tMax = 200) { while (!s.outcome && s.t < tMax && !until(s)) { act(s); S.step(s, DT); } return s; }
const pilot = (target = CLIMB) => (s) => fly(s, target, DT);
const roll = (s) => S.setLever(s, 1);

console.log('Reference takeoff');
check('roll to VR', () => {
  const s = run(ready(), pilot(), (x) => x.ias >= V.vr); between(s.along, 750, 1050, 'distance'); between(s.t, 15, 30, 'time'); between(Math.abs(s.cross), 0, 0.5, 'off centre');
  return `${s.along.toFixed(0)} m, ${s.t.toFixed(1)} s`;
});
check('rotation and lift-off', () => {
  const s = run(ready(), pilot(), (x) => x.at35), l = s.liftoff;
  between(l.pitch, 7, 9.5, 'pitch'); between(l.ias, V.vr, V.vr + 20, 'speed'); between(l.along, 1000, 1500, 'distance'); between(l.rate, 2, 2.8, 'rate'); assert.ok(s.at35.ias >= V.v2, `35 ft at ${s.at35.ias}`);
  return `${l.pitch.toFixed(1)}° at ${l.ias.toFixed(0)} kt, ${l.along.toFixed(0)} m, ${l.rate.toFixed(1)}°/s; 35 ft at ${s.at35.ias.toFixed(0)} kt`;
});
check('tail margin', () => { const s = run(ready(), pilot(), (x) => x.radioAlt > 100); between(s.tailMinM, 0.3, 1.2, 'margin'); assert.equal(s.outcome, null); return `${(s.tailMinM * 100).toFixed(0)} cm`; });
check('climb at V2 + 15 to 20', () => {
  const s = run(ready('calm', { endFt: null }), pilot(), (x) => x.radioAlt > 1500); between(s.ias, V.v2 + 12, V.v2 + 22, 'speed'); between(s.pitch, 13, 18, 'pitch'); between(s.vs, 2000, 3800, 'climb'); assert.equal(s.phase, 'climb');
  return `${s.pitch.toFixed(1)}°, ${s.vs.toFixed(0)} ft/min`;
});
check('3,000 ft completes it; endFt: null never ends', () => {
  const s = run(ready(), pilot()); assert.equal(s.outcome, 'complete'); between(s.radioAlt, 3000, 3010);
  assert.equal(run(ready('calm', { endFt: null }), pilot(), (x) => x.radioAlt > 3500).outcome, null);
});

console.log('Rotation');
check('full yoke held from VR strikes the tail', () => { const s = run(ready(), (x) => { roll(x); S.setStick(x, x.ias >= V.vr ? 1 : 0, 0); }, undefined, 60); assert.equal(s.outcome, 'tailStrike'); between(s.pitch, TAIL_DEG - 1, TAIL_DEG + 1.5, 'attitude'); return `${s.pitch.toFixed(1)}° at ${s.ias.toFixed(0)} kt`; });
check('half yoke held from VR does not', () => { const s = run(ready(), (x) => { roll(x); S.setStick(x, x.ias >= V.vr ? 0.5 : 0, 0); }, (x) => x.radioAlt > 20); assert.equal(s.outcome, null); assert.ok(s.liftoff); });
check('full yoke from the start: the nose stays down below 80 kt', () => { let max = 0; run(ready(), (x) => { roll(x); S.setStick(x, 1, 0); max = Math.max(max, x.pitch); }, (x) => x.ias >= 80); assert.ok(max < 1, `${max}`); return `${max.toFixed(2)}°`; });
check('released on the runway, the nose comes down gently and it can rotate again', () => {
  const s = run(ready(), (x) => { roll(x); S.setStick(x, 0.5, 0); }, (x) => x.pitch > 4 && x.onGround); assert.ok(s.rotation);
  let q = 0; run(s, (x) => { S.setLever(x, 0.2); S.setStick(x, 0, 0); q = Math.min(q, x.q); }, (x) => x.wow.n, s.t + 6); assert.ok(s.wow.n, 'nose wheel down'); between(q, -4, -1, 'rate'); S.step(s, DT); assert.equal(s.rotation, null);
});

console.log('In the air');
check('hands off after trimming at V2 + 15: the speed stays for 60 s', () => {
  const s = run(ready('calm', { endFt: null }), pilot({ alt: 9000, ias: V.v2 + 15 }), (x) => x.radioAlt > 1500), from = s.t; let off = 0;
  S.setTrim(s, V.v2 + 15); run(s, (x) => { S.setStick(x, 0, 0); off = Math.max(off, Math.abs(x.ias - V.v2 - 15)); }, (x) => x.t > from + 60); assert.ok(off < 5, `${off} kt`); between(Math.abs(s.bank), 0, 1); return `${off.toFixed(1)} kt`;
});
check('a pull that is let go comes back to the trimmed speed', () => {
  const s = run(ready('calm', { endFt: null }), pilot({ alt: 9000, ias: V.v2 + 15 }), (x) => x.radioAlt > 1500), from = s.t; S.setTrim(s, V.v2 + 15); let low = 999;
  run(s, (x) => { S.setStick(x, x.t < from + 3 ? 0.4 : 0, 0); low = Math.min(low, x.ias); }, (x) => x.t > from + 90, 300); assert.ok(low < V.v2 + 10, `${low}`); between(s.ias, V.v2 + 9, V.v2 + 21, 'speed'); return `${low.toFixed(0)} kt, then ${s.ias.toFixed(0)}`;
});
check('level 30° turn at V2 + 15, clean up at 210 kt, climb to 10,000 ft with less and less rate', () => {
  const s = run(ready('calm', { endFt: null }), pilot({ alt: 2000, ias: V.v2 + 15 }), (x) => x.t > 110); between(s.alt, 1950, 2050, 'level'); between(s.ias, V.v2 + 11, V.v2 + 19, 'speed');
  let bank = 0, lo = 1e9, hi = 0, until = s.t + 50; run(s, (x) => { fly(x, { alt: 2000, ias: V.v2 + 15, hdg: 160 }, DT); bank = Math.max(bank, Math.abs(x.bank)); lo = Math.min(lo, x.alt); hi = Math.max(hi, x.alt); }, (x) => x.t > until, 400);
  between(bank, 28, 31, 'bank'); between(lo, 1900, 2000, 'lowest'); between(hi, 2000, 2100, 'highest'); between(s.hdg, 158, 162, 'heading');
  until = s.t + 60; run(s, pilot({ alt: 2000, ias: 210, hdg: 160 }), (x) => x.t > until, 400); assert.equal(s.flapSel, 0); assert.equal(s.flaps, 0); between(s.ias, 206, 214, 'clean speed'); assert.equal(s.phase, 'clean'); assert.equal(s.warn.flapOverspeed, false);
  const rate = []; for (const ft of [4000, 7000, 9500]) { run(s, pilot({ alt: 12000, ias: 230, track: 160 }), (x) => x.alt > ft, 900); rate.push(s.vs); }
  run(s, pilot({ alt: 12000, ias: 230, track: 160 }), (x) => x.alt > 10000, 900); assert.ok(s.alt > 10000); assert.ok(rate[0] > rate[1] && rate[1] > rate[2] && rate[2] > 500, rate.join()); return `${rate.map((v) => v.toFixed(0)).join(', ')} ft/min`;
});

console.log('Rejected takeoff');
check('thrust closed at V1: brakes and spoilers by themselves, stops before 2,400 m', () => {
  let cut = false, out = 0; const s = run(ready(), (x) => { cut ||= x.ias >= V.v1; S.setLever(x, cut ? 0 : 1); if (cut) S.setReverse(x, true); out = Math.max(out, x.spoilers); }, undefined, 120);
  assert.equal(s.outcome, 'stopped'); assert.equal(s.phase, 'reject'); assert.ok(s.along < 2400, `${s.along}`); assert.equal(out, 1); return `${s.along.toFixed(0)} m`;
});
check('closed below 90 kt: only the pilot brakes', () => {
  let cut = false; const s = run(ready(), (x) => { cut ||= x.ias >= 70; S.setLever(x, cut ? 0 : 1); }, (x) => cut && x.t > 25, 60); assert.equal(s.autobrakeOn, false); assert.equal(s.spoilers, 0); assert.ok(s.gs > 30);
  run(s, (x) => S.setBrakes(x, 1, 1), undefined, 120); assert.equal(s.outcome, 'stopped');
});
check('closed at VR + 5 with the wheels on the runway: a stop or an overrun within 90 s', () => {
  let cut = 0; const s = run(ready(), (x) => { if (!cut && x.ias >= V.vr + 5) cut = x.t; S.setLever(x, cut ? 0 : 1); S.setStick(x, 0, 0); }, undefined, 200); assert.ok(['stopped', 'overrun'].includes(s.outcome), `${s.outcome}`); assert.ok(s.t - cut < 90); return `${s.outcome}, ${s.along.toFixed(0)} m`;
});
check('closed after rotating, still on the wheels: it ends too', () => {
  let cut = false; const s = run(ready(), (x) => { cut ||= x.pitch > 5; S.setLever(x, cut ? 0 : 1); S.setStick(x, !cut && x.ias > V.vr ? 0.5 : 0, 0); }, undefined, 200); assert.ok(['stopped', 'overrun'].includes(s.outcome), `${s.outcome}`); return s.outcome;
});
check('thrust given back during the reject: the takeoff goes on', () => {
  let cut = 0; const s = run(ready(), (x) => { if (!cut && x.ias >= 95) cut = x.t; S.setLever(x, cut && x.t < cut + 2 ? 0 : 1); }, (x) => x.ias > 130, 120); assert.equal(s.outcome, null); assert.equal(s.phase, 'roll'); assert.equal(s.autobrakeOn, false);
});
check('standing on the brakes at the start is not a rejected takeoff', () => { const s = run(ready(), (x) => S.setBrakes(x, 1, 1), undefined, 20); assert.equal(s.outcome, null); assert.equal(s.phase, 'set'); assert.ok(Math.abs(s.along - 30) < 0.05); });

console.log('Odd cases');
check('wheels touch again after lift-off: one lift-off, no landing', () => {
  let n = 0, last = null, again = false; const s = run(ready(), (x) => {
    roll(x); if (x.liftoff !== last) { n++; last = x.liftoff; }
    const t = x.liftoff ? x.t - x.liftoff.t : -1; again ||= t > 0.4 && x.onGround;
    S.setStick(x, t < 0 ? (x.ias > 128 ? 0.5 : 0) : t < 3 && !again ? -0.6 : 0.35, 0); }, (x) => x.radioAlt > 60, 90);
  assert.equal(n, 1); assert.ok(again, 'it did not touch'); assert.notEqual(s.outcome, 'landed'); assert.equal(s.outcome, null);
});
check('gear stays down on the ground; flaps obey and are limited to the nine positions', () => {
  const s = ready(); S.setGear(s, false); assert.equal(s.gearSel, true); S.setFlaps(s, 99); assert.equal(FLAPS[s.flapSel], '40'); S.setFlaps(s, -1); assert.equal(FLAPS[s.flapSel], 'UP'); assert.equal(FLAPS[FLAPS_TAKEOFF], '5');
  s.ias = 260; s.flaps = FLAPS_TAKEOFF; assert.equal(VFE['5'], 250);
});
check('10 kt crosswind without pedals leaves the centre line; the reference pilot holds it', () => {
  const off = ready('xwind10'); off.assist.rudder = false; run(off, roll, (x) => x.ias >= V.vr, 60); assert.ok(Math.abs(off.cross) > 5, `${off.cross}`);
  const s = ready('xwind10'); s.assist.rudder = false; let max = 0; run(s, (x) => { pilot()(x); if (x.onGround) max = Math.max(max, Math.abs(x.cross)); }, (x) => x.at35); assert.ok(max < 5, `${max}`); assert.equal(s.outcome, null); return `${off.cross.toFixed(0)} m / ${max.toFixed(1)} m`;
});
check('every situation starts lined up and keeps the aids and the pause', () => {
  for (const { id, name } of SCENARIO_LIST) { const s = createInitialState(); s.assist.rudder = false; s.paused = true; applyScenario(s, id); assert.equal(s.assist.rudder, false); assert.equal(s.paused, true); assert.ok(name.es && name.en); assert.ok(s.wow.n && s.wow.l && s.gs === 0 && Math.abs(s.cross) < 1e-6); }
  assert.throws(() => applyScenario(createInitialState(), 'x'));
});
check('another runway: starts at its physical end, heading and height', () => {
  const rw = { ...SQ07.runway, hdg: 283.6, elevFt: 11, displacedM: 90 };
  try { const s = ready('calm', { runway: rw }); assert.ok(Math.abs(s.along + 60) < 1e-6); assert.equal(s.hdg, 283.6); run(s, pilot(), (x) => x.at35); assert.equal(s.outcome, null); assert.ok(Math.abs(s.cross) < 1); } finally { S.setRunway(SQ07.runway); }
});
check('garbage from a device never reaches the aircraft', () => { const s = ready(); S.setStick(s, NaN, Infinity); S.setLever(s, NaN); S.setTrim(s, NaN); assert.deepEqual([s.stick.pitch, s.stick.roll, s.lever, s.trim], [0, 0, 0, V.v2 + 15]); for (let i = 0; i < 50; i++) S.step(s, DT); assert.ok(Number.isFinite(s.x)); });

console.log('Calls and inputs');
check('80 knots, V1, rotate, positive rate: once each and in order', () => {
  const ids = [], e = createEvents((x) => ids.push(x.id)), s = ready(); run(s, (x) => { pilot()(x); e.update(x); }); e.update(s);
  assert.deepEqual(ids, ['kt80', 'v1', 'rotate', 'liftoff', 'ft35', 'positiveRate', 'gearLever', 'gearUp', 'end:complete']);
});
check('no calls during a reject, except the reject', () => {
  const ids = [], e = createEvents((x) => ids.push(x.id)), s = ready(); let cut = false; run(s, (x) => { cut ||= x.ias > 100; S.setLever(x, cut ? 0 : 1); e.update(x); }); e.update(s); assert.deepEqual(ids, ['kt80', 'reject', 'end:stopped']);
});
/** Flies with the arrow key as a person does: held between two speeds or attitudes. */
const byKeys = (hold) => {
  const s = ready(), f = createFrame(), a = createApplied(); let v = 0; f.device = 'keyboard';
  return run(s, (x) => { if (x.t === 0) f.pressed.push('toga'); v = hold(x) ? Math.min(1, v + 2.4 * DT) : Math.max(0, v - 8 * DT); f.axes.pitch = v; applyInput(x, f, a, DT); f.pressed.length = 0; }, (x) => x.radioAlt > 200, 80);
};
check('keyboard: the arrow held from VR to 12° takes off with the tail clear', () => { const s = byKeys((x) => x.ias >= V.vr && x.pitch < 12); assert.equal(s.outcome, null); assert.ok(s.liftoff && s.tailMinM > 0.15, `${s.tailMinM}`); return `lift-off ${s.liftoff.pitch.toFixed(1)}°, ${s.liftoff.rate.toFixed(1)}°/s, tail ${(s.tailMinM * 100).toFixed(0)} cm`; });
check('keyboard: pulling 25 kt early and holding strikes the tail', () => { assert.equal(byKeys((x) => x.ias >= V.vr - 25).outcome, 'tailStrike'); });
check('trim keys change the speed held; the brake builds up', () => {
  const s = ready(), f = createFrame(), a = createApplied(); f.hold.trimDown = true; for (let i = 0; i < 60; i++) applyInput(s, f, a, 1 / 60); assert.ok(s.trim > V.v2 + 17, `${s.trim}`); f.hold.trimDown = false; f.hold.brake = true; applyInput(s, f, a, 0.1); between(s.brake.l, 0.1, 0.4); for (let i = 0; i < 60; i++) applyInput(s, f, a, 1 / 60); assert.equal(s.brake.r, 1);
});

console.log(`\n${passed} ok, ${failed} failed`);
process.exit(failed ? 1 : 0);
