// Checks for the takeoff simulator's lessons, grade, calls, recording and texts. Run from landing-page-svelte/:
//   node scripts/check-tko-content.mjs
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { CONTROLS, keyCaps, padName } from '../src/labs/tko/content/controls.js';
import { LESSONS, lessonAfter, LEVELS, OUTCOMES, TAKEOFF_CUES, USES } from '../src/labs/tko/content/lessons.js';
import { TIPS } from '../src/labs/tko/content/tips.js';
import { TEXT } from '../src/labs/tko/content/debrief.js';
import { UI } from '../src/labs/tko/i18n.js';
import { V } from '../src/labs/tko/lib/aircraft-737.js';
import { CALLS, createSounds } from '../src/labs/tko/lib/callouts.js';
import { createEvents } from '../src/labs/tko/lib/events.js';
import { createLessonRun } from '../src/labs/tko/lib/lesson-run.js';
import { PILOTS } from '../src/labs/tko/lib/pilot.js';
import { loadLessons, loadProgress, saveLesson, saveProgress } from '../src/labs/tko/lib/progress.js';
import { applyScenario } from '../src/labs/tko/lib/scenarios.js';
import { createInitialState } from '../src/labs/tko/lib/schema.js';
import { BANDS, FAULT_IDS, letterFor, scoreTakeoff, WEIGHTS } from '../src/labs/tko/lib/scoring.js';
import * as S from '../src/labs/tko/lib/sim.js';
import { createReplayState, createTape, stateAt, TKO_FIELDS } from '../src/labs/tko/lib/tape.js';
import { directorView, MARKS, REPLAY_CAMERAS, rigFor } from '../src/labs/tko/lib/cameras.js';
import { touchAction } from '../src/labs/tko/lib/touch-action.js';
import { DEFAULT_KEYS, STANDARD_GAMEPAD } from '../src/labs/shared/input/bindings.js';
import { createRecorder } from '../src/labs/shared/replay/recorder.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const { DT } = S, LANGS = /** @type {const} */ (['es', 'en']);
const both = (o, what) => { for (const l of LANGS) assert.ok(typeof o?.[l] === 'string' && o[l].trim(), `${what}.${l} is empty`); };
const shape = (o) => (Array.isArray(o) ? o.map(shape) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, shape(v)])) : typeof o);

/** Flies as the page does. @param {{ lesson?: any, scenario?: string, pilot?: (s: any) => void, each?: (s: any) => void, tMax?: number }} o */
function take({ lesson, scenario = lesson?.scenario ?? 'calm', pilot = (s) => PILOTS.takeoff(s, DT), each, tMax = 300 }) {
  const s = createInitialState(); s.assist.rudder = lesson?.rudderAssist !== false; applyScenario(s, scenario, { start: lesson?.start, endFt: lesson?.endFt });
  const run = createLessonRun(lesson ?? { cues: TAKEOFF_CUES }), rec = createRecorder({ fields: TKO_FIELDS }), tape = createTape(rec), events = createEvents((e) => rec.mark(e.id, e.t, e.data)), said = [], t0 = s.t;
  tape.begin(s);
  while (!s.outcome && !(lesson && run.verdict) && s.t - t0 < tMax) { pilot(s); S.step(s, DT); run.tick(s, DT); if (run.cue !== said.at(-1)) said.push(run.cue); tape.feed(s); events.update(s); each?.(s); }
  const result = s.outcome ? scoreTakeoff({ recorder: rec, outcome: s.outcome, wind: s.wind }) : null;
  if (lesson?.exam && result) run.close(result.grade === 'A' || result.grade === 'B', s.outcome);
  return { s, run, rec, result, said, verdict: run.verdict, seconds: s.t - t0 };
}
const takeoff = (change = (/** @type {any} */ _s) => {}) => (s) => { PILOTS.takeoff(s, DT); change(s); };

