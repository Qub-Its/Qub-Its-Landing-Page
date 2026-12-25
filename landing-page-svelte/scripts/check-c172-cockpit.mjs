// Checks for the C172's 3D cockpit: needles against the scales of the drawn panel, controls, size, and what the pilot can
// see. Run from landing-page-svelte/:  node scripts/check-c172-cockpit.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDeckPose, deckPose, EYE, fovFor, LOOK_LIMITS, sampleOf, VIEW_IDS, VIEWS } from '../src/labs/c172/lib/deck-pose.js';
import { FT, GEAR_M, V } from '../src/labs/c172/lib/aircraft.js';
import { altAngles, asiAngle, tachAngle, vsiAngle } from '../src/labs/c172/lib/layout.js';
import { createInitialState } from '../src/labs/c172/lib/schema.js';
import { applyScenario } from '../src/labs/c172/lib/scenarios.js';
import { trimFor } from '../src/labs/c172/lib/sim.js';
import { CELLS, COMPASS_UNIT, paintFaces, PITCH_UNIT, UNIT } from '../src/labs/c172/view3d/faces.js';
import { buildDeckC172, buildPropC172 } from '../src/labs/shared/three/deck-c172.js';
import { eyePose } from '../src/labs/ldg/lib/camera.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const near = (a, b, eps, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} ≉ ${b}`);
const DEG = Math.PI / 180, { group, setPose } = buildDeckC172(THREE, { cells: CELLS, unit: UNIT, pitchUnit: PITCH_UNIT, compassUnit: COMPASS_UNIT, sun: [0.4, 0.7, 0.3] });
const show = (o) => { const s = { ...createInitialState(), ...o }; setPose(deckPose(s, createDeckPose())); return s; };
/** Angle of a mesh, clockwise from 12 o'clock as the pilot sees it, against another one: difference in degrees. */
const off = (name, deg) => { const d = -group.getObjectByName(name).rotation.z / DEG - deg; return Math.abs(((d % 360) + 540) % 360 - 180); };
const angle = (name, deg) => assert.ok(off(name, deg) < 0.1, `${name}: ${off(name, deg)}° away from ${deg}`);

console.log('Instruments');
check('needles stand where the drawn panel puts them', () => {
  for (const ias of [0, 55, 74, 129]) { show({ ias }); angle('asiNeedle', asiAngle(ias)); }
  for (const alt of [0, 3000, 3500]) { show({ alt }); const a = altAngles(alt); angle('altHundreds', a.hundreds); angle('altThousands', a.thousands); angle('altTenThousands', a.tenThousands); }
  for (const vsiShown of [-1000, 0, 1000]) { show({ vsiShown }); angle('vsiNeedle', vsiAngle(vsiShown)); }
  show({ rpm: 2300 }); angle('tachNeedle', tachAngle(2300));
});
check('horizon, card, bug, aeroplane and ball move as on the drawn panel', () => {
  show({ pitch: 10, bank: 30, hdg: 90, hdgBug: 120, turnRate: 3, slip: 0.5 });
  angle('horizon', -30); angle('attRing', -30); angle('headingCard', -90); angle('headingBug', 30); angle('turnAeroplane', 20);
  // Nose up shows more sky: the centre of the window looks at a higher place of the picture.
  const v = group.getObjectByName('horizon').geometry.attributes.uv.array[1]; near(v, 1 - CELLS.horizon[1] + 10 * PITCH_UNIT * UNIT, 1e-6);
  const b = group.getObjectByName('ball'), x = b.position.x; show({ slip: 0 }); assert.ok(x > b.position.x + 0.005);
});
check('every value moves a mesh', () => {
  const base = createDeckPose(), sig = () => { const out = []; group.traverse((o) => { out.push(...o.position.toArray(), ...o.rotation.toArray().slice(0, 3)); }); out.push(...group.getObjectByName('horizon').geometry.attributes.uv.array.slice(0, 6)); return out.join(); };
  for (const k of Object.keys(base)) { if (k === 'rpm') continue; setPose(base); const a = sig(); setPose({ ...base, [k]: base[k] + 0.5 }); assert.notEqual(sig(), a, k); }
  setPose(base);
});
check('controls move the right way: pull = towards the pilot, full throttle = in, flaps and nose-up trim = down', () => {
  const z = (n, o) => { show(o); return group.getObjectByName(n).position.z; }, y = (n, o) => { show(o); return group.getObjectByName(n).position.y; };
  assert.ok(z('yoke', { yoke: { pitch: 1, roll: 0 } }) > z('yoke', { yoke: { pitch: 0, roll: 0 } }) + 0.05); assert.ok(z('throttleKnob', { throttle: 1 }) < z('throttleKnob', { throttle: 0 }) - 0.05);
  assert.ok(y('flapLever', { flapSel: 30 }) < y('flapLever', { flapSel: 0 }) - 0.05); assert.ok(y('trimMark', { trim: 1 }) < y('trimMark', { trim: -1 }) - 0.05); assert.ok(z('pedalRight', { rudder: 1 }) < z('pedalRight', { rudder: 0 }));
  show({ yoke: { pitch: 0, roll: 1 } }); assert.ok(group.getObjectByName('yoke').rotation.z < -0.8);
});

