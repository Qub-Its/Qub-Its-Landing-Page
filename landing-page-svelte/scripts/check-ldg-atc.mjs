// Checks for the landing simulator's tower radio: clips, clearances and when each message is heard.
// Run from landing-page-svelte/:  node scripts/check-ldg-atc.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { CHATTER, clearanceId, LINES, OWN } from '../src/labs/ldg/content/atc.js';
import { LESSONS } from '../src/labs/ldg/content/lessons.js';
import { createRadio, QUIET_FT, secondsOf } from '../src/labs/ldg/lib/radio.js';
import { applyScenario, SCENARIO_LIST } from '../src/labs/ldg/lib/scenarios.js';
import { createInitialState } from '../src/labs/ldg/lib/schema.js';
import { PILOTS } from '../src/labs/ldg/lib/pilot.js';
import { DT, RUNWAY, step } from '../src/labs/ldg/lib/sim.js';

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
  r.begin();
  for (let n = 0; s.t < 260 && !s.outcome; n++) { PILOTS[pilot](s); step(s, DT); if (n % PER_FRAME === 0) r.tick(s, DT * PER_FRAME); for (const h of heard) if (h.endRa === undefined && s.t >= h.end) h.endRa = s.radioAlt; }
  return { heard, s };
}
const chatter = new Set(CHATTER.flatMap((c) => c.lines.map((l) => l.id)));

console.log('Clips');
check('every line has a clip with its duration, and there are no others', () => {
  const have = readdirSync(DIR).filter((f) => f.endsWith('.mp3')).map((f) => f.replace('.mp3', '')).sort(), want = LINES.map((l) => l.id).sort();
  assert.deepEqual(have, want); for (const l of LINES) assert.ok(secondsOf(l) > 1 && secondsOf(l) < 9, `${l.id}: ${secondsOf(l)} s`);
  const bytes = have.reduce((n, id) => n + statSync(new URL(`${id}.mp3`, DIR)).size, 0); assert.ok(bytes < 700_000, `${bytes} bytes`);
  return `${have.length} clips, ${Math.round(bytes / 1000)} kB, one downloaded at a time`;
});
check('the messages for us have a caption in both languages, and name the real runway', () => {
  for (const l of OWN) assert.ok(l.es && l.en, l.id);
  assert.equal(RUNWAY.id, '07'); for (const l of LINES) for (const m of l.say.matchAll(/runway (zero \w+)/g)) assert.equal(m[1], 'zero seven', l.id);
});
check('every situation and every lesson has the clearance for its wind', () => {
  const s = createInitialState(), ids = new Set(OWN.map((l) => l.id));
  for (const { id } of SCENARIO_LIST) { applyScenario(s, id); assert.ok(ids.has(clearanceId(s.wind)), `${id}: ${clearanceId(s.wind)}`); }
  for (const l of LESSONS) { applyScenario(s, l.scenario, 1, l.start); assert.ok(ids.has(clearanceId(s.wind)), `lesson ${l.id}: ${clearanceId(s.wind)}`); }
});
check('nobody else is cleared to land or take off while we are on final', () => { for (const c of CHATTER) for (const l of c.lines) assert.ok(!/cleared/i.test(l.say), l.id); });

console.log('When it is heard');
check('our clearance and its readback come first, and the way out after landing', () => {
  for (const { id } of SCENARIO_LIST.filter((s) => s.mvp)) {
    const { heard, s } = listen(id), ids = heard.map((h) => h.id);
    assert.equal(ids[0], clearanceId(s.wind)); assert.equal(ids[1], 'readback'); assert.equal(ids.at(-1), 'vacate', ids.join(' ')); assert.equal(s.outcome, 'landed');
    assert.ok(heard.at(-1).end < s.t + 0.5, `${id}: stopped ${(heard.at(-1).end - s.t).toFixed(1)} s before the end of the message`);
  }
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
  radio.begin(); while (order.length < CHATTER.length * 2) radio.tick(s, 0.1);
  assert.equal(new Set(order.slice(0, CHATTER.length)).size, CHATTER.length); assert.notEqual(order[CHATTER.length], order[CHATTER.length - 1]);
  return `${picks.size} different openings in 20 flights`;
});
check('going around, the tower answers with the climb', () => {
  const l = LESSONS.find((x) => x.id === 'goAround'), { heard } = listen(l.scenario, { change: l.start, pilot: l.pilot, goAroundFt: l.goAroundFt });
  assert.ok(heard.some((h) => h.id === 'around'), heard.map((h) => h.id).join(' '));
});
check('after a pause the interrupted message is said again; a new flight starts clean', () => {
  const out = [], r = createRadio((l) => out.push(l?.id ?? null)), s = { ...createInitialState(), radioAlt: 900, vs: -700 };
  r.begin(); for (let i = 0; i < 40; i++) r.tick(s, 0.1); r.resume();
  assert.deepEqual(out, ['clear-calm', 'clear-calm']); r.begin(); r.resume(); assert.equal(out.length, 2); assert.equal(r.current(), null);
});
check('the clips are fetched one by one, not bundled with the page', () => {
  const src = readFileSync(new URL('../src/labs/ldg/audio/audio.js', import.meta.url), 'utf8'); assert.match(src, /radio\/\*\.mp3', \{ eager: true, query: '\?url'/);
  for (const l of LINES) assert.ok(statSync(new URL(`${l.id}.mp3`, DIR)).size > 4096, `${l.id} is small enough for Vite to inline`);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
