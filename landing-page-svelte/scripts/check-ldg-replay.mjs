// Checks for the landing simulator's replay and debrief: recorder, shared run engine, scoring, tips and cameras.
// Run from landing-page-svelte/:  node scripts/check-ldg-replay.mjs
import assert from 'node:assert/strict';
import { createRecorder, fromJSON } from '../src/labs/shared/replay/recorder.js';
import { createInitialState } from '../src/labs/ldg/lib/schema.js';
import { DT, RUNWAY, setGear, setLever, setRudder, setStick, step, wheelHeights } from '../src/labs/ldg/lib/sim.js';
import { AC } from '../src/labs/ldg/lib/aircraft-a320.js';
import { flyReference } from '../src/labs/ldg/lib/pilot.js';
import { applyScenario } from '../src/labs/ldg/lib/scenarios.js';
import { createEvents } from '../src/labs/ldg/lib/events.js';
import { createReplayState, createTape, LDG_FIELDS, pathHeight, stateAt, wheelContacts } from '../src/labs/ldg/lib/tape.js';
import { BANDS, FAULT_IDS, letterFor, LIMITS, POINTS, scoreLanding, WEIGHTS } from '../src/labs/ldg/lib/scoring.js';
import { TIPS } from '../src/labs/ldg/content/tips.js';
import { profileOf } from '../src/labs/ldg/lib/profile.js';
import { loadProgress, saveProgress } from '../src/labs/ldg/lib/progress.js';
import { directorCamera, directorSpeed, orbitFrom, REPLAY_CAMERAS, replayRig } from '../src/labs/ldg/lib/camera.js';
import { createBestStore, createRun, deviation, inTol, scoreRun } from '../src/labs/shared/maneuvers/run.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const near = (a, b, eps, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} ≉ ${b}`);
const within = (v, a, b, msg = '') => assert.ok(v >= a && v <= b, `${msg}: ${v} outside ${a}…${b}`);

console.log('Recorder');
const small = (rows, o = {}) => { const r = createRecorder({ fields: ['t', 'x', 'hdg'], ...o }); for (const row of rows) r.push(row); return r; };
check('push and sample: exact on a row, midpoint between rows, clamped at the ends', () => {
  const r = small([[0, 1.25, 10], [1, 2.25, 20]]);
  assert.deepEqual(r.sample(1, {}), { t: 1, x: 2.25, hdg: 20 }); assert.deepEqual(r.sample(0.5, {}), { t: 0.5, x: 1.75, hdg: 15 });
  assert.deepEqual(r.sample(-5, {}), { t: 0, x: 1.25, hdg: 10 }); assert.deepEqual(r.sample(99, {}), { t: 1, x: 2.25, hdg: 20 });
});
check('push with a writer gives the same as an array', () => {
  const r = small([]); r.push((out, o) => { out[o] = 3; out[o + 1] = 4; out[o + 2] = 5; }); assert.deepEqual(r.sample(3, {}), { t: 3, x: 4, hdg: 5 });
});
check('heading 359 → 1 goes through 0', () => { const h = small([[0, 0, 359], [1, 0, 1]]).sample(0.5, {}).hdg; near(Math.min(h, 360 - h), 0, 1e-4); });
check('30 and 60 rows per second in one recording are sampled by time', () => {
  const r = small([]); let t = 0;
  for (; t < 1; t += 1 / 30) r.push([t, t * 7, 0]);
  for (; t < 2; t += 1 / 60) r.push([t, t * 7, 0]);
  for (let q = 0; q < 1.95; q += 0.0137) near(r.sample(q, {}).x, q * 7, 1e-5);
});
check('indexAt agrees with a linear search and is fast', () => {
  const r = small([]); for (let i = 0; i < 20000; i++) r.push([i * 0.01 + (i % 3) * 0.001, i, 0]);
  for (let q = -1; q < 202; q += 0.77) { let i = 0; while (i + 1 < r.n && r.data[(i + 1) * r.stride] <= q) i++; assert.equal(r.indexAt(q), i); }
});
check('it grows without losing rows, and when full it stops without throwing', () => {
  const r = small([], { capacity: 9000 }); let ok = 0;
  for (let i = 0; i < 9500; i++) if (r.push([i, i * 2, 0])) ok++;
  assert.equal(ok, 9000); assert.equal(r.n, 9000); assert.ok(r.full); assert.equal(r.t1, 8999); assert.equal(r.sample(4500, {}).x, 9000);
});
check('toJSON → text → fromJSON is identical; damaged data is rejected', () => {
  const r = small([[0, 1 / 3, 359], [0.5, -2e7, 0.1]]); r.mark('touchdown', 0.25, { vs: 151 });
  const o = JSON.parse(JSON.stringify(r.toJSON({ kind: 'test' }))), b = fromJSON(o);
  assert.equal(o.kind, 'test'); assert.deepEqual([...b.data.subarray(0, 6)], [...r.data.subarray(0, 6)]); assert.deepEqual(b.events, r.events);
  assert.throws(() => fromJSON({ ...o, n: 3 })); assert.throws(() => fromJSON({ v: 2 }));
});
check('clear starts again', () => { const r = small([[5, 1, 1]]); r.mark('a', 5); r.clear(); assert.equal(r.n, 0); assert.equal(r.events.length, 0); r.push([0, 9, 9]); assert.equal(r.t0, 0); });

