// Manoeuvres of the C172 simulator: the shared run engine, the instructor and the graded manoeuvres (plain node:assert).
// Run from landing-page-svelte/:  node scripts/check-c172-maneuvers.mjs
import assert from 'node:assert/strict';
import { createInitialState } from '../src/labs/c172/lib/schema.js';
import { applyScenario } from '../src/labs/c172/lib/scenarios.js';
import { step } from '../src/labs/c172/lib/sim.js';
import { applyCommand, instructor } from '../src/labs/c172/lib/instructor.js';
import { createBestStore, createRun, deviation, inTol, scoreRun } from '../src/labs/shared/maneuvers/run.js';

import { AXES, best, ERRORS, MANEUVERS, setupManeuver, TIPS, tolOf } from '../src/labs/c172/lib/maneuvers.js';
import { PARTS } from '../src/labs/c172/content/parts.js';

const DT = 1 / 60;
let passed = 0;
const failures = [];
function check(name, fn) {
  try { const v = fn(); passed++; console.log(`  ok   ${name}${v ? ` (${v})` : ''}`); } catch (e) { failures.push(name); console.log(`  FAIL ${name}\n       ${String(e.message).split('\n').join('\n       ')}`); }
}
const within = (v, lo, hi, what) => assert.ok(v >= lo && v <= hi, `${what}: ${v} not in ${lo}…${hi}`);
const angle = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
const fresh = (id) => applyScenario(createInitialState(), id);
const fly = (s, seconds, target, each) => { for (let i = 0; i < seconds / DT && !s.crashed; i++) { applyCommand(s, instructor(s, typeof target === 'function' ? target(s) : target, DT)); step(s, DT); if (each?.(s)) return true; } return false; };

console.log('run engine');
const fake = (over = {}) => ({ alt: 1000, ias: 100, hdg: 0, bank: 0, vs: 0, ...over });
const two = { id: 'x', maxTime: 10, phases: [{ id: 'a', target: () => ({ alt: 1000 }), score: [], until: (s, c) => c.t >= 2 }, { id: 'b', target: () => ({ alt: 1000, ias: 100 }), score: ['alt', 'ias'], until: (s, c) => c.t >= 4 }] };
const TOL2 = { alt: 100, ias: { lo: 5, hi: 10 } };
const engine = (man, state) => { const r = createRun(man, { axes: ['alt', 'ias'] }); for (let i = 0; i < 1200 && !r.ended; i++) r.tick(state(i * DT), DT); return r; };
check('phases advance and samples come every 0.2 s', () => { const r = engine(two, () => fake()); assert.ok(r.complete); within(r.time, 5.9, 6.1, 's'); within(r.samples.length, 29, 31, 'samples'); assert.equal(scoreRun(r, { tol: TOL2 }).grade, 'A'); });
check('running out of time is a D', () => { const r = engine({ ...two, maxTime: 3 }, () => fake()); assert.ok(r.ended && !r.complete); assert.equal(scoreRun(r, { tol: TOL2 }).grade, 'D'); });
check('asymmetric tolerance', () => { assert.ok(inTol(8, TOL2.ias) && !inTol(-8, TOL2.ias)); assert.equal(scoreRun(engine(two, () => fake({ ias: 108 })), { tol: TOL2 }).axes.ias.pct, 100); assert.equal(scoreRun(engine(two, () => fake({ ias: 92 })), { tol: TOL2 }).axes.ias.pct, 0); });
check('a broken rule costs one grade, once', () => assert.equal(scoreRun(engine({ ...two, rules: () => 'oops' }, () => fake()), { tol: TOL2 }).grade, 'B'));
check('headings wrap', () => assert.equal(deviation({ hdg: 355 }, { hdg: 5 }, 'hdg'), -10));
check('best grades: the better one stays, unknown ids go', () => {
  const data = {}, storage = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } }, st = createBestStore('k', (id) => id === 'x');
  let b = st.save({}, 'x', 'B', storage); b = st.save(b, 'x', 'C', storage); assert.equal(b.x, 'B'); data.k = JSON.stringify({ x: 'B', y: 'A', z: 'Q' }); assert.deepEqual(st.load(storage), { x: 'B' });
});

