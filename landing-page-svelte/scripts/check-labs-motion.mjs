// Checks for what moves in the 3D views of the flight labs: the pilot's head, clouds, lamps, propeller, shadow and the
// camera around the C172. Run from landing-page-svelte/:  node scripts/check-labs-motion.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createFeel, FEEL_MAX } from '../src/labs/shared/flight/feel.js';
import { buildClouds } from '../src/labs/shared/three/clouds.js';
import { buildAircraftLamps, buildRunwayLamps } from '../src/labs/shared/three/lamps.js';
import { buildPropeller } from '../src/labs/shared/three/propeller.js';
import { buildShadow } from '../src/labs/shared/three/shadow.js';
import { OUTLINE_172 } from '../src/labs/shared/three/c172.js';
import { runwayLayout } from '../src/labs/shared/world/runway.js';
import { RUNWAY } from '../src/labs/c172/lib/world.js';
import { CAMERAS, swing } from '../src/labs/c172/view3d/pose.js';

let passed = 0, failed = 0;
function check(name, fn) { try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); } }
const all = (/** @type {any} */ o) => { for (const [k, a] of Object.entries(o.geometry.attributes)) for (const v of /** @type {any} */ (a).array) assert.ok(Number.isFinite(v), `${o.name} ${k}`); };
const run = (feel, s, seconds, each = () => {}) => { for (let i = 0; i < seconds * 60; i++) { feel.update(typeof s === 'function' ? s(i / 60) : s, 1 / 60); each(feel.out); } };
const still = { gs: 0, nz: 1, onGround: true };

console.log("Pilot's head");
check('at rest and paused nothing moves', () => {
  const f = createFeel(); run(f, still, 2); assert.ok(Math.hypot(...f.out.head) < 1e-6);
  run(f, { gs: 90, nz: 1.2, onGround: true }, 1); const at = JSON.stringify(f.out); f.update({ gs: 0, nz: 3, onGround: false }, 0); assert.equal(JSON.stringify(f.out), at); f.rest(); assert.deepEqual(f.out.head, [0, 0, 0]);
});
check('it sinks back with the acceleration, and down with the load', () => {
  const f = createFeel({ runway: 0 }); run(f, (t) => ({ gs: 20 + t * 5, nz: 1, onGround: true }), 2); assert.ok(f.out.head[2] > 0.01 && f.out.head[2] < FEEL_MAX.z, `${f.out.head[2]}`);
  const g = createFeel(); run(g, { gs: 100, nz: 2, onGround: false }, 2); assert.ok(g.out.head[1] < -0.015); return `${(f.out.head[2] * 1000).toFixed(0)} mm back, ${(g.out.head[1] * -1000).toFixed(0)} mm down at 2 g`;
});
check('never past the limits, with bad numbers and jumps too', () => {
  const f = createFeel({ engine: 0.001 }); const ok = (/** @type {any} */ o) => { const [x, y, z] = o.head; assert.ok(Math.abs(x) <= FEEL_MAX.x && Math.abs(y) <= FEEL_MAX.y && Math.abs(z) <= FEEL_MAX.z); for (const k of ['pitch', 'yaw', 'roll']) assert.ok(Math.abs(o[k]) <= FEEL_MAX.turn); };
  run(f, (t) => ({ gs: t % 1 < 0.5 ? 0 : 160, nz: 1 + 6 * Math.sin(t * 9), onGround: t % 0.4 < 0.2, power: 1, buffet: 1, sink: 2000 }), 6, ok); run(f, { gs: NaN, nz: NaN, onGround: true }, 0.2, ok); run(f, still, 3, ok); assert.ok(Math.abs(f.out.head[1]) < 0.003);
});
check('a touchdown dips and settles in about a second', () => {
  const f = createFeel({ runway: 0 }); run(f, { gs: 60, nz: 1, onGround: false }, 1); let low = 0; run(f, { gs: 60, nz: 1, onGround: true, sink: 300 }, 1.5, (o) => { low = Math.min(low, o.head[1]); });
  assert.ok(low < -0.004, `${low}`); assert.ok(Math.abs(f.out.head[1]) < 0.001); return `${(low * -1000).toFixed(0)} mm`;
});

console.log('Sky, lamps and shapes');
check('clouds: finite, one draw call, always around the aircraft', () => {
  const c = buildClouds(THREE, { haze: new THREE.Color(0xbfd4e2), seed: 3 }); all(c.mesh); for (const p of [[0, 0, 2], [90000, -40000, 900], [-3e5, 2e5, 3000]]) c.look(.../** @type {[number, number, number]} */ (p)); let n = 0; c.mesh.traverse(() => n++); assert.equal(n, 1); return `${c.mesh.geometry.instanceCount} pieces`;
});
check('lamps, propeller and shadow: finite, in few points', () => {
  const r = buildRunwayLamps(THREE, runwayLayout(RUNWAY)); const pts = r.points ?? r; all(pts); const a = buildAircraftLamps(THREE, [{ at: [-5, 1, 0], colour: 'red', size: 1, beat: 'beacon' }]); all(a.points); a.set(3.2, true, 900);
  const p = buildPropeller(THREE, { radius: 0.965 }); for (const rpm of [0, 40, 600, 2700, -5]) p.turn(rpm, 1 / 60); for (const u of Object.values(p.mesh.material.uniforms)) assert.ok(Number.isFinite(/** @type {any} */ (u).value)); assert.ok(p.mesh.material.uniforms.uSmear.value <= Math.PI / 2);
  const s = buildShadow(THREE, OUTLINE_172, [0.4, 0.8, 0.3]); all(s.mesh); s.set(10, 20, 0, 90); assert.ok(s.mesh.visible); const x = s.mesh.position.x; s.set(10, 20, 100, 90, 60); assert.ok(s.mesh.position.x < x - 20, 'away from the sun'); s.set(10, 20, 900, 90); assert.ok(!s.mesh.visible); return `${pts.geometry.attributes.position.count} runway lamps`;
});
check('the camera goes around the C172 at the same distance', () => {
  const c = /** @type {any} */ (CAMERAS.chase), d = Math.hypot(...c); for (const [y, p] of [[0, 0], [90, 20], [-200, -20], [30, 70]]) { const o = swing(c, y, p); assert.ok(Math.abs(Math.hypot(...o) - d) < 0.01, `${Math.hypot(...o)} ≠ ${d}`); } swing(c, 0, 0).forEach((/** @type {number} */ v, /** @type {number} */ i) => assert.ok(Math.abs(v - c[i]) < 1e-9));
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
