// Checks for the shared runway and wind helpers used by the flight simulators.
// Run from landing-page-svelte/:  node scripts/check-ldg-world.mjs
import assert from 'node:assert/strict';
import { fromRunway, glidepathDev, ilsDeviation, onRunway, papiState, runwayFrame, runwayLayout, SQ07 } from '../src/labs/shared/world/runway.js';
import { createWind } from '../src/labs/shared/flight/wind.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const near = (a, b, eps, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} ≉ ${b}`);
const RW = SQ07.runway, RAD = Math.PI / 180, KT = 0.514444;
/** The training runway of the C172 lab. */
const SMALL = { id: '09', hdg: 90, lengthM: 1585, widthM: 30, aimM: 300, elevFt: 45, gpDeg: 3 };
/** Height of the eye d metres before the aiming point at that elevation angle. */
const height = (deg, d = 2000) => d * Math.tan(deg * RAD);

console.log('Runway');
check('runway frame: 1,000 m along 070, and fromRunway is its inverse', () => {
  const p = fromRunway(RW, 1000, 0, {}); near(p.x, 939.7, 0.05); near(p.y, 342.0, 0.05);
  for (const rw of [RW, SMALL]) for (const [a, c] of [[0, 0], [321, -45], [-5000, 800], [2800, 22]]) {
    const q = fromRunway(rw, a, c, {}), r = runwayFrame(rw, q.x, q.y, {}); near(r.along, a, 1e-8); near(r.cross, c, 1e-8);
  }
  // Right of the centre line is south when landing to the east.
  near(fromRunway(SMALL, 0, 10, {}).y, -10, 1e-9);
});
check('onRunway: edges, ends and margin', () => {
  assert.ok(onRunway(RW, 0, 0) && onRunway(RW, 2800, 22.5) && !onRunway(RW, -1, 0) && !onRunway(RW, 2801, 0) && !onRunway(RW, 100, 23));
  assert.ok(onRunway(RW, -5, 25, 5) && !onRunway(RW, -6, 0, 5)); assert.ok(!onRunway(SMALL, 100, 16));
});
check('glide path: 0 on the 3° path, signed, null past the aiming point', () => {
  for (const rw of [RW, SMALL]) { near(glidepathDev(rw, rw.aimM - 2000, height(3)), 0, 1e-9); near(glidepathDev(rw, rw.aimM - 2000, height(3.5)), 0.5, 1e-9); assert.equal(glidepathDev(rw, rw.aimM + 1, 5), null); }
});
check('PAPI: 2 on the path, 4 at 3.6°, 0 at 2.4°, never fewer whites when higher', () => {
  for (const rw of [RW, SMALL]) {
    const at = (deg) => papiState(rw, rw.aimM - 2000, height(deg)); assert.deepEqual([2.4, 2.6, 3, 3.3, 3.6].map(at), [0, 1, 2, 3, 4]);
    for (let d = 1, last = 0; d < 6; d += 0.01) { const n = at(d); assert.ok(n >= last); last = n; }
  }
});
check('ILS: 0.35° and 1.25° per dot, signs, clamped at ±2', () => {
  const o = {}, along = RW.aimM - 2000, d = RW.lengthM - along, cross = (deg) => d * Math.tan(deg * RAD);
  ilsDeviation(RW, along, cross(1.25), height(3.35), o); near(o.loc, -1, 1e-6); near(o.gs, -1, 1e-6);
  ilsDeviation(RW, along, cross(-1.25), height(2.65), o); near(o.loc, 1, 1e-6); near(o.gs, 1, 1e-6);
  ilsDeviation(RW, along, cross(9), height(9), o); assert.equal(o.loc, -2); assert.equal(o.gs, -2);
});

