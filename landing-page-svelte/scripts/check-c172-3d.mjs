// Checks for what the C172 simulator draws: instrument scales, view through the windshield, input profile, frame blending,
// 3D pose maths and the procedural model. Run from landing-page-svelte/:  node scripts/check-c172-3d.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FT, GEAR_M } from '../src/labs/c172/lib/aircraft.js';
import { applyInput, C172_PROFILE, createApplied, feel } from '../src/labs/c172/lib/input-profile.js';
import { ANGLES, blend, FIELDS, LINEAR, snapshot } from '../src/labs/c172/lib/interp.js';
import { altAngles, asiAngle, DIALS, outlineOf, REGIONS, tachAngle, VIEW, vsiAngle, WINDSHIELD as W } from '../src/labs/c172/lib/layout.js';
import { eyeOf, project, sceneFor } from '../src/labs/c172/lib/outside.js';
import { createInitialState } from '../src/labs/c172/lib/schema.js';
import { applyScenario, setCrosswind } from '../src/labs/c172/lib/scenarios.js';
import { step } from '../src/labs/c172/lib/sim.js';
import { RUNWAY } from '../src/labs/c172/lib/world.js';
import { PARTS } from '../src/labs/c172/content/parts.js';
import { cameraOffset, CAMERAS, groundDrop, liftOut, poseFrom, rotate, towerFov } from '../src/labs/c172/view3d/pose.js';
import { createMemory, createFrame, DEFAULTS, mergeBindings, resolve, withProfile } from '../src/labs/shared/input/bindings.js';
import { buildC172, setC172Controls } from '../src/labs/shared/three/c172.js';
import { buildWindsock } from '../src/labs/shared/three/windsock.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log(`  ok   ${name}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const near = (a, b, eps, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} ≉ ${b}`);
const at = (o) => ({ ...applyScenario(createInitialState(), 'cruise'), pitch: 0, bank: 0, ...o });
const PX = W.w / 2 / Math.tan((W.fovDeg / 2) * Math.PI / 180), MID = W.y + W.h / 2;

