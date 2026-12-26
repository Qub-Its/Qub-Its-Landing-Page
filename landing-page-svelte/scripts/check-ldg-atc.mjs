// Checks for the landing simulator's tower radio: clips, clearances and when each message is heard.
// Run from landing-page-svelte/:  node scripts/check-ldg-atc.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { aroundFt, clearanceId, frequency, LINES, sayRunway } from '../src/labs/ldg/content/atc.js';
import { AIRPORTS } from '../src/labs/shared/world/airports.js';
import { LESSONS } from '../src/labs/ldg/content/lessons.js';
import { createRadio, QUIET_FT, secondsOf } from '../src/labs/ldg/lib/radio.js';
import { applyScenario, SCENARIO_LIST } from '../src/labs/ldg/lib/scenarios.js';
import { createInitialState } from '../src/labs/ldg/lib/schema.js';
import { PILOTS } from '../src/labs/ldg/lib/pilot.js';
import { DT, RUNWAY, setRunway, step } from '../src/labs/ldg/lib/sim.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const DIR = new URL('../src/labs/ldg/audio/radio/', import.meta.url), PER_FRAME = 4;
const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** Flies a situation with the reference pilot and returns what was heard. */
function listen(id, { seed = 1, change, pilot = 'land', goAroundFt, radio = null } = {}) {
  const s = createInitialState(), heard = [];
  applyScenario(s, id, 1, change); if (goAroundFt) s.goAroundFt = goAroundFt;
  const r = radio ?? createRadio((line, seconds) => heard.push({ id: line?.id ?? null, t: s.t, end: s.t + seconds, ra: s.radioAlt, down: !!s.touchdown }), undefined, seeded(seed));
  r.begin(RUNWAY);
  for (let n = 0; s.t < 260 && !s.outcome; n++) { PILOTS[pilot](s); step(s, DT); if (n % PER_FRAME === 0) r.tick(s, DT * PER_FRAME); for (const h of heard) if (h.endRa === undefined && s.t >= h.end) h.endRa = s.radioAlt; }
  return { heard, s };
}
const HOME = AIRPORTS[0].runway, CHATTER = frequency(HOME).chatter;
const idsOf = (talks) => new Set(talks.flatMap((c) => c.lines.map((l) => l.id))), chatter = idsOf(AIRPORTS.flatMap((a) => frequency(a.runway).chatter));
const ownOf = (f) => [...f.clearances, f.readback, f.around, f.leave];
/** Runs something with each airport in use, and leaves the practice one. */
const everywhere = (fn) => { try { for (const a of AIRPORTS) { setRunway(a.runway); fn(a, frequency(a.runway)); } } finally { setRunway(HOME); } };

