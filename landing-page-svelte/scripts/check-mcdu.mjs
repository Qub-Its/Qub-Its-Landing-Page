// Checks for the MCDU trainer: the pure model, and every exercise solved key by key with its own demonstration, with the
// standard data and with varied data. Run from landing-page-svelte/:  node scripts/check-mcdu.mjs
import assert from 'node:assert/strict';
import * as m from '../src/labs/mcdu/engine.js';
import { play, parse, expand, press } from '../src/labs/mcdu/demo.js';
import { LEVELS, fill, rng, taskOf, count, loadLevel } from '../src/labs/mcdu/levels.js';
import { POOLS } from '../src/labs/mcdu/levels/judge.js';
import { grade } from '../src/labs/mcdu/score.js';
import { HELP_EN, KEY_HELP, KEY_HELP_EN } from '../src/labs/mcdu/i18n.js';
import { GLOSSES } from '../src/labs/mcdu/glossary.js';
import * as db from '../src/labs/mcdu/navdb.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.stack.split('\n').slice(0, 4).join('\n       ')}`); }
}
/** Draws the current page and returns its 14 lines; every page must fit and never throw. */
function screen() { m.draw(); return m.SC.map((r) => r.map((c) => c.c).join('')); }
const ok = (T, d) => m.onActive(() => T.ok(d));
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

const cruise = (extra) => start(() => { m.setFromTo('MROC', 'KMIA', db.CO.MROCKMIA1.w); m.S.init.crz = 330; m.S.init.altn = 'KFLL'; m.S.fuel.zfw = 61; m.S.fuel.block = 9; m.setAir({ after: 'TALUK', frac: 0.3, utc: 900, fob: 7, ...extra }); });
const ids = () => m.S.fpln.map((x) => (x.t === 'hold' ? 'HOLD' : x.id || '-')).join(' ');
const msg = () => m.S.msg?.t;
check('hold: computed, edited, reverted, and removed with its fix', () => {
  cruise(); run('@L:URSUS L3'); assert.equal(m.S.page, 'HOLD'); run('R6'); let h = m.S.fpln[4];
  assert.equal(ids(), 'TALUK BOLOS GUSKE URSUS HOLD PIKIS KMIA'); assert.deepEqual([h.turn, h.min, h.comp], ['R', 1.5, true]);
  run("@L:URSUS L3 '400 L1"); assert.equal(msg(), 'ENTRY OUT OF RANGE'); run("@clear 'X L2"); assert.equal(msg(), 'FORMAT ERROR');
  run("@clear 'L L2 '/12 L3 R6"); h = m.S.fpln[4]; assert.deepEqual([h.turn, h.nm, h.comp], ['L', 12, false]);
  run('@L:URSUS L3 R2 R6'); assert.equal(m.S.fpln[4].comp, true); assert.equal(m.S.fpln.length, 7);
  run('FPLN CLR @L:URSUS'); assert.equal(ids(), 'TALUK BOLOS GUSKE PIKIS KMIA');
});
check('wind: headwind costs time and fuel, tailwind saves it, trip wind only without winds by phase', () => {
  const f = () => m.fuelCalc(); cruise(); const calm = f();
  m.S.wind.crz = [{ dir: 13, spd: 80, alt: 33000 }]; const head = f(); m.S.wind.crz[0].dir = 193; const tail = f();
  assert.ok(head.efobDest < calm.efobDest && calm.efobDest < tail.efobDest); assert.ok(head.tripMin > calm.tripMin + 10);
  m.S.wind.trip = -80; assert.equal(f().trip, tail.trip); m.S.wind.crz = []; assert.ok(f().trip > calm.trip);
  start(); run("INIT 'MROC/KMIA R1 RIGHT 'HD025 R5"); assert.equal(m.S.wind.trip, -25); run("'25 R5"); assert.equal(msg(), 'FORMAT ERROR');
});
check('step climb: order, maximum level, saving, and deleted with its waypoint', () => {
  cruise(); run("@R:GUSKE R5 'FL390/URSUS L1"); assert.equal(msg(), 'STEP ABOVE MAX FL'); run("@clear 'FL310/URSUS L1"); assert.equal(msg(), 'NOT ALLOWED');
  run("@clear 'FL350/URSUS L1"); assert.equal(m.S.steps.length, 1); const p = m.predict(m.S.fpln); assert.deepEqual([p[3].alt, p[4].alt], [33000, 35000]);
  run('DIR @pick:PIKIS R6'); assert.equal(msg(), 'STEP DELETED'); assert.equal(m.S.steps.length, 0);
});
check('direct: abeam points, radials and no intercept', () => {
  cruise(); run('DIR @pick:URSUS R3 R6'); assert.equal(ids(), 'T-P ABBOLOS ABGUSKE URSUS PIKIS KMIA');
  cruise({ hdg: 40 }); run("DIR @pick:URSUS '180 R4 R6"); assert.equal(ids(), 'T-P INTCPT URSUS PIKIS KMIA'); assert.ok(Math.abs(m.S.fpln[1].lon - m.S.fpln[2].lon) < 0.01);
  cruise({ hdg: 40 }); run("DIR @pick:URSUS '360 R4 R6"); assert.equal(msg(), 'NO NAV INTERCEPT'); assert.equal(m.S.fpln[0].id, 'TALUK');
  cruise(); run("@L:TALUK '10R L2 R6"); assert.equal(m.S.fpln[0].ofst.n, 10); run('DIR @pick:URSUS R6'); assert.equal(msg(), 'DELETING OFFSET'); assert.equal(m.S.fpln[0].ofst, undefined);
});
check('secondary: edits do not touch the active plan, activation and swap', () => {
  start(() => { m.setFromTo('MROC', 'KMIA', db.CO.MROCKMIA1.w); m.applySid('07', 'ESPO1A'); m.applyArr('ILS08R'); m.S.perf.v1 = 140; });
  run('SECFPLN L1 R1 @L:MROC L1 L1 @pick:25 @pick:ESPO1B R6 @clear'); assert.equal(m.S.page, 'SECFPLN'); assert.equal(m.S.dep.rwy, '25');
  assert.equal(m.onActive(() => m.S.dep.rwy + m.S.perf.v1), '07140'); assert.equal(m.S.dep.rwy, '25');
  run('FPLN'); assert.equal(m.S.dep.rwy, '07'); assert.equal(m.S.sec.dep.rwy, '25');
  run('SECFPLN R1 CLR @L:BOLOS'); run('SECFPLN L2'); assert.equal(m.S.dep.rwy, '25'); assert.equal(m.S.sec.dep.rwy, '07'); assert.equal(msg(), 'CHECK TAKEOFF DATA'); assert.ok(!ids().includes('BOLOS'));
  cruise(); run('SECFPLN L1'); m.setAir({ after: 'URSUS', utc: 960, fob: 5 }); run('SECFPLN L4'); assert.equal(m.S.fpln[0].id, 'URSUS');
});
check('approach phase asks twice; the go-around strings another approach', () => {
  cruise(); m.applyArr('ILS08R', null, 'HOMES'); m.S.air.phase = 'DES'; run('PERF L6'); assert.equal(m.S.air.phase, 'DES'); run('FPLN PERF L6 L6'); assert.equal(m.S.air.phase, 'APPR'); assert.equal(m.S.page, 'PERF_APPR');
  m.goAround({ alt: 3000, utc: 1000, fob: 3 }); assert.equal(ids(), 'KMIA ATLAN HOMES EVERG KMIA'); assert.ok(m.predict(m.S.fpln).every((x) => !x || x.alt <= 3000)); run('PERF'); assert.equal(m.S.page, 'PERF_GA');
});

