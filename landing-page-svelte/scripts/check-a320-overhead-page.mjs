// Checks the study page of the A320 overhead without a browser: tours, questions and printed sheets.
import assert from 'node:assert/strict';
import { BY_ID, ITEMS, LAMPS, PLATES } from '../src/labs/shared/overhead320/panel.js';
import { createDesk } from '../src/labs/shared/overhead320/kit.js';
import { guard, lights, PRESETS } from '../src/labs/shared/overhead320/systems.js';
import { TOURS } from '../src/labs/ovh/content/tours-a320.js';
import { stepDone } from '../src/labs/ovh/lib/tours.js';
import { AIRCRAFT, UI } from '../src/labs/ovh/aircraft/a320.js';
import { createQuiz, ROUND } from '../src/labs/ovh/lib/quiz.js';
import { createPrint } from '../src/labs/ovh/lib/print.js';
import { PARTS as ES } from '../src/labs/shared/overhead320/content/es.js';
import { PARTS as EN } from '../src/labs/shared/overhead320/content/en.js';

const { isRight, makeRound } = createQuiz(AIRCRAFT.kit.P, AIRCRAFT.skip), { makeSheets, NUMBERS } = createPrint(AIRCRAFT.kit);
let passed = 0, failed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message}`); } };

/** Plays a tour as the "do it for me" button does, and returns the lights at the end. */
function play(tour) {
  const made = new Set(), desk = createDesk({ preset: tour.from, play() {}, quiet() {}, playing: () => null, moved: (id, to) => made.add(`${id}=${to}`) }); let now = 0;
  const run = (s) => { for (let i = 0; i < s * 20; i++) { now += 50; desk.tick(now, 0.05); } };
  run(1);
  tour.steps.forEach((step, n) => {
    made.clear(); Object.assign(desk.s.ctx, step.ctx ?? {});
    if (step.do) assert.ok(!stepDone(step, made, desk.s, lights(desk.s)), `${tour.id} ${n + 1}: done before touching anything`);
    for (const [id, to] of step.do ?? []) if (desk.s.sw[id] !== to) { guard(desk.s, id, true); desk.set(id, to); }
    let done = false, t = 0; for (; t < 30 && !done; t += 0.1) { run(0.1); done = stepDone(step, made, desk.s, lights(desk.s)); }
    const l = lights(desk.s); assert.ok(done, `${tour.id} ${n + 1}: never done; ${(step.lit ?? []).filter((q) => l[q] === 'off').map((q) => `${q} is off`)} ${(step.out ?? []).filter((q) => l[q] !== 'off').map((q) => `${q} is on`)} ${(step.do ?? []).filter(([id, to]) => desk.s.sw[id] !== to).join(' ')}`);
  });
  run(5); return desk.s;
}
test('tours only name things that exist, in both languages', () => { for (const t of TOURS) { assert.ok(t.name.es && t.name.en && t.about.es && t.about.en); for (const s of t.steps) { assert.ok(BY_ID[s.show], s.show); assert.ok(s.say.es.length > 10 && s.say.en.length > 10 && s.say.es !== s.say.en); for (const [id, to] of s.do ?? []) assert.ok((BY_ID[id].positions ?? ['in']).includes(to), `${id} ${to}`); for (const id of [...(s.lit ?? []), ...(s.out ?? [])]) assert.ok(LAMPS.some((l) => l.id === id), id); } } });
for (const t of TOURS) test(`tour "${t.name.en}" can be finished`, () => play(t));
test('the cold to takeoff tour ends with the panel dark, and as in flight', () => { const s = play(TOURS.find((t) => t.id === 'flow')), l = lights(s); assert.deepEqual(LAMPS.filter((i) => l[i.id] !== 'off').map((i) => i.id), []); assert.deepEqual(s.sw, PRESETS.flight); });

test('rounds: ten different things, one right option, no two options alike', () => { for (const names of [ES, EN]) for (const plate of ['all', 'fwd', 'aft']) for (let seed = 0; seed < 200; seed++) { const r = makeRound(seed, { plate, names }); assert.equal(r.length, ROUND); assert.equal(new Set(r.map((q) => q.text)).size, ROUND); for (const q of r) { assert.equal(q.options.length, 4); assert.equal(new Set(q.options.map((o) => names[o][0])).size, 4, `${plate} ${seed} ${q.id}`); assert.equal(q.options.filter((o) => o === q.text).length, 1); if (plate !== 'all') assert.equal(BY_ID[q.id].plate, plate); } } });
test('the same seed gives the same round', () => assert.deepEqual(makeRound(7, { names: ES }), makeRound(7, { names: ES })));
test('any item with the same name is a right answer', () => { const pair = ITEMS.filter((i) => i.text === BY_ID.tkL1.text); assert.ok(pair.length > 1); for (const i of pair) assert.ok(isRight({ type: 'where', id: 'tkL1', text: BY_ID.tkL1.text, options: [] }, i.id)); assert.ok(!isRight({ type: 'where', id: 'tkL1', text: BY_ID.tkL1.text, options: [] }, 'bat1')); });

const words = { title: 'T <1>', plates: { fwd: 'F', aft: 'A' }, notice: 'n', tile: (r, c) => `${r}-${c}` };
test('sheets: sizes, number of pages and no broken values', () => {
  for (const paper of ['a4', 'a3', 'poster']) for (const plates of [['fwd'], ['aft'], ['fwd', 'aft']]) for (const ink of [false, true]) for (const numbers of [false, true]) {
    const j = makeSheets({ plates, paper, ink, numbers }, words), all = j.defs + j.sheets.map((s) => s.body).join(''); assert.ok(!/NaN|undefined|Infinity|T <1>/.test(all)); for (const s of j.sheets) assert.equal(`${s.w}mm ${s.h}mm`, j.page);
    const ids = plates.length; assert.equal(j.sheets.length, paper === 'poster' ? { fwd: 8, aft: 6, 'fwd,aft': 12 }[plates.join()] : paper === 'a4' ? ids : 1);
  }
});
test('the poster is close to real size and its letters can be read', () => { const j = makeSheets({ plates: ['fwd', 'aft'], paper: 'poster', ink: false, numbers: false }, words); assert.ok(j.scale > 0.8 && j.letter >= 1.4, `${j.scale} ${j.letter}`); });
test('no control is cut in two by the sheets of the poster', () => { const j = makeSheets({ plates: ['fwd', 'aft'], paper: 'poster', ink: false, numbers: false }, words), off = { aft: 0, fwd: PLATES.aft.h + 10 }; for (const s of j.sheets) { const [x, y, w, h] = s.body.match(/viewBox="([^"]*)"/)[1].split(' ').map(Number); for (const i of ITEMS) { if (i.kind === 'gauge') continue; const [l, r, t, b] = [i.x - i.w / 2, i.x + i.w / 2, i.y - i.h / 2 + off[i.plate], i.y + i.h / 2 + off[i.plate]], some = r > x && l < x + w && b > y && t < y + h; if (some) assert.ok(l >= x && r <= x + w && t >= y && b <= y + h, i.id); } } });
test('every item has a number in the key', () => { for (const i of ITEMS) assert.ok(NUMBERS.of[i.id]); assert.deepEqual(NUMBERS.list.map((q) => q.n), NUMBERS.list.map((_, n) => n + 1)); });
test('the page has the same texts in both languages', () => { const keys = (o, at = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${at}${k}.`) : [`${at}${k}`])).sort(); assert.deepEqual(keys(UI.es), keys(UI.en)); });

console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
