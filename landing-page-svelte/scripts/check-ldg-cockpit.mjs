// Checks for the landing simulator's cockpit: control positions, callouts, sound levels, displays, 3D flight deck and scenery.
// Run from landing-page-svelte/:  node scripts/check-ldg-cockpit.mjs
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import * as THREE from 'three';
import { createInitialState } from '../src/labs/ldg/lib/schema.js';
import { RUNWAY, setLever, setStick, step, DT } from '../src/labs/ldg/lib/sim.js';
import { flyReference } from '../src/labs/ldg/lib/pilot.js';
import { CLIMB, createDeckPose, deckPose, leverPosition, LOOK_LIMITS, VIEWS } from '../src/labs/ldg/lib/deck-pose.js';
import { createCallouts, HEIGHTS } from '../src/labs/ldg/lib/callouts.js';
import { drawEngines, drawFcu, drawNd, drawPfd, drawWheels, STANDBY_CROP } from '../src/labs/ldg/view3d/displays.js';
import { buildFlightDeck } from '../src/labs/shared/three/flight-deck.js';
import { buildScenery } from '../src/labs/shared/three/scenery.js';
import { runwayLayout } from '../src/labs/shared/world/runway.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
/** Flies until the outcome; returns the emitted ids. */
function listen(fly, s = createInitialState()) {
  const out = [], feed = createCallouts((id, strength) => out.push({ id, strength, t: s.t, ra: s.radioAlt }));
  while (!s.outcome && s.t < 150) { fly(s); step(s, DT); feed(s); }
  return out;
}

console.log('Controls');
check('thrust levers: climb detent at the start, no jump at idle or TOGA, never backwards', () => {
  const s = createInitialState(), t = s.lever; assert.ok(Math.abs(deckPose(s, t, createDeckPose()).thrust - CLIMB) < 1e-9);
  for (const v of [0, 1]) assert.equal(leverPosition(v, true, t), leverPosition(v, false, t));
  let last = -1; for (let v = 0; v <= 1; v += 0.01) { const p = leverPosition(v, true, t); assert.ok(p > last); last = p; }
});
check('views stay inside the free-look limits', () => {
  for (const v of Object.values(VIEWS)) { assert.ok(v.yaw > LOOK_LIMITS.yaw[0] && v.yaw < LOOK_LIMITS.yaw[1] && v.pitch > LOOK_LIMITS.pitch[0] && v.pitch < LOOK_LIMITS.pitch[1]); assert.ok(v.fov >= 40 && v.fov <= 65); }
});

console.log('Callouts and sound');
check('reference landing: every height once, in order, RETARD after 20', () => {
  const ids = listen((s) => flyReference(s)).map((e) => e.id), heights = ids.filter((i) => /^h\d/.test(i));
  assert.deepEqual(heights, HEIGHTS.map((h) => `h${h}`)); assert.ok(ids.indexOf('retard') > ids.indexOf('h20')); assert.ok(ids.indexOf('retard') < ids.indexOf('touchdown'));
  for (const id of ['touchdown', 'nose', 'spoilers']) assert.equal(ids.filter((i) => i === id).length, 1, id);
  return ids.join(' ');
});
check('RETARD repeats while the levers are not at idle, and stops', () => {
  const n = listen((s) => flyReference(s, { idle: false })).filter((e) => e.id === 'retard').length; assert.ok(n >= 2 && n <= 6, `${n}`); return `${n} times`;
});
check('a balloon does not repeat a height; a harder touchdown is louder', () => {
  const pull = listen((s) => { if (s.radioAlt < 45) s._p = true; setStick(s, s._p ? 0.8 : 0, 0); if (s._p) setLever(s, 0); }).filter((e) => /^h\d/.test(e.id)).map((e) => e.id);
  assert.equal(new Set(pull).size, pull.length);
  const soft = listen((s) => flyReference(s)).find((e) => e.id === 'touchdown'), hard = listen((s) => { if (s.radioAlt < 20) setLever(s, 0); }).find((e) => e.id === 'touchdown');
  assert.ok(hard.strength > 2 * soft.strength, `${soft.strength} / ${hard.strength}`);
});
check('a second run starts from the first height again', () => {
  const ids = [], feed = createCallouts((id) => ids.push(id));
  for (let run = 0; run < 2; run++) { const s = createInitialState(); while (s.t < 45 && !s.outcome) { flyReference(s); step(s, DT); feed(s); } }
  assert.equal(ids.filter((i) => i === 'h500').length, 2); assert.equal(ids.filter((i) => i === 'h50').length, 2);
});
check('there is a clip for every spoken callout', () => {
  const have = new Set(readdirSync(new URL('../src/labs/ldg/audio/voice/', import.meta.url)).map((f) => f.replace('.mp3', '')));
  for (const id of [...HEIGHTS.map((h) => `h${h}`), 'retard']) assert.ok(have.has(id), id);
});

