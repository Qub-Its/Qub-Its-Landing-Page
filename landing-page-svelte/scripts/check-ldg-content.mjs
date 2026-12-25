// Checks for the landing simulator's texts and lessons: every control the help lists works and the other way round, and every
// lesson can be passed, by the pilot of its own demonstration, but does not pass itself.
// Run from landing-page-svelte/:  node scripts/check-ldg-content.mjs
import assert from 'node:assert/strict';
import { CONTROLS, keyCaps, padName } from '../src/labs/ldg/content/controls.js';
import { LANDING_CUES, LESSONS, LEVELS, OUTCOMES, USES, lessonAfter } from '../src/labs/ldg/content/lessons.js';
import { UI } from '../src/labs/ldg/i18n.js';
import { createEvents } from '../src/labs/ldg/lib/events.js';
import { createLessonRun, papiWhites } from '../src/labs/ldg/lib/lesson-run.js';
import { PILOTS } from '../src/labs/ldg/lib/pilot.js';
import { loadLessons, saveLesson } from '../src/labs/ldg/lib/progress.js';
import { applyScenario } from '../src/labs/ldg/lib/scenarios.js';
import { createInitialState } from '../src/labs/ldg/lib/schema.js';
import { scoreLanding } from '../src/labs/ldg/lib/scoring.js';
import { DT, RUNWAY, setFlaps, setGear, setLever, setReverse, setStick, step, wheelHeights } from '../src/labs/ldg/lib/sim.js';
import { createTape, LDG_FIELDS } from '../src/labs/ldg/lib/tape.js';
import { AC } from '../src/labs/ldg/lib/aircraft-a320.js';
import { papiState } from '../src/labs/shared/world/runway.js';
import { cleanPrefs } from '../src/labs/ldg/lib/settings.js';
import { createQuality } from '../src/labs/ldg/lib/quality.js';
import { TOUCH_KEYS } from '../src/labs/ldg/content/controls.js';
import { createRecorder } from '../src/labs/shared/replay/recorder.js';
import { GUIDE, GUIDE_FACTS, refsOf } from '../src/labs/ldg/content/guide.js';
import { GLOSSARY, TERM_BY_ID } from '../src/labs/ldg/content/glossary.js';
import { DEFAULT_KEYS, STANDARD_GAMEPAD } from '../src/labs/shared/input/bindings.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const rows = CONTROLS.flatMap((g) => g.rows), ids = (b) => [b ?? []].flat().map((a) => a.replace(/[+-]$/, '')), does = (r) => [r.does].flat();
/** Actions of the shared layer that this simulator does not use (yet), and keys that only repeat a listed one. */
const UNUSED = new Set(['speedbrake', 'apDisconnect', 'trimUp', 'trimDown', 'lookX', 'lookY', 'viewReset', 'aidsToggle', 'mouseYoke']);

check('every listed key and button does what the row says', () => {
  for (const r of rows) {
    for (const code of r.keys ?? []) assert.ok(ids(DEFAULT_KEYS[code]).some((a) => does(r).includes(a)), `${r.en}: ${code}`);
    for (const b of r.pad ?? []) {
      if (b === 'twice4') assert.ok(ids(STANDARD_GAMEPAD.buttons[4]).includes('throttleDown'));
      else if (b === 'both89') assert.ok(STANDARD_GAMEPAD.holds.some((h) => h.buttons.join() === '8,9' && h.action === 'reset'));
      else { const bound = typeof b === 'number' ? STANDARD_GAMEPAD.buttons[b] : STANDARD_GAMEPAD.axes[b.slice(4)]?.action; assert.ok(ids(bound).some((a) => does(r).includes(a)), `${r.en}: ${b}`); }
    }
  }
  return `${rows.length} rows`;
});
check('every key that acts in this simulator is listed', () => {
  let n = 0;
  for (const [code, bound] of Object.entries(DEFAULT_KEYS)) for (const a of ids(bound)) { if (UNUSED.has(a)) continue; n++; assert.ok(rows.some((r) => does(r).includes(a) && r.keys?.includes(code)), `${code} → ${a}`); }
  return `${n} bindings`;
});
check('every controller button that acts is listed', () => {
  for (const [b, bound] of Object.entries(STANDARD_GAMEPAD.buttons)) for (const a of ids(bound)) if (!UNUSED.has(a)) assert.ok(rows.some((r) => does(r).includes(a) && r.pad?.includes(Number(b))), `${b} → ${a}`);
});
check('both languages are complete and every label has a name', () => {
  for (const lang of /** @type {const} */ (['es', 'en'])) {
    for (const g of CONTROLS) assert.ok(g[lang]);
    for (const r of rows) {
      assert.ok(r[lang]); if (r.note) assert.ok(r.note[lang]);
      for (const c of r.keys ?? []) for (const cap of keyCaps(c, lang)) assert.ok(cap && !/^(Key|Digit|Arrow|Bracket)/.test(cap), `${c}: ${cap}`);
      for (const b of r.pad ?? []) assert.ok(padName(b, lang) && !/undefined/.test(padName(b, lang)), String(b));
    }
  }
  const shape = (o) => (Array.isArray(o) ? o.map(shape) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, shape(v)])) : typeof o);
  assert.deepEqual(shape(UI.es), shape(UI.en));
});