console.log('Lessons');
const rows = CONTROLS.flatMap((g) => g.rows), does = (r) => [r.does].flat(), ids = (b) => [b ?? []].flat().map((a) => a.replace(/[+-]$/, ''));
check('structure, and texts in both languages', () => {
  assert.deepEqual(LESSONS.map((l) => l.id), ['roll', 'rotate', 'gear', 'clean', 'rejectLow', 'rejectV1', 'crosswind', 'exam']); assert.deepEqual(LESSONS.map((l) => l.level), LESSONS.map((l) => l.level).sort());
  for (const [id, u] of Object.entries(USES)) assert.ok(rows.some((r) => r.keys?.includes(u.key) && r.pad?.includes(u.pad)), id);
  for (const l of LEVELS) { both(l.name, `level ${l.id}`); assert.ok(LESSONS.some((x) => x.level === l.id)); }
  for (const [id, o] of Object.entries(OUTCOMES)) both(o, id);
  TAKEOFF_CUES.forEach((c, i) => both(c.say, `takeoff ${i}`));
  for (const l of LESSONS) {
    for (const k of ['name', 'task', 'why']) both(l[k], `${l.id}.${k}`);
    l.cues.forEach((c, i) => { both(c.say, `${l.id}.cues.${i}`); if (c.use) assert.ok(USES[c.use]); }); assert.ok(l.cues.at(-1).when({}, {}), `${l.id}: the last prompt must always apply`);
    for (const [id, o] of Object.entries(l.fails ?? {})) both(o, `${l.id}.${id}`);
    for (const a of l.uses) assert.ok(rows.some((r) => does(r).includes(a)), `${l.id}: ${a}`);
    assert.ok(PILOTS[l.pilot]);
  }
  assert.equal(lessonAfter('exam'), null); assert.equal(lessonAfter('roll'), LESSONS[1]);
});
for (const l of LESSONS) {
  check(`${l.id}: its demonstration passes, with prompts`, () => { const r = take({ lesson: l, pilot: (s) => PILOTS[l.pilot](s, DT, l) }); assert.equal(r.verdict, 'ok'); assert.ok(r.said.length >= 2, `${r.said}`); if (l.result) both(l.result(r.s, r.run.ctx), l.id); return `${r.seconds.toFixed(0)} s, prompts ${r.said.join(' ')}`; });
  check(`${l.id}: hands off, it fails with a reason`, () => { const v = take({ lesson: l, pilot: () => {} }).verdict; assert.ok(v && v !== 'ok', `${v}`); both(l.fails?.[v] ?? OUTCOMES[v], v); return v; });
}
check('each typical mistake gets its own reason', () => {
  const lesson = (id) => LESSONS.find((l) => l.id === id), cut = (kt, back = -1) => (s) => { if (s.phase === 'reject' || s.ias >= kt) { S.setLever(s, s.gs < back ? 1 : 0); S.setBrakes(s, 1, 1); S.setStick(s, 0, 0); } };
  let off = 0;
  const cases = [
    ['roll', takeoff((s) => { S.setRudder(s, 0); }), 'side'], ['roll', takeoff(cut(50)), 'cut'],
    ['rotate', takeoff((s) => { if (s.onGround) S.setStick(s, s.ias > V.vr - 14 ? 0.45 : 0, 0); }), 'early'], ['rotate', takeoff((s) => { if (s.radioAlt < 50) S.setStick(s, s.ias > V.vr ? 1 : 0, 0); }), 'tailStrike'],
    ['rotate', takeoff((s) => { if (s.onGround) S.setStick(s, s.ias > V.vr ? 0.2 : 0, 0); }), 'slow'], ['rotate', takeoff((s) => { if (s.onGround && s.ias < V.vr + 15) S.setStick(s, 0, 0); }), 'lateStart'],
    ['gear', takeoff((s) => { S.setGear(s, true); }), 'forgot'], ['gear', takeoff((s) => { if (s.radioAlt > 250) S.setStick(s, -0.8, 0); }), 'sank'],
    ['clean', takeoff((s) => { S.setFlaps(s, 1); }), 'low'], ['clean', takeoff((s) => { if (s.radioAlt > 1050) S.setFlaps(s, 1); }), 'tooSlow'], ['clean', takeoff((s) => { S.setFlaps(s, 3); }), 'high'],
    ['rejectLow', takeoff(cut(40)), 'early'], ['rejectLow', takeoff(cut(90)), 'slow'], ['rejectV1', takeoff(cut(120, 60)), 'again'],
    ['crosswind', takeoff((s) => { S.setRudder(s, 0); }), 'side'], ['exam', takeoff((s) => { S.setGear(s, true); S.setFlaps(s, 3); if (s.onGround) { S.setStick(s, s.ias > V.vr + 14 ? 0.24 : 0, 0); } else if (s.radioAlt < 1000 && s.t > off) S.setStick(s, s.pitch > 9 ? -0.2 : s.stick.pitch, 0); }), 'grade'],
  ];
  const wrong = cases.flatMap(([id, pilot, want]) => { const l = lesson(id), v = take({ lesson: l, pilot }).verdict; both(l.fails?.[want] ?? OUTCOMES[want], want); return v === want ? [] : [`${id}: ${v}, expected ${want}`]; });
  assert.deepEqual(wrong, []); return `${cases.length} mistakes`;
});

