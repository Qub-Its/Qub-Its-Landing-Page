// Content of the C172 simulator: texts in both languages, numbers that agree with the aeroplane, and lessons that can be
// solved (plain node:assert). Run from landing-page-svelte/:  node scripts/check-c172-content.mjs
import assert from 'node:assert/strict';
import { PARTS } from '../src/labs/c172/content/parts.js';
import { GLOSSARY, glossHtml } from '../src/labs/c172/content/glossary.js';
import { GUIDE, KEYS, SPEEDS } from '../src/labs/c172/content/guide.js';
import { createRunner, LESSONS, LEVELS, loadProgress, newCtx, saveProgress, setupLesson, tasksOf } from '../src/labs/c172/content/lessons.js';
import { UI } from '../src/labs/c172/i18n.js';
import { V } from '../src/labs/c172/lib/aircraft.js';
import { createInitialState } from '../src/labs/c172/lib/schema.js';
import { SCENARIO_LIST } from '../src/labs/c172/lib/scenarios.js';
import { step } from '../src/labs/c172/lib/sim.js';
import { applyCommand, instructor } from '../src/labs/c172/lib/instructor.js';

const DT = 1 / 60;
let passed = 0;
const failures = [];
function check(name, fn) {
  try { const v = fn(); passed++; console.log(`  ok   ${name}${v ? ` (${v})` : ''}`); } catch (e) { failures.push(name); console.log(`  FAIL ${name}\n       ${String(e.message).split('\n').join('\n       ')}`); }
}
const text = (v, what) => assert.ok(typeof v === 'string' && v.trim(), `${what} is empty`);
const both = (o, what) => { text(o?.es, `${what}.es`); text(o?.en, `${what}.en`); };

const PART_IDS = ['asi', 'asiWhiteArc', 'asiGreenArc', 'asiYellowArc', 'asiRedLine', 'attitude', 'attHorizon', 'attBankScale', 'attMiniature', 'altimeter', 'altNeedles', 'altKollsman', 'turnCoordinator', 'tcAircraft', 'tcBall', 'headingIndicator', 'hiBug', 'vsi', 'tachometer', 'tachGreenArc', 'flapIndicator', 'trimIndicator', 'stallWarning', 'windshield', 'yoke', 'throttle', 'mixture', 'flapLever', 'trimWheel', 'rudderPedals', 'brakes'];
check('a text for every part, and no more', () => { assert.deepEqual(Object.keys(PARTS).sort(), [...PART_IDS].sort()); for (const [id, p] of Object.entries(PARTS)) for (const l of ['es', 'en']) for (const k of ['title', 'what', 'read', 'why']) text(p[l]?.[k], `${id}.${l}.${k}`); });
check('glossary', () => { assert.ok(GLOSSARY.length >= 30); assert.equal(new Set(GLOSSARY.map((g) => g.id)).size, GLOSSARY.length); const all = GLOSSARY.flatMap((g) => g.a); assert.equal(new Set(all).size, all.length, 'repeated alias'); for (const g of GLOSSARY) { both(g.n, g.id); both(g.d, g.id); } assert.match(glossHtml('una <b> pérdida', 'es'), /&lt;b&gt; <button/); });
check('guide', () => { assert.deepEqual(GUIDE.es.map((s) => s.id), GUIDE.en.map((s) => s.id)); for (const s of [...GUIDE.es, ...GUIDE.en]) { text(s.title, s.id); assert.ok(s.blocks.length); } for (const k of KEYS) both(k, k.keys); });
check('interface texts: same keys in both languages', () => {
  const shape = (o) => (typeof o === 'object' ? Array.isArray(o) ? o.length : Object.fromEntries(Object.keys(o).sort().map((k) => [k, shape(o[k])])) : typeof o); assert.deepEqual(shape(UI.es), shape(UI.en));
});
check('speeds in the texts agree with the aeroplane', () => {
  for (const [id, k] of Object.entries({ VR: 'r', VX: 'x', VY: 'y', VG: 'glide', VA: 'a', VS1: 's1', VS0: 's0', VNO: 'no', VNE: 'ne' })) assert.equal(SPEEDS.find((s) => s.id === id)?.kt, V[k], id);
  const terms = { vr: [V.r], vx: [V.x], vy: [V.y], va: [V.a], vfe: [V.fe10, V.fe], vno: [V.no], vne: [V.ne], vs0: [V.s0, V.s1] };
  for (const [id, speeds] of Object.entries(terms)) for (const l of ['es', 'en']) { const d = GLOSSARY.find((g) => g.id === id).d[l]; assert.deepEqual([...d.matchAll(/(\d+) kt/g)].map((m) => Number(m[1])).sort(), [...speeds].sort(), `${id}.${l}`); }
});