console.log('instructor');
check('holds 3,000 ft, 100 kt and heading 090 for 60 s', () => { const s = fresh('cruise'); fly(s, 60, { alt: 3000, ias: 100, hdg: 90 }, () => { within(s.alt, 2950, 3050, 'alt'); within(s.ias, 97, 103, 'ias'); within(s.hdg, 87, 93, 'hdg'); }); });
check('climbs at 74 kt', () => { const s = fresh('cruise'); fly(s, 40, { law: 'climb', ias: 74, hdg: 90 }); fly(s, 40, { law: 'climb', ias: 74, hdg: 90 }, () => { within(s.ias, 71, 77, 'ias'); }); });
check('turns to 180 and rolls out', () => { const s = fresh('cruise'); let worst = 0; fly(s, 60, { alt: 3000, ias: 100, hdg: 180 }, () => { worst = Math.max(worst, Math.abs(s.alt - 3000)); }); within(Math.abs(angle(s.hdg, 180)), 0, 5, 'hdg'); within(worst, 0, 80, 'altitude error'); return `±${worst.toFixed(0)} ft`; });
const land = (s) => fly(s, 260, () => (s.onGround || s.agl < 22 ? { law: 'flare' } : { law: 'approach', ias: 65, flaps: 30 }), () => s.onGround && s.gs < 0.5);
function checkLanding(s) { assert.ok(land(s), `did not stop: crashed ${s.crashed}, ${JSON.stringify(s.touchdown)}`); const d = s.touchdown; assert.ok(['smooth', 'firm'].includes(d.kind), d.kind); within(Math.abs(d.cross), 0, 8, 'centre line'); within(d.along, 100, 700, 'past the threshold'); within(s.x, 100, 1585, 'stops on the runway'); return `${d.vs.toFixed(0)} ft/min at ${d.along.toFixed(0)} m, ${d.ias.toFixed(0)} kt, pitch ${d.pitch.toFixed(1)}°`; }
check('lands from 3 NM', () => checkLanding(fresh('final')));
check('lands from off the path and the centre line', () => { const s = fresh('final'); s.y = 200; s.alt += 150; return checkLanding(s); });
check('takes off and climbs to 1,045 ft', () => { const s = fresh('runway'); let off = 0; assert.ok(fly(s, 180, { law: 'takeoff', ias: 74, hdg: 90 }, () => { if (!s.onGround && !off) off = s.ias; return s.alt >= 1045; }), `crashed ${s.crashed}`); within(s.ias, 69, 79, 'ias'); within(Math.abs(s.y), 0, 15, 'off the centre line'); return `lift-off at ${off.toFixed(0)} kt`; });
check('stalls and recovers', () => { const s = fresh('cruise'); assert.ok(fly(s, 90, { law: 'stall', alt: 3000, hdg: 90 }, () => s.stalled), 'no stall'); const a = s.alt; let low = a; fly(s, 25, { law: 'recover', hdg: 90 }, () => { low = Math.min(low, s.alt); }); within(a - low, 0, 250, 'ft lost'); assert.ok(!s.stalled && s.vs > 100, `V/S ${s.vs}`); return `${(a - low).toFixed(0)} ft lost`; });

console.log('manoeuvres');
const both = (t, what) => assert.ok(t?.es?.trim() && t?.en?.trim(), `${what}: ES and EN needed`);
check('content', () => {
  assert.deepEqual(MANEUVERS.map((m) => m.id), ['level', 'climb', 'descent', 'turn', 'steep', 'slow', 'stall', 'takeoff', 'landing', 'xwindTakeoff', 'xwindLanding']);
  for (const m of MANEUVERS) {
    both(m.name, m.id); both(m.brief, m.id); both(m.why, m.id);
    assert.equal(new Set(m.phases.map((p) => p.id)).size, m.phases.length, `${m.id}: repeated phase`);
    for (const p of m.phases) {
      both(p.say, `${m.id}/${p.id}`); for (const id of p.scan) assert.ok(PARTS[id], `${m.id}/${p.id}: no part ${id}`);
      const target = p.target({ start: { hdg: 90, alt: 3000, ias: 100, bank: 0 } }); for (const a of p.score) { assert.ok(AXES.includes(a)); assert.ok(target[a] != null, `${m.id}/${p.id}: ${a} is graded without a target`); }
    }
  }
  for (const a of AXES) { both(TIPS[a].low, a); both(TIPS[a].high, a); }
  for (const [k, t] of Object.entries(ERRORS)) both(t, k);
});
/** Flies a manoeuvre to its end with the instructor, or without touching anything. */
function perform(man, hands) {
  const s = createInitialState(); setupManeuver(s, man);
  const run = createRun(man, { axes: AXES });
  while (!run.ended && !s.crashed) { if (hands) applyCommand(s, instructor(s, run.view(s).target, DT)); step(s, DT); run.tick(s, DT); }
  for (const e of run.errors) assert.ok(ERRORS[e], `no text for the error ${e}`);
  return scoreRun(run, { tol: tolOf(man) });
}
for (const man of MANEUVERS) {
  check(`the instructor flies ${man.id}`, () => { const r = perform(man, true); assert.ok(r.complete, `incomplete after ${r.time.toFixed(0)} s`); assert.ok(['A', 'B'].includes(r.grade), JSON.stringify(r)); return `${r.grade}, ${r.time.toFixed(0)} s, ${Object.entries(r.axes).map(([a, x]) => `${a} ${x.pct} %`).join(', ')}`; });
  check(`hands off, ${man.id} does not get an A`, () => assert.notEqual(perform(man, false).grade, 'A'));
}
check('best grades are stored', () => { const data = {}, st = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } }; best.save({}, 'level', 'B', st); assert.deepEqual(best.load(st), { level: 'B' }); assert.ok(data['qubits.c172.maneuvers.v1']); });

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