console.log('Clips');
check('every line has a clip with its duration, and there are no others', () => {
  const have = readdirSync(DIR).filter((f) => f.endsWith('.mp3')).map((f) => f.replace('.mp3', '')).sort(), want = LINES.map((l) => l.id).sort();
  assert.deepEqual(have, want); for (const l of LINES) assert.ok(secondsOf(l) > 1 && secondsOf(l) < 9, `${l.id}: ${secondsOf(l)} s`);
  const bytes = have.reduce((n, id) => n + statSync(new URL(`${id}.mp3`, DIR)).size, 0); assert.ok(bytes < 1_400_000, `${bytes} bytes`);
  return `${have.length} clips, ${Math.round(bytes / 1000)} kB, one downloaded at a time`;
});
check('at every airport the messages for us have captions, and everyone names the runway in use', () => everywhere((a, f) => {
  const id = a.runway.id; assert.equal(RUNWAY.id, id);
  for (const l of ownOf(f)) assert.ok(l.es && l.en, l.id);
  for (const l of f.clearances) { assert.ok(l.say.includes(`runway ${sayRunway(id)},`), l.say); assert.ok(l.es.includes(`pista ${id},`) && l.en.includes(`runway ${id},`), l.es); }
  assert.ok(f.readback.say.includes(`runway ${sayRunway(id)},`));
  for (const l of f.chatter.flatMap((c) => c.lines)) for (const m of l.say.matchAll(/runway ((?:zero|one|two|three|seven|eight)[a-z ]*)/g)) assert.equal(m[1], sayRunway(id), `${a.id}: ${l.id}`);
}));
check('every situation at every airport, and every lesson, has the clearance for its wind', () => {
  const s = createInitialState(); let n = 0;
  const has = (f, what) => { n++; const id = clearanceId(s.wind, RUNWAY); assert.equal(f.clearances.filter((l) => l.id === id).length, 1, `${what}: ${id}`); };
  everywhere((a, f) => { for (const { id } of SCENARIO_LIST) { applyScenario(s, id); has(f, `${a.id} ${id}`); } });
  for (const l of LESSONS) { applyScenario(s, l.scenario, 1, l.start); has(frequency(HOME), `lesson ${l.id}`); }
  return `${n} starts`;
});
check('the real airports get no invented frequency, taxiway or light traffic', () => { for (const a of AIRPORTS.slice(1)) { const f = frequency(a.runway); for (const l of [...ownOf(f), ...f.chatter.flatMap((c) => c.lines)]) assert.ok(!/decimal|Alpha|Cessna|downwind|Q N H/.test(l.say), l.id); } });
check('nobody else is cleared to land or take off while we are on final', () => { for (const id of chatter) assert.ok(!/cleared/i.test(LINES.find((l) => l.id === id).say), id); });

