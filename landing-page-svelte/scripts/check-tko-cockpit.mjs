// Checks for the 737's cockpit: 3D flight deck, positions of the controls and displays. Run from landing-page-svelte/:
//   node scripts/check-tko-cockpit.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FLAPS, V } from '../src/labs/tko/lib/aircraft-737.js';
import { createInitialState } from '../src/labs/tko/lib/schema.js';
import { applyScenario } from '../src/labs/tko/lib/scenarios.js';
import * as S from '../src/labs/tko/lib/sim.js';
import { fly } from '../src/labs/tko/lib/pilot.js';
import { createDeckPose, deckPose, handle, LOOK_LIMITS, VIEWS } from '../src/labs/tko/lib/deck-pose.js';
import { director, pitchLimit } from '../src/labs/tko/lib/director.js';
import * as D from '../src/labs/tko/view3d/displays.js';
import { buildDeck737, FLAP_MARKS, flapMarkZ } from '../src/labs/shared/three/deck-737.js';
import { build737, FLAP_DEG_737, OUTLINE_737, set737Controls } from '../src/labs/shared/three/aircraft-737.js';
import { createReplayScene } from '../src/labs/ldg/view3d/replay-scene.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const crops = { standby: D.STANDBY_CROP, modes: D.MODES_CROP, lights: D.LIGHTS_CROP, rto: D.RTO_CROP };
const textures = () => Object.fromEntries(['pfdnd', 'eng', 'modes'].map((k) => [k, new THREE.Texture()]));