console.log('Layout');
check('markings: inside the runway and derived from it', () => {
  const a = runwayLayout(RW), b = runwayLayout(SMALL);
  assert.equal(a.threshold.stripes, 12); assert.equal(b.threshold.stripes, 8); assert.equal(a.aim.at, 400); assert.equal(b.aim.at, 300); assert.equal(b.designation.text, '09');
  assert.deepEqual(a.tdz.map((t) => [t.at, t.pairs]), [[150, 3], [300, 2], [600, 2], [750, 1], [900, 1]]);
  for (const l of [a, b]) {
    assert.ok(l.aim.offset + l.aim.width < l.width / 2);
    for (const t of l.tdz) { assert.ok(t.at <= l.length / 2 - 270 && t.at !== l.aim.at); assert.ok(l.aim.offset + t.pairs * l.tdzWidth <= l.width / 2 + 1e-9); }
    assert.equal(l.papi.length, 4); for (const p of l.papi) { assert.ok(p.cross < -l.width / 2); assert.equal(p.along, l.aim.at); }
  }
});
check('rubber follows the aiming point', () => {
  assert.deepEqual(runwayLayout(RW).rubber, { from: 250, to: 800 }); assert.deepEqual(runwayLayout(SMALL).rubber, { from: 150, to: 700 });
});
check('lights: every list has positions, a known colour and a direction', () => {
  for (const rw of [RW, SMALL]) {
    const L = runwayLayout(rw).lights;
    assert.deepEqual(Object.keys(L).sort(), ['approach', 'centre', 'edge', 'end', 'tdz', 'threshold']);
    for (const list of Object.values(L)) for (const p of list) {
      assert.ok(Number.isFinite(p.along) && Number.isFinite(p.cross)); assert.ok(['white', 'yellow', 'red', 'green'].includes(p.color)); assert.ok([0, 1].includes(p.dir));
    }
  }
});
check('edge lights: both sides, at most 60 m apart from end to end, yellow over the last 600 m or third', () => {
  for (const [rw, caution] of [[RW, 600], [SMALL, 1585 / 3]]) {
    const { edge } = runwayLayout(rw).lights, right = edge.filter((p) => p.cross > 0);
    assert.equal(right.length * 2, edge.length); near(right[0].along, 0, 1e-9); near(right.at(-1).along, rw.lengthM, 1e-6);
    for (let i = 1; i < right.length; i++) { const d = right[i].along - right[i - 1].along; assert.ok(d > 50 && d <= 60 + 1e-9, `${d}`); }
    for (const p of edge) { assert.ok(Math.abs(p.cross) > rw.widthM / 2 && Math.abs(p.cross) <= rw.widthM / 2 + 3); assert.equal(p.color, p.along > rw.lengthM - caution ? 'yellow' : 'white'); }
  }
});
check('threshold green, end red, across the whole width', () => {
  for (const rw of [RW, SMALL]) {
    const { threshold, end } = runwayLayout(rw).lights;
    for (const [list, color, along] of [[threshold, 'green', 0], [end, 'red', rw.lengthM]]) {
      assert.ok(list.every((p) => p.color === color && p.along === along && p.dir === 1));
      const c = list.map((p) => p.cross); near(Math.min(...c), -rw.widthM / 2, 1e-9); near(Math.max(...c), rw.widthM / 2, 1e-9);
    }
  }
});
check('centre line: white, then alternating over 900–300 m to go, then red', () => {
  const { centre } = runwayLayout(RW).lights, left = (p) => RW.lengthM - p.along;
  assert.ok(centre.length > 0 && centre.every((p) => p.cross === 0 && p.along > 0 && p.along < RW.lengthM));
  assert.ok(centre.filter((p) => left(p) > 900).every((p) => p.color === 'white')); assert.ok(centre.filter((p) => left(p) <= 300).every((p) => p.color === 'red'));
  const mid = centre.filter((p) => left(p) <= 900 && left(p) > 300); for (let i = 1; i < mid.length; i++) assert.notEqual(mid[i].color, mid[i - 1].color);
});
check('touchdown zone: symmetrical, first 900 m, clear of the centre line', () => {
  const { tdz } = runwayLayout(RW).lights; assert.ok(tdz.length > 0); near(tdz.reduce((n, p) => n + p.cross, 0), 0, 1e-6);
  for (const p of tdz) assert.ok(p.along > 0 && p.along <= 900 && Math.abs(p.cross) >= 9 && Math.abs(p.cross) < RW.widthM / 2);
});
check('approach lights: before the threshold, 900 m with a crossbar at 300 m; the small runway gets 420 m and no centre or touchdown lights', () => {
  for (const [rw, length] of [[RW, 900], [SMALL, 420]]) {
    const { approach } = runwayLayout(rw).lights;
    near(Math.min(...approach.map((p) => p.along)), -length, 1e-9); assert.ok(approach.every((p) => p.along < 0 && p.color === 'white'));
    const span = (at) => Math.max(...approach.filter((p) => p.along === at).map((p) => p.cross)); assert.ok(span(-300) >= 9 && span(-300) > 3 * span(-60));
  }
  const s = runwayLayout(SMALL).lights; assert.equal(s.centre.length, 0); assert.equal(s.tdz.length, 0);
});

