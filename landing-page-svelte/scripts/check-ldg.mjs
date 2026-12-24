// Checks for the landing simulator (Phase 0): flight model, laws, landing gear, reference pilot, runway helpers, camera.
// Run from landing-page-svelte/:  node scripts/check-ldg.mjs
import assert from 'node:assert/strict';
import { AC, G, KT, RHO0, SINK_BANDS } from '../src/labs/ldg/lib/aircraft-a320.js';
import { createInitialState } from '../src/labs/ldg/lib/schema.js';
import { DT, RUNWAY, phys, placeOnPath, refresh, setAutobrake, setFlaps, setGear, setLever, setReverse, setStick, step, trimFor } from '../src/labs/ldg/lib/sim.js';
import { flyReference } from '../src/labs/ldg/lib/pilot.js';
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
  let low = 1e9;
  const s = run((s) => { if (s.radioAlt < 100) s._ga = true; if (s._ga) { setLever(s, 1); setStick(s, s.pitch < 12 ? 0.5 : 0, 0); } }, { seen: (s) => { low = Math.min(low, s.radioAlt); } });
  assert.equal(s.outcome, 'goAround'); within(low, 40, 100, 'lowest'); return `lowest ${f(low, 0)} ft`;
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

console.log('Numerics');
check('step-size independence of the reference landing (1/60, 1/240 s)', () => {
  const v = [1 / 60, DT, 1 / 240].map((dt) => run((s) => flyReference(s), { dt }).touchdown.vs);
  for (const x of v) within(x / v[1], 0.95, 1.05, 'ratio'); return v.map((x) => f(x, 1)).join(' / ');
});
check('10 minutes of seeded random inputs: every field finite', () => {
  let seed = 7, t = 0, runs = 0; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const finite = (o, path) => { for (const [k, v] of Object.entries(o)) { if (typeof v === 'number') assert.ok(Number.isFinite(v), `${path}${k} = ${v}`); else if (v && typeof v === 'object') finite(v, `${path}${k}.`); } };
  while (t < 600) {
    const s = createInitialState(); runs++; let n = 0;
    while (!s.outcome && t < 600 && s.t < 90) {
      if (n++ % 60 === 0) { setStick(s, rnd() * 2 - 1, rnd() * 2 - 1); setLever(s, rnd() * 1.2 - 0.1); setFlaps(s, rnd() * 4); setReverse(s, rnd() > 0.5); if (rnd() > 0.9) setGear(s, rnd() > 0.5); }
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