console.log('Run engine');
const two = (o = {}) => ({ id: 'two', maxTime: 10, phases: [
  { id: 'go', target: () => ({ alt: 100 }), score: [], until: (s) => s.alt >= 100 },
  { id: 'hold', target: () => ({ alt: 100, hdg: 10 }), score: ['alt', 'hdg'], until: (s, c) => c.t >= 2 }], ...o });
const state = (o = {}) => ({ alt: 100, ias: 100, hdg: 10, bank: 0, ...o });
const play = (man, fly, dt = 1 / 120) => { const r = createRun(man, { axes: ['alt', 'hdg'] }), s = state(); for (let i = 0; !r.ended && i < 1e5; i++) { fly?.(s, i * dt, r); r.tick(s, dt); } return r; };
const TOL = { alt: { lo: 5, hi: 20 }, hdg: 5 };
check('deviation: heading the short way, null without a target; tolerance on both sides', () => {
  assert.equal(deviation({ hdg: 358 }, { hdg: 2 }, 'hdg'), -4); assert.equal(deviation({ alt: 5 }, {}, 'alt'), null);
  assert.ok(inTol(-5, 5) && !inTol(5.1, 5)); assert.ok(inTol(20, TOL.alt) && !inTol(21, TOL.alt) && inTol(-5, TOL.alt) && !inTol(-6, TOL.alt));
});
check('phases advance on until; one sample every 0.2 s; a clean run is an A', () => {
  const r = play(two(), (s, t) => { s.alt = Math.min(100, 50 + 50 * t); }), g = scoreRun(r, { tol: TOL });
  assert.ok(r.complete); assert.equal(r.index, 1); near(r.time, 3, 0.02); assert.equal(r.samples.length, 15); assert.equal(g.grade, 'A'); assert.equal(g.pct, 100); assert.deepEqual(g.tips, []); near(r.minAlt, 50, 1e-9);
});
check('maxTime ends it incomplete, grade D', () => { const r = play(two(), (s) => { s.alt = 0; }); assert.ok(r.ended && !r.complete); near(r.time, 10, 0.02); assert.equal(scoreRun(r, { tol: TOL }).grade, 'D'); });
check('an asymmetric tolerance only counts the side that is out', () => {
  const at = (alt) => scoreRun(play(two(), (s, t, r) => { s.alt = r.index ? alt : 100; }), { tol: TOL });
  assert.equal(at(115).pct, 100); const low = at(90); assert.equal(low.pct, 0); assert.equal(low.grade, 'D'); assert.deepEqual(low.tips, [{ axis: 'alt', dir: 'low', phase: 'hold' }]);
});
check('each distinct rule error lowers the grade once; gradeBy replaces the percentage', () => {
  assert.equal(scoreRun(play(two({ rules: () => 'x' })), { tol: TOL }).grade, 'B'); assert.equal(scoreRun(play(two({ gradeBy: () => 2 })), { tol: TOL }).grade, 'C');
});
check('best grades: the better one stays, unknown ids and broken storage are dropped', () => {
  const m = new Map(), store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }, b = createBestStore('k', (id) => id !== 'old');
  let best = b.save({}, 'a', 'B', store); best = b.save(best, 'a', 'C', store); assert.equal(best.a, 'B'); assert.equal(b.save(best, 'a', 'A', store).a, 'A');
  m.set('k', '{"a":"B","old":"A","b":"Z"}'); assert.deepEqual(b.load(store), { a: 'B' }); m.set('k', '{'); assert.deepEqual(b.load(store), {}); assert.deepEqual(b.load(undefined), {});
});