console.log('Displays');
check('every display draws finite numbers through a whole landing', () => {
  let calls = 0, depth = 0;
  const g = /** @type {any} */ (new Proxy({}, {
    get: (t, k) => (k in t ? t[k] : (...a) => { calls++; if (k === 'save') depth++; if (k === 'restore') depth--; for (const v of a.flat()) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)}(${a})`); if (k === 'fillText') assert.ok(!/NaN|undefined/.test(a[0]), a[0]); }),
    set: (t, k, v) => { t[k] = v; return true; },
  }));
  const s = createInitialState(); let n = 0;
  while (!s.outcome && s.t < 150) { flyReference(s); step(s, DT); if (n++ % 60 === 0) for (const d of [drawPfd, drawNd, drawEngines, drawWheels, drawFcu]) { d(g, s, RUNWAY); assert.equal(depth, 0, d.name); } }
  return `${calls} canvas calls`;
});

console.log('3D');
const count = (root) => { let tris = 0, meshes = 0; root.traverse((o) => { if (o.isMesh) { meshes++; const p = o.geometry.attributes.position; tris += p.count / 3; for (const v of p.array) if (!Number.isFinite(v)) throw new Error(`${o.name}: position ${v}`); for (const v of o.geometry.attributes.color?.array ?? []) if (!(v >= 0)) throw new Error(`${o.name}: colour ${v}`); } }); return { tris, meshes }; };
check('flight deck: finite, light enough, screens present', () => {
  const tex = Object.fromEntries(['pfd', 'nd', 'ewd', 'sd', 'fcu'].map((k) => [k, new THREE.Texture()])), { group } = buildFlightDeck(THREE, { textures: tex, standbyCrop: STANDBY_CROP }), c = count(group);
  assert.ok(c.tris < 12000, `${c.tris} triangles`); assert.ok(c.meshes <= 14, `${c.meshes} meshes`); for (const k of Object.keys(tex)) assert.ok(group.getObjectByName(`screen-${k}`), k);
  assert.equal(c.tris, 5537); assert.deepEqual(group.children.map((o) => o.name).sort(), ['deckFixed', 'deckShell', 'flapLever', 'gearLever', 'overheadPlain', 'reverseLevers', 'screen-ewd', 'screen-fcu', 'screen-nd', 'screen-pfd', 'screen-sd', 'sidestick', 'speedBrake', 'thrustLevers']);
  return `${c.tris} triangles, ${c.meshes} meshes`;
});
check('controls move the right way: pull = towards the pilot, right = right, more thrust = forward, gear down = down', () => {
  const { group, setPose } = buildFlightDeck(THREE), base = { ...createDeckPose(), stickPitch: 0, stickRoll: 0 };
  const top = (name, pose) => { setPose({ ...base, ...pose }); const o = group.getObjectByName(name); o.updateMatrix(); return new THREE.Vector3(0, 0.25, 0).applyMatrix4(o.matrix); };
  assert.ok(top('sidestick', { stickPitch: 1 }).z > top('sidestick', {}).z + 0.02); assert.ok(top('sidestick', { stickRoll: 1 }).x > top('sidestick', {}).x + 0.02);
  assert.ok(top('thrustLevers', { thrust: 1 }).z < top('thrustLevers', { thrust: 0 }).z - 0.1); assert.ok(top('flapLever', { flaps: 4 }).z > top('flapLever', { flaps: 0 }).z + 0.05);
  assert.ok(top('gearLever', { gear: true }).y < top('gearLever', { gear: false }).y - 0.05); assert.ok(top('reverseLevers', { reverse: 1, thrust: 0 }).z > top('reverseLevers', { reverse: 0, thrust: 0 }).z);
});
check('the cockpit leaves the runway in sight in the flare: nothing in front of the eye above −15°', () => {
  const { group } = buildFlightDeck(THREE); group.updateMatrixWorld(true); group.traverse((o) => { if (o.isMesh) o.geometry.computeBoundingSphere(); });
  const ray = new THREE.Raycaster(); ray.near = 0.05;
  for (let az = -20; az <= 12; az += 4) for (let el = -15; el <= 12; el += 3) { const a = az * Math.PI / 180, e = el * Math.PI / 180; ray.set(new THREE.Vector3(), new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e))); assert.equal(ray.intersectObject(group, true).length, 0, `blocked at ${az}°, ${el}°`); }
});
check('scenery: repeatable, light, and clear of the runway and the approach', () => {
  const l = runwayLayout(RUNWAY), a = buildScenery(THREE, l, { haze: 0xc3d3dc }), b = buildScenery(THREE, l, { haze: 0xc3d3dc }), c = count(a);
  const p = a.getObjectByName('trees').geometry.attributes.position; assert.deepEqual([...p.array.slice(0, 900)], [...b.getObjectByName('trees').geometry.attributes.position.array.slice(0, 900)]);
  for (let i = 0; i < p.count; i++) assert.ok(Math.abs(p.getX(i)) > 200, `object ${p.getX(i)} m from the centre line`);
  assert.ok(c.tris < 20000, `${c.tris}`); return `${c.tris} triangles, ${c.meshes} meshes`;
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
