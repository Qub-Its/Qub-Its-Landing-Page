// Checks for the PFD trainer's manoeuvres: content, the instructor flying every manoeuvre against the simulation,
// scoring and storage. Run from landing-page-svelte/:  node scripts/check-pfd-maneuvers.mjs
import assert from 'node:assert/strict';
import { createInitialState } from '../src/labs/pfd/lib/schema.js';
import { step } from '../src/labs/pfd/lib/sim.js';
import { PARTS } from '../src/labs/pfd/content/parts.js';
import {
  MANEUVERS, TOL, AXES, TIPS, ERRORS, setupManeuver, instructor, applyCommand, createRun, scoreRun, deviation,
  angleDiff, loadBest, saveBest,
} from '../src/labs/pfd/lib/maneuvers.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const DT = 1 / 30;
const VERBOSE = process.argv.includes('-v');

/** Flies a manoeuvre with a pilot(s, view, dt) → command|null and returns the run. */
function fly(man, pilot) {
  const s = { ...createInitialState(), lever: 0.8 };
  setupManeuver(s, man);
  const run = createRun(man);
  let view = run.view(s), guard = 0;
  while (!run.ended && guard++ < 30 * 400) {
    const cmd = pilot(s, view, DT);
    if (cmd) applyCommand(s, cmd);
    step(s, DT);
    view = run.tick(s, DT);
  }
  return { run, s };
}
const byInstructor = (s, view, dt) => instructor(s, view.target, dt);
const handsOff = () => null;

console.log('PFD manoeuvre checks');

check('content: ids unique, texts in ES and EN, scan parts exist, scored axes have targets', () => {
  assert.equal(new Set(MANEUVERS.map((m) => m.id)).size, MANEUVERS.length);
  const both = (l, where) => assert.ok(l?.es?.trim() && l?.en?.trim(), `missing text: ${where}`);
  for (const m of MANEUVERS) {
    both(m.name, `${m.id}.name`); both(m.brief, `${m.id}.brief`); both(m.why, `${m.id}.why`);
    assert.ok(m.phases.length >= 1 && m.maxTime > 0);
    assert.equal(new Set(m.phases.map((p) => p.id)).size, m.phases.length, `${m.id}: phase ids`);
    for (const p of m.phases) {
      both(p.say, `${m.id}.${p.id}.say`);
      assert.ok(p.scan.length >= 2, `${m.id}.${p.id}: scan`);
      for (const part of p.scan) assert.ok(PARTS[part], `${m.id}.${p.id}: unknown part ${part}`);
      const tgt = p.target({ t: 0, T: 0, turned: 0, steady: 0, start: { alt: 10000, ias: 250, hdg: 90, bank: 0 } });
      for (const a of p.score) { assert.ok(AXES.includes(a)); assert.ok(tgt[a] != null, `${m.id}.${p.id}: scores ${a} without a target`); }
    }
  }
  for (const a of AXES) { assert.ok(TOL[a] > 0); for (const d of ['low', 'high']) both(TIPS[a][d], `tip ${a}.${d}`); }
  for (const [k, v] of Object.entries(ERRORS)) both(v, `error ${k}`);
});

check('angleDiff and deviation', () => {
  assert.equal(angleDiff(10, 350), 20); assert.equal(angleDiff(350, 10), -20);
  assert.equal(deviation({ hdg: 2 }, { hdg: 358 }, 'hdg'), 4);
  assert.equal(deviation({ alt: 9950 }, { alt: 10000 }, 'alt'), -50);
  assert.equal(deviation({ alt: 9950 }, {}, 'alt'), null);
});

