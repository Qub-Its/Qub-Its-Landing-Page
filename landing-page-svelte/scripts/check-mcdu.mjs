// Checks for the MCDU trainer: the pure model, and every exercise solved key by key with its own demonstration, with the
// standard data and with varied data. Run from landing-page-svelte/:  node scripts/check-mcdu.mjs
import assert from 'node:assert/strict';
import * as m from '../src/labs/mcdu/engine.js';
import { play, parse, expand, press } from '../src/labs/mcdu/demo.js';
import { LEVELS, fill, rng } from '../src/labs/mcdu/levels.js';
import { HELP_EN, KEY_HELP, KEY_HELP_EN } from '../src/labs/mcdu/i18n.js';
import { GLOSSES } from '../src/labs/mcdu/glossary.js';
import * as db from '../src/labs/mcdu/navdb.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.stack.split('\n').slice(0, 4).join('\n       ')}`); }
}
/** Draws the current page and returns its 14 lines; every page must fit and never throw. */
function screen() { m.blank(); m.P[m.S.page].render(); return m.SC.map((r) => r.map((c) => c.c).join('')); }
const start = (setup) => { m.reset(); setup && setup(); };
const run = (demo) => play(demo, screen);

// --- database ---
check('database: every procedure and airway uses known fixes and runways', () => {
  const fix = (id) => assert.ok(m.lookupFix(id), `unknown fix ${id}`);
  for (const [apt, list] of Object.entries(db.SIDS)) for (const s of list) { s.w.forEach(fix); assert.ok(db.AP[apt].rwys.some(([r]) => r === s.rwy), `${apt} ${s.n}`); }
  for (const src of [db.STARS, db.VIAS]) for (const [apt, list] of Object.entries(src)) for (const s of list) {
    s.w.forEach(fix); for (const r of s.rwys) assert.ok(db.APPRS[apt].some((a) => a.rwy === r), `${apt} ${s.n} ${r}`);
    for (const id of Object.keys(s.c || {})) assert.ok(s.w.includes(id), `${s.n}: constraint at ${id}`);
  }
  for (const w of Object.values(db.AWYS)) w.forEach(fix);
  for (const c of Object.values(db.CO)) c.w.forEach(fix);
});

