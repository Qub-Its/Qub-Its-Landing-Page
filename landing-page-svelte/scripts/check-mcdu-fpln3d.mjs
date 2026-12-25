// Checks for the MCDU trainer's 3D flight plan map geometry (fpln3d/route.js) and camera math (fpln3d/camera.js).
// Run from landing-page-svelte/:  node scripts/check-mcdu-fpln3d.mjs
import assert from 'node:assert/strict';
import { holdPath, haversineNm, project, runwayHeading, buildRoute, profileAt, pointAt, headingAt, bankFor, revealed, BANK_MAX } from '../src/labs/mcdu/fpln3d/route.js';
import { angleDiff, lerpAngle, easeInOut, eyeOf, lerpView, orbit, zoom, refit, chaseView, EL_MIN, EL_MAX, ZOOM_MIN, ZOOM_MAX } from '../src/labs/mcdu/fpln3d/camera.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const near = (a, b, eps, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} ≉ ${b} (±${eps})`);

// Fixture copied from the trainer database (src/labs/mcdu/trainer.js: AP, WP, CO.MROCKMIA1).
const AP = {
  MROC: { lat: 9.9939, lon: -84.2088, el: 3021, rwys: [['07', 3012], ['25', 3012]] },
  MRLB: { lat: 10.5933, lon: -85.5444, el: 270, rwys: [['07', 2750], ['25', 2750]] },
  KMIA: { lat: 25.7932, lon: -80.2906, el: 8, rwys: [['08R', 3962], ['09', 2621], ['12', 2851], ['27', 2621]] },
};
const WP = { ESPOX: [11.20, -83.90], TALUK: [13.50, -83.20], BOLOS: [16.00, -82.50], GUSKE: [18.70, -81.90], URSUS: [21.30, -81.30], PIKIS: [23.60, -80.70] };
const apt = (id, kind) => ({ t: 'wpt', id, kind, lat: AP[id].lat, lon: AP[id].lon });
const wpt = (id) => ({ t: 'wpt', id, lat: WP[id][0], lon: WP[id][1] });
const snap = (items, extra = {}) => ({ items, tmpy: false, crz: null, depRwy: null, arrRwy: null,
  airports: Object.fromEntries(items.filter((i) => i.kind).map((i) => [i.id, AP[i.id]])), ...extra });
const coRoute = ['ESPOX', 'TALUK', 'BOLOS', 'GUSKE', 'URSUS', 'PIKIS'].map(wpt);
const full = (extra) => snap([apt('MROC', 'orig'), ...coRoute, apt('KMIA', 'dest')], extra);

check('project: east → +x, north → −z', () => {
  const p = project([{ lat: 10, lon: -84 }, { lat: 20, lon: -80 }]);
  const [x1, z1] = p.toXZ(15, -81), [x0, z0] = p.toXZ(15, -82);
  assert.ok(x1 > x0, 'east is +x');
  const [, zn] = p.toXZ(16, -82); assert.ok(zn < z0, 'north is −z');
});
check('project: MROC→KMIA length within 2 % of haversine', () => {
  const a = AP.MROC, b = AP.KMIA, p = project([a, b]);
  const [ax, az] = p.toXZ(a.lat, a.lon), [bx, bz] = p.toXZ(b.lat, b.lon);
  const flat = Math.hypot(bx - ax, bz - az), gc = haversineNm(a, b);
  assert.ok(Math.abs(flat - gc) / gc < 0.02, `${flat} vs ${gc}`);
});
check('runwayHeading', () => {
  assert.equal(runwayHeading('08R'), 80); assert.equal(runwayHeading('27'), 270); assert.equal(runwayHeading('36'), 0);
});
check('profile with CRZ FL350: TOC, cruise, TOD where the rules put them', () => {
  const r = buildRoute(full({ crz: 350 }));
  near(r.toc.distNm, 2.5 * (35000 - 3021) / 1000, 1e-6, 'TOC');
  near(r.totalNm - r.tod.distNm, 3 * (35000 - 8) / 1000, 1e-6, 'TOD');
  assert.equal(r.flat, false);
  for (const p of r.points.slice(1, -1)) {
    if (p.distNm >= r.toc.distNm && p.distNm <= r.tod.distNm) assert.equal(p.altFt, 35000, p.id);
    else assert.ok(p.altFt < 35000 && p.altFt > 3021 - 1, `${p.id} climbing/descending: ${p.altFt}`);
  }
  assert.ok(r.points.filter((p) => p.altFt === 35000).length >= 4, 'most of the route at cruise');
  assert.equal(r.points[0].altFt, 3021); assert.equal(r.points.at(-1).altFt, 8);
});
check('short route (MROC→MRLB, FL350): peaks below cruise, no TOC/TOD', () => {
  const r = buildRoute(snap([apt('MROC', 'orig'), apt('MRLB', 'dest')], { crz: 350 }));
  assert.equal(r.toc, null); assert.equal(r.tod, null); assert.ok(r.peak);
  assert.ok(r.peak.altFt < 35000 && r.peak.altFt > 3021, `peak ${r.peak.altFt}`);
  near(profileAt(r, r.peak.distNm), r.peak.altFt, 1e-6);
  assert.ok(r.segments[0].pts.length === 3, 'peak inserted in the leg');
});
check('no CRZ → flat at origin elevation', () => {
  const r = buildRoute(full());
  assert.equal(r.flat, true);
  for (const p of r.points) assert.equal(p.altFt, 3021);
});
check('discontinuity → disco leg (dashed), not skipped', () => {
  const r = buildRoute(snap([apt('MROC', 'orig'), { t: 'disco' }, apt('KMIA', 'dest')]));
  assert.equal(r.legs.length, 1); assert.equal(r.legs[0].disco, true); assert.equal(r.segments[0].disco, true);
});
check('fewer than two waypoints → empty legs, no throw', () => {
  for (const items of [[], [apt('MROC', 'orig')], [{ t: 'disco' }]]) {
    const r = buildRoute(snap(items));
    assert.equal(r.legs.length, 0); assert.equal(r.totalNm, 0); assert.equal(r.toc, null);
  }
  assert.doesNotThrow(() => buildRoute(null));
});
check('pointAt: ends and middle follow the route and profile', () => {
  const r = buildRoute(full({ crz: 350 }));
  const a = pointAt(r, 0), b = pointAt(r, 1), m = pointAt(r, 0.5);
  near(a.x, r.points[0].x, 1e-9); near(a.z, r.points[0].z, 1e-9);
  near(b.x, r.points.at(-1).x, 1e-9); near(b.z, r.points.at(-1).z, 1e-9);
  near(m.altFt, profileAt(r, r.totalNm / 2), 1e-9);
  assert.ok(a.headingDeg > 0 && a.headingDeg < 90, `initial heading NE: ${a.headingDeg}`);
});
check('real trainer route: finite numbers everywhere', () => {
  const r = buildRoute(full({ crz: 370, depRwy: '07', arrRwy: '08R' }));
  const nums = [r.totalNm, ...r.points.flatMap((p) => [p.x, p.z, p.distNm, p.altFt]), ...r.segments.flatMap((s) => s.pts.flatMap((p) => [p.x, p.z, p.altFt]))];
  assert.ok(nums.every(Number.isFinite));
});

