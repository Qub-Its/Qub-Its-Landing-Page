// Checks for the landing simulator: flight model, laws, landing gear, wind, scenarios, events, reference pilot, camera.
// Run from landing-page-svelte/:  node scripts/check-ldg.mjs
import assert from 'node:assert/strict';
import { AC, G, KT, RHO0, SINK_BANDS } from '../src/labs/ldg/lib/aircraft-a320.js';
import { createInitialState } from '../src/labs/ldg/lib/schema.js';
import { DT, RUNWAY, phys, placeOnPath, refresh, setAutobrake, setBrakes, setFlaps, setGear, setLever, setReverse, setRudder, setStick, step, trimFor } from '../src/labs/ldg/lib/sim.js';
import { flyReference } from '../src/labs/ldg/lib/pilot.js';
import { mem } from '../src/labs/ldg/lib/laws.js';
import { applyScenario, SCENARIO_LIST, scenarioEnv } from '../src/labs/ldg/lib/scenarios.js';
import { createEvents, EVENT_IDS } from '../src/labs/ldg/lib/events.js';
import { sigma, tasFromIas } from '../src/labs/shared/flight/atmosphere.js';
import { legForce } from '../src/labs/shared/flight/gear.js';
import { classifySink } from '../src/labs/shared/flight/touchdown.js';
import { fromRunway, glidepathDev, ilsDeviation, papiState, runwayFrame, runwayLayout } from '../src/labs/shared/world/runway.js';
import { eyePose, fovFor, LOOK_DOWN } from '../src/labs/ldg/lib/camera.js';
import { ANGLES, blend, LINEAR, snapshot } from '../src/labs/ldg/lib/interp.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const within = (v, a, b, msg) => assert.ok(v >= a && v <= b, `${msg}: ${v} outside ${a}…${b}`);
const near = (a, b, eps, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} ≉ ${b}`);
const f = (v, n = 1) => v.toFixed(n);
/** Runs until the outcome (or tMax), calling fly(s) before and seen(s) after every step. */
function run(fly, { dt = DT, tMax = 200, s = createInitialState(), seen = (_) => {} } = {}) {
  while (!s.outcome && s.t < tMax) { fly(s); step(s, dt); seen(s); }
  return s;
}
/** On the wheels, on the centre line. */
function onGround(ias, along = 600) {
  const s = createInitialState();
  s.pitch = 0; s.fpa = 0; placeOnPath(s, along); s.h = 2.47; s.lever = 0; s.athr.on = false; s.thr = AC.idleGround;
  const V = ias * KT, th = s.hdg * Math.PI / 180; s.vx = V * Math.sin(th); s.vy = V * Math.cos(th); s.vz = 0;
  refresh(s);
  return s;
}

console.log('Flight model');
check('trimmed on the 3° path, hands off, autothrust on, 30 s', () => {
  let fpa = 0, ias = 0, lo = 99, hi = -99;
  const s = run(() => {}, { tMax: 30, seen: (s) => { fpa = Math.max(fpa, Math.abs(s.fpa + 3)); ias = Math.max(ias, Math.abs(s.ias - 139)); lo = Math.min(lo, s.pitch); hi = Math.max(hi, s.pitch); } });
  assert.equal(s.law, 'normal'); within(fpa, 0, 0.15, 'path error'); within(ias, 0, 2, 'speed error'); within(lo, 2, 3.5, 'pitch'); within(hi, 2, 3.5, 'pitch');
  return `path ±${f(fpa, 3)}°, IAS ±${f(ias, 2)} kt, pitch ${f(lo, 2)}–${f(hi, 2)}°`;
});
check('1-g stall speed implied by clMax(FULL)', () => {
  const v = Math.sqrt((2 * AC.massKg * G) / (RHO0 * AC.wingM2 * phys.clMax(4))) / KT;
  within(v, 107, 111, 'stall'); return `${f(v)} kt`;
});
check('full back stick in normal law at 134 kt: never above alpha-max, low energy shown', () => {
  const s = createInitialState(); s.h += 300; trimFor(s, { ias: 134, fpa: -3 }); s.athr.on = false; setLever(s, 0);
  const aMax = phys.clMax(4) / AC.clAlpha + AC.alpha0.FULL; let a = -9, warned = false;
  run((s) => setStick(s, 1, 0), { s, tMax: 20, seen: (s) => { if (s.law === 'normal') { a = Math.max(a, s.aoa); warned ||= s.warn.lowEnergy; } } });
  assert.ok(a <= aMax, `aoa ${a} > ${aMax}`); assert.ok(warned, 'lowEnergy never set'); return `max ${f(a)}° of ${f(aMax)}°`;
});
check('no flare, idle at 20 ft: 600–900 ft/min, hard or crash', () => {
  const s = run((s) => { if (s.radioAlt < 20 && s.lever > 0) setLever(s, 0); });
  within(s.touchdown.vs, 600, 900, 'sink'); assert.ok(['hard', 'crash'].includes(s.touchdown.kind)); return `${f(s.touchdown.vs, 0)} ft/min, ${s.touchdown.kind}`;
});
let reference;
check('reference pilot, final15, calm', () => {
  let climb = 0;
  const s = reference = run((s) => flyReference(s), { seen: (s) => { if (!s.touchdown) climb = Math.max(climb, s.vs); } }), td = s.touchdown;
  assert.equal(s.outcome, 'landed'); within(td.vs, 100, 330, 'sink'); within(td.pitch, 3, 8, 'pitch'); within(td.along, 350, 950, 'along');
  assert.equal(s.bounces, 0); within(s.along, 0, 2400, 'stop'); assert.equal(climb, 0, 'climbs in the flare');
  return `${f(td.vs, 0)} ft/min, ${f(td.pitch)}°, ${f(td.along, 0)} m, ${f(td.g, 2)} g, stops at ${f(s.along, 0)} m`;
});
check('reference pilot from other speeds and heights (±5 kt, ±8 m)', () => {
  const out = [];
  for (const dv of [-5, 0, 5]) for (const dh of [-8, 0, 8]) {
    const s = createInitialState(); s.h += dh; trimFor(s, { ias: 139 + dv }); s.athr.target = 139; run((s) => flyReference(s), { s });
    assert.equal(s.outcome, 'landed', `dv ${dv}, dh ${dh}: ${s.outcome}`); assert.equal(s.bounces, 0); out.push(s.touchdown.vs);
  }
  within(Math.max(...out), 0, 330, 'sink'); return `${f(Math.min(...out), 0)}–${f(Math.max(...out), 0)} ft/min`;
});
check('lever left at approach thrust: no ground spoilers, longer float or a bounce', () => {
  let spoil = 0;
  const s = run((s) => flyReference(s, { idle: false }), { tMax: 60, seen: (s) => { spoil = Math.max(spoil, s.spoilers); } });
  assert.ok(s.touchdown, 'no touchdown'); assert.equal(spoil, 0);
  assert.ok(s.bounces > 0 || s.touchdown.t > reference.touchdown.t, 'neither float nor bounce');
  return `bounces ${s.bounces}, touchdown ${f(s.touchdown.t - reference.touchdown.t)} s later`;
});
check('early flare (full back stick from 50 ft): balloons, then drops in or strikes the tail', () => {
  let rose = 0, low = 1e9, peak = 0, drop = 0;
  const s = run((s) => { if (s.radioAlt < 50) s._pull = true; setStick(s, s._pull ? 1 : 0, 0); if (s._pull) setLever(s, 0); },
    { seen: (s) => { if (s._pull && !s.touchdown) { low = Math.min(low, s.radioAlt); if (s.radioAlt > low) { rose = Math.max(rose, s.radioAlt - low); peak = Math.max(peak, s.radioAlt); } drop = Math.max(drop, -s.vs); } } });
  assert.ok(rose > 3, `height rose only ${rose} ft`); assert.ok(s.outcome === 'tailStrike' || s.touchdown?.vs > 500, `${s.outcome} at ${s.touchdown?.vs}`);
  return `+${f(rose, 0)} ft, then ${s.touchdown ? f(s.touchdown.vs, 0) + ' ft/min, ' : ''}${s.outcome}`;
});
check('released stick below 30 ft: the nose drops 0.4–0.9°/s', () => {
  let t0, p0, t1, p1;
  run(() => {}, { seen: (s) => { if (s.touchdown) return; if (s.radioAlt < 22 && t0 === undefined) { t0 = s.t; p0 = s.pitch; } if (t0 !== undefined) { t1 = s.t; p1 = s.pitch; } } });
  const r = (p0 - p1) / (t1 - t0); within(r, 0.4, 0.9, 'rate'); return `${f(r, 2)}°/s`;
});
check('go-around: TOGA at 100 ft climbs away', () => {
  let low = 1e9, t0, up;
  const s = run((s) => { if (s.radioAlt < 100) s._ga = true; if (s._ga) { t0 ??= s.t; setLever(s, 1); setStick(s, s.pitch < 12 ? 0.6 : 0, 0); } }, { seen: (s) => { low = Math.min(low, s.radioAlt); if (t0 && !up && s.vs > 0) up = s.t - t0; } });
  assert.equal(s.outcome, 'goAround'); within(low, 60, 100, 'lowest'); within(up, 0, 6, 'climb after'); return `lowest ${f(low, 0)} ft, climbing after ${f(up)} s`;
});
check('configuration: flaps and gear travel, gear stays down on the ground', () => {
  const s = createInitialState(); s.h += 600; trimFor(s, { ias: 160 }); setFlaps(s, 2); setGear(s, false);
  for (let i = 0; i < 13 / DT; i++) step(s, DT);
  near(s.flaps, 2, 1e-9); assert.equal(s.gear, 0); const g = onGround(60); for (let i = 0; i < 30; i++) step(g, DT); setGear(g, false); assert.equal(g.gearSel, true);
});

console.log('Ground');
check('tail geometry: 13.5° with the legs extended, 11.7° at 0.45 m of compression', () => {
  const s = createInitialState();
  const angle = (comp) => { for (let p = 5; p < 20; p += 0.01) { s.pitch = p; s.h = 0; const h = phys.wheelHeights(s); if (h.tail - h.l <= comp) return p; } return NaN; };
  const a = angle(0), b = angle(0.45); near(a, 13.5, 0.4); near(b, 11.7, 0.5); return `${f(a, 2)}° / ${f(b, 2)}°`;
});
check('static on the ground', () => {
  const s = onGround(0); for (let i = 0; i < 5 / DT; i++) step(s, DT);
  const x = s.x, y = s.y, h = s.h, p = s.pitch, W = AC.massKg * G; for (let i = 0; i < 5 / DT; i++) step(s, DT);
  within(s.legs.l.c, 0.10, 0.18, 'main compression'); near(s.legs.l.c, s.legs.r.c, 1e-9); within(s.legs.n.load / W, 0.06, 0.12, 'nose load'); within(s.pitch, -1, 0.5, 'pitch');
  assert.equal(s.outcome, null); near(s.h, h, 1e-3, 'h'); near(s.pitch, p, 1e-2, 'pitch'); within(Math.hypot(s.x - x, s.y - y), 0, 0.05, 'moves');
  return `main ${f(s.legs.l.c, 3)} m, nose ${f((s.legs.n.load / W) * 100)} %, pitch ${f(s.pitch, 2)}°, moves ${f(Math.hypot(s.x - x, s.y - y), 3)} m in 5 s`;
});
check('MED autobrake from 130 kt: 2.6–3.4 m/s² between 110 and 40 kt', () => {
  const measure = (rev) => {
    const s = onGround(130); let t0, v0, t1, v1;
    run((s) => { setStick(s, -0.1, 0); if (rev) setReverse(s, true); }, { s, seen: (s) => { if (s.gs < 110 && t0 === undefined) { t0 = s.t; v0 = s.gs; } if (s.gs >= 40) { t1 = s.t; v1 = s.gs; } } });
    return ((v0 - v1) * KT) / (t1 - t0);
  };
  const a = measure(false), b = measure(true); within(a, 2.6, 3.4, 'deceleration'); within(b, 2.6, 3.4, 'with reverse'); return `${f(a, 2)}, with reverse ${f(b, 2)}`;
});
check('reverse only on the ground at idle; autobrake mode', () => {
  const s = createInitialState(); setLever(s, 0); setReverse(s, true); assert.equal(s.reverseSel, false);
  const g = onGround(100); for (let i = 0; i < 20; i++) step(g, DT); setReverse(g, true); assert.equal(g.reverseSel, true); setAutobrake(g, 'LO'); assert.equal(g.autobrake, 'LO');
});
check('gear leg: friction opposes a side slip and turns a crabbed aircraft toward its track', () => {
  const sum = { fx: 0, fy: 0, fz: 0, mPitch: 0, mRoll: 0, mYaw: 0 }, mu = { roll: 0.02, brake: 0.55, side: 0.7, satDeg: 6 };
  // Heading north, moving north and a little east (track right of the heading): force to the west, nose turns right.
  const ctx = { h: 2.45, pitch: 0, bank: 0, hdg: 0, vx: 5, vy: 60, vz: 0, q: 0, p: 0, r: 0, steerDeg: 0, brake: 0, strokeM: 0.45, bottomK: 10, mu };
  for (const k of ['l', 'r']) legForce({ c: 0, load: 0 }, AC.gear[k], ctx, sum);
  assert.ok(sum.fx < 0 && sum.fy < 0 && sum.fz > 0 && sum.mYaw > 0, JSON.stringify(sum));
  // Right wing low: the right leg carries more and pushes the wing back up.
  sum.mRoll = 0; for (const k of ['l', 'r']) legForce({ c: 0, load: 0 }, AC.gear[k], { ...ctx, vx: 0, bank: 0.01 }, sum); assert.ok(sum.mRoll < 0);
});

const turn = (a, b) => ((a - b + 540) % 360) - 180;
/** High enough to manoeuvre, trimmed level flight, calm. */
function high() { const s = createInitialState(); s.assist.rudder = false; s.h = 1200; trimFor(s, { ias: 139, fpa: 0 }); return s; }
const load = (id, seed = 1) => { const s = createInitialState(); applyScenario(s, id, seed); return s; };
const fly = (s, seconds, act = (_) => {}, seen = (_) => {}) => { for (let i = 0; i < Math.round(seconds / DT) && !s.outcome; i++) { act(s); step(s, DT); seen(s); } return s; };

console.log('Lateral');
check('roll: 13–16°/s at full stick; released at 20° the bank holds and the turn is coordinated', () => {
  const s = high(); let rate = 0; fly(s, 2, (s) => setStick(s, 0, 1), (s) => { rate = Math.max(rate, s.p); }); within(rate, 13, 16, 'rate');
  const t = high(); while (t.bank < 17) { setStick(t, 0, 1); step(t, DT); } setStick(t, 0, 0); fly(t, 2); const b0 = t.bank; within(b0, 17, 23, 'bank');
  let off = 0; const h0 = t.hdg; fly(t, 5, undefined, (t) => { off = Math.max(off, Math.abs(t.bank - b0)); }); const turned = turn(t.hdg, h0) / 5, want = (G * Math.tan((b0 * Math.PI) / 180) / (t.tas * KT)) * 180 / Math.PI;
  within(turned / want, 0.9, 1.1, 'heading rate'); fly(t, 15, undefined, (t) => { off = Math.max(off, Math.abs(t.bank - b0)); }); within(off, 0, 1, 'bank change'); near(t.slip, 0, 0.5, 'slip'); near(t.fpa, 0, 0.6, 'path');
  return `${f(rate)}°/s, bank ${f(b0)}°, heading ${f(turned, 2)}°/s of ${f(want, 2)}`;
});
check('bank 45° released returns to 33°; full stick never passes 67°', () => {
  const s = high(); while (s.bank < 45) { setStick(s, 0, 1); step(s, DT); } setStick(s, 0, 0); fly(s, 12); near(s.bank, 33, 2);
  let top = 0; const t = high(); fly(t, 15, (t) => setStick(t, 0.3, -1), (t) => { top = Math.max(top, -t.bank); }); within(top, 60, 67.5, 'bank'); return `${f(s.bank)}°, limit ${f(top)}°`;
});
check('full right rudder at 139 kt: sideslip −12…−15°, nose right of the track', () => {
  const s = high(); fly(s, 8, (s) => setRudder(s, 1)); within(s.slip, -15, -12, 'slip'); assert.ok(turn(s.hdg, s.track) > 10); return `${f(s.slip)}°`;
});
check('crosswind 10 kt from the right: crabbed into the wind (4.1° near the ground, more higher up), no sideslip, on the centre line', () => {
  const s = load('xwind10'); let c = 0, b = 0; fly(s, 45, (s) => flyReference(s), (s) => { c = Math.max(c, Math.abs(s.cross)); b = Math.max(b, Math.abs(s.slip)); });
  const want = (Math.asin(Math.hypot(s.windNow.x, s.windNow.y) / (s.tas * KT)) * 180) / Math.PI; near(turn(s.hdg, s.track), want, 0.7);
  while (s.h > 20) { flyReference(s); step(s, DT); } near(turn(s.hdg, s.track), 4.1, 0.7); within(b, 0, 0.5, 'slip'); within(c, 0, 4, 'cross'); return `crab ${f(turn(s.hdg, s.track))}°, cross ${f(c)} m`;
});
check('hands off in calm air the aircraft stays on the centre line', () => { const s = load('final15'); fly(s, 33); within(Math.abs(s.cross), 0, 0.01, 'cross'); near(s.bank, 0, 1e-6); });
check('mirror image: left and right behave the same', () => {
  const go = (k) => { const s = high(); s.hdg = 70; fly(s, 6, (s) => { setStick(s, 0.1, 0.5 * k); setRudder(s, 0.3 * k); }); return s; }, a = go(1), b = go(-1);
  near(a.bank, -b.bank, 1e-6); near(turn(a.hdg, 70), -turn(b.hdg, 70), 1e-6); near(a.cross, -b.cross, 1e-4); near(a.h, b.h, 1e-6);
});

console.log('Crosswind landing and rollout');
check('reference pilot, xwind10, rudder assist on and off', () => {
  return [true, false].map((assist) => {
    const s = load('xwind10'); s.assist.rudder = assist; run((s) => flyReference(s), { s }); const td = s.touchdown; assert.equal(s.outcome, 'landed');
    within(Math.abs(td.crab), 0, 5, 'crab'); within(Math.abs(td.bank), 0, 5, 'bank'); within(Math.abs(td.cross), 0, 7.5, 'cross'); within(Math.abs(s.cross), 0, 15, 'stop'); within(td.vs, 0, 360, 'sink');
    return `crab ${f(td.crab)}°, bank ${f(td.bank)}°, cross ${f(td.cross)} m, stops at ${f(s.cross)} m`;
  }).join(' | ');
});
check('touching down crabbed: the nose swings toward the track within 3 s; then the pedals keep it on the runway', () => {
  const s = load('xwind10'); s.assist.rudder = false; while (!s.touchdown && s.t < 200) { flyReference(s, { decrab: false }); step(s, DT); }
  const td = s.touchdown; within(td.crab, 3, 6, 'crab'); assert.ok(Math.abs(td.drift) > 5, `drift ${td.drift}`);
  fly(s, 3, (s) => setStick(s, -0.1, 0)); const left = Math.abs(turn(s.hdg, s.track)); assert.ok(left < td.crab / 2, `still ${left}°`); run((s) => flyReference(s), { s }); assert.equal(s.outcome, 'landed'); return `${f(td.crab)}° → ${f(left)}°, drift ${f(td.drift)} kt`;
});
check('rollout: a rudder step turns the right way at 100 and 30 kt, gently and without growing oscillation', () => {
  return [100, 30].map((kt) => {
    const s = onGround(kt); s.assist.rudder = false; s.autobrake = 'OFF'; fly(s, 1); let ay = 0, early = 0, late = 0; const h0 = s.hdg;
    const T = kt > 60 ? 3 : 10; let v = [s.vx, s.vy]; const mean = []; fly(s, T, (s) => setRudder(s, 0.3), (s) => {
      const th = (s.track * Math.PI) / 180; ay = Math.max(ay, Math.abs(((s.vx - v[0]) * Math.cos(th) - (s.vy - v[1]) * Math.sin(th)) / DT)); v = [s.vx, s.vy]; mean.push(s.r);
    });
    assert.ok(turn(s.hdg, h0) > 0.5, `${turn(s.hdg, h0)}`); assert.ok(ay < 0.3 * G, `${ay / G} g`);
    const n = mean.length, swing = (a) => { let m = 0; for (let i = 1; i < a.length - 1; i++) if ((a[i] - a[i - 1]) * (a[i + 1] - a[i]) < 0) m = Math.max(m, Math.abs(a[i] - a.at(-1))); return m; }; early = swing(mean.slice(0, n >> 1)); late = swing(mean.slice(n >> 1)); assert.ok(late <= early + 0.05, `${early} → ${late}`);
    const l = onGround(kt); l.assist.rudder = false; l.autobrake = 'OFF'; fly(l, 1); fly(l, T, (l) => setRudder(l, -0.3)); near(turn(l.hdg, 70), -turn(s.hdg, 70), 1e-3); return `${kt} kt: ${f(turn(s.hdg, h0))}° in ${T} s, ${f(ay / G, 2)} g`;
  }).join('; ');
});
check('the steering assist brings the aircraft back to the centre line', () => { const s = onGround(110); const p = fromRunway(RUNWAY, 600, 10, {}); s.x = p.x; s.y = p.y; refresh(s); let over = 0; fly(s, 30, (s) => setStick(s, -0.1, 0), (s) => { over = Math.min(over, s.cross); }); assert.equal(s.outcome, null); within(s.gs, 0, 3, 'speed'); within(s.cross, -2, 4, 'cross'); within(over, -3, 0, 'overshoot'); return `${f(s.cross)} m`; });
check('one brake pedal turns to its side', () => { const s = onGround(60); s.assist.rudder = false; fly(s, 3, (s) => setBrakes(s, 0, 0.6)); assert.ok(turn(s.hdg, 70) > 0.5, `${s.hdg}`); });
check('reverse with MED autobrake: same deceleration, less brake', () => {
  const go = (rev) => { const s = onGround(130); let brake = 0, n = 0; run((s) => { setStick(s, -0.1, 0); if (rev) setReverse(s, true); }, { s, tMax: 12, seen: (s) => { if (s.t > 7) { brake += mem(s).brakeL; n++; } } }); return { brake: brake / n, gs: s.gs }; };
  const a = go(false), b = go(true); assert.ok(b.brake < a.brake - 0.03, `${b.brake} vs ${a.brake}`); near(a.gs, b.gs, 8); return `brake ${f(a.brake, 2)} → ${f(b.brake, 2)}`;
});
check('leaving the side of the runway ends the run as offRunway; a wing-low arrival as a crash', () => {
  const s = onGround(60); s.assist.rudder = false; run((s) => setRudder(s, 1), { s, tMax: 40 }); assert.equal(s.outcome, 'offRunway');
  const b = load('final15'); b.assist.rudder = false; run((b) => { flyReference(b); if (b.radioAlt < 60) setStick(b, b.stick.pitch, b.bank < 18 ? 0.6 : 0); }, { s: b, tMax: 60 }); assert.equal(b.outcome, 'crash');
});

console.log('Scenarios and events');
check('every scenario is complete, on the centre line and trimmed', () => {
  assert.deepEqual(SCENARIO_LIST.filter((x) => x.mvp).map((x) => x.id), ['final15', 'final3', 'xwind10']); assert.equal(new Set(SCENARIO_LIST.map((x) => x.id)).size, 10);
  for (const { id, name, level } of SCENARIO_LIST) {
    assert.ok(name.es && name.en && level >= 1, id); const e = scenarioEnv(id); assert.ok(['day', 'dusk', 'night'].includes(e.time) && e.visM > 0, id);
    const s = load(id); assert.equal(s.scenario, id); near(s.cross, 0, 1e-6); near(s.track, 70, 1e-6, id); const fpa = s.fpa, ias = s.ias; if (s.wind.gust) continue;
    fly(s, 4); near(s.fpa, fpa, 0.3, `${id} path`); near(s.ias, ias, 3, `${id} speed`);
  }
  const s = load('final3'); near(s.along, -5556, 0.5); near(s.gsDev, 0, 0.01); within(s.radioAlt, 980, 1020, 'height'); assert.throws(() => load('nope'));
});
check('loading a scenario clears the previous run but keeps the assists', () => {
  const s = load('final15'); s.assist.rudder = false; run((s) => flyReference(s), { s }); applyScenario(s, 'xwind10', 7); assert.deepEqual([s.outcome, s.touchdown, s.bounces, s.t, s.spoilers, s.seed, s.assist.rudder], [null, null, 0, 0, 0, 7, false]);
  const b = load('xwind10', 7); b.assist.rudder = false; fly(s, 3); fly(b, 3); assert.deepEqual(s, b);
});
check('reference pilot lands every MVP scenario within the A–B bands, seeds 1–5', () => {
  const out = [];
  for (const { id, mvp } of SCENARIO_LIST) if (mvp) for (let seed = 1; seed <= 5; seed++) {
    const s = load(id, seed); run((s) => flyReference(s), { s, tMax: 300 }); const t = s.touchdown; assert.equal(s.outcome, 'landed', `${id} ${seed}`);
    within(t.vs, 0, 360, 'sink'); within(t.g, 1, 1.75, 'g'); within(t.along, 200, 750, 'along'); within(Math.abs(t.cross), 0, 7.5, 'cross'); within(t.pitch, 2, 9.5, 'pitch'); within(Math.abs(t.bank), 0, 4, 'bank'); within(Math.abs(t.crab), 0, 5, 'crab'); within(t.ias - s.speeds.vapp, -12, 8, 'speed'); assert.equal(s.bounces, 0);
    if (seed === 1) out.push(`${id} ${f(t.vs, 0)} ft/min at ${f(t.along, 0)} m`);
  }
  return out.join(', ');
});
check('gusts reach the aircraft, the same for the same seed', () => {
  const go = (seed) => { const s = load('gusty', seed); let lo = 999, hi = 0; run((s) => flyReference(s), { s, tMax: 60, seen: (s) => { lo = Math.min(lo, s.ias); hi = Math.max(hi, s.ias); } }); return [s.ias, hi - lo]; };
  assert.deepEqual(go(3), go(3)); assert.notEqual(go(3)[0], go(4)[0]); assert.ok(go(3)[1] > 4);
});
check('a hard second impact is judged too, and the record keeps both', () => {
  const again = (drop, bank) => { // a good first contact, then lifted and dropped
    const s = load('final15'); let up = false; run((s) => { if (s.touchdown && !up) { up = true; s.h += 12; s.vz = -drop / 196.85; s.bank = bank; setStick(s, 0, 0); } else if (!up) flyReference(s); }, { s }); return s; };
  const a = again(1100, 0); assert.equal(a.outcome, 'crash'); assert.equal(a.touchdown.kind, 'smooth'); assert.equal(a.touchdown.hardestKind, 'crash'); assert.ok(a.touchdown.hardestVs > 900 && a.touchdown.vs < 180);
  const b = again(100, 20); assert.equal(b.outcome, 'crash');
  const c = load('final15'); run(flyReference, { s: c }); assert.equal(c.outcome, 'landed'); assert.deepEqual([c.touchdown.hardestVs, c.touchdown.hardestKind], [c.touchdown.vs, c.touchdown.kind]);
});
check('events: one of each, in order', () => {
  for (const id of ['final15', 'xwind10']) {
    const s = load(id), log = []; const ev = createEvents((e) => log.push(e)); run((s) => flyReference(s), { s, seen: (s) => ev.update(s) }); const ids = log.map((e) => e.id);
    for (const e of ['gate500', 'ra100', 'ra50', 'ra30', 'ra20', 'ra10', 'threshold', 'flareStart', 'thrustIdle', 'touchdown', 'spoilers', 'noseDown', 'reversers', 'brakes', 'kt60', 'stopped']) assert.equal(ids.filter((x) => x === e).length, 1, `${id} ${e}`);
    for (const e of ids) assert.ok(EVENT_IDS.includes(e), e); for (let i = 1; i < log.length; i++) assert.ok(log[i].t >= log[i - 1].t);
    const order = ['gate500', 'ra50', 'ra30', 'ra20', 'touchdown', 'noseDown', 'stopped'].map((e) => ids.indexOf(e)); assert.deepEqual(order, order.toSorted((a, b) => a - b)); assert.equal(ids.includes('gate1000'), id !== 'final15' && load(id).radioAlt > 1000); assert.ok(ids.filter((x) => x === 'retard').length <= 1);
    assert.equal(log.find((e) => e.id === 'touchdown').data, s.touchdown); assert.ok(log.find((e) => e.id === 'noseDown').data.vs > 0); near(log.at(-1).data.along, s.along, 1e-9);
  }
});
check('events: RETARD at 20 and 10 ft with thrust on, bounce, go-around; reset starts again', () => {
  const log = [], ev = createEvents((e) => log.push(e)), s = load('final15'); run((s) => flyReference(s, { idle: false }), { s, tMax: 60, seen: (s) => ev.update(s) });
  assert.equal(log.filter((e) => e.id === 'retard').length, 2); const b = log.filter((e) => e.id === 'bounce'); assert.equal(b.length, s.bounces); if (b.length) assert.ok(b[0].data.n === 1 && b[0].data.maxFt > 1);
  ev.reset(); log.length = 0; const g = load('final15'); run((g) => { if (g.radioAlt < 100) g._ga = true; if (g._ga) { setLever(g, 1); setStick(g, g.pitch < 12 ? 0.6 : 0, 0); } }, { s: g, seen: (g) => ev.update(g) }); assert.equal(log.at(-1).id, 'goAround'); assert.equal(log.filter((e) => e.id === 'ra100').length, 1);
});

console.log('Numerics');
check('step-size independence of the reference landing (1/60, 1/240 s)', () => {
  const v = [1 / 60, DT, 1 / 240].map((dt) => run((s) => flyReference(s), { dt }).touchdown.vs);
  for (const x of v) within(x / v[1], 0.95, 1.05, 'ratio'); return v.map((x) => f(x, 1)).join(' / ');
});
check('10 minutes of seeded random inputs: every field finite', () => {
  let seed = 7, t = 0, runs = 0; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const finite = (o, path) => { for (const [k, v] of Object.entries(o)) { if (typeof v === 'number') assert.ok(Number.isFinite(v), `${path}${k} = ${v}`); else if (v && typeof v === 'object') finite(v, `${path}${k}.`); } };
  while (t < 600) {
    const s = load(SCENARIO_LIST[runs % 10].id, runs); s.assist.rudder = runs % 2 === 0; runs++; let n = 0;
    while (!s.outcome && t < 600 && s.t < 90) {
      if (n++ % 60 === 0) { setStick(s, rnd() * 2 - 1, rnd() * 2 - 1); setLever(s, rnd() * 1.2 - 0.1); setFlaps(s, rnd() * 4); setReverse(s, rnd() > 0.5); if (rnd() > 0.9) setGear(s, rnd() > 0.5); setRudder(s, rnd() * 2 - 1); setBrakes(s, rnd() * 0.5, rnd() * 0.5); }
      step(s, DT); t += DT; finite(s, '');
    }
    for (let i = 0; i < 10; i++) step(s, DT); finite(s, 'after ');
  }
  return `${runs} runs`;
});
check('cost: mean step ≤ 5 µs over 1,000,000 steps', () => {
  let s = createInitialState(); const t0 = performance.now();
  for (let i = 0; i < 1e6; i++) { flyReference(s); step(s, DT); if (s.outcome) s = createInitialState(); }
  const us = (performance.now() - t0) / 1000; assert.ok(us <= 5, `${us} µs`); return `${f(us, 2)} µs, pilot included`;
});
check('atmosphere and sink bands', () => {
  near(sigma(0), 1, 1e-12); near(sigma(10000), 0.7385, 0.002); near(tasFromIas(100, 10000), 116.4, 0.3);
  assert.deepEqual([179, 181, 361, 840].map((v) => classifySink(v, SINK_BANDS)), ['smooth', 'firm', 'hard', 'crash']);
});

console.log('Runway and camera');
check('runway frame: 1,000 m along 070, and its inverse', () => {
  const p = fromRunway(RUNWAY, 1000, 0, {}); near(p.x, 939.7, 0.05); near(p.y, 342.0, 0.05);
  const q = fromRunway(RUNWAY, 321, -45, {}), r = runwayFrame(RUNWAY, q.x, q.y, {}); near(r.along, 321, 1e-9); near(r.cross, -45, 1e-9);
});
check('PAPI and glide path from the pilot’s eye', () => {
  const at = (deg) => papiState(RUNWAY, -1600, 2000 * Math.tan((deg * Math.PI) / 180));
  assert.deepEqual([2.4, 2.6, 3, 3.3, 3.6].map(at), [0, 1, 2, 3, 4]); near(glidepathDev(RUNWAY, -1600, 2000 * Math.tan(Math.PI / 60)), 0, 1e-9); assert.equal(glidepathDev(RUNWAY, 500, 10), null);
  let bad = 0; run((s) => flyReference(s), { tMax: 34, seen: (s) => { if (papiState(RUNWAY, s.along + AC.eye[0], phys.wheelHeights(s).eye) !== 2) bad++; } }); assert.equal(bad, 0, 'reference approach not on 2 white / 2 red');
});
check('ILS signs: high → glideslope below, right → localizer left, 0.35° and 1.25° per dot', () => {
  const o = {}, h = (deg) => 2000 * Math.tan((deg * Math.PI) / 180);
  ilsDeviation(RUNWAY, -1600, 0, h(3.35), o); near(o.gs, -1, 1e-6); ilsDeviation(RUNWAY, -1600, 4400 * Math.tan((1.25 * Math.PI) / 180), h(3), o); near(o.loc, -1, 1e-6); near(o.gs, 0, 1e-6);
});
check('markings layout: SQ07 and a 1,585 × 30 m runway', () => {
  const a = runwayLayout(RUNWAY); assert.equal(a.threshold.stripes, 12); assert.deepEqual(a.tdz.map((t) => [t.at, t.pairs]), [[150, 3], [300, 2], [600, 2], [750, 1], [900, 1]]);
  const b = runwayLayout({ id: '09', hdg: 90, lengthM: 1585, widthM: 30, aimM: 300, elevFt: 0, gpDeg: 3 }); assert.equal(b.threshold.stripes, 8); assert.equal(b.aim.at, 300); assert.ok(b.tdz.every((t) => t.at <= 522 && t.at !== 300));
  for (const l of [a, b]) for (const p of l.papi) assert.ok(p.cross < -l.width / 2);
});
check('camera: eye position, look-down, bank and look offsets', () => {
  const s = createInitialState(), o = eyePose(s, { yaw: 0, pitch: 0 }, {}, { pos: [0, 0, 0] });
  near(o.pos[2], phys.wheelHeights(s).eye, 1e-9); near(o.pitch, s.pitch - LOOK_DOWN, 1e-9); near(o.yaw, 70, 1e-9); near(o.roll, 0, 1e-9);
  const r = runwayFrame(RUNWAY, o.pos[0], o.pos[1], {}); near(r.along, s.along + AC.eye[0], 0.2); near(r.cross, AC.eye[1], 1e-6);
  eyePose({ ...s, pitch: 0, bank: 20 }, { yaw: 0, pitch: LOOK_DOWN }, {}, o); near(o.roll, 20, 1e-9); near(o.pitch, 0, 1e-9);
  eyePose({ ...s, pitch: 0, bank: 0 }, { yaw: 30, pitch: LOOK_DOWN }, {}, o); near(o.yaw, 100, 1e-9);
  near(fovFor(16 / 9), 50, 1e-9); const v = fovFor(0.5); near(2 * Math.atan(Math.tan((v * Math.PI) / 360) * 0.5) * 180 / Math.PI, 70, 1e-6);
});
check('interpolation: midpoint, heading through north, reused object', () => {
  const s = createInitialState(), a = snapshot(s), b = snapshot(s); a.hdg = 359; b.hdg = 1; a.h = 10; b.h = 20;
  const o = snapshot(s); assert.equal(blend(o, a, b, 0.5), o); near((o.hdg + 360) % 360, 0, 1e-9); near(o.h, 15, 1e-9);
  assert.equal(snapshot(s, a), a); for (const k of [...LINEAR, ...ANGLES]) assert.ok(Number.isFinite(a[k]), k);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