console.log('Wind');
const run = (o, { h = 10, T = 3600, dt = 1 / 20 } = {}) => {
  const w = createWind(o), out = { x: 0, y: 0, z: 0 }, rows = [];
  for (let t = 0; t < T; t += dt) { w.at(out, h, t, dt); rows.push([out.x, out.y, out.z]); }
  return rows;
};
check('direction: 160° blows from the right on runway 07', () => {
  const [[x, y, z]] = run({ dir: 160, kt: 10 }, { T: 0.05 }), f = runwayFrame(RW, x, y, {}); near(f.along, 0, 1e-9); near(f.cross, -10 * KT, 1e-9); near(z, 0, 1e-12);
});
check('no gust: constant; the wind fades toward the ground and is constant above 300 m', () => {
  const rows = run({ dir: 70, kt: 6 }, { T: 5 }); for (const r of rows) assert.deepEqual(r, rows[0]);
  const v = (h) => Math.hypot(...run({ dir: 70, kt: 10 }, { h, T: 0.05 })[0]) / KT;
  near(v(10), 10, 1e-9); near(v(3), 10 * 0.3 ** 0.14, 1e-9); near(v(0), v(3), 1e-12); near(v(300), 10 * 30 ** 0.14, 1e-9); near(v(2000), v(300), 1e-9);
});
check('same seed, same sequence; another seed, another sequence', () => {
  const o = { dir: 90, kt: 15, gust: 8 }; assert.deepEqual(run({ ...o, seed: 3 }, { T: 20 }), run({ ...o, seed: 3 }, { T: 20 }));
  assert.notDeepEqual(run({ ...o, seed: 3 }, { T: 20 }), run({ ...o, seed: 4 }, { T: 20 }));
});
check('gusts: mean within 5 %, deviation within 30 % of half the amplitude, never above it, at two step sizes', () => {
  const notes = [];
  for (const dt of [1 / 120, 1 / 20]) for (const seed of [1, 2]) {
    const rows = run({ dir: 90, kt: 15, gust: 8, seed }, { dt }), mean = (i) => rows.reduce((n, r) => n + r[i], 0) / rows.length / KT;
    near(-mean(0), 15, 0.75, 'mean'); near(mean(1), 0, 0.75, 'cross mean');
    const sd = (i) => { const m = mean(i); return Math.sqrt(rows.reduce((n, r) => n + (r[i] / KT - m) ** 2, 0) / rows.length); };
    near(sd(0), 4, 1.2, 'along'); near(sd(1), 4, 1.2, 'across'); near(sd(2), 0.3 * sd(0), 1e-9, 'vertical'); notes.push(sd(0).toFixed(2));
    for (const r of rows) assert.ok(Math.abs(r[0] / KT + 15) <= 8 + 1e-9 && Math.abs(r[1] / KT) <= 8 + 1e-9);
  }
  return `deviation ${notes.join(' / ')} kt`;
});
check('gusts are smooth: no jump above 0.3 kt between steps of 1/120 s', () => {
  const rows = run({ dir: 90, kt: 15, gust: 8 }, { T: 60, dt: 1 / 120 }); let jump = 0;
  for (let i = 1; i < rows.length; i++) jump = Math.max(jump, Math.abs(rows[i][0] - rows[i - 1][0]) / KT);
  assert.ok(jump > 0 && jump < 0.3, `${jump}`); return `${jump.toFixed(2)} kt`;
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