console.log('Grade');
const ref = take({});
check('weights add up to 100 and every band is ordered', () => {
  assert.equal(Object.values(WEIGHTS).reduce((a, b) => a + b), 100); assert.deepEqual(Object.keys(WEIGHTS).sort(), Object.keys(BANDS).sort());
  for (const [id, b] of Object.entries(BANDS)) { const at = (x) => (Array.isArray(x) ? x : [-x, x]), [a, c, e] = [b.A, b.B, b.C].map(at); assert.ok(a[0] >= c[0] && c[0] >= e[0] && a[1] <= c[1] && c[1] <= e[1], id); }
  for (const [v, l] of [[-1, 'A'], [7.1, 'B'], [-4.1, 'C'], [17.1, 'D']]) assert.equal(letterFor(BANDS.start, v), l);
});
check('the reference pilot gets an A in every category', () => { assert.equal(ref.result.grade, 'A'); assert.deepEqual(Object.keys(ref.result.categories).sort(), Object.keys(WEIGHTS).sort()); for (const [k, x] of Object.entries(ref.result.categories)) assert.equal(x.letter, 'A', k); assert.deepEqual(ref.result.faults, []); return `${ref.result.score}`; });
check('each mistake lowers its own category and names it', () => {
  const pull = (from, yoke) => (s) => { if (s.onGround) S.setStick(s, s.ias >= from && (s.pitch < 9 || yoke < 0.6) ? yoke : 0, 0); };
  const cases = [
    ['start', 'rotEarly', pull(V.vr - 10, 0.45)], ['rate', 'rateFast', pull(V.vr, 0.72)], ['rate', 'rateSlow', pull(V.vr, 0.2)], ['start', 'rotLate', pull(V.vr + 12, 0.5)],
    ['gear', 'gearForgot', (s) => S.setGear(s, true)], ['flaps', 'flapsGround', (s) => { if (s.ias > 100 && s.onGround) S.setFlaps(s, 1); }], ['flaps', 'flapsLow', (s) => { if (s.radioAlt > 500) S.setFlaps(s, Math.min(s.flapSel, 1)); }], ['flaps', 'flapsForgot', (s) => S.setFlaps(s, 3)],
  ], notes = [];
  for (const [category, fault, change] of cases) {
    const r = take({ pilot: takeoff(change) }), x = r.result?.categories[category];
    if (r.result.outcome === 'tailStrike') { assert.equal(fault, 'rateFast'); continue; }
    assert.ok(x && x.letter !== 'A', `${fault}: ${category} ${x?.value} ${x?.letter}`); assert.ok(r.result.faults.includes(fault), `${fault}: ${r.result.faults}`); assert.ok(r.result.score < 100); notes.push(`${fault} ${x.letter}`);
  }
  const wind = take({ scenario: 'xwind10', pilot: (s) => { s.assist.rudder = false; PILOTS.takeoff(s, DT); if (s.ias < 90) S.setRudder(s, 0); } });
  assert.ok(wind.result.faults.some((f) => ['offCentre', 'offRunway'].includes(f)), `${wind.result.faults}`);
  return notes.join(', ');
});
check('a tail strike and a rejected takeoff have no grade; an overrun is a D', () => {
  const strike = take({ pilot: takeoff((s) => { if (s.onGround) S.setStick(s, s.ias >= V.vr - 20 ? 1 : 0, 0); }) }).result; assert.equal(strike.outcome, 'tailStrike'); assert.equal(strike.grade, null); assert.equal(strike.faults[0], 'tailStrike');
  const stop = take({ pilot: (s) => PILOTS.reject(s, DT, { warnKt: 80 }) }).result; assert.equal(stop.outcome, 'stopped'); assert.equal(stop.grade, null);
  const end = take({ pilot: (s) => { S.setLever(s, 1); S.setStick(s, -0.5, 0); } }).result; assert.equal(end.outcome, 'overrun'); assert.equal(end.grade, 'D');
});
check('every fault has a tip and every result a title, in both languages', () => {
  assert.deepEqual(Object.keys(TIPS).sort(), [...FAULT_IDS].sort()); for (const [id, x] of Object.entries(TIPS)) for (const l of LANGS) for (const k of ['title', 'what', 'fix']) assert.ok(x[l][k], `${id}.${l}.${k}`);
  assert.deepEqual(shape(TEXT.es), shape(TEXT.en)); for (const l of LANGS) { for (const o of ['complete', 'stopped', 'crash', 'tailStrike', 'offRunway', 'overrun', 'gearUp']) assert.ok(TEXT[l].outcome[o]); for (const k of Object.keys(WEIGHTS)) assert.ok(TEXT[l].cat[k]); for (const m of MARKS) assert.ok(TEXT[l].events[m], m); for (const c of ['director', ...REPLAY_CAMERAS]) assert.ok(TEXT[l].cameras[c], c); }
});
check('progress and finished lessons are stored, and rubbish is dropped', () => {
  const data = {}, store = /** @type {any} */ ({ getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } }), known = (id) => id === 'calm' || id === 'roll';
  let best = saveProgress({}, 'calm', { grade: 'B', score: 80 }, store); best = saveProgress(best, 'calm', { grade: 'C', score: 60 }, store); assert.deepEqual(best.calm, { grade: 'B', score: 80, n: 2 }); assert.deepEqual(loadProgress(known, store), best); assert.equal(saveProgress(best, 'calm', { grade: null, score: 0 }, store), best);
  assert.deepEqual(saveLesson({}, 'roll', store), { roll: true }); assert.deepEqual(loadLessons(known, store), { roll: true });
  for (const raw of ['x', '[]', 'null', '{"nope":true,"roll":1}']) { data['qubits.tko.lessons.v1'] = data['qubits.tko.progress.v1'] = raw; assert.deepEqual(loadLessons(known, store), {}); assert.deepEqual(loadProgress(known, store), {}); }
});