console.log('lessons');
check('structure', () => {
  assert.ok(LESSONS.length >= 17); assert.equal(new Set(LESSONS.map((l) => l.id)).size, LESSONS.length); LEVELS.forEach((l, i) => { assert.equal(l.id, i); both(l.name, l.id); both(l.intro, l.id); assert.ok(tasksOf(i).length); });
  for (const l of LESSONS) {
    for (const k of ['task', 'hint', 'why']) both(l[k], `${l.id}.${k}`); if (l.lost) both(l.lost.say, `${l.id}.lost`); assert.ok(SCENARIO_LIST.some((s) => s.id === l.scenario), l.id); if (l.part) assert.ok(PARTS[l.part], `${l.id}: ${l.part}`);
    assert.notEqual(!!l.check, !!l.quiz, `${l.id}: a check or a quiz`); if (l.quiz) { assert.ok(l.quiz.choices[l.quiz.answer]); l.quiz.choices.forEach((c) => both(c, l.id)); } else assert.ok(l.explain || l.demo, `${l.id}: nobody can prove it can be solved`);
  }
});
check('progress is stored, and rubbish is dropped', () => { const data = {}; globalThis.localStorage = /** @type {any} */ ({ getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } }); saveProgress({ climb: true }); assert.deepEqual(loadProgress(), { climb: true }); data['qubits.c172.progress.v1'] = '{"climb":true,"nope":true,"turn":7}'; assert.deepEqual(loadProgress(), { climb: true }); data['qubits.c172.progress.v1'] = 'x'; assert.deepEqual(loadProgress(), {}); });
for (const l of LESSONS.filter((x) => x.explain)) check(`${l.id}: solved by its own part only`, () => { const r = createRunner(), c = newCtx(), s = createInitialState(); assert.ok(!r.tick(l, s, 0, c).done); c.lastPart = 'windshield'; assert.ok(!r.tick(l, s, 0, c).done); c.lastPart = l.part; assert.ok(r.tick(l, s, 0, c).done); });
/** @returns {number|null} seconds it took, or null */
function solve(l, hands, feet = true) {
  const s = createInitialState(); setupLesson(s, l);
  const r = createRunner(), c = newCtx(); let i = 0, t = 0;
  for (let k = 0; k < l.demo.maxTime / DT && !s.crashed; k++) {
    if (hands) { const p = l.demo.phases[i]; const cmd = instructor(s, p.target({ t }), DT); if (!feet) cmd.rudder = 0; applyCommand(s, cmd); t += DT; step(s, DT); if (p.until?.(s, { t }) && i + 1 < l.demo.phases.length) { i++; t = 0; } } else step(s, DT);
    if (r.tick(l, s, DT, c).done) return k * DT;
  }
  return null;
}
for (const l of LESSONS.filter((x) => x.pedals && x.id !== 'xwindCrab')) check(`${l.id}: not without pedals`, () => assert.equal(solve(l, true, false), null));
check('the automatic rudder does not pass a pedal lesson', () => { const l = LESSONS.find((x) => x.id === 'rudderTakeoff'), s = createInitialState(); setupLesson(s, l); assert.equal(s.autoRudder, false); s.autoRudder = true; s.onGround = false; s.agl = 900; const c = newCtx(); c.liftoff = 60; assert.ok(!createRunner().tick(l, s, DT, c).done); });
for (const l of LESSONS.filter((x) => x.demo)) { check(`${l.id}: the instructor solves it`, () => { const t = solve(l, true); assert.ok(t !== null, 'not solved'); return `${t.toFixed(0)} s`; }); check(`${l.id}: it does not solve itself`, () => assert.equal(solve(l, false), null)); }

check('a takeoff that settles back for a moment still counts from its first lift-off', () => {
  const l = LESSONS.find((x) => x.id === 'takeoff'), r = createRunner(), c = newCtx(), s = (onGround, ias, agl) => ({ onGround, ias, agl, alt: 45 + agl, bank: 0, trim: 0, yoke: { pitch: 0 }, stallWarn: false, stalled: false });
  for (const x of [s(true, 58, 0), s(false, 59, 1), s(true, 61, 0), s(false, 72, 1)]) r.tick(l, x, 0.1, c);
  assert.equal(c.liftoff, 59); assert.ok(!l.lost.when(null, c)); assert.ok(r.tick(l, s(false, 74, 600), 0.1, c).held > 0);
});
check('shortField: brakes released early, no flaps, or lift-off at 45 or 62 kt do not count', () => {
  const l = LESSONS.find((x) => x.id === 'shortField'), at = (o) => ({ onGround: true, ias: 0, gs: 0, agl: 0, alt: 45, bank: 0, trim: 0, rpm: 2300, flapSel: 10, yoke: { pitch: 0 }, stallWarn: false, stalled: false, ...o });
  const fly = ({ rpm = 2300, flapSel = 10, lift = 53, at50 = 57 }) => { const r = createRunner(), c = newCtx(); let done = false; for (const x of [at({ rpm, flapSel }), at({ gs: 5, rpm, flapSel }), at({ onGround: false, ias: lift, agl: 1 }), at({ onGround: false, ias: at50, agl: 51 })]) r.tick(l, x, 0.1, c); for (let i = 0; i < 40; i++) done = r.tick(l, at({ onGround: false, ias: 74, agl: 320 }), 0.1, c).done; return { done, lost: l.lost.when(null, c) }; };
  assert.deepEqual(fly({}), { done: true, lost: false }); for (const bad of [{ rpm: 1200 }, { flapSel: 0 }, { lift: 45 }, { lift: 62 }, { at50: 70 }]) assert.deepEqual(fly(bad), { done: false, lost: true }, JSON.stringify(bad));
});
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) process.exit(1);
