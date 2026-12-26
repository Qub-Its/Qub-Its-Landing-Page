// Checks for the A320 overhead panel in the 3D cockpit: model, camera, fingers and sounds. Run from landing-page-svelte/:
//   node scripts/check-a320-overhead-3d.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BY_ID, CONTROLS, GAUGES, ITEMS, itemAt, LAMPS, PLATES } from '../src/labs/shared/overhead320/panel.js';
import { isCage } from '../src/labs/shared/overhead/engraving.js';
import * as O from '../src/labs/shared/overhead320/systems.js';
import * as V from '../src/labs/shared/overhead320/view.js';
import { createGestures, TAP } from '../src/labs/shared/overhead/gestures.js';
import { clickOf } from '../src/labs/shared/overhead/sound.js';
import { createDesk, KIT, noiseOf } from '../src/labs/shared/overhead320/kit.js';
import { angleOf, buildOverhead, gaugeSheet, lampScale, lampSheet } from '../src/labs/shared/three/overhead.js';
import { buildFlightDeck } from '../src/labs/shared/three/flight-deck.js';

let passed = 0, failed = 0;
function check(name, fn) { try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); } catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); } }
const g = () => /** @type {any} */ (new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)}(${a})`); return { addColorStop() {} }; }), set: (t, k, v) => { t[k] = v; return true; } }));
const sheet = () => ({ g: g(), map: new THREE.Texture() });
/** Takes a state, and goes straight to it. */
const show = (m, s) => { m.setState(s, O.lights(s), O.gauges(s)); m.tick(0, true); };
const model = buildOverhead(THREE, KIT, { sheet }), start = O.createOverhead('flight'); show(model, start);
/** Place of one instance of a mesh, and a point of it moved with it. */
const mesh = (n, m = model) => m.group.getObjectByName(n), put = (n, i, p = [0, 0, 0], m = model) => { const q = new THREE.Matrix4(); mesh(n, m).getMatrixAt(i, q); return new THREE.Vector3(...p).applyMatrix4(q); };
const MESH = { toggle: 'levers', rotary: 'knobs', dial: 'dials', button: 'buttons', korry: 'caps' }, of = (kind) => CONTROLS.filter((c) => c.kind === kind);

console.log('Model');
check('finite, light enough', () => {
  let tris = 0, meshes = 0; model.showSharp({ plate: 'fwd', x: 100, y: 100, w: 200, h: 100 }); model.choose('bat1');
  model.group.traverse((o) => { if (!o.isMesh) return; meshes++; const p = o.geometry.attributes.position, n = o.isInstancedMesh ? o.count : 1; tris += ((o.geometry.index?.count ?? p.count) / 3) * n; for (const v of p.array) assert.ok(Number.isFinite(v), o.name); if (o.isInstancedMesh) for (const v of o.instanceMatrix.array) assert.ok(Number.isFinite(v), o.name); });
  assert.ok(tris <= 90000, `${tris} triangles`); assert.ok(meshes <= 22, `${meshes} meshes`); return `${tris} triangles, ${meshes} meshes`;
});
check('every control stands where panel.js says, facing the pilot', () => {
  for (const kind of Object.keys(MESH)) of(kind).forEach((c, i) => { const a = put(MESH[kind], i), b = new THREE.Vector3(...V.point(c.plate, c.x, c.y)); assert.ok(a.distanceTo(b) < 0.01, c.id); });
  for (const f of Object.values(V.FRAMES)) { assert.ok(f.n[1] < 0 && f.n[2] > 0); assert.ok(f.at[1] * f.n[1] + f.at[2] * f.n[2] < 0, 'the eye is in front'); }
});
check('every position moves its control, the right way', () => {
  let n = 0;
  for (const c of CONTROLS.filter((q) => q.kind === 'toggle')) {
    const i = of('toggle').indexOf(c), f = V.FRAMES[c.plate], along = c.positions.map((p) => { const s = O.createOverhead('flight'); s.sw[c.id] = p; show(model, s); const v = put('levers', i, [0, 0, 11]).sub(new THREE.Vector3(...V.point(c.plate, c.x, c.y))); n++; return c.across ? v.x : -(v.y * f.up[1] + v.z * f.up[2]); });
    for (let k = 1; k < along.length; k++) assert.ok(along[k] > along[k - 1] + 0.002, `${c.id}: ${along}`);
  }
  for (const c of of('rotary')) { const a = c.positions.map((p) => angleOf(c, p)); for (let k = 1; k < a.length; k++) assert.ok(a[k] > a[k - 1] + 10, c.id); n += a.length; }
  const s = O.createOverhead('flight'), at = (id) => put('caps', of('korry').indexOf(BY_ID[id])), up = (id) => at(id).distanceTo(new THREE.Vector3(...V.point(BY_ID[id].plate, BY_ID[id].x, BY_ID[id].y)));
  show(model, s); const inside = up('bat1'); s.sw.bat1 = 'OFF'; show(model, s); assert.ok(up('bat1') > inside + 0.002, 'a button that is off stands out'); s.sw.bat1 = 'AUTO';
  const shut = CONTROLS.filter(isCage).indexOf(BY_ID.fire1), lid = () => put('cages', shut, [0, -17, 12]); show(model, s); const a = lid(), low = up('fire1'); O.guard(s, 'fire1', true); show(model, s); assert.ok(lid().distanceTo(a) > 0.012, 'the guard opens');
  O.move(s, 'fire1', 'OUT'); show(model, s); assert.ok(up('fire1') > low + 0.006, 'the fire button pops out'); show(model, start); return `${n} positions`;
});
check('lit lights are drawn, and only those', () => { const lit = Object.values(O.lights(start)).filter((v) => v !== 'off').length, l = mesh('lamps'); assert.equal(l.geometry.drawRange.count, lit * 6); const s = O.createOverhead('flight'); s.sw.bat1 = s.sw.bat2 = 'OFF'; s.ctx.engines = [false, false]; s.poweredAt = null; show(model, s); assert.equal(mesh('lamps').visible, false); show(model, start); return `${lit} lit for takeoff`; });
check('controls and lights go to their place little by little, end exactly there, and then rest', () => {
  const s = O.createOverhead('flight'), i = of('toggle').indexOf(BY_ID.beacon), tip = () => put('levers', i, [0, 0, 11]), a = (show(model, s), tip()); s.sw.beacon = 'OFF'; show(model, s); const b = tip(); show(model, start); assert.ok(tip().distanceTo(a) < 1e-6);
  assert.equal(model.tick(1 / 60), false, 'nothing to move'); s.sw.beacon = 'OFF'; s.sw.bleed1 = 'OFF'; model.setState(s, O.lights(s), O.gauges(s)); assert.ok(tip().distanceTo(a) < 1e-6, 'not yet');
  let last = 0, frames = 0; while (model.tick(1 / 60)) { const d = tip().distanceTo(a); assert.ok(d >= last - 1e-9, 'never back'); if (!frames) assert.ok(d > 1e-4 && d < a.distanceTo(b) * 0.6, `first step ${d}`); last = d; assert.ok(++frames < 90, 'never ends'); }
  assert.ok(tip().distanceTo(b) < 1e-6); show(model, start); return `${frames} frames`;
});
check('the parts have normals that point outwards', () => { for (const n of ['levers', 'nuts', 'knobs', 'dials', 'buttons', 'collars', 'guards', 'cages', 'hinges']) { const q = mesh(n).geometry.attributes, N = q.normal.array, P = q.position.array; let up = 0, down = 0; for (let k = 0; k < N.length; k += 3) { assert.ok(Math.abs(Math.hypot(N[k], N[k + 1], N[k + 2]) - 1) < 1e-3, n); const w = N[k] * P[k] + N[k + 1] * P[k + 1]; if (w > 0.01) up++; else if (w < -0.01) down++; } if (n !== 'guards' && n !== 'hinges') assert.ok(up >= down, `${n}: ${up} out, ${down} in`); } });
check('every lamp fits in its sheet, with sharp letters, and none on top of another', () => {
  const at = lampSheet(LAMPS), box = LAMPS.map((l) => { const k = lampScale(l), { x, y } = at[l.id]; assert.ok(k > 4.5, l.id); return { id: l.id, x0: x, y0: y, x1: x + (l.w + 0.6) * k + 1, y1: y + (l.h + 0.6) * k + 1 }; });
  for (const a of box) { assert.ok(a.x1 <= 1024 && a.y1 <= 1024, a.id); for (const b of box) if (a !== b) assert.ok(a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0, `${a.id} on ${b.id}`); }
});
check('the gauges fit in their sheet', () => { const { k } = gaugeSheet(GAUGES.filter((q) => !q.still)); assert.ok(k >= 4, `${k}`); return `${k} px/mm`; });
check('the plain overhead of the cockpit steps aside', () => { const d = buildFlightDeck(THREE); assert.equal(d.group.getObjectByName('overheadPlain').visible, true); d.hidePlainOverhead(); assert.equal(d.group.getObjectByName('overheadPlain').visible, false); });

console.log('Camera');
const WINDOWS = { desktop: { aspect: 1.6, left: 0.27, bottom: 0 }, landscape: { aspect: 2.16, left: 0.3, bottom: 0 }, portrait: { aspect: 0.46, left: 0, bottom: 0.42 } };
/** Where a point of the body is in the picture, −1…1. */
function project(c, o, p) { const { pos, pitch } = V.cameraPose(c, o), cam = new THREE.PerspectiveCamera(V.fovOf(o.aspect), o.aspect, 0.05, 20); cam.position.set(...pos); cam.rotation.set(pitch * Math.PI / 180, 0, 0); cam.updateMatrixWorld(true); return new THREE.Vector3(...p).project(cam); }
check('what is under the finger is what is drawn there: every control, in every shape of window', () => {
  let n = 0;
  for (const [name, o] of Object.entries(WINDOWS)) for (const c of ITEMS) {
    const cam = V.clampCamera({ x: c.x, v: V.stripOf(c.plate, c.y), d: 0.3 }, o), p = project(cam, o, V.point(c.plate, c.x, c.y)); assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1, `${name} ${c.id} out of sight`);
    assert.ok((p.x + 1) / 2 > o.left - 0.01 && (p.y + 1) / 2 > o.bottom - 0.01, `${name} ${c.id} under the card`);
    const h = V.hit(cam, o, p.x, p.y); assert.ok(h && h.plate === c.plate && Math.hypot(h.x - c.x, h.y - c.y) < 0.5, `${name} ${c.id}`); assert.equal(itemAt(h.plate, h.x, h.y)?.id, c.id); n++;
  }
  return `${n} places`;
});
check('from far away the whole panel is in sight, and the camera never goes past it', () => {
  for (const [name, o] of Object.entries(WINDOWS)) {
    const c = V.clampCamera({ x: 5000, v: -5000, d: 99 }, o); assert.ok(c.d <= 1.45); for (const [x, y] of [[0, 0], [640, 634]]) { const p = project(V.clampCamera({ x: 320, v: V.stripOf('fwd', 317), d: V.fit(656, 650, o) }, o), o, V.point('fwd', x, y)); assert.ok(Math.abs(p.x) < 1.01 && Math.abs(p.y) < 1.01, `${name} ${x},${y}: ${p.x.toFixed(2)}, ${p.y.toFixed(2)}`); }
    const near = V.clampCamera({ x: -900, v: 9000, d: 0 }, o); assert.equal(near.d, V.NEAR); assert.ok(V.hit(near, o, o.left, o.bottom));
  }
});
check('crossing the fold between the plates does not jump', () => { const o = WINDOWS.desktop; let last = null; for (let v = 0; v <= V.STRIP.h; v += 2) { const { pos, pitch } = V.cameraPose({ x: 320, v, d: 0.5 }, o); if (last) { assert.ok(Math.hypot(pos[1] - last.pos[1], pos[2] - last.pos[2]) < 0.012, `${v}`); assert.ok(Math.abs(pitch - last.pitch) < 0.5); } last = { pos, pitch }; } });

console.log('Fingers');
function hand(grabs = true) { const log = []; return { log, h: createGestures({ tap: () => log.push('tap'), hold: () => { log.push('hold'); return grabs; }, repeat: () => log.push('repeat'), release: () => log.push('release'), pan: (dx, dy) => log.push(['pan', dx, dy]), zoom: (k) => log.push(['zoom', k]) }) }; }
check('a tap is a tap; a drag only moves the picture, also when it starts on a switch and is slow', () => {
  let { log, h } = hand(); h.down(1, 50, 50, 0); h.tick(16); h.move(1, 53, 52); h.up(1); assert.deepEqual(log, ['tap']);
  ({ log, h } = hand()); h.down(1, 50, 50, 0); h.move(1, 70, 50); h.tick(TAP.hold + 500); h.move(1, 75, 50); h.up(1); assert.deepEqual(log.map((x) => x[0]), ['pan', 'pan']); assert.equal(log[0][1] + log[1][1], 25);
});
check('a held control is let go however the finger leaves', () => {
  for (const leave of [(h) => h.up(1), (h) => h.cancel(), (h) => h.down(2, 9, 9, 400)]) { const { log, h } = hand(); h.down(1, 50, 50, 0); h.tick(TAP.hold); h.move(1, 300, 300); leave(h); assert.deepEqual(log, ['hold', 'release']); h.cancel(); assert.deepEqual(log, ['hold', 'release'], 'once'); }
  const { log, h } = hand(false); h.down(1, 5, 5, 0); h.tick(TAP.hold); h.tick(900); h.up(1); assert.deepEqual(log, ['hold', 'tap'], 'a slow press on an ordinary switch still counts');
});
check('a held knob repeats; two fingers zoom and never tap', () => {
  let { log, h } = hand(); h.down(1, 0, 0, 0); h.tick(TAP.hold); h.tick(TAP.hold + TAP.repeat); h.tick(TAP.hold + TAP.repeat + TAP.every); h.up(1); assert.deepEqual(log, ['hold', 'repeat', 'repeat', 'release']);
  ({ log, h } = hand()); h.down(1, 0, 0, 0); h.down(2, 100, 0, 5); h.move(2, 200, 0); h.up(1); h.up(2); assert.ok(log.some((x) => x[0] === 'zoom' && x[1] === 2)); assert.ok(!log.includes('tap'));
});

console.log('Sounds');
check('every control clicks; tests sound while pressed, calls once', () => {
  for (const c of CONTROLS) assert.ok(clickOf(c), c.id); assert.equal(clickOf(BY_ID.bat1), 'korry'); const s = O.createOverhead('flight');
  for (const id of ['test1', 'testApu', 'test2', 'cargoTest']) assert.equal(noiseOf(BY_ID[id], 'in', null, s), 'fire', id); assert.equal(noiseOf(BY_ID.callMech, 'in', null, s), 'ground'); assert.equal(noiseOf(BY_ID.callFwd, 'in', null, s), 'chime'); assert.equal(noiseOf(BY_ID.belts, 'OFF', null, s), 'single'); assert.equal(noiseOf(BY_ID.bat1, 'OFF', null, s), null);
});
/** A desk whose sound is only noted down. */
const heard = (preset = 'flight') => { let on = null; const log = [], d = createDesk({ preset, play: (id) => { log.push(id); if (['fire', 'evac'].includes(id)) on = id; }, quiet: () => { on = null; }, playing: () => on }); return { d, log, now: () => on }; };
check('a held test goes quiet however it is let go', () => { const { d, now } = heard(); assert.equal(d.hold('test1', 1), true); assert.equal(now(), 'fire'); d.settle(); assert.equal(now(), null); assert.equal(d.s.sw.test1, 'out'); d.hold('cargoTest', 1); d.reset(); assert.equal(now(), null); });
check('the evacuation horn: opens the guard first, sounds, is silenced by its button or without power', () => {
  const { d, now } = heard(); d.tap('evac', 1); assert.equal(d.s.sw.evac, 'OFF', 'first tap only opens the guard'); d.tap('evac', 1); assert.equal(d.s.sw.evac, 'ON'); assert.equal(now(), 'evac');
  d.set('hornOff', 'in'); assert.equal(now(), null); d.settle(); assert.equal(now(), null, 'and stays so'); d.set('evac', 'OFF'); d.set('evac', 'ON'); assert.equal(now(), 'evac'); d.set('evac', 'OFF'); assert.equal(now(), null);
  const cold = heard('cold'); cold.d.cover('evac', true); cold.d.set('evac', 'ON'); assert.equal(cold.now(), null, 'no power, no horn'); cold.d.set('bat1', 'AUTO'); assert.equal(cold.now(), 'evac'); cold.d.set('bat1', 'OFF'); assert.equal(cold.now(), null);
  cold.d.set('test1', 'in'); assert.equal(cold.now(), null, 'no power, no test');
});
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