console.log('When it is heard');
check('our clearance and its readback come first, and the way out after landing', () => {
  for (const { id } of SCENARIO_LIST.filter((s) => s.mvp)) {
    const { heard, s } = listen(id), ids = heard.map((h) => h.id);
    assert.equal(ids[0], clearanceId(s.wind, RUNWAY)); assert.equal(ids[1], '07-readback'); assert.equal(ids.at(-1), 'vacate', ids.join(' ')); assert.equal(s.outcome, 'landed');
    assert.ok(heard.at(-1).end < s.t + 0.5, `${id}: stopped ${(heard.at(-1).end - s.t).toFixed(1)} s before the end of the message`);
  }
});
check('the same at the real airports, each with its own runway and never with another one\'s', () => everywhere((a, f) => {
  const mine = new Set([...ownOf(f), ...f.chatter.flatMap((c) => c.lines)].map((l) => l.id)), { heard, s } = listen('final3'), ids = heard.map((h) => h.id);
  assert.equal(ids[0], clearanceId(s.wind, RUNWAY)); assert.equal(ids[1], `${a.runway.id}-readback`); assert.equal(ids.at(-1), f.leave.id, `${a.id}: ${ids.join(' ')}`); for (const id of ids) assert.ok(mine.has(id), `${a.id}: ${id}`);
  assert.ok(heard.at(-1).end < s.t + 0.5, `${a.id}: cut ${(heard.at(-1).end - s.t).toFixed(1)} s early`);
}));
check('changing airport between flights drops what was left of the other one', () => {
  const ids = [], r = createRadio((l) => { if (l) ids.push(l.id); }, undefined, seeded(5)), s = { ...createInitialState(), radioAlt: 3000, vs: 0 };
  for (const a of [AIRPORTS[0], AIRPORTS[1], AIRPORTS[3]]) { r.begin(a.runway); ids.length = 0; for (let i = 0; i < 2000; i++) r.tick(s, 0.1); const f = frequency(a.runway), mine = idsOf(f.chatter); assert.ok(ids.length > 10); for (const id of ids.filter((x) => chatter.has(x))) assert.ok(mine.has(id), `${a.id}: ${id}`); }
});
check(`other traffic ends above ${QUIET_FT - 20} ft, and messages do not overlap`, () => {
  let n = 0;
  for (const { id } of SCENARIO_LIST) for (let seed = 1; seed <= (id === 'final3' ? 12 : 2); seed++) {
    const { heard } = listen(id, { seed });
    heard.forEach((h, i) => { if (i) assert.ok(h.t >= heard[i - 1].end - 0.05, `${id}: ${h.id} over ${heard[i - 1].id}`); if (chatter.has(h.id)) { n++; assert.ok(!h.down && h.endRa > QUIET_FT - 20, `${id}: ${h.id} ends at ${h.endRa} ft`); } });
  }
  return `${n} messages`;
});
check('the traffic changes from one flight to the next, and nothing repeats until all has been heard', () => {
  const picks = new Set(); for (let seed = 1; seed <= 20; seed++) { const h = listen('final3', { seed }).heard.find((x) => chatter.has(x.id)); assert.ok(h, `no traffic with seed ${seed}`); picks.add(h.id); }
  assert.ok(picks.size >= 6, `${picks.size}`);
  const order = [], radio = createRadio((l) => { if (l && /-1$/.test(l.id) && chatter.has(l.id)) order.push(l.id); }, undefined, seeded(3)), s = { ...createInitialState(), radioAlt: 3000, vs: 0 };
  radio.begin(HOME); while (order.length < CHATTER.length * 2) radio.tick(s, 0.1);
  assert.equal(new Set(order.slice(0, CHATTER.length)).size, CHATTER.length); assert.notEqual(order[CHATTER.length], order[CHATTER.length - 1]);
  return `${picks.size} different openings in 20 flights`;
});
check('going around, the tower answers with the climb', () => {
  const l = LESSONS.find((x) => x.id === 'goAround'), { heard } = listen(l.scenario, { change: l.start, pilot: l.pilot, goAroundFt: l.goAroundFt });
  assert.ok(heard.some((h) => h.id === 'around'), heard.map((h) => h.id).join(' '));
});
check('from the practice runway to San José, both 07: no made-up frequency, and a climb above the field', () => {
  const mroc = AIRPORTS.find((a) => a.id === 'MROC').runway, out = [], r = createRadio((l) => out.push(l?.id ?? null)), base = { ...createInitialState(), radioAlt: 900, vs: -700 };
  r.begin(HOME); r.tick(base, 0.1); r.begin(mroc);
  for (let i = 0; i < 200; i++) r.tick({ ...base, touchdown: {}, onGround: true, gs: 60 }, 0.1);
  assert.ok(out.includes('exit') && !out.includes('vacate'), out.join(' '));
  r.begin(mroc); for (let i = 0; i < 100; i++) r.tick({ ...base, lever: 1, vs: 1500 }, 0.1);
  assert.ok(out.includes('around-6000'), out.join(' ')); for (const { runway } of AIRPORTS) assert.ok(aroundFt(runway) - (runway.elevFt ?? 0) >= 2500);
});
check('after a pause the interrupted message is said again; a new flight starts clean', () => {
  const out = [], r = createRadio((l) => out.push(l?.id ?? null)), s = { ...createInitialState(), radioAlt: 900, vs: -700 };
  r.begin(HOME); for (let i = 0; i < 40; i++) r.tick(s, 0.1); r.resume();
  assert.deepEqual(out, ['07-clear-calm', '07-clear-calm']); r.begin(HOME); r.resume(); assert.equal(out.length, 2); assert.equal(r.current(), null);
});
check('the clips are fetched one by one, not bundled with the page', () => {
  const src = readFileSync(new URL('../src/labs/ldg/audio/audio.js', import.meta.url), 'utf8'); assert.match(src, /radio\/\*\.mp3', \{ eager: true, query: '\?url'/);
  for (const l of LINES) assert.ok(statSync(new URL(`${l.id}.mp3`, DIR)).size > 4096, `${l.id} is small enough for Vite to inline`);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