const D = Math.PI / 180;
// A synthetic route: straight legs through the given [x, z] points (NM).
const legsRoute = (xz) => {
  let cum = 0;
  const points = xz.map(([x, z], i) => { if (i) cum += Math.hypot(x - xz[i - 1][0], z - xz[i - 1][1]); return { x, z, distNm: cum }; });
  return { points, totalNm: cum };
};

check('angles wrap: 359→0 goes forward, not back round', () => {
  near(angleDiff(359, 1, 360), 2, 1e-9); near(angleDiff(1, 359, 360), -2, 1e-9);
  near(lerpAngle(359, 1, 0.5, 360), 360, 1e-9);
  near(angleDiff(170 * D, -170 * D), 20 * D, 1e-9);
});
check('easeInOut: 0, ½, 1, monotonic, clamped', () => {
  assert.equal(easeInOut(0), 0); assert.equal(easeInOut(1), 1); near(easeInOut(0.5), 0.5, 1e-9);
  assert.equal(easeInOut(-1), 0); assert.equal(easeInOut(2), 1);
  for (let i = 1; i <= 100; i++) assert.ok(easeInOut(i / 100) >= easeInOut((i - 1) / 100));
});
const V = { tx: 1, ty: 2, tz: 3, az: 0, el: 30 * D, dist: 100 };
check('eyeOf: az 0 looks from +z, az 90° from +x, distance preserved', () => {
  const [x, y, z] = eyeOf(V); near(x, 1, 1e-9); near(y, 2 + 50, 1e-9); near(z, 3 + 100 * Math.cos(30 * D), 1e-9);
  const [x2, , z2] = eyeOf({ ...V, az: 90 * D }); near(x2, 1 + 100 * Math.cos(30 * D), 1e-9); near(z2, 3, 1e-9);
});
check('orbit: full width = one turn, elevation clamped 8°–80°', () => {
  near(orbit(V, 400, 0, 400, 300).az, -2 * Math.PI, 1e-9);
  near(orbit(V, 0, 1e4, 400, 300).el, EL_MAX, 1e-9); near(orbit(V, 0, -1e4, 400, 300).el, EL_MIN, 1e-9);
  near(EL_MIN, 8 * D, 1e-9); near(EL_MAX, 80 * D, 1e-9);
});
check('zoom: clamped relative to the fitted distance', () => {
  near(zoom(V, 0.5, 100).dist, 50, 1e-9);
  near(zoom(V, 1e-6, 100).dist, 100 * ZOOM_MIN, 1e-9); near(zoom(V, 1e6, 100).dist, 100 * ZOOM_MAX, 1e-9);
});
check('lerpView ends and refit keeps orbit offset and zoom ratio', () => {
  const b = { tx: 5, ty: 6, tz: 7, az: 1, el: 0.5, dist: 300 };
  assert.deepEqual(lerpView(V, b, 0), V);
  const e = lerpView(V, b, 1); for (const k in b) near(e[k], b[k], 1e-9, k);
  const user = { ...V, az: 0.4, el: 1, dist: 50 };
  const r = refit(user, V, b);
  near(r.az, 1.4, 1e-9); assert.equal(r.el, 1); near(r.dist, 150, 1e-9); assert.equal(r.tx, 5);
  for (const k in b) near(refit(V, V, b)[k], k === 'el' ? V.el : b[k], 1e-9, k);
});
check('chaseView sits behind the plane', () => {
  for (const [hdg, sx, sz] of [[0, 0, 1], [90, -1, 0], [180, 0, -1], [270, 1, 0]]) {
    const [x, y, z] = eyeOf(chaseView([0, 0, 0], hdg, 10));
    assert.ok(y > 0); near(Math.sign(Math.round(x)), sx, 0, `x at ${hdg}`); near(Math.sign(Math.round(z)), sz, 0, `z at ${hdg}`);
  }
});
check('headingAt: smooth right turn through a corner, bank only near it', () => {
  const r = legsRoute([[0, 0], [0, -100], [100, -100]]); // north, then east
  near(headingAt(r, 0).headingDeg, 0, 1e-9); near(headingAt(r, 200).headingDeg, 90, 1e-9);
  near(headingAt(r, 100).headingDeg, 45, 1e-9);
  assert.ok(headingAt(r, 100).degPerNm > 0); assert.equal(headingAt(r, 50).degPerNm, 0);
  let prev = headingAt(r, 0).headingDeg;
  for (let d = 0.5; d <= 200; d += 0.5) {
    const h = headingAt(r, d).headingDeg;
    assert.ok(Math.abs(angleDiff(prev, h, 360)) < 6, `snap at ${d}: ${prev}→${h}`); prev = h;
  }
});
check('headingAt: wraps across north the short way', () => {
  const r = legsRoute([[0, 0], [-2, -100], [0, -200]]); // 359° → 001°
  for (let d = 0; d <= r.totalNm; d += 1) {
    const h = headingAt(r, d).headingDeg;
    assert.ok(h >= 358 || h <= 2, `went the long way at ${d}: ${h}`);
  }
  assert.ok(headingAt(r, r.totalNm / 2).degPerNm > 0, 'a right turn');
});
check('headingAt: degenerate routes', () => {
  assert.equal(headingAt(legsRoute([]), 0).headingDeg, 0);
  assert.equal(headingAt(legsRoute([[0, 0], [0, 0]]), 0).headingDeg, 0);
});
check('bankFor: proportional and capped at 25°', () => {
  assert.equal(bankFor(0), 0); assert.ok(bankFor(10) > 0 && bankFor(10) < BANK_MAX); near(bankFor(-10), -bankFor(10), 1e-9);
  assert.equal(bankFor(1000), 25); assert.equal(bankFor(-1000), -25);
});
check('revealed: draw-in runs from origin to destination', () => {
  assert.equal(revealed(0, 100, 0, 50), 0); near(revealed(0.25, 100, 0, 50), 0.5, 1e-9);
  assert.equal(revealed(0.25, 100, 50, 100), 0); assert.equal(revealed(1, 100, 50, 100), 1);
  assert.equal(revealed(0, 0, 0, 0), 0); assert.equal(revealed(1, 0, 0, 0), 1);
});