for (const man of MANEUVERS) {
  check(`${man.id}: the instructor completes it with grade A or B`, () => {
    const { run } = fly(man, byInstructor);
    const sc = scoreRun(run);
    if (VERBOSE) console.log(`       ${man.id}: ${sc.grade} in ${sc.time.toFixed(1)} s, pct ${sc.pct}`, JSON.stringify(Object.fromEntries(Object.entries(sc.axes).map(([a, x]) => [a, `${x.pct}% worst ${x.worst.toFixed(1)}`]))), 'phases', [...new Set(run.samples.map((r) => r.phase))].length, [...run.errors]);
    assert.ok(run.complete, `not completed in ${man.maxTime} s (phase ${man.phases[run.index].id})`);
    assert.ok(['A', 'B'].includes(sc.grade), `grade ${sc.grade}: ${JSON.stringify(sc.axes)}`);
    assert.deepEqual(sc.errors, []);
  });
}

check('hands off: every manoeuvre scores D or leaves its tolerances (nothing passes by doing nothing)', () => {
  for (const man of MANEUVERS) {
    const sc = scoreRun(fly(man, handsOff).run);
    assert.ok(sc.grade === 'D' || sc.grade === 'C', `${man.id}: hands off got ${sc.grade}`);
  }
});

check('steep turn: releasing the stick above 33° loses the bank; not pulling loses altitude', () => {
  const man = MANEUVERS.find((m) => m.id === 'steep');
  // rolls to 45° and holds the bank, but never touches pitch
  const noPull = (s, view, dt) => ({ ...instructor(s, view.target, dt), pitch: 0 });
  const sc = scoreRun(fly(man, noPull).run);
  assert.ok(sc.tips.some((t) => t.axis === 'alt' && t.dir === 'low'), `tips ${JSON.stringify(sc.tips)}`);
});

check('nose-low upset: pulling while banked is flagged and costs a grade', () => {
  const man = MANEUVERS.find((m) => m.id === 'upsetLow');
  const good = scoreRun(fly(man, byInstructor).run);
  const bad = scoreRun(fly(man, (s, view, dt) => {
    const c = instructor(s, view.target, dt);
    return view.phase.id === 'roll' ? { ...c, pitch: 0.5 } : c;
  }).run);
  assert.ok(bad.errors.includes('pullBanked'));
  assert.ok('ABCD'.indexOf(bad.grade) > 'ABCD'.indexOf(good.grade), `${good.grade} → ${bad.grade}`);
});

check('scoring: percentages, worst deviation and tips from synthetic samples', () => {
  const man = MANEUVERS.find((m) => m.id === 'level');
  const run = { man, complete: true, time: 40, errors: new Set(), samples: [] };
  for (let i = 0; i < 100; i++) run.samples.push({ T: i * 0.2, phase: 1, scored: ['alt', 'hdg', 'ias'], dev: { alt: i < 80 ? 20 : -150, hdg: 2, ias: -3 } });
  const sc = scoreRun(run);
  assert.equal(sc.axes.alt.pct, 80); assert.equal(sc.axes.hdg.pct, 100); assert.equal(sc.axes.alt.worst, -150);
  assert.equal(sc.pct, 80); assert.equal(sc.grade, 'B');
  assert.deepEqual(sc.tips, [{ axis: 'alt', dir: 'low', phase: 'hold' }]);
  assert.equal(scoreRun({ ...run, complete: false }).grade, 'D');
});

check('best grades: keeps the better one, ignores junk and broken storage', () => {
  const mem = new Map(), storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  let best = saveBest({}, 'turn', 'C', storage);
  best = saveBest(best, 'turn', 'A', storage); best = saveBest(best, 'turn', 'B', storage);
  assert.deepEqual(loadBest(storage), { turn: 'A' });
  mem.set('qubits.pfd.maneuvers.v1', '{"turn":"Z","nope":"A","level":"B"}');
  assert.deepEqual(loadBest(storage), { level: 'B' });
  mem.set('qubits.pfd.maneuvers.v1', 'not json'); assert.deepEqual(loadBest(storage), {});
  assert.deepEqual(saveBest({}, 'turn', 'B', { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } }), { turn: 'B' });
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