// --- model ---
check('thrust reduction altitudes are 1500 ft above the field', () => {
  start(); run("INIT 'MROC/KMIA R1");
  assert.equal(m.S.perf.thrRed, 4520); assert.equal(m.S.perf.engOut, 4520); assert.equal(m.S.perf.ga.acc, 1510);
  run("PERF '1500/1500 L5"); assert.equal(m.S.msg?.t, 'ENTRY OUT OF RANGE'); assert.equal(m.S.perf.acc, 4520);
});
check('constraints: +, −, at, speed and wrong formats', () => {
  start(() => m.setFromTo('MROC', 'KMIA', db.CO.MROCKMIA1.w));
  const at = (v) => { m.S.scratch = ''; m.S.msg = null; run(`@clear FPLN '${v} @R:TALUK`); const x = m.S.fpln.find((w) => w.id === 'TALUK'), r = { ...x, msg: m.S.msg?.t }; run('@clear FPLN CLR @R:TALUK'); return r; };
  assert.deepEqual([at('/+FL240').alt, at('/+FL240').altT], [24000, '+']);
  assert.equal(at('/-9000').altT, '-'); assert.equal(at('/240').alt, 24000); assert.equal(at('250/').spd, 250);
  const both = at('250/FL100'); assert.deepEqual([both.spd, both.alt, both.altT], [250, 10000, '']);
  for (const bad of ['FL240', '/', '25/', '/FLX']) assert.equal(at(bad).msg, 'FORMAT ERROR', bad);
  assert.equal(at('400/').msg, 'ENTRY OUT OF RANGE');
});
check('predictions: climb and descent rates, level-off and missed constraints', () => {
  start(() => { m.setFromTo('MROC', 'KMIA', db.CO.MROCKMIA1.w); m.S.init.crz = 350; });
  const i = (id) => m.S.fpln.findIndex((x) => x.id === id), p = () => m.predict(m.S.fpln);
  assert.ok(Math.abs(p()[i('ESPOX')].alt - (3021 + m.dist(db.AP.MROC, m.lookupFix('ESPOX')) / 2.5 * 1000)) < 20);
  assert.equal(p()[i('BOLOS')].alt, 35000);
  Object.assign(m.S.fpln[i('TALUK')], { alt: 26000, altT: '-' }); assert.equal(p()[i('ESPOX')].alt, 26000); assert.equal(p()[i('TALUK')].alt, 26000);
  Object.assign(m.S.fpln[i('PIKIS')], { alt: 20000, altT: '' }); assert.equal(p()[i('PIKIS')].alt, 20000); assert.equal(p()[i('PIKIS')].miss, false);
  Object.assign(m.S.fpln[i('PIKIS')], { alt: 11000, altT: '-' }); assert.equal(p()[i('PIKIS')].miss, false);
  Object.assign(m.S.fpln[i('ESPOX')], { alt: 34000, altT: '+' }); assert.equal(p()[i('ESPOX')].miss, true);
});
check('airways: intersection, reverse direction and mismatches', () => {
  start(() => { m.setFromTo('MROC', 'KMIA'); m.applySid('07', 'ESPO1A'); });
  run("@L:ESPOX R5 'UM782 L1"); assert.equal(m.S.msg?.t, 'AWY/WPT MISMATCH');
  run("@clear 'ZZ9 L1"); assert.equal(m.S.msg?.t, 'NOT IN DATABASE');
  run("@clear 'UR640 L1 'UM782 L2"); assert.equal(m.S.awy.rows[0].to, 'GUSKE');
  run('R6'); assert.equal(m.S.msg?.t, 'NOT ALLOWED');
  run("@clear 'PIKIS R2 R6 R6");
  assert.deepEqual(m.S.fpln.map((x) => x.id || '-'), ['MROC', 'ESPOX', 'TALUK', 'BOLOS', 'GUSKE', 'URSUS', 'PIKIS', '-', 'KMIA']);
  assert.deepEqual(m.awyFixes('UM782', 'PIKIS', 'GUSKE'), ['URSUS', 'GUSKE']);
});
check('arrival: gap without a via, joined with it, changed and removed cleanly', () => {
  start(() => m.setFromTo('MROC', 'KMIA', db.CO.MROCKMIA1.w)); const ids = () => m.S.fpln.map((x) => x.id || '-').join(' ');
  m.applyArr('ILS08R', 'PIKI1B', null); assert.match(ids(), /URSUS PIKIS FLORI BISCA - KMIA$/);
  m.applyArr('ILS08R', 'PIKI1B', 'HOMES'); assert.match(ids(), /URSUS PIKIS FLORI BISCA HOMES EVERG KMIA$/);
  m.applyArr('ILS09', 'ROLX2A', 'HOMES'); assert.match(ids(), /PIKIS - ROLEX CAYOS BISCA HOMES EVERG KMIA$/); assert.equal(m.S.rad.ils.id, 'IVBU');
  m.applyArr('RNAV27'); assert.match(ids(), /PIKIS - KMIA$/); assert.equal(m.S.rad.ils, null);
});
check('a runway change erases the takeoff speeds and warns', () => {
  start(() => { m.setFromTo('MROC', 'KMIA', db.CO.MROCKMIA1.w); m.applySid('07', 'ESPO1A'); Object.assign(m.S.perf, { v1: 140, vr: 142, v2: 146 }); });
  run('@L:MROC L1 L1 @pick:25 @pick:ESPO1B R6'); assert.equal(m.S.msg.t, 'CHECK TAKEOFF DATA'); assert.equal(m.S.perf.v1, null);
});
check('in flight: position, time and fuel count from the aircraft', () => {
  start(() => { m.setFromTo('MROC', 'KMIA', db.CO.MROCKMIA1.w); m.S.init.crz = 350; m.S.init.altn = 'KFLL'; m.S.fuel.zfw = 61; m.setAir({ after: 'GUSKE', frac: 0.5, utc: 900, fob: 5 }); });
  const st = m.stats(m.S.fpln), leg = m.dist(m.lookupFix('GUSKE'), m.lookupFix('URSUS'));
  assert.equal(m.S.fpln[0].id, 'GUSKE'); assert.ok(Math.abs(st.rows[1].leg - leg / 2) < 1); assert.ok(st.rows[0].utc < 900 && st.rows[1].utc > 900);
  const f = m.fuelCalc(); assert.ok(f.efobDest > 2 && f.efobDest < 4.5, String(f.efobDest));
  run('INIT RIGHT'); assert.equal(m.S.page, 'INITA'); run('PERF'); assert.equal(m.S.page, 'PERF_CRZ');
});