check('holdPath: starts and ends at the fix, on the side of the turn', () => {
  const o = { x: 10, z: 20, crs: 360, nm: 10 }, R = holdPath({ ...o, turn: 'R' }), L = holdPath({ ...o, turn: 'L' });
  for (const p of [R, L]) { near(p[0].x, 10, 1e-9); near(p[0].z, 20, 1e-9); near(p.at(-1).x, 10, 1e-9); }
  near(Math.max(...R.map((p) => p.x)), 12.4, 1e-6); near(Math.min(...R.map((p) => p.x)), 10, 1e-6); // inbound north, right turns: east
  near(Math.min(...L.map((p) => p.x)), 7.6, 1e-6); near(Math.max(...R.map((p) => p.z)), 31.2, 1e-6); // 10 NM leg plus the turn
});
check('hold and step climb in the route', () => {
  const items = full().items; items.splice(4, 0, { t: 'hold', at: 'BOLOS', crs: 12, turn: 'R', nm: 9 });
  const r = buildRoute(full({ items, crz: 330, steps: [{ at: 'GUSKE', alt: 35000 }] })), i = r.points.findIndex((p) => p.id === 'GUSKE');
  assert.equal(r.points.length, 8); assert.equal(r.holds[0].x, r.points.find((p) => p.id === 'BOLOS').x);
  near(r.points[i].altFt, 33000, 1); near(r.points[i + 1].altFt, 35000, 1); near(profileAt(r, r.points[i].distNm + 2.5), 34000, 1);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