console.log('Flight deck');
check('finite, light enough, screens present', () => {
  const { group } = buildDeck737(THREE, { textures: textures(), crops, textTexture: () => new THREE.Texture() }); let tris = 0, meshes = 0;
  group.traverse((o) => { if (!o.isMesh) return; meshes++; const p = o.geometry.attributes.position; tris += p.count / 3; for (const v of [...p.array, ...(o.geometry.attributes.color?.array ?? [])]) assert.ok(Number.isFinite(v), o.name); });
  assert.ok(tris < 9000, `${tris} triangles`); assert.ok(meshes <= 16, `${meshes} meshes`); for (const k of ['pfdnd', 'eng', 'modes']) assert.ok(group.getObjectByName(`screen-${k}`), k);
  return `${tris} triangles, ${meshes} meshes`;
});
check('every pose value moves its control, and the right way', () => {
  const { group, setPose } = buildDeck737(THREE), base = createDeckPose();
  const at = (name, p, from = [0, 0.3, 0]) => { setPose({ ...base, ...p }); group.updateMatrixWorld(true); return new THREE.Vector3(...from).applyMatrix4(group.getObjectByName(name).matrixWorld); };
  assert.ok(at('yokeColumn', { yokePitch: 1 }).z > at('yokeColumn', {}).z + 0.03, 'pull = towards the pilot'); assert.ok(at('yokeWheelLeft', { yokePitch: 1 }).z > at('yokeWheelLeft', {}).z + 0.08, 'the wheel goes with the column');
  for (const w of ['yokeWheelLeft', 'yokeWheelRight']) assert.ok(at(w, { yokeRoll: 1 }).x > at(w, {}).x + 0.1, 'right = right');
  assert.ok(at('thrustLevers', { thrust: 1 }).z < at('thrustLevers', { thrust: 0 }).z - 0.1); assert.ok(at('reverseLevers', { reverse: 1 }).z > at('reverseLevers', {}).z + 0.02);
  assert.ok(at('flapLever', { flaps: 8 }).z > at('flapLever', { flaps: 0 }).z + 0.1); assert.ok(at('speedbrake', { speedbrake: 1 }).z > at('speedbrake', {}).z + 0.1);
  assert.ok(at('gearLever', { gear: false }).y > at('gearLever', { gear: true }).y + 0.05); assert.ok(at('trimWheels', { trim: 0.25 }).distanceTo(at('trimWheels', { trim: 0 })) > 0.1);
});
check('the gear lever has two positions, comes out of its gate to move, and the compass reads the heading', () => {
  const drawn = []; const { group, setPose } = buildDeck737(THREE, { textures: { ...textures(), cdu: new THREE.Texture() }, cduCrop: D.CDU_CROP, compass: D.COMPASS_STRIP, sun: [0.4, 0.7, 0.3], textTexture: (paint) => { paint(/** @type {any} */ (new Proxy({}, { get: (t, k) => (k === 'fillText' ? (s) => drawn.push(s) : () => {}), set: () => true }))); return new THREE.Texture(); } });
  assert.ok(drawn.includes('DN') && drawn.includes('APU') && !drawn.includes('OFF')); const o = group.getObjectByName('gearLever'), z = (gear) => { setPose({ ...createDeckPose(), gear }); return o.position.z; }; assert.equal(z(true), z(false)); assert.ok(z(0.5) > z(true) + 0.015);
  const uv = group.getObjectByName('compassCard').geometry.attributes.uv.array, mid = (h) => { setPose({ ...createDeckPose(), compass: h }); return (uv[0] + uv[2]) / 2; };
  for (const h of [0, 70, 180, 359]) { assert.ok(Math.abs(mid(h) - (0.5 - (h - 180) * D.COMPASS_STRIP.perDeg)) < 1e-6, `${h}`); assert.ok(Math.min(uv[0], uv[2]) >= 0 && Math.max(uv[0], uv[2]) <= 1, `${h} leaves the strip`); }
});
check('the hand takes its time, and always arrives', () => {
  const shown = createDeckPose(), to = { ...createDeckPose(), flaps: 0, gear: false, thrust: 1, yokePitch: 0.4 }; handle(shown, to, 1 / 60);
  assert.equal(shown.yokePitch, 0.4); assert.ok(shown.flaps < 3 && shown.flaps > 2.8); assert.ok(Number(shown.gear) > 0.9); for (let i = 0; i < 60; i++) handle(shown, to, 1 / 60);
  assert.equal(shown.flaps, 0); assert.equal(shown.gear, 0); assert.equal(shown.thrust, 1); handle(shown, { ...to, flaps: 8 }, 0); assert.equal(shown.flaps, 0);
});
check('the flap lever stands at its engraved mark', () => {
  assert.deepEqual(FLAP_MARKS, FLAPS); const { group, setPose } = buildDeck737(THREE), o = group.getObjectByName('flapLever');
  for (let i = 0; i < FLAPS.length; i++) { setPose({ ...createDeckPose(), flaps: i }); o.updateMatrix(); const a = new THREE.Vector3(0, 0, 0).applyMatrix4(o.matrix), b = new THREE.Vector3(0, 0.36, 0).applyMatrix4(o.matrix), k = (-0.678 - a.y) / (b.y - a.y); assert.ok(Math.abs(a.z + (b.z - a.z) * k - flapMarkZ(i)) < 1e-6, FLAPS[i]); }
});
check('nothing in front of the runway: free from −15° to 12°, so the horizon shows at 0° and at 8° of pitch', () => {
  const { group, setPose } = buildDeck737(THREE); group.traverse((o) => { if (o.isMesh) o.geometry.computeBoundingSphere(); }); const ray = new THREE.Raycaster(); ray.near = 0.05;
  for (const yokePitch of [-1, 0, 1]) { setPose({ ...createDeckPose(), yokePitch }); group.updateMatrixWorld(true);
    for (let az = -20; az <= 12; az += 4) for (let el = -15; el <= 12; el += 3) { const a = az * Math.PI / 180, e = el * Math.PI / 180; ray.set(new THREE.Vector3(), new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e))); assert.equal(ray.intersectObject(group, true).length, 0, `blocked at ${az}°, ${el}°`); } }
});
check('the yoke stays below the displays in normal use: neutral or pulled, up to half roll', () => {
  const { group, setPose } = buildDeck737(THREE); group.traverse((o) => { if (o.isMesh) o.geometry.computeBoundingSphere(); }); const ray = new THREE.Raycaster(); ray.near = 0.05;
  for (const yokePitch of [0, 0.6, 1]) for (const yokeRoll of [-0.5, 0, 0.5]) { setPose({ ...createDeckPose(), yokePitch, yokeRoll }); group.updateMatrixWorld(true);
    for (let x = -0.33; x <= 0.34; x += 0.03) for (const y of [-0.41, -0.5, -0.6]) { const d = new THREE.Vector3(x, y, -0.886); ray.far = d.length() - 0.03; ray.set(new THREE.Vector3(), d.normalize()); const hit = ray.intersectObject(group, true)[0]; assert.ok(!hit, `${hit?.object.name} at ${x.toFixed(2)}, ${y}, yoke ${yokePitch}/${yokeRoll}`); } }
});
check('views stay inside the free-look limits', () => { for (const v of Object.values(VIEWS)) assert.ok(v.yaw > LOOK_LIMITS.yaw[0] && v.yaw < LOOK_LIMITS.yaw[1] && v.pitch > LOOK_LIMITS.pitch[0] && v.pitch < LOOK_LIMITS.pitch[1] && v.fov >= 40 && v.fov <= 66); });