/** Flies a scenario with the recorder on. */
function fly(id = 'final15', pilot = (s) => flyReference(s), seen = (_) => {}) {
  const s = createInitialState(); applyScenario(s, id, 1);
  const rec = createRecorder({ fields: LDG_FIELDS }), tape = createTape(rec), events = createEvents((e) => rec.mark(e.id, e.t, e.data));
  tape.begin(s);
  while (!s.outcome && s.t < 400) { pilot(s); step(s, DT); tape.feed(s); events.update(s); seen(s); }
  return { rec, s, result: scoreLanding({ recorder: rec, outcome: s.outcome, wind: s.wind, lengthM: RUNWAY.lengthM }) };
}
const ref = fly();

console.log('Recording of a landing');
check('a reference landing: 2,000–12,000 rows, under 1.3 MB, 30 then 60 per second, ends with the run', () => {
  const { rec, s } = fly('final3'), kb = JSON.stringify(rec.toJSON()).length / 1000;
  within(rec.n, 2000, 12000, 'rows'); within(kb, 0, 1300, 'kB'); near(rec.t1, s.t, 1e-3);
  near(rec.data[rec.stride * 11] - rec.data[rec.stride * 10], 1 / 30, 1e-4); const i = rec.indexAt(s.touchdown.t); near(rec.data[rec.stride * (i + 1)] - rec.data[rec.stride * i], 1 / 60, 1e-4);
  return `${rec.n} rows, ${kb.toFixed(0)} kB`;
});
check('after the run nothing else is recorded, and a new run starts from zero', () => {
  const s = createInitialState(), rec = createRecorder({ fields: LDG_FIELDS }), tape = createTape(rec);
  tape.begin(s); s.outcome = 'crash'; tape.feed(s); tape.feed(s); assert.equal(rec.n, 2); s.outcome = null; tape.begin(s); assert.equal(rec.n, 1);
});
check('the state rebuilt from the recording matches the flight', () => {
  const kept = []; const { rec, s } = fly('xwind10', (s) => flyReference(s), (s) => { if (Math.round(s.t / DT) % 97 === 0) kept.push({ t: s.t, along: s.along, cross: s.cross, radioAlt: s.radioAlt, track: s.track, aoa: s.aoa, slip: s.slip, vapp: s.speeds.vapp, ias: s.ias, gs: s.gsDev, on: s.onGround }); });
  const r = createReplayState(s.wind); let n = 0;
  for (const k of kept) {
    if (k.t < 1 || k.t > rec.t1 - 3) continue; n++; stateAt(rec, k.t, r);
    near(r.along, k.along, 0.1, 'along'); near(r.cross, k.cross, 0.05, 'cross'); near(r.radioAlt, k.radioAlt, 0.1, 'height'); near(r.speeds.vapp, k.vapp, 1e-9); near(r.ias, k.ias, 0.1, 'ias'); near(r.gsDev, k.gs, 0.05, 'gs');
    if (Math.abs(k.t - s.touchdown.t) > 1) { near(((r.track - k.track + 540) % 360) - 180, 0, 0.3, 'track'); near(r.aoa, k.aoa, 0.4, 'aoa'); assert.equal(r.onGround, k.on); }
  }
  assert.ok(n > 80);
});
check('height of the 3° path for the wheels agrees with the start of the approach', () => { const s = createReplayState({ dir: 0, kt: 0, gust: 0 }); stateAt(ref.rec, 0, s); near(s.radioAlt, pathHeight(s.along), 1.5); });
check('wheel contacts: both main wheels at the touchdown, on the runway', () => {
  const c = wheelContacts(ref.rec); assert.deepEqual(c.map((x) => x.side).sort(), [-1, 1]);
  for (const x of c) { near(x.t, ref.s.touchdown.t, 0.05); within(x.strength, 0.1, 1); }
  near(Math.hypot(c[0].x - c[1].x, c[0].y - c[1].y), 2 * AC.gear.r.at[1], 0.05);
});
check('at the touchdown the wheels are on the surface, never floating or sinking', () => {
  const s = createReplayState({ dir: 0, kt: 0, gust: 0 });
  for (let t = ref.s.touchdown.t; t < ref.rec.t1; t += 0.05) { const w = wheelHeights(stateAt(ref.rec, t, s)); for (const [k, c] of [['l', s.legs.l.c], ['r', s.legs.r.c]]) near(w[k] + c, 0, 0.03, `leg ${k} at ${t}`); }
});