check('a phone can do everything that the lessons ask for', () => {
  const screen = new Set([...TOUCH_KEYS, 'pitch', 'roll', 'yaw', 'throttleUp', 'throttleDown', 'throttleIdle']);
  for (const l of LESSONS) { for (const a of l.uses) assert.ok(screen.has(a), `${l.id}: ${a}`); for (const c of l.cues) if (c.use) { const r = rows.find((x) => x.keys?.includes(USES[c.use].key)); assert.ok(does(r).some((a) => screen.has(a)), `${l.id}: ${c.use}`); } }
});
console.log('Settings');
check('preferences: rubbish becomes the default, what is valid stays', () => {
  const d = cleanPrefs({}); assert.deepEqual(d, { athr: true, autobrake: 'MED', quality: 'auto', fov: 0, horizonLock: false, volume: 1, touch: false });
  assert.deepEqual(cleanPrefs({ assists: { athr: false, autobrake: 'LO' }, quality: 'low', fov: 12, horizonLock: true, volume: 0.4, touch: true }), { athr: false, autobrake: 'LO', quality: 'low', fov: 12, horizonLock: true, volume: 0.4, touch: true });
  assert.deepEqual(cleanPrefs({ assists: 3, quality: 'ultra', fov: 900, horizonLock: 1, volume: 'x', touch: 'on' }), { ...d, fov: 20 });
});
check('automatic quality: lowers the sharpness only while that makes the picture faster', () => {
  const run = (msAt, s = 30) => { const q = createQuality(); let t = 0; while (t < s * 1000) { const ms = msAt(q.scale); q.update(ms); t += ms; } return q.scale; };
  assert.equal(run(() => 16.7), 1, 'fast enough'); const slow = run((k) => 8 + 32 * k * k); assert.ok(slow < 0.75 && slow >= 0.4, `${slow}`);
  assert.equal(run(() => 33.3), 1, 'a phone held at 30 frames gains nothing: it stays sharp'); assert.ok(run((k) => 200 * k * k) >= 0.4);
  const q = createQuality(); for (let i = 0; i < 40; i++) q.update(i % 2 ? 900 : 16); assert.equal(q.scale, 1, 'loading hiccups do not count');
});