// --- exercises ---
const langs = ['es', 'en'];
function solve(L, d) {
  m.reset(); L.setup(d);
  L.tasks.forEach((T, i) => {
    screen(); const at = `${L.id} task ${i + 1}`;
    // The first task of a level must not be solved before touching anything.
    if (i === 0) assert.ok(!T.ok(d), `${at}: already solved at the start`);
    const snap = m.snapshot();
    if (T.ok(d)) return; // a previous demonstration already covered it
    run(fill(T.demo, d)); assert.ok(T.ok(d), `${at}: the demonstration does not solve it (page ${m.S.page}, message ${m.S.msg?.t})`);
    assert.ok(!m.S.msg || m.S.msg.c === 'a', `${at}: ends with the message ${m.S.msg?.t}`);
    const after = JSON.stringify(m.S); m.restore(snap); assert.ok(!T.ok(d), `${at}: solved after going back`);
    run(fill(T.demo, d)); assert.equal(JSON.stringify(m.S), after, `${at}: not repeatable`);
  });
}
for (const L of LEVELS) {
  check(`level ${L.id}: its demonstrations solve it`, () => solve(L, L.data || {}));
  if (L.vary) check(`level ${L.id}: also with 40 sets of varied data`, () => { for (let s = 1; s <= 40; s++) { const d = L.vary(rng(s * 7919)); assert.deepEqual(Object.keys(d).sort(), Object.keys(L.data).sort(), 'same keys'); solve(L, d); } });
  check(`level ${L.id}: texts in both languages, every {placeholder} filled`, () => {
    const texts = [L.name, L.intro, ...L.tasks.flatMap((T) => [T.t, T.h, T.w])];
    for (const x of texts) for (const l of langs) { assert.ok(x[l]?.trim(), JSON.stringify(x)); assert.ok(!/[{}]/.test(fill(x[l], L.data)), x[l]); }
    for (const T of L.tasks) assert.ok(!/[{}]/.test(fill(T.demo, L.data)), T.demo);
    for (const [k, v] of L.sheet ? L.sheet(L.data) : []) { assert.ok(typeof k === 'string' || (k.es && k.en)); assert.ok(!/undefined|NaN/.test(typeof v === 'object' ? v.es + v.en : v), String(v)); }
  });
}
check('exercise ids are unique', () => assert.equal(new Set(LEVELS.map((l) => l.id)).size, LEVELS.length));

// --- help ---
check('page help: Spanish and English explain the same keys', () => {
  for (const [id, pg] of Object.entries(m.P)) { assert.ok(HELP_EN[id], `no English help for ${id}`); assert.deepEqual(Object.keys(HELP_EN[id]).sort(), Object.keys(pg.help).sort(), id); }
  assert.deepEqual(Object.keys(KEY_HELP).sort(), Object.keys(KEY_HELP_EN).sort());
});
check('glossary: same terms in both languages', () => assert.deepEqual(Object.keys(GLOSSES.es).sort(), Object.keys(GLOSSES.en).sort()));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
