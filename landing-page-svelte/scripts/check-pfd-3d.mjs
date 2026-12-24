// Checks for the PFD 3D exterior view: pose math, consistency with the sim, procedural model.
// Run from landing-page-svelte/:  node scripts/check-pfd-3d.mjs
import assert from 'node:assert/strict';
import { poseFrom, rotate, aoaArc, groundDrop, GEAR_M, CAMERAS, cameraOffset } from '../src/labs/pfd/view3d/pose.js';
import { createInitialState } from '../src/labs/pfd/lib/schema.js';
import { step, applyStick } from '../src/labs/pfd/lib/sim.js';
import { applyScenario } from '../src/labs/pfd/lib/scenarios.js';

let passed = 0, failed = 0;
async function check(name, fn) {
  try { await fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const near = (a, b, eps = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} ≉ ${b}`);
const base = { pitch: 0, bank: 0, hdg: 0, fpa: 0, track: 0 };
const fwd = (p) => rotate([0, 0, -1], p);
const right = (p) => rotate([1, 0, 0], p);

await check('level, north: nose toward −z', () => {
  const [x, y, z] = fwd(poseFrom(base)); near(x, 0); near(y, 0); near(z, -1);
});
await check('pitch +10: nose up', () => assert.ok(fwd(poseFrom({ ...base, pitch: 10 }))[1] > 0.17));
await check('bank +30: right wing down', () => assert.ok(right(poseFrom({ ...base, bank: 30 }))[1] < -0.49));
await check('hdg 90: nose toward +x (east)', () => {
  const [x, , z] = fwd(poseFrom({ ...base, hdg: 90 })); near(x, 1, 1e-9); near(z, 0, 1e-9);
});
await check('FPV fpa 0 / track 0 → (0, 0, −1)', () => {
  const [x, y, z] = poseFrom(base).fpv; near(x, 0); near(y, 0); near(z, -1);
});
await check('FPV fpa +5 / track 90 → east and up', () => {
  const [x, y] = poseFrom({ ...base, fpa: 5, track: 90 }).fpv; assert.ok(x > 0.99 && y > 0.08);
});
await check('aoa = pitch − fpa', () => near(poseFrom({ ...base, pitch: 7, fpa: 2.5 }).aoa, 4.5));
await check('NaN inputs → finite output', () => {
  const p = poseFrom({ pitch: NaN, bank: undefined, hdg: Infinity, fpa: NaN, track: null });
  for (const v of [p.yaw, p.pitch, p.roll, p.aoa, p.fpa, ...p.fpv]) assert.ok(Number.isFinite(v));
});
await check('matches the sim AoA while airborne (cruise + manual, 30 s with stick inputs)', () => {
  for (const id of ['cruise', 'manual']) {
    const s = applyScenario(createInitialState(), id);
    for (let i = 0; i < 900; i++) {
      applyStick(s, Math.sin(i / 60) * 0.6, Math.cos(i / 90) * 0.5);
      step(s, 1 / 30);
      if (s.alt - s.groundElev > 50) near(poseFrom(s).aoa, s.aoa, 0.01, `${id} t=${(i / 30).toFixed(1)}`);
    }
  }
});

await check('AoA arc ends on the FPV and spans pitch − fpa at any bank', () => {
  for (const bank of [0, 30, 60, -45]) {
    const p = poseFrom({ ...base, pitch: 5, fpa: 0, bank, hdg: 40, track: 40 });
    const { points, angle } = aoaArc(p, 24, 1);
    near(angle, 5, 1e-6, `bank ${bank} angle`);
    const last = rotate([points[69], points[70], points[71]], p);
    p.fpv.forEach((c, i) => near(last[i], c, 1e-6, `bank ${bank} end[${i}]`));
    const first = rotate([points[0], points[1], points[2]], p), nose = rotate([0, 0, -1], p);
    nose.forEach((c, i) => near(first[i], c, 1e-6, `bank ${bank} start[${i}]`));
  }
});
await check('AoA arc: zero angle stays finite', () => {
  const { points, angle } = aoaArc(poseFrom(base), 24, 1);
  assert.equal(angle, 0); assert.ok([...points].every(Number.isFinite));
});

const THREE = await import('three');
const { buildA320 } = await import('../src/labs/shared/three/aircraft.js');
await check('A320 model: named parts', () => {
  const g = buildA320(THREE);
  assert.equal(g.name, 'A320');
  for (const n of ['fuselage', 'noseCone', 'tailCone', 'cockpit', 'wingL', 'wingR', 'stabL', 'stabR', 'fin', 'engineL', 'engineR'])
    assert.ok(g.getObjectByName(n), `missing ${n}`);
});
await check('A320 model: real proportions, nose toward −z', () => {
  const g = buildA320(THREE); g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g), size = box.getSize(new THREE.Vector3());
  assert.ok(size.z >= 35 && size.z <= 40, `length ${size.z}`);
  assert.ok(size.x >= 33 && size.x <= 38, `span ${size.x}`);
  const c = new THREE.Vector3(); g.getObjectByName('cockpit').getWorldPosition(c);
  assert.ok(c.z < -10, `cockpit z ${c.z}`);
  const wl = new THREE.Box3().setFromObject(g.getObjectByName('wingL'));
  assert.ok(wl.max.x < 0, 'left wing on −x');
  const fin = new THREE.Box3().setFromObject(g.getObjectByName('fin')).getCenter(new THREE.Vector3());
  assert.ok(fin.z > 10 && fin.y > 3, `fin centre ${fin.toArray()}`);
});

await check('groundDrop: wheels on the ground at RA 0, to scale, continuous through 2500 ft', () => {
  near(groundDrop({ radioAlt: 0 }), GEAR_M);
  near(groundDrop({ radioAlt: 1000 }), GEAR_M + 304.8, 1e-9);
  near(groundDrop({ radioAlt: null }), groundDrop({ radioAlt: 2500 }));
  near(groundDrop({ radioAlt: NaN }), groundDrop({ radioAlt: null }));
  assert.ok(groundDrop({ radioAlt: -5 }) === GEAR_M);
});
await check('takeoff scenario starts on the ground (radio altitude 0), cruise has no radio altitude', () => {
  const s = createInitialState(); applyScenario(s, 'takeoff'); step(s, 1 / 30);
  assert.equal(s.radioAlt, 0);
  const c = createInitialState(); step(c, 1 / 30);
  assert.equal(c.radioAlt, null);
});
await check('model: gear group hidden by default, wheels GEAR_M below the CG', async () => {
  const THREE = await import('three');
  const { buildA320 } = await import('../src/labs/shared/three/aircraft.js');
  const gear = buildA320(THREE).getObjectByName('gear');
  assert.ok(gear && gear.visible === false);
  near(new THREE.Box3().setFromObject(gear).min.y, -GEAR_M, 1e-6);
});

await check('camera offsets: side view sits to the right of the aircraft, rear behind it, at any heading', () => {
  for (const hdg of [0, 90, 215]) {
    const p = poseFrom({ ...base, hdg }), f = fwd(p), r = right(p);
    const side = cameraOffset(CAMERAS.side, hdg), rear = cameraOffset(CAMERAS.rear, hdg);
    const dotv = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    near(dotv(side, r), CAMERAS.side[0], 1e-9); near(dotv(side, f), CAMERAS.side[2], 1e-9);
    near(dotv(rear, f), CAMERAS.rear[2], 1e-9); near(dotv(rear, r), 0, 1e-9);
  }
});
await check('motion helpers: angle wrap, easing ends, damping', async () => {
  const { angleDelta, lerpAngle, easeInOut, damp } = await import('../src/labs/shared/three/motion.js');
  near(angleDelta(350, 10), 20); near(angleDelta(10, 350), -20); near(angleDelta(0, 180), 180);
  near(lerpAngle(350, 10, 0.5), 0); near(lerpAngle(10, 350, 0.25), 5);
  near(easeInOut(0), 0); near(easeInOut(1), 1); near(easeInOut(0.5), 0.5); near(easeInOut(NaN), 0);
  near(damp(0, 1), 0); assert.ok(damp(1, 1) > 0.63 && damp(1, 1) < 0.64); near(damp(1, 0), 1);
});
await check('render interpolation: blends the two latest steps, headings the short way, null not blended', async () => {
  const { snapshot, blend, FIELDS } = await import('../src/labs/pfd/lib/interp.js');
  const a = createInitialState(), b = createInitialState();
  Object.assign(a, { alt: 1000, hdg: 358, radioAlt: 2400, pitch: 0 }); Object.assign(b, { alt: 1010, hdg: 2, radioAlt: null, pitch: 2 });
  const out = blend({}, snapshot(a), snapshot(b), 0.5);
  near(out.alt, 1005); near(out.hdg, 0); near(out.pitch, 1); assert.equal(out.radioAlt, null);
  assert.deepEqual(blend({}, snapshot(a), snapshot(b), 1), snapshot(b));
  assert.deepEqual(blend({}, snapshot(a), snapshot(b), 0), { ...snapshot(a), radioAlt: null });
  for (const k of FIELDS) assert.ok(k in a, `state has no ${k}`);
});
await check('model: control surfaces deflect the right way', async () => {
  const THREE = await import('three');
  const { buildA320, setControls } = await import('../src/labs/shared/three/aircraft.js');
  const m = buildA320(THREE); m.updateMatrixWorld(true);
  const tipY = (n) => { const o = m.getObjectByName(n); m.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o).min.y; };
  const neutral = Object.fromEntries(['aileronL', 'aileronR', 'elevatorL', 'flapR'].map((n) => [n, tipY(n)]));
  setControls(m, { aileron: 1, elevator: 1, flaps: 35, gear: true });
  assert.ok(tipY('aileronL') < neutral.aileronL - 0.1, 'left aileron down for a right roll');
  assert.ok(tipY('aileronR') >= neutral.aileronR - 1e-6, 'right aileron up for a right roll');
  assert.ok(tipY('elevatorL') >= neutral.elevatorL - 1e-6, 'elevator up for nose up');
  assert.ok(tipY('flapR') < neutral.flapR - 0.3, 'flaps down');
  assert.equal(m.getObjectByName('gear').visible, true);
  for (const side of ['L', 'R']) assert.ok(new THREE.Box3().setFromObject(m.getObjectByName(`aileron${side}`)).getCenter(new THREE.Vector3()).z > 5, 'aileron aft of the wing');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