console.log('Displays');
/** Canvas that rejects bad numbers and keeps the texts. */
function stub() {
  const texts = []; let depth = 0;
  return { texts, depth: () => depth, g: /** @type {any} */ (new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { if (k === 'save') depth++; if (k === 'restore') depth--; for (const v of a.flat()) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)}(${a})`); if (k === 'fillText') { assert.ok(!/NaN|undefined|null/.test(a[0]), a[0]); texts.push(a[0]); } }), set: (t, k, v) => { t[k] = v; return true; } })) };
}
const draw = (d, s) => { const c = stub(); d(c.g, s, S.RUNWAY); assert.equal(c.depth(), 0, d.name); return c.texts; };
check('they draw finite numbers from standstill to 10,000 ft, and through a reject', () => {
  let n = 0; const all = (s) => { for (const d of [D.drawPfdNd, D.drawEngines, D.drawModePanel]) { draw(d, s); n++; } };
  const s = createInitialState(); applyScenario(s, 'xwind10', { endFt: null }); all(s); let i = 0; while (s.alt < 10000 && s.t < 700) { fly(s, { alt: 12000, ias: s.radioAlt < 1000 ? 165 : 230 }, S.DT); S.step(s, S.DT); if (i++ % 240 === 0) all(s); } assert.ok(s.alt >= 10000);
  const r = createInitialState(); applyScenario(r, 'calm'); let cut = false; i = 0; while (!r.outcome) { cut ||= r.ias > 120; S.setLever(r, cut ? 0 : 1); if (cut) S.setReverse(r, true); S.step(r, S.DT); if (i++ % 120 === 0) all(r); }
  return `${n} pictures`;
});
check('the page of the computers has the speeds of this takeoff', () => { const c = stub(); D.drawStill(c.g); for (const v of [V.v1, V.vr, V.v2]) assert.ok(c.texts.includes(`${v}KT`)); });
check('takeoff speeds on the runway, flap speeds in the climb, gear lights', () => {
  const s = createInitialState(); applyScenario(s, 'calm', { endFt: null }); const until = (f) => { while (!f(s)) { fly(s, { alt: 9000, ias: 165 }, S.DT); S.step(s, S.DT); } };
  until((x) => x.ias > 120); let t = draw(D.drawPfdNd, s); for (const m of ['V1', 'VR', 'V2']) assert.ok(t.includes(m), m); assert.ok(t.includes(String(Math.round(s.ias)))); assert.ok(draw(D.drawModePanel, s).includes('ARM'));
  until((x) => x.radioAlt > 800); t = draw(D.drawPfdNd, s); assert.ok(!t.includes('V1')); assert.ok(t.includes('1') && t.includes('UP')); assert.ok(draw(D.drawEngines, s).includes('TO')); assert.ok(deckPose(s, createDeckPose()).thrust > 0.9);
});
check('a runway with a magnetic variation shows magnetic headings', () => { const s = createInitialState(); applyScenario(s, 'calm'); const c = stub(); D.drawPfdNd(c.g, s, { ...S.RUNWAY, magVar: 13 }); assert.ok(c.texts.includes(String(Math.round(s.hdg - 13)).padStart(3, '0'))); });
check('flight director: level until VR, 15° to rotate, lower above 1,000 ft; the limit is the tail on the runway', () => {
  const s = createInitialState(), d = { pitch: 0, ias: 0, shown: false }; applyScenario(s, 'calm', { endFt: null }); s.ias = V.vr - 20; assert.equal(director(s, d).pitch, 0); s.ias = V.vr; assert.equal(director(s, d).pitch, 15); assert.equal(pitchLimit(s), 11); applyScenario(s, 'calm', { endFt: null });
  while (s.radioAlt < 900) { fly(s, { alt: 9000, ias: 165 }, S.DT); S.step(s, S.DT); } const low = director(s, d).pitch; assert.ok(low > 13 && low < 18, `${low}`); assert.ok(pitchLimit(s) > s.pitch + 3 && pitchLimit(s) < 35, `${pitchLimit(s)}`); s.radioAlt = 1100; assert.ok(director(s, d).pitch < 9); assert.equal(d.ias, 210);
});

console.log('Aircraft from outside');
/** Lowest point of the visible aircraft above the runway, standing at h and pitch, and its station. */
function lowest(model, h, pitch, part = () => true) {
  const body = new THREE.Group(), v = new THREE.Vector3(); body.rotation.order = 'YXZ'; body.rotation.x = pitch * Math.PI / 180; body.position.y = h; body.add(model); body.updateMatrixWorld(true);
  let low = Infinity, at = 0; const visit = (o) => { if (!o.visible) return; if (o.isMesh && part(o)) { const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (v.y < low) { low = v.y; at = z; } } } for (const c of o.children) visit(c); }; visit(body);
  return { low, at };
}
const inGear = (o) => { for (let p = o; p; p = p.parent) if (p.name === 'gear') return true; return false; };
check('finite, light enough, 39.5 m long and 35.9 m across, faces outwards', () => {
  const m = build737(THREE); set737Controls(m, {}); let tris = 0; m.updateMatrixWorld(true);
  m.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; tris += (o.geometry.index?.count ?? p.count) / 3; for (const v of [...p.array, ...o.geometry.attributes.normal.array]) assert.ok(Number.isFinite(v), o.name); });
  const box = new THREE.Box3().setFromObject(m); assert.ok(Math.abs(box.max.x - box.min.x - 35.92) < 0.5, `${box.max.x - box.min.x}`); assert.ok(Math.abs(box.max.z - box.min.z - 39.5) < 0.6, `${box.max.z - box.min.z}`); assert.ok(tris < 16000, `${tris}`); // drawn alone, without a cockpit: the budget is larger than the deck's
 
  for (const name of ['noseCone', 'fuselage', 'tailCone']) { const g = m.getObjectByName(name).geometry, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) > 0.4) assert.ok(p.getX(i) * n.getX(i) > 0, name); }
  return `${Math.round(tris)} triangles, ${(box.max.x - box.min.x).toFixed(1)} × ${(box.max.z - box.min.z).toFixed(1)} m`;
});
check('at rest the wheels touch the runway and nothing else is near it', () => {
  const s = createInitialState(); applyScenario(s, 'calm'); for (let i = 0; i < 240; i++) S.step(s, S.DT); const m = build737(THREE); set737Controls(m, { compression: { n: s.legs.n.c, l: s.legs.l.c, r: s.legs.r.c } });
  const tyres = lowest(m, s.h, s.pitch, inGear).low, rest = lowest(m, s.h, s.pitch, (o) => !inGear(o)).low; assert.ok(Math.abs(tyres) < 0.06, `${tyres}`); assert.ok(rest > 0.35, `${rest}`); return `tyres ${(tyres * 100).toFixed(1)} cm, engines ${rest.toFixed(2)} m`;
});
check('the tail touches when the simulation says so', () => {
  const s = createInitialState(); applyScenario(s, 'calm'); while (!s.outcome) { S.setLever(s, 1); S.setStick(s, s.ias > 100 ? 1 : 0, 0); S.step(s, S.DT); } assert.equal(s.outcome, 'tailStrike');
  const m = build737(THREE); set737Controls(m, {}); const { low, at } = lowest(m, s.h, s.pitch, (o) => o.name === 'tailCone'); assert.ok(Math.abs(low) < 0.12, `${low}`); assert.ok(at > 14 && at < 19, `${at}`); return `${(low * 100).toFixed(0)} cm at ${s.pitch.toFixed(1)}°`;
});
check('controls move the right way; the gear folds and disappears', () => {
  const m = build737(THREE), at = (name, c, from = [0, 0, 0.7]) => { set737Controls(m, c); m.updateMatrixWorld(true); return new THREE.Vector3(...from).applyMatrix4(m.getObjectByName(name).matrixWorld); };
  assert.ok(at('elevatorL', { elevator: 1 }).y > at('elevatorL', {}).y + 0.1); assert.ok(at('aileronR', { aileron: 1 }).y > at('aileronR', {}).y + 0.1); assert.ok(at('aileronL', { aileron: 1 }).y < at('aileronL', {}).y - 0.1);
  for (const f of ['flapL', 'flapInR']) assert.ok(at(f, { flaps: 30 }).y < at(f, {}).y - 0.2); assert.ok(at('rudder', { rudder: 1 }, [0, 3, 2]).x > at('rudder', {}, [0, 3, 2]).x + 0.1); assert.ok(at('spoilerL', { spoilers: 1 }).y > at('spoilerL', {}).y + 0.2); assert.ok(at('reverserL', { reverse: 1 }).z > at('reverserL', {}).z + 0.4);
  assert.ok(Math.abs(at('legL', { extension: 0.2 }, [0, -2, 0]).x) < 2.2); assert.ok(at('legN', { extension: 0.2 }, [0, -1.5, 0]).z < -15.2); set737Controls(m, { extension: 0 }); assert.equal(m.getObjectByName('gear').visible, false); assert.equal(FLAP_DEG_737.length, FLAPS.length);
});
check('the replay scene shows either aircraft; baked, the 737 is a few meshes', () => {
  const s = createInitialState(); applyScenario(s, 'calm'); s.gear = 0.5; s.flaps = 8;
  const scene = createReplayScene(THREE, S.RUNWAY, [0.4, 0.7, 0.3], { build: build737, set: set737Controls, rise: 0, flaps: FLAP_DEG_737, half: OUTLINE_737 }); scene.load({ contacts: [], line: [], path: [{ t: 0, x: 0, y: 0, h: 0, vs: 0 }, { t: 1, x: 0, y: 50, h: 10, vs: 900 }] }); scene.update(s, true);
  let meshes = 0; scene.group.traverse((o) => { if (o.isMesh && o.geometry.attributes.position?.count) meshes++; }); assert.ok(meshes < 64, `${meshes}`); assert.ok(scene.group.getObjectByName('737-8')); return `${meshes} meshes`;
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