console.log('Scoring');
check('weights add up to 100; every band is ordered', () => {
  assert.equal(Object.values(WEIGHTS).reduce((a, b) => a + b), 100);
  for (const [id, b] of Object.entries(BANDS)) if ('B' in b && Array.isArray(b.A)) { assert.ok(b.A[0] >= b.B[0] && b.A[1] <= b.B[1], id); if ('C' in b) assert.ok(b.B[0] >= b.C[0] && b.B[1] <= b.C[1], id); }
});
check('band edges', () => {
  for (const [v, l] of [[180, 'A'], [181, 'B'], [360, 'B'], [361, 'C'], [600, 'C'], [601, 'D']]) assert.equal(letterFor(BANDS.sink, v), l);
  for (const [v, l] of [[299, 'B'], [300, 'A'], [600, 'A'], [601, 'B'], [750, 'B'], [751, 'C'], [901, 'D'], [99, 'D']]) assert.equal(letterFor(BANDS.along, v), l);
  for (const [v, l] of [[-3, 'A'], [3.1, 'B'], [-7.6, 'C'], [15.1, 'D']]) assert.equal(letterFor(BANDS.cross, v), l);
  for (const [v, l] of [[-8, 'A'], [3.1, 'B'], [-12.1, 'C'], [15.1, 'D']]) assert.equal(letterFor(BANDS.speed, v), l);
});
/** The reference recording with another touchdown record. */
const withTouchdown = (o, outcome = 'landed') => {
  const copy = fromJSON(ref.rec.toJSON()), e = copy.events.find((x) => x.id === 'touchdown'); e.data = { ...e.data, ...o };
  return scoreLanding({ recorder: copy, outcome, wind: ref.s.wind, lengthM: RUNWAY.lengthM });
};
check('sink edges in the grade: 180 / 181, 600 / 601; the harder of two impacts counts', () => {
  const at = (vs, hardestVs = vs) => withTouchdown({ vs, hardestVs }).categories.sink.letter;
  assert.deepEqual([at(180), at(181), at(600), at(601), at(100, 400)], ['A', 'B', 'C', 'D', 'C']); assert.equal(withTouchdown({ vs: 601, hardestVs: 601 }).grade, 'D');
});
check('a D in another category caps the grade at C, and the number agrees with the letter', () => { const r = withTouchdown({ cross: 16 }); assert.equal(r.grade, 'C'); assert.ok(r.score < LIMITS.B); assert.equal(r.faults[0], 'offCentre'); });
check('the g band gives a clean contact the letter of its sink rate', () => {
  const notes = [];
  for (const k of [0.1, 0.2, 0.3, 0.35, 0.4, 0.45]) { const { s } = fly('final15', (s) => { flyReference(s); if (!s.touchdown && s.radioAlt < 30) setStick(s, k, 0); }), t = s.touchdown; if (s.bounces) continue; notes.push(`${t.vs.toFixed(0)} → ${t.g.toFixed(2)} g`); assert.ok(letterFor(BANDS.g, t.g) <= letterFor(BANDS.sink, t.vs), notes.at(-1)); }
  return notes.join(', ');
});
check('the reference landings score A or B, without bounce or late thrust', () => {
  const notes = [];
  for (const id of ['final15', 'final3', 'xwind10']) { const { result: r } = fly(id); assert.ok(r.grade === 'A' || r.grade === 'B', `${id} ${r.grade}`); assert.ok(r.approach.pct >= 90, `${id} ${JSON.stringify(r.approach)}`); assert.ok(!r.faults.some((f) => ['bounce', 'thrustLate', 'noSpoilers'].includes(f))); notes.push(`${id} ${r.grade} ${r.score}`); }
  return notes.join(', ');
});
check('no flare: D, with the hard touchdown and the late flare first', () => { const { result: r } = fly('final15', (s) => flyReference(s, { flare: false })); assert.equal(r.grade, 'D'); assert.deepEqual(r.faults.slice(0, 2), ['sinkHard', 'flareLate']); });
check('approach thrust kept: no spoilers, late thrust, overrun, at most 25 points', () => { const { result: r } = fly('final15', (s) => flyReference(s, { idle: false })); assert.equal(r.outcome, 'overrun'); assert.equal(r.faults[0], 'overrun'); assert.ok(r.faults.includes('noSpoilers') && r.faults.includes('thrustLate')); assert.equal(r.grade, 'D'); assert.ok(r.score <= 25); });
const away = (when) => (s) => { if (when(s)) { setLever(s, 1); setStick(s, 0.3, 0); } else flyReference(s); };
check('go-around: A after an unstable gate, no grade when it was not needed', () => {
  const a = fly('unstable', away((s) => s.radioAlt < 450)).result; assert.equal(a.outcome, 'goAround'); assert.equal(a.grade, 'A'); assert.deepEqual(a.faults, ['unstable']);
  const b = fly('final15', away((s) => s.t > 15)).result; assert.equal(b.outcome, 'goAround'); assert.equal(b.grade, null); assert.deepEqual(b.faults, []);
});
check('landing after an unstable gate says so', () => { const { result: r } = fly('unstable'); assert.ok(r.gate.stable === false && r.faults.includes('continuedUnstable')); });
check('gear up: its own outcome, not a tail strike', () => { const { s, result: r } = fly('final15', (s) => { if (s.t < 1) setGear(s, false); flyReference(s); }); assert.equal(s.outcome, 'gearUp'); assert.equal(r.faults[0], 'gearUp'); assert.equal(r.grade, 'D'); });
check('off the side and tail strike keep their outcome', () => {
  assert.equal(fly('final15', (s) => { flyReference(s); if (s.touchdown) { s.assist.rudder = false; setRudder(s, 1); } }).result.faults[0], 'offRunway');
  const r = withTouchdown({}, 'tailStrike'); assert.equal(r.faults[0], 'tailStrike'); assert.ok(r.score <= 25);
});
check('every fault has a tip in both languages, and no tip is left over', () => {
  assert.deepEqual(Object.keys(TIPS).sort(), [...FAULT_IDS].sort());
  for (const [id, x] of Object.entries(TIPS)) for (const l of ['es', 'en']) for (const k of ['title', 'what', 'fix']) assert.ok(x[l][k]?.length > 3, `${id}.${l}.${k}`);
});
check('best result: the higher score stays, attempts are counted, broken storage is ignored', () => {
  const m = new Map(), st = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }, ok = (id) => id === 'final15';
  let p = saveProgress({}, 'final15', { grade: 'B', score: 80, sink: 200 }, st); p = saveProgress(p, 'final15', { grade: 'D', score: 20, sink: 700 }, st);
  assert.deepEqual(loadProgress(ok, st), { final15: { grade: 'B', score: 80, sink: 200, n: 2 } }); assert.equal(saveProgress(p, 'final15', { grade: null, score: 0, sink: null }, st), p);
  m.set('qubits.ldg.progress.v1', '{"final15":{"grade":"Z"},"x":1}'); assert.deepEqual(loadProgress(ok, st), {}); m.set('qubits.ldg.progress.v1', '{'); assert.deepEqual(loadProgress(ok, st), {});
});
check('profile: from 1,500 m before the threshold to the stop, always forward', () => {
  const p = profileOf(ref.rec, ref.s.wind).points; near(p[0].along, -1500, 5); near(p.at(-1).along, ref.s.along, 1); for (let i = 1; i < p.length; i++) assert.ok(p[i].along >= p[i - 1].along - 0.01); for (const x of p) for (const v of Object.values(x)) assert.ok(Number.isFinite(v));
});