console.log('Panel scales');
check('airspeed: monotonic, 40 kt at 30°, 200 at 330°, clamped', () => { near(asiAngle(40), 30, 1e-9); near(asiAngle(200), 330, 1e-9); near(asiAngle(400), 330, 1e-9); for (let v = 0; v < 199; v++) assert.ok(asiAngle(v + 1) > asiAngle(v)); });
check('altimeter: 3,500 ft → long pointer on 5, short one between 3 and 4', () => { const a = altAngles(3500); near(a.hundreds, 180, 1e-9); near(a.thousands, 126, 1e-9); near(a.tenThousands, 12.6, 1e-9); });
check('vertical speed: 0 at nine o’clock, up is clockwise, symmetric, clamped', () => { near(vsiAngle(0), 270, 1e-9); assert.ok(vsiAngle(500) > 270); near(vsiAngle(700) - 270, 270 - vsiAngle(-700), 1e-9); near(vsiAngle(9e3), 440, 1e-9); });
check('tachometer: 240° for 3,500 rpm', () => { near(tachAngle(0), -120, 1e-9); near(tachAngle(3500), 120, 1e-9); near(tachAngle(1750), 0, 1e-9); });
check('dials and boxes stay inside the panel and do not overlap', () => {
  const boxes = [...Object.entries(DIALS).map(([id, [x, y]]) => { const r = id === 'tachometer' ? 75 : 87; return { id, x: x - r, y: y - r, w: 2 * r, h: 2 * r }; }), ...Object.entries(REGIONS).map(([id, r]) => ({ id, ...r }))];
  for (const b of boxes) assert.ok(b.x >= 0 && b.y >= W.h && b.x + b.w <= VIEW.w && b.y + b.h <= VIEW.h, b.id);
  for (const a of boxes) for (const b of boxes) if (a.id < b.id) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} × ${b.id}`);
});
check('every part has an outline on the panel or is a control below it', () => { for (const id of Object.keys(PARTS)) assert.ok(outlineOf(id) || ['yoke', 'rudderPedals', 'brakes'].includes(id), id); });

console.log('Windshield');
const tilt = (h) => h[3] - h[1];
check('level: the horizon is horizontal in the middle', () => { const h = sceneFor(at({})).horizon; near(h[1], MID, 1e-6); near(h[3], MID, 1e-6); });
check('10° of pitch moves it down by 10°', () => { const h = sceneFor(at({ pitch: 10 })).horizon; near(h[1], MID + PX * Math.tan(10 * Math.PI / 180), 0.01); });
check('right bank 30°: its left end is lower than its right end', () => { const h = sceneFor(at({ bank: 30 })).horizon; assert.ok(h[0] < h[2]); assert.ok(tilt(h) < 0); near(Math.atan2(-tilt(h), h[2] - h[0]) * 180 / Math.PI, 30, 1e-6); });
check('the ground is below the horizon at any attitude', () => {
  for (const pitch of [-30, 0, 30]) for (const bank of [-80, -30, 0, 45, 80]) {
    const s = at({ pitch, bank, x: 0, y: 0, hdg: 90 }), e = eyeOf(s), v = sceneFor(s), [a, b, c] = v.ground;
    const side = ([x, y]) => Math.sign((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])), p = project([e.x + 5000, e.y, 0], e);
    if (p) assert.equal(side(p), side(c), `pitch ${pitch} bank ${bank}`);
    for (const n of [...v.horizon, ...v.ground.flat(), ...v.hills.flat(), ...v.grid.flat(), ...(v.runway ?? []).flat()]) assert.ok(Number.isFinite(n), `pitch ${pitch} bank ${bank}`);
  }
});
check('no ground line rises above the horizon', () => {
  for (const pitch of [-20, 0, 20]) for (const bank of [-80, 0, 35, 80]) {
    const v = sceneFor(at({ pitch, bank, hdg: 247 })), [a, b, c] = v.ground, side = (x, y) => ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / 3000, s = Math.sign(side(...c));
    for (const [x0, y0, x1, y1] of v.grid) assert.ok(side(x0, y0) * s > -0.5 && side(x1, y1) * s > -0.5, `pitch ${pitch} bank ${bank}`);
  }
});
check('final: the runway is ahead, centred, narrower at the far end', () => {
  const s = applyScenario(createInitialState(), 'final'), r = sceneFor(s).runway; assert.equal(r?.length, 4);
  const [nl, fl, fr, nr] = r; near((nl[0] + nr[0]) / 2, W.w / 2, 0.5); near((fl[0] + fr[0]) / 2, W.w / 2, 0.5);
  assert.ok(fr[0] - fl[0] < nr[0] - nl[0]); assert.ok(fl[1] < nl[1]); assert.ok(nl[1] < W.h, 'inside the windshield');
});
check('100 m left of the centre line it appears to the right', () => { const s = applyScenario(createInitialState(), 'final'); s.y += 100; assert.ok(sceneFor(s).runway[0][0] > W.w / 2); });
check('behind the aeroplane there is no runway', () => assert.equal(sceneFor(at({ x: 6000, y: 0, hdg: 90 })).runway, null));
check('on the runway it is cut at the eye and stays finite', () => { const r = sceneFor(applyScenario(createInitialState(), 'runway')).runway; assert.ok(r && r.length >= 3); for (const n of r.flat()) assert.ok(Number.isFinite(n)); });
check('glidepath lights: 2 white on the path, 4 at +1°, 0 at −1°', () => {
  for (const [d, n] of [[0, 2], [1, 4], [-1, 0]]) { const s = applyScenario(createInitialState(), 'final'); s.agl = (RUNWAY.aimM - s.x) * Math.tan((3 + d) * Math.PI / 180) / FT; assert.equal(sceneFor(s).lights?.white, n, `${d}°`); }
});

console.log('Input and blending');
const fly = (keys, frames = 20, s = applyScenario(createInitialState(), 'cruise')) => {
  const b = mergeBindings(withProfile(DEFAULTS, C172_PROFILE)), m = createMemory(), f = createFrame(), a = createApplied(), pointer = { stickX: 0, stickY: 0, lookX: 0, lookY: 0, lever: null, rudder: 0, buttons: new Set() };
  for (let i = 0; i < frames; i++) { resolve(b, { keys: new Set(keys), pads: [], pointer, t: i * 16.7 }, m, f); applyInput(s, f, a, 1 / 60); }
  return s;
};
check('↓ pulls, → rolls right, A adds power, S trims nose up, B brakes', () => {
  const s0 = applyScenario(createInitialState(), 'cruise'), s = fly(['ArrowDown', 'ArrowRight', 'KeyA', 'KeyS', 'KeyB'], 40);
  assert.ok(s.yoke.pitch > 0.1 && s.yoke.roll > 0.3 && s.throttle > s0.throttle && s.trim > s0.trim && s.brake > 0.5);
});
check('F lowers one notch per press and airliner keys do nothing', () => { const s = fly(['KeyF']); assert.equal(s.flapSel, 10); const t = fly(['KeyG', 'KeyX', 'KeyT', 'KeyV']), c = applyScenario(createInitialState(), 'cruise'); assert.deepEqual([t.flapSel, t.throttle, t.trim], [c.flapSel, c.throttle, c.trim]); });
check('the yoke gets heavier with speed', () => { assert.equal(feel(50), 1); assert.ok(feel(120) < feel(90) && feel(300) >= 0.25); });
check('holding ↓ reaches the full travel of the yoke at any speed', () => { near(fly(['ArrowDown'], 40).yoke.pitch, feel(100), 0.12); assert.ok(fly(['ArrowDown'], 260).yoke.pitch > 0.98); });
check('blending copies the ends and takes the short way across north', () => {
  const a = snapshot(at({ hdg: 358, alt: 1000 })), b = snapshot(at({ hdg: 4, alt: 1010 })), o = {}; assert.equal(FIELDS.length, LINEAR.length + ANGLES.length);
  near(blend(o, a, b, 0.5).hdg, 1, 1e-9); near(o.alt, 1005, 1e-9); near(blend(o, a, b, 1).alt, 1010, 1e-9);
  const s = createInitialState(); for (const k of FIELDS) assert.equal(typeof s[k], 'number', k);
});

console.log('3D view');
check('nose up, right wing down, heading 090 faces east', () => {
  const p = (o) => poseFrom({ pitch: 0, bank: 0, hdg: 0, ...o });
  assert.ok(rotate([0, 0, -1], p({ pitch: 10 }))[1] > 0.17); assert.ok(rotate([1, 0, 0], p({ bank: 30 }))[1] < -0.49);
  const e = rotate([0, 0, -1], p({ hdg: 90 })); near(e[0], 1, 1e-9); near(e[2], 0, 1e-9);
});
check('the wheels are on the ground at agl 0', () => { near(groundDrop({ agl: 0 }), GEAR_M, 1e-9); near(groundDrop({ agl: 100 }), GEAR_M + 30.48, 1e-9); assert.ok(Number.isFinite(groundDrop({}))); });
check('cameras: behind and beside, turning with the heading; tower zoom bounded', () => {
  const [x, , z] = cameraOffset(CAMERAS.chase, 0); near(x, 0, 1e-9); assert.ok(z > 10); const e = cameraOffset(CAMERAS.chase, 90); assert.ok(e[0] < -10); assert.ok(cameraOffset(CAMERAS.side, 0)[0] > 10);
  // From the tower the wing (11 m) fills at least a third of the height of the picture, up to 7 km away.
  for (const m of [50, 600, 5900, 7000]) { const share = (2 * Math.atan(5.5 / m) * 180) / Math.PI / towerFov(m); assert.ok(towerFov(m) <= 45 && share > 0.33, `${m} m: ${share.toFixed(2)}`); }
  // Nothing of the drawing goes under the ground; standing on its wheels it is not raised.
  assert.ok(liftOut(poseFrom({}), GEAR_M) < 1e-9); assert.ok(liftOut(poseFrom({ pitch: -75 }), GEAR_M) > 0.5); assert.equal(liftOut(poseFrom({ pitch: -75 }), 100), 0);
});
const model = buildC172(THREE); model.updateMatrixWorld(true);
const box = (o) => new THREE.Box3().setFromObject(o, true);
check('model: span 11.0 ± 0.3 m, length 8.3 ± 0.4 m, wheels at −GEAR_M', () => {
  const b = box(model); near(b.max.x - b.min.x, 11, 0.3, 'span'); near(b.max.z - b.min.z, 8.3, 0.4, 'length'); near(b.min.y, -GEAR_M, 0.01, 'wheels'); assert.ok(b.min.z < 0 && -b.min.z < b.max.z, 'nose at −z');
  for (const n of ['aileronL', 'aileronR', 'elevator', 'rudder', 'flapL', 'flapR', 'prop']) assert.ok(model.getObjectByName(n), n);
  model.traverse((o) => { if (o.geometry) for (const v of o.geometry.attributes.position.array) assert.ok(Number.isFinite(v), o.name); });
});
check('faces look outwards', () => {
  for (const name of ['fuselage', 'wingL', 'wingR', 'fin', 'flapL', 'aileronR', 'elevator', 'rudder']) {
    const g = model.getObjectByName(name).geometry.clone(), q = g.index ? g.toNonIndexed() : g, a = q.attributes.position; let vol = 0;
    const v = (i) => new THREE.Vector3().fromBufferAttribute(a, i); for (let i = 0; i < a.count; i += 3) vol += v(i).dot(v(i + 1).cross(v(i + 2)));
    assert.ok(vol > 0, `${name} is inside out`);
  }
});
check('surfaces: roll right raises the right aileron, pull raises the elevator, flaps go down, right rudder goes right', () => {
  const edge = (n, axis) => { model.updateMatrixWorld(true); const o = model.getObjectByName(n), p = o.geometry.attributes.position; let best = null; for (let i = 0; i < p.count; i++) if (!best || p.getZ(i) > best.z) best = new THREE.Vector3().fromBufferAttribute(p, i); return o.localToWorld(best.clone())[axis]; };
  setC172Controls(model, {}); const rest = ['aileronR', 'aileronL', 'elevator', 'flapL'].map((n) => edge(n, 'y')), r0 = edge('rudder', 'x');
  setC172Controls(model, { aileron: 1, elevator: 1, flaps: 30, rudder: 1 }); const now = ['aileronR', 'aileronL', 'elevator', 'flapL'].map((n) => edge(n, 'y'));
  assert.ok(now[0] > rest[0] && now[1] < rest[1] && now[2] > rest[2] && now[3] < rest[3]); assert.ok(edge('rudder', 'x') > r0);
});
check('windsock: points downwind, hangs in calm air, and the windshield agrees', () => {
  const w = buildWindsock(THREE), tip = () => { w.group.updateMatrixWorld(true); return new THREE.Vector3(0, 1, 0).applyQuaternion(w.group.getObjectByName('sock').quaternion); };
  w.set({ dir: 0, kt: 15 }, 90); near(tip().x, 1, 1e-6, 'wind from the left of runway 09: to the right'); w.set({ dir: 90, kt: 0 }, 90); assert.ok(tip().y < -0.99);
  const s = setCrosswind(applyScenario(createInitialState(), 'runway'), -12), a = sceneFor(s).sock; assert.ok(a && a.tip[0] > a.top[0] && a.top[1] < a.foot[1]); const b = sceneFor(setCrosswind(s, 12)).sock; assert.ok(b && b.tip[0] < b.top[0]);
});
check('60 s of flight keep every drawn value finite', () => { const s = applyScenario(createInitialState(), 'downwind'); for (let i = 0; i < 3600; i++) { s.yoke.pitch = Math.sin(i / 70) * 0.3; s.yoke.roll = Math.cos(i / 90) * 0.4; step(s, 1 / 60); } const v = sceneFor(s); for (const n of [...v.horizon, ...v.grid.flat()]) assert.ok(Number.isFinite(n)); });

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