console.log('Lessons');
const both = (o, what) => { for (const l of ['es', 'en']) assert.ok(typeof o?.[l] === 'string' && o[l].trim(), `${what}.${l} is empty`); };
/** Flies a lesson the way the page does. @param {any} l @param {(s: any) => void} pilot */
function take(l, pilot) {
  const s = createInitialState(); s.assist.rudder = l.rudderAssist !== false;
  applyScenario(s, l.scenario, 1, l.start); if (l.goAroundFt) s.goAroundFt = l.goAroundFt;
  const run = createLessonRun(l), said = [], rec = createRecorder({ fields: LDG_FIELDS }), tape = createTape(rec), events = createEvents((e) => rec.mark(e.id, e.t, e.data)); tape.begin(s);
  while (!run.verdict && s.t < 250) {
    pilot(s); step(s, DT); run.tick(s, DT); if (run.cue !== said.at(-1)) said.push(run.cue);
    tape.feed(s); events.update(s);
    if (l.exam && s.outcome) { const r = scoreLanding({ recorder: rec, outcome: s.outcome, wind: { ...s.wind }, lengthM: RUNWAY.lengthM }); run.close(r.grade === 'A' || r.grade === 'B', s.outcome); }
  }
  return { s, run, said, verdict: run.verdict };
}
const lesson = (id) => LESSONS.find((l) => l.id === id);
check('structure, and texts in both languages', () => {
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, LESSONS.length); assert.deepEqual(LESSONS.map((l) => l.level), LESSONS.map((l) => l.level).sort());
  for (const [id, u] of Object.entries(USES)) assert.ok(rows.some((r) => r.keys?.includes(u.key) && r.pad?.includes(u.pad)), id);
  for (const l of LESSONS) for (const c of l.cues) if (c.use) assert.ok(USES[c.use], `${l.id}: ${c.use}`);
  for (const l of LEVELS) { both(l.name, `level ${l.id}`); assert.ok(LESSONS.some((x) => x.level === l.id)); }
  for (const [id, o] of Object.entries(OUTCOMES)) both(o, id);
  LANDING_CUES.forEach((c, i) => both(c.say, `landing ${i}`));
  for (const l of LESSONS) {
    for (const k of ['name', 'task', 'why']) both(l[k], `${l.id}.${k}`);
    l.cues.forEach((c, i) => both(c.say, `${l.id}.cues.${i}`)); assert.ok(l.cues.at(-1).when({}, {}), `${l.id}: the last prompt must always apply`);
    for (const [id, o] of Object.entries(l.fails ?? {})) both(o, `${l.id}.${id}`);
    for (const a of l.uses) assert.ok(rows.some((r) => does(r).includes(a)), `${l.id}: ${a}`);
    assert.ok(PILOTS[l.pilot], l.id);
  }
  assert.equal(lessonAfter(LESSONS.at(-1).id), null); assert.equal(lessonAfter(LESSONS[0].id), LESSONS[1]);
  return `${LESSONS.length} lessons`;
});
for (const l of LESSONS) {
  check(`${l.id}: its demonstration passes, with prompts`, () => { const r = take(l, PILOTS[l.pilot]); assert.equal(r.verdict, 'ok'); assert.ok(r.said.length >= 2, `${r.said}`); if (l.result) both(l.result(r.s, r.run.ctx), l.id); return `${r.s.t.toFixed(0)} s, prompts ${r.said.join(' ')}${l.result ? `, ${l.result(r.s, r.run.ctx).es}` : ''}`; });
  check(`${l.id}: hands off, it fails with a reason`, () => { const v = take(l, () => {}).verdict; assert.ok(v && v !== 'ok', `${v}`); both(l.fails?.[v] ?? OUTCOMES[v], v); return v; });
}
check('each typical mistake gets its own reason', () => {
  const land = PILOTS.land, away = PILOTS.goAround; let low = false;
  const cases = [
    ['idle', (s) => { land(s); if (s.radioAlt < 60) setLever(s, 0); }, 'early'],
    ['idle', (s) => { const v = s.lever; land(s); if (!s.touchdown) setLever(s, v); }, 'late'],
    ['flare', (s) => { land(s); if (s.radioAlt < 30) setStick(s, 0.1, 0); }, 'hard'],
    ['rollout', (s) => { land(s); setReverse(s, false); }, 'noReverse'],
    ['rollout', (s) => { land(s); if (s.touchdown) setReverse(s, true); }, 'slowReverse'],
    ['goAround', (s) => { away(s); if (s.lever === 1) setFlaps(s, 1); }, 'flaps'],
    ['goAround', (s) => { away(s); if (s.radioAlt < 700) setGear(s, false); }, 'gear'],
    ['crosswind', (s) => { land(s); s.rudder = 0; }, 'crab'],
    ['flare', (s) => { land(s); if (s.radioAlt < 45) low = true; if (low) setStick(s, 0.6, 0); }, 'balloon'],
    ['path', (s) => setStick(s, s.vs < 0 ? 0.3 : 0, 0), 'past'],
    ['exam', (s) => { land(s); if (s.radioAlt < 30) setStick(s, 0.1, 0); }, 'grade'],
  ];
  for (const [id, pilot, want] of cases) assert.equal(take(lesson(id), pilot).verdict, want, `${id}: ${want}`);
  return `${cases.length} mistakes`;
});
check('path: diving through the glide path does not count as staying on it', () => {
  const l = lesson('path'), at = (fpa) => l.hold.ok({ gsDev: 0, fpa }, {}); assert.ok(at(-3) && at(-4)); assert.ok(!at(-7) && !at(0));
});
check('the lights the instructor repeats are the ones on the runway', () => {
  const seen = new Set();
  for (const id of ['path', 'goAround']) take(lesson(id), (s) => { PILOTS.land(s); if (s.radioAlt < 100 || s.touchdown) return; const n = papiWhites(s.gsDev); seen.add(n); assert.equal(n, papiState(RUNWAY, s.along + AC.eye[0], wheelHeights(s).eye), `${s.gsDev}`); });
  assert.ok(seen.size >= 3, `${[...seen]}`);
});
check('finished lessons are stored, and rubbish is dropped', () => {
  const data = {}, store = /** @type {any} */ ({ getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } }), known = (id) => LESSONS.some((l) => l.id === id);
  assert.deepEqual(saveLesson(saveLesson({}, 'path', store), 'flare', store), { path: true, flare: true }); assert.deepEqual(loadLessons(known, store), { path: true, flare: true });
  for (const [raw, want] of [['{"path":true,"nope":true,"flare":1}', { path: true }], ['x', {}], ['[]', {}], ['null', {}]]) { data['qubits.ldg.lessons.v1'] = raw; assert.deepEqual(loadLessons(known, store), want); }
});