console.log('Cameras');
const rig = (id, t, run = ref) => {
  const s = stateAt(run.rec, t, createReplayState(run.s.wind)), lag = run.rec.sample(t - 0.6, {}).hdg;
  return { s, c: replayRig(id, s, { hdg: RUNWAY.hdg, along: run.s.touchdown.along, orbit: { yaw: 40, pitch: 12, dist: 60 }, lagHdg: lag }, { pos: [0, 0, 0], target: [0, 0, 0], fov: 0 }) };
};
const dist = (c, s) => Math.hypot(c.pos[0] - s.x, c.pos[1] - s.y, c.pos[2] - s.h);
check('every camera is finite and above the ground during the whole landing', () => {
  for (const id of REPLAY_CAMERAS) for (let t = 0; t <= ref.rec.t1; t += 0.5) { const { c } = rig(id, t); for (const v of [...c.pos, ...c.target, c.fov]) assert.ok(Number.isFinite(v), id); assert.ok(c.pos[2] >= 0.5, `${id} ${c.pos[2]}`); within(c.fov, 2, 60, id); }
});
check('at the touchdown side and wheel are within 150 m; chase stays 40–80 m behind', () => {
  for (const id of ['side', 'wheel']) { const { s, c } = rig(id, ref.s.touchdown.t); within(dist(c, s), 5, 150, id); }
  for (let t = 0; t < ref.rec.t1; t += 1) { const { s, c } = rig('chase', t), h = (s.hdg * Math.PI) / 180; within(-((c.pos[0] - s.x) * Math.sin(h) + (c.pos[1] - s.y) * Math.cos(h)), 40, 80, 'behind'); }
});
check('dragging starts the orbit from where the camera is', () => { const { s, c } = rig('chase', 20), o = orbitFrom(c.pos, s, RUNWAY.hdg), p = replayRig('orbit', s, { hdg: RUNWAY.hdg, along: 0, orbit: o, lagHdg: 0 }, { pos: [0, 0, 0], target: [0, 0, 0], fov: 0 }); for (let i = 0; i < 3; i++) near(p.pos[i], c.pos[i], 0.01); });
check('director: chase, side from 100 ft, wheels at the touchdown, chase again; slow motion only around the contact', () => {
  const e = ref.rec.events, td = ref.s.touchdown.t, at = (t) => directorCamera(t, e);
  assert.deepEqual([at(5), at(td - 6), at(td), at(td + 2.9), at(td + 3.1)], ['chase', 'side', 'wheel', 'wheel', 'chase']); assert.equal(directorCamera(5, []), 'chase');
  assert.ok(directorSpeed(td, e) < 1 && directorSpeed(td - 3, e) === 1 && directorSpeed(td + 3, e) === 1 && directorSpeed(5, []) === 1);
});

const THREE = await import('three'), { buildA320, setControls } = await import('../src/labs/shared/three/aircraft.js'), { bakeStatic } = await import('../src/labs/ldg/view3d/replay-scene.js');
check('the model of the replay, its fixed parts joined, still moves every control', () => {
  const m = bakeStatic(THREE, buildA320(THREE)), door = m.userData.surfaces.reverserL0; setControls(m, { reverse: 1, spoilers: 1, flaps: 35, gear: true });
  assert.ok(door.rotation.x > 0.5 && door.geometry.attributes.position.count > 0); let root = door; while (root.parent) root = root.parent; assert.equal(root, m);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