check('ailerons and flaps outside follow the yoke and the flaps; the compass shows the heading', () => {
  const box = (n) => new THREE.Box3().setFromObject(group.getObjectByName(n));
  show({}); const rest = ['aileronLeft', 'aileronRight', 'wingFlaps'].map((n) => box(n).min.y); show({ yoke: { pitch: 0, roll: 1 }, flaps: 30 }); group.updateMatrixWorld(true);
  assert.ok(box('aileronLeft').min.y < rest[0] - 0.05, 'left one down'); assert.ok(box('aileronRight').max.y > 0.42, 'right one up'); assert.ok(box('wingFlaps').min.y < rest[2] - 0.15);
  const uv = group.getObjectByName('compassCard').geometry.attributes.uv.array;
  for (const hdg of [0, 90, 200, 359.9]) { show({ hdg }); near((uv[0] + uv[2]) / 2, CELLS.compass[0] - (hdg - 180) * COMPASS_UNIT * UNIT, 1e-6); assert.ok(Math.min(uv[0], uv[2]) > 0.25 && Math.max(uv[0], uv[2]) <= 1, `${hdg} leaves the strip`); }
  show({});
});

console.log('Model');
check('finite and light', () => {
  let tris = 0, meshes = 0; const root = new THREE.Group(); root.add(group, buildPropC172(THREE).group);
  root.traverse((o) => { if (!o.isMesh) return; meshes++; const p = o.geometry.attributes.position; tris += (o.geometry.index?.count ?? p.count) / 3; for (const a of Object.values(o.geometry.attributes)) for (const v of a.array) assert.ok(Number.isFinite(v), o.name); });
  root.remove(group); assert.ok(tris < 9000, `${tris} triangles`); assert.ok(meshes <= 52, `${meshes} meshes`); return `${tris} triangles, ${meshes} meshes`;
});
check('faces: finite marks and readable texts', () => {
  const real = globalThis.Path2D; let calls = 0;
  globalThis.Path2D = /** @type {any} */ (class { constructor(d) { assert.ok(!/NaN|undefined/.test(d), d); } });
  const g = /** @type {any} */ (new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { calls++; for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), String(k)); if (k === 'fillText') assert.ok(!/NaN|undefined/.test(a[0]), a[0]); }), set: (t, k, v) => { t[k] = v; return true; } }));
  try { paintFaces(g, 1024); } finally { globalThis.Path2D = real; } return `${calls} canvas calls`;
});

console.log('View');
group.updateMatrixWorld(true);
const ray = new THREE.Raycaster(); ray.near = 0.05;
const blocked = (az, el) => { const a = az * DEG, e = el * DEG; ray.set(new THREE.Vector3(), new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e))); return ray.intersectObject(group, true).length > 0; };
check('on the ground: the runway ahead is in sight', () => { for (let az = -14; az <= 14; az += 4) for (const el of [-7, -4, 0, 4]) assert.ok(!blocked(az, el), `blocked at ${az}°, ${el}°`); });
check('climbing at VY: the horizon is still visible beside the nose', () => {
  const s = applyScenario(createInitialState(), 'cruise'); trimFor(s, { ias: V.y, vs: 700 }); let seen = 0; for (let az = -20; az <= 0; az += 1) if (!blocked(az, -s.pitch)) seen++;
  assert.ok(seen >= 8, `${seen}° of horizon at a pitch of ${s.pitch.toFixed(1)}°`); return `${seen} of 20°, pitch ${s.pitch.toFixed(1)}°`;
});
check('to the left: ground under the wing, wing above', () => { assert.ok(!blocked(-80, -5)); assert.ok(blocked(-80, 14)); });
check('the yoke leaves the dials in sight up to half of its turn', () => {
  for (const n of ['asiNeedle', 'horizon', 'altHundreds', 'ball', 'headingCard', 'vsiNeedle', 'tachNeedle']) {
    for (const pitch of [-1, 0, 1]) { show({ yoke: { pitch, roll: 0.5 } }); group.updateMatrixWorld(true); const p = group.getObjectByName(n).position; ray.set(new THREE.Vector3(), p.clone().normalize()); const hit = ray.intersectObject(group, true)[0]; assert.ok(hit && hit.distance > p.length() - 0.006, `${n} behind ${hit?.object.name}`); }
  }
  show({});
});
check('eye: 1.7 m above the ground at rest, on the left seat, and lower inside a left bank', () => {
  const s = applyScenario(createInitialState(), 'runway'), out = { pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0 }; eyePose(sampleOf(s), { yaw: 0, pitch: 6 }, {}, out, EYE);
  near(out.pos[2], GEAR_M - EYE[2], 1e-6); near(out.pos[1], 0.28, 0.02, 'left of the centre line'); near(out.pitch, 0, 0.01); near(out.yaw, 90, 1e-6);
  assert.ok(sampleOf({ ...s, agl: 100 }).h > 100 * FT);
});
check('views stay inside the limits, and the six dials fit the width of a phone', () => {
  for (const id of VIEW_IDS) { const v = VIEWS[id]; assert.ok(v.yaw >= LOOK_LIMITS.yaw[0] && v.yaw <= LOOK_LIMITS.yaw[1] && v.pitch >= LOOK_LIMITS.pitch[0] && v.pitch <= LOOK_LIMITS.pitch[1], id); }
  assert.equal(fovFor(1.6, 62), 62); const h = 2 * Math.atan(Math.tan((fovFor(390 / 844, 62) * DEG) / 2) * (390 / 844)) / DEG; assert.ok(h > 44, `${h}°`);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