console.log('Calls and noises');
check('the calls come once each and in order', () => {
  const said = ref.rec.events.map((e) => e.id).filter((id) => CALLS.includes(id)); assert.deepEqual(said, ['kt80', 'v1', 'rotate', 'positiveRate', 'gearUp', 'flapsUp']);
});
check('after the thrust is cut in a reject nothing else is called', () => {
  const r = take({ pilot: (s) => PILOTS.reject(s, DT, { warnKt: 100 }) }), at = r.rec.events.findIndex((e) => e.id === 'reject'); assert.ok(at > 0); assert.deepEqual(r.rec.events.slice(at + 1).filter((e) => CALLS.includes(e.id)), []);
});
check('every call has a caption in both languages and a clip; the clips are under 25 kB', () => {
  const dir = new URL('../src/labs/tko/audio/voice/', import.meta.url), files = readdirSync(dir), size = files.reduce((n, f) => n + statSync(new URL(f, dir)).size, 0);
  assert.deepEqual(files.map((f) => f.replace('.mp3', '')).sort(), [...CALLS].sort()); for (const l of LANGS) for (const id of CALLS) assert.ok(UI[l].captions[id], `${l}.${id}`); assert.ok(size < 25000, `${size}`); return `${(size / 1000).toFixed(1)} kB`;
});
check('noises: gear locked in a takeoff; spoilers and reverse in a reject; none on a jump of the replay', () => {
  const heard = (o) => { const ids = [], feed = createSounds((id) => ids.push(id)); take({ ...o, each: feed }); return ids; };
  assert.deepEqual(heard({}), ['nose']); assert.deepEqual(heard({ pilot: (s) => PILOTS.reject(s, DT, { warnKt: 110 }) }).sort(), ['reverse', 'spoilers']);
  const ids = [], feed = createSounds((id) => ids.push(id)), s = createInitialState(); feed(s); feed({ ...s, t: 50, gear: 0, spoilers: 1, outcome: 'crash' }); assert.deepEqual(ids, []);
});