console.log('Guide and glossary');
const FIGURES = ['picture', 'papi', 'flare', 'crab'];
check('glossary: unique terms, complete in both languages', () => {
  assert.equal(TERM_BY_ID.size, GLOSSARY.length); assert.ok(GLOSSARY.length >= 40);
  for (const g of GLOSSARY) { both(g.n, g.id); both(g.d, g.id); }
  for (const id of ['vapp', 'vls', 'papi', 'flare', 'crab', 'autobrake', 'retard', 'toga', 'goAround', 'threshold']) assert.ok(TERM_BY_ID.has(id), id);
  for (const l of ['es', 'en']) assert.equal(new Set(GLOSSARY.map((g) => g.n[l])).size, GLOSSARY.length, `repeated name, ${l}`);
  return `${GLOSSARY.length} terms`;
});
check('guide: same shape in both languages, every term and lesson exists', () => {
  assert.equal(new Set(GUIDE.map((s) => s.id)).size, GUIDE.length);
  let refs = 0;
  for (const s of GUIDE) {
    both(s.title, s.id); if (s.lesson) assert.ok(lesson(s.lesson), `${s.id}: ${s.lesson}`);
    assert.ok(s.blocks.length);
    for (const b of s.blocks) {
      if (b.fig) { assert.ok(FIGURES.includes(b.fig), b.fig); both(b.caption, `${s.id}.${b.fig}`); continue; }
      const items = b.p ? [b.p] : b.list; assert.ok(items?.length, s.id);
      for (const it of items) {
        both(it, s.id); const [es, en] = [refsOf(it.es), refsOf(it.en)]; refs += es.length;
        assert.deepEqual([...es].sort(), [...en].sort(), `${s.id}: ${it.en.slice(0, 40)}`);
        for (const id of es) assert.ok(TERM_BY_ID.has(id), `${s.id}: ${id}`);
        for (const l of ['es', 'en']) assert.ok(!/\[\[|\]\]|undefined|NaN/.test(it[l].replace(/\[\[\w+\|[^\]]+\]\]/g, '')), `${s.id}: broken mark in ${it[l]}`);
      }
    }
  }
  return `${GUIDE.length} sections, ${refs} terms explained in place`;
});
check('guide: its figures are the ones the simulator flies', () => {
  const s = createInitialState(); applyScenario(s, 'final15', 1);
  const f = GUIDE_FACTS, near = (v, want, by, what) => assert.ok(Math.abs(v - want) <= by, `${what}: ${v.toFixed(1)}, the guide says ${want}`);
  near(s.speeds.vapp, f.vapp, 0.5, 'approach speed'); near(-s.vs, f.sink, 20, 'sink rate');
  let over = null, path = [];
  while (!s.touchdown && s.t < 100) { PILOTS.land(s); step(s, DT); if (!over && s.along >= 0) over = { wheels: s.radioAlt, eyes: wheelHeights(s).eye / 0.3048 }; path.push([s.along, s.radioAlt]); }
  near(over.wheels, f.wheelsOverThresholdFt, 3, 'wheels over the threshold'); near(over.eyes, f.eyesOverThresholdFt, 3, 'eyes over the threshold');
  near(wheelHeights(s).eye, f.eyesAtTouchdownM, 0.4, 'eyes at touchdown'); near(s.along, f.touchdownM, 40, 'touchdown point');
  assert.ok(s.pitch >= f.pitchAtTouchdown[0] && s.pitch <= f.pitchAtTouchdown[1], `pitch ${s.pitch}`);
  // The drawing of the flare follows the wheels of the demonstration.
  for (const [along, ft] of f.flarePath) { const at = path.find((p) => p[0] >= along) ?? path.at(-1); near(at[1], ft, 4, `height at ${along} m`); }
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