// --- exercises ---
const langs = ['es', 'en'];
function solve(L, d) {
  m.reset(); L.setup(d);
  L.tasks.forEach((_, i) => {
    const T = taskOf(L, i, d);
    if (T.pre) m.onActive(() => T.pre(d)); // the aircraft moves on
    screen(); const at = `${L.id} task ${i + 1}`;
    // The first task of a level must not be solved before touching anything.
    if (i === 0 || L.graded) assert.ok(!ok(T, d), `${at}: already solved at the start`);
    const snap = m.snapshot();
    if (ok(T, d)) return; // a previous demonstration already covered it
    run(fill(T.demo, d)); assert.ok(ok(T, d), `${at}: the demonstration does not solve it (page ${m.S.page}, message ${m.S.msg?.t})`);
    assert.ok(!m.S.msg || m.S.msg.c === 'a', `${at}: ends with the message ${m.S.msg?.t}`);
    const after = JSON.stringify(m.S); m.restore(snap); assert.ok(!ok(T, d), `${at}: solved after going back`);
    run(fill(T.demo, d)); assert.equal(JSON.stringify(m.S), after, `${at}: not repeatable`);
  });
}
for (const L of LEVELS) {
  await loadLevel(L);
  if (L.graded) check(`flight ${L.id}: number of phases, and names of the entries in both languages`, () => {
    assert.equal(L.tasks.length, count(L));
    for (const T of L.tasks) for (const i of T.items) for (const l of langs) assert.ok(i.n[l] && !/[{}]/.test(fill(i.n[l], L.data)), i.n.es);
  });
  check(`level ${L.id}: its demonstrations solve it`, () => solve(L, L.data || {}));
  if (L.vary) check(`level ${L.id}: also with 40 sets of varied data`, () => { for (let s = 1; s <= 40; s++) { const d = L.vary(rng(s * 7919)); assert.deepEqual(Object.keys(d).sort(), Object.keys(L.data).sort(), 'same keys'); solve(L, d); } });
  check(`level ${L.id}: texts in both languages, every {placeholder} filled`, () => {
    const texts = [L.name, L.intro, ...L.tasks.flatMap((_, i) => { const T = taskOf(L, i, L.data); return [T.t, T.h, T.w]; })];
    for (const x of texts) for (const l of langs) { assert.ok(x[l]?.trim(), JSON.stringify(x)); assert.ok(!/[{}]/.test(fill(x[l], L.data)), x[l]); }
    L.tasks.forEach((_, i) => { const T = taskOf(L, i, L.data); assert.ok(!/[{}]/.test(fill(T.demo, L.data)), T.demo); });
    const sheets = [L, ...L.tasks.map((_, i) => taskOf(L, i, L.data))].flatMap((x) => (x.sheet ? x.sheet(L.data) : []));
    for (const [k, v] of sheets) { assert.ok(typeof k === 'string' || (k.es && k.en)); assert.ok(!/undefined|NaN/.test(typeof v === 'object' ? v.es + v.en : v), String(v)); }
  });
}
check('pools: every case is solved by its demonstration, and every question has a valid answer', () => {
  for (const [name, id] of [['FAULTS', 'find-error'], ['MESSAGES', 'messages']]) for (const c of Object.keys(POOLS[name])) {
    const L = LEVELS.find((l) => l.id === id), T = POOLS[name][c];
    for (let s = 1; s <= 15; s++) solve({ ...L, tasks: [T] }, L.vary(rng(s * 104729)));
    if (name === 'MESSAGES') { assert.ok(T.ask.opts.length === 3 && T.ask.opts[T.ask.a], c); for (const o of T.ask.opts) assert.ok(o.es && o.en); m.reset(); T.pre(L.data); assert.ok(T.t.es.includes(m.S.msg.t), c); }
  }
});
check('message DEST EFOB BELOW MIN: true with the wrong wind, solved with the right one', () => {
  const L = LEVELS.find((l) => l.id === 'messages');
  for (let s = 1; s <= 15; s++) { const d = L.vary(rng(s)); m.reset(); POOLS.MESSAGES.efob.pre(d); assert.ok(m.fuelCalc().extra < 0); run(fill(POOLS.MESSAGES.efob.demo, d)); assert.ok(m.fuelCalc().extra > 0); }
});
check('flights: the fuel on board is enough for the planned route and at every point in the air', () => {
  for (const L of LEVELS.filter((l) => l.graded)) for (let s = 0; s <= 20; s++) { const d = s ? L.vary(rng(s * 31)) : L.data; m.reset(); L.setup(d);
    L.tasks.forEach((T, i) => { T.pre?.(d); run(fill(T.demo, d)); const f = m.fuelCalc(); if (i >= 2) assert.ok(f.extra > 0, `${L.id} phase ${i + 1} set ${s}: extra ${f.extra}`); }); }
});
check('grade: data on the first check, less error messages and hints', () => {
  const r = [{ right: 4, total: 5 }, { right: 5, total: 5 }];
  assert.equal(grade({ results: r }).score, 90); assert.equal(grade({ results: r, errors: 2, hints: 1 }).score, 83); assert.equal(grade({ results: r, errors: 99 }).score, 70); assert.equal(grade({ results: [{ right: 0, total: 5 }], hints: 4 }).score, 0);
});
check('exercise ids are unique', () => assert.equal(new Set(LEVELS.map((l) => l.id)).size, LEVELS.length));

// --- help ---
check('page help: Spanish and English explain the same keys', () => {
  for (const [id, pg] of Object.entries(m.P)) { assert.ok(HELP_EN[id], `no English help for ${id}`); assert.deepEqual(Object.keys(HELP_EN[id]).sort(), Object.keys(pg.help).sort(), id); }
  assert.deepEqual(Object.keys(KEY_HELP).sort(), Object.keys(KEY_HELP_EN).sort());
});
check('glossary: same terms in both languages', () => assert.deepEqual(Object.keys(GLOSSES.es).sort(), Object.keys(GLOSSES.en).sort()));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