console.log('Controls');
check('every listed key and button does what the row says, and every one that acts is listed', () => {
  for (const r of rows) {
    for (const code of r.keys ?? []) assert.ok(ids(DEFAULT_KEYS[code]).some((a) => does(r).includes(a)), `${r.en}: ${code}`);
    for (const b of r.pad ?? []) if (typeof b === 'number') assert.ok(ids(STANDARD_GAMEPAD.buttons[b]).some((a) => does(r).includes(a)), `${r.en}: ${b}`);
    for (const l of LANGS) { assert.ok(r[l]); if (r.note) assert.ok(r.note[l]); for (const c of r.keys ?? []) for (const cap of keyCaps(c, l)) assert.ok(cap && !/^(Key|Digit|Arrow)/.test(cap)); for (const b of r.pad ?? []) assert.ok(!/undefined/.test(padName(b, l))); }
  }
  const UNUSED = new Set(['speedbrake', 'spoilersArm', 'athrToggle', 'apDisconnect', 'lookX', 'lookY', 'viewReset', 'aidsToggle', 'mouseYoke']);
  for (const [code, bound] of Object.entries(DEFAULT_KEYS)) for (const a of ids(bound)) if (!UNUSED.has(a)) assert.ok(rows.some((r) => does(r).includes(a) && r.keys?.includes(code)), `${code} → ${a}`);
  for (const [b, bound] of Object.entries(STANDARD_GAMEPAD.buttons)) for (const a of ids(bound)) if (!UNUSED.has(a)) assert.ok(rows.some((r) => does(r).includes(a) && r.pad?.includes(Number(b))), `${b} → ${a}`);
});
check('the touch button offers what comes next, through a takeoff and a reject', () => {
  const seen = (pilot) => { const list = []; take({ pilot, each: (s) => { const a = touchAction(s); if (a !== list.at(-1)) list.push(a); } }); return list; };
  const all = seen(undefined); assert.deepEqual(all, ['idle', null, 'gear', null, 'flaps', null, 'flaps', null]); const s = createInitialState(); applyScenario(s, 'calm'); assert.equal(touchAction(s), 'toga');
  assert.deepEqual(seen((x) => PILOTS.reject(x, DT, { warnKt: 70 })), ['idle', 'brake']); for (const l of LANGS) for (const id of ['toga', 'idle', 'gear', 'flaps', 'brake']) assert.ok(UI[l].touchDo[id]);
});
check('both languages have the same texts', () => { assert.deepEqual(shape(UI.es), shape(UI.en)); });

console.log('Replay');
check('a recorded takeoff plays back within 0.1 m and 0.1°, with the same phase and levers', () => {
  const kept = [], r = take({ scenario: 'xwind10', each: (s) => { if (Math.round(s.t / DT) % 41 === 0) kept.push(structuredClone(s)); } }), out = createReplayState(r.s.wind); let far = 0, turn = 0, n = 0;
  for (const k of kept) {
    if (k.t < 0.2 || k.t > r.rec.t1 - 0.2) continue; n++; stateAt(r.rec, k.t, out); far = Math.max(far, Math.abs(out.along - k.along), Math.abs(out.cross - k.cross), Math.abs(out.h - k.h)); turn = Math.max(turn, Math.abs(out.pitch - k.pitch), Math.abs(out.bank - k.bank), Math.abs(((out.hdg - k.hdg + 540) % 360) - 180));
    assert.ok(Math.abs(out.ias - k.ias) < 0.2 && Math.abs(out.n1 - k.n1) < 1, `${out.ias} ${k.ias}`); if (Math.round(k.t * 10) % 7 === 0) { assert.equal(out.flapSel, k.flapSel); assert.equal(out.gearSel, k.gearSel); }
  }
  assert.ok(n > 200); assert.ok(far < 0.1, `${far} m`); assert.ok(turn < 0.1, `${turn}°`); return `${(far * 100).toFixed(1)} cm, ${turn.toFixed(3)}°, ${r.rec.n} rows`;
});
check('marks are in the recording, and the automatic direction shows the rotation from the tail', () => {
  const at = (id) => ref.rec.events.find((e) => e.id === id).t; for (const id of ['rotate', 'liftoff', 'ft35', 'gearUp', 'flapsUp']) assert.ok(MARKS.includes(id) && at(id) > 0, id);
  assert.equal(directorView(1, ref.rec.events), 'chase'); assert.equal(directorView(at('liftoff') - 1, ref.rec.events), 'tail'); assert.ok(REPLAY_CAMERAS.includes(directorView(at('liftoff') + 4, ref.rec.events)));
});
check('no camera goes underground, and all of them look at the aircraft', () => {
  const s = createReplayState({ dir: 0, kt: 0, gust: 0 }), rig = { pos: [0, 0, 0], target: [0, 0, 0], fov: 45 };
  for (const t of [0.5, 20, ref.rec.events.find((e) => e.id === 'liftoff').t, 60]) { stateAt(ref.rec, t, s); for (const id of REPLAY_CAMERAS) { rigFor(id, s, { hdg: S.RUNWAY.hdg, along: 1100, orbit: { yaw: 200, pitch: -30, dist: 60 }, lagHdg: s.hdg }, rig); assert.ok(rig.pos.every(Number.isFinite) && rig.pos[2] >= 0.8, `${id} ${rig.pos}`); assert.ok(Math.hypot(rig.target[0] - s.x, rig.target[1] - s.y) < 30, id); assert.ok(rig.fov >= 3 && rig.fov <= 60, `${id} ${rig.fov}`); } }
});

console.log(`\n${passed} ok, ${failed} failed`);
process.exit(failed ? 1 : 0);
