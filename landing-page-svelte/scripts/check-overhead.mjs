// Checks for the 737 overhead panel: inventory, layout and the rules of the lights. Run from landing-page-svelte/:
//   node scripts/check-overhead.mjs
import assert from 'node:assert/strict';
import { BY_ID, CONTROLS, itemAt, ITEMS, LIGHTS, moduleAt, MODULES, PLATES } from '../src/labs/shared/overhead737/panel.js';
import * as O from '../src/labs/shared/overhead737/systems.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const boxes = (a, b) => Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2) > 0.01 && Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2) > 0.01;

console.log('Inventory');
check('unique names, everything inside its module, nothing on top of anything', () => {
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length); assert.equal(new Set(MODULES.map((m) => m.id)).size, MODULES.length);
  for (const m of MODULES) { const p = PLATES[m.plate]; assert.ok(m.x >= 0 && m.y >= 0 && m.x + m.w <= p.w && m.y + m.h <= p.h, m.id); for (const n of MODULES) if (n !== m && n.plate === m.plate) assert.ok(!(m.x < n.x + n.w && n.x < m.x + m.w && m.y < n.y + n.h && n.y < m.y + m.h), `${m.id} on ${n.id}`); }
  for (const i of ITEMS) { const m = MODULES.find((x) => x.id === i.module); assert.ok(i.x - i.w / 2 >= m.x && i.x + i.w / 2 <= m.x + m.w && i.y - i.h / 2 >= m.y + 8 && i.y + i.h / 2 <= m.y + m.h, `${i.id} leaves ${m.id}`); for (const j of ITEMS) if (j !== i && j.plate === i.plate) assert.ok(!boxes(i, j), `${i.id} on ${j.id}`); }
  return `${CONTROLS.length} controls, ${LIGHTS.length} lights, ${ITEMS.length - CONTROLS.length - LIGHTS.length} gauges, ${MODULES.length} modules`;
});
check('what only the MAX has is there, and what it lost is not', () => {
  const has = (text) => ITEMS.some((i) => i.label.replace('\n', ' ') === text);
  for (const l of ['SPOILERS', 'EQUIP SMOKE', 'DOOR', 'ENG ANTI-ICE', 'COWL VALVE', 'BLEED', 'MAINT', 'ASSIST ON']) assert.ok(has(l), l);
  for (const l of ['PSEU', 'BLEED TRIP OFF', 'PACK TRIP OFF', 'RAM DOOR FULL OPEN', 'COWL VALVE OPEN', 'EGT']) assert.ok(!has(l), l);
  for (const id of ['cowl1', 'wingValveL']) assert.equal(BY_ID[id].color, 'amber');
});
check('positions, guards and springs make sense', () => {
  for (const c of CONTROLS) {
    assert.ok(c.kind === 'dial' || (c.kind === 'button' && !c.latch) || (c.positions?.length ?? 0) >= 2, c.id);
    if (c.guard) assert.ok(c.positions.includes(c.guard), c.id);
    for (const [a, b] of Object.entries(c.rest ?? {})) assert.ok(c.positions.includes(a) && c.positions.includes(b), `${c.id} ${a}`);
    for (const [name, preset] of Object.entries(O.PRESETS)) { const v = preset[c.id]; assert.ok(c.kind === 'dial' ? v >= c.min && v <= c.max : c.kind === 'button' && !c.latch ? v === 'out' : c.positions.includes(v), `${name} ${c.id} ${v}`); }
  }
  for (const p of Object.values(O.PRESETS)) assert.equal(Object.keys(p).length, CONTROLS.length);
});
check('a point finds its item and its module', () => {
  for (const i of ITEMS) { assert.equal(itemAt(i.plate, i.x, i.y), i); assert.equal(moduleAt(i.plate, i.x, i.y).id, i.module); } assert.equal(itemAt('fwd', 1, 1), null);
});

console.log('Rules');
const lit = (s) => Object.entries(O.lights(s)).filter(([, v]) => v !== 'off').map(([k]) => k);
/** Opens the guard if there is one, moves, lets go. */
const act = (s, id, to) => { O.guard(s, id, true); assert.ok(O.move(s, id, to), `${id} → ${to}`); O.release(s, id); };
const wait = (s, sec) => { for (let i = 0; i < sec * 20; i++) O.advance(s, 0.05); };
const air = (s) => Object.assign(s.ctx, { onGround: false, alt: 3000, groundPower: false });
check('every light has a rule or is known never to come on', () => {
  const seen = new Set(), note = (s) => lit(s).forEach((l) => seen.add(l)); let runs = 0;
  for (const preset of Object.keys(O.PRESETS)) for (const up of [false, true]) for (const flaps of [5, 15]) for (const c of CONTROLS) for (const to of c.kind === 'dial' ? [] : c.kind === 'button' && !c.latch ? ['in'] : c.positions) {
    const s = O.createOverhead(preset); if (up) air(s); s.ctx.flaps = flaps; s.ctx.flapsMoving = runs % 3 === 0; if (c.guard) O.guard(s, c.id, true); O.move(s, c.id, to); note(s); O.advance(s, 3); note(s); runs++;
  }
  const s = O.createOverhead('cold'); act(s, 'bat', 'ON'); act(s, 'apu', 'START'); note(s); wait(s, 6); note(s);
  const d = O.createOverhead('takeoff'); act(d, 'bleed1', 'OFF'); act(d, 'bleed2', 'OFF'); act(d, 'packL', 'OFF'); act(d, 'packR', 'OFF'); air(d); note(d);
  for (const l of LIGHTS) assert.ok(seen.has(l.id) || O.NEVER.includes(l.id) || /^door[LR]/.test(l.id), `${l.id} never lights`); for (const id of O.NEVER) assert.ok(BY_ID[id] && !seen.has(id), id);
  return `${runs} moves`;
});
check('ready for takeoff: no amber and no blue light, on the ground or in the air', () => {
  for (const up of [false, true]) { const s = O.createOverhead('takeoff'); if (up) air(s); wait(s, 2); for (const id of lit(s)) assert.ok(['green', 'white'].includes(BY_ID[id].color), `${id} (${up ? 'air' : 'ground'})`); }
});
check('battery off without another source: everything goes out, and comes back', () => {
  const s = O.createOverhead('cold'); assert.deepEqual(lit(s), []); act(s, 'bat', 'ON'); const before = lit(s); assert.ok(before.includes('batDis') && before.includes('low1A') && before.includes('gpAvail')); act(s, 'bat', 'OFF'); assert.deepEqual(lit(s), []); act(s, 'bat', 'ON'); assert.deepEqual(lit(s), before);
});
check('a guard stops the control, and closing it puts the control back', () => {
  const s = O.createOverhead('takeoff'); assert.equal(O.move(s, 'fltA', 'OFF'), false); O.guard(s, 'fltA', true); assert.ok(O.move(s, 'fltA', 'OFF')); assert.ok(lit(s).includes('fltLowA')); O.guard(s, 'fltA', false); assert.equal(s.sw.fltA, 'ON'); assert.ok(!lit(s).includes('fltLowA'));
});
check('isolation valve in AUTO', () => {
  const s = O.createOverhead('takeoff'); assert.equal(O.isolationOpen(s), false); for (const id of ['bleed1', 'bleed2', 'packL', 'packR']) { const was = s.sw[id]; act(s, id, 'OFF'); assert.equal(O.isolationOpen(s), true, id); act(s, id, was); } act(s, 'packL', 'HIGH'); assert.equal(O.isolationOpen(s), false);
  act(s, 'bleed1', 'OFF'); act(s, 'iso', 'CLOSE'); assert.deepEqual(O.ducts(s), [0, 38]); act(s, 'iso', 'OPEN'); assert.deepEqual(O.ducts(s), [38, 38]);
});
check('generators: each source, the transfer between buses and the drive', () => {
  const s = O.createOverhead('takeoff'); act(s, 'gen1', 'OFF'); let l = lit(s); for (const id of ['genOff1', 'srcOff1']) assert.ok(l.includes(id), id); assert.ok(!l.includes('xferOff1'), 'the other generator feeds it');
  act(s, 'busTrans', 'OFF'); assert.ok(lit(s).includes('xferOff1')); act(s, 'gen1', 'ON'); assert.ok(!lit(s).includes('xferOff1'));
  act(s, 'disc1', 'DISCONNECT'); l = lit(s); for (const id of ['drive1', 'genOff1', 'xferOff1']) assert.ok(l.includes(id), id); act(s, 'gen1', 'ON'); assert.ok(lit(s).includes('genOff1'), 'a drive taken off does not come back');
  const g = O.createOverhead('cold'); act(g, 'bat', 'ON'); act(g, 'gp', 'ON'); assert.ok(!lit(g).some((id) => /^(xfer|src)Off/.test(id)) && !lit(g).includes('batDis'));
});
check('APU: needs the battery, the oil light goes out, then its generator can be used', () => {
  const s = O.createOverhead('cold'); act(s, 'apu', 'START'); assert.equal(s.sw.apu, 'ON'); assert.equal(s.apu.state, 'off'); act(s, 'bat', 'ON'); act(s, 'apu', 'START'); assert.ok(lit(s).includes('apuOil')); wait(s, 6); assert.ok(lit(s).includes('apuGenOff') && !lit(s).includes('apuOil'));
  act(s, 'apuGenL', 'ON'); let l = lit(s); assert.ok(!l.includes('apuGenOff') && !l.includes('xferOff2') && l.includes('srcOff2')); act(s, 'apuGenR', 'ON'); assert.ok(!lit(s).includes('srcOff2')); act(s, 'bat', 'OFF'); assert.deepEqual(lit(s), []);
});
check('hydraulics and flight controls', () => {
  const s = O.createOverhead('takeoff'); act(s, 'hydE1', 'OFF'); let l = lit(s); assert.ok(l.includes('hydE1Low') && !l.includes('fltLowA'), 'the electric pump keeps system A'); act(s, 'hydL2', 'OFF'); assert.ok(lit(s).includes('fltLowA'));
  act(s, 'fltA', 'STBY RUD'); l = lit(s); assert.ok(l.includes('stbyRud') && l.includes('stbyPress') && l.includes('fltLowA')); wait(s, 1.2); l = lit(s); assert.ok(l.includes('stbyRud') && !l.includes('stbyPress') && !l.includes('fltLowA'));
  assert.ok(!l.includes('yawLight')); act(s, 'fltB', 'OFF'); assert.ok(lit(s).includes('yawLight')); act(s, 'fltB', 'STBY RUD'); assert.ok(!lit(s).includes('yawLight'), 'standby yaw damper');
});
check('fuel: main pumps warn when off, the centre ones only when on and dry; valve lights bright then dim', () => {
  const s = O.createOverhead('takeoff'); act(s, 'pump1A', 'OFF'); assert.ok(lit(s).includes('low1A')); assert.ok(!lit(s).includes('ctrLowL')); act(s, 'ctrL', 'ON'); assert.ok(lit(s).includes('ctrLowL')); s.ctx.centreFuel = true; assert.ok(!lit(s).includes('ctrLowL'));
  act(s, 'xfeed', 'OPEN'); assert.equal(O.lights(s).xfeedLight, 'bright'); wait(s, 2); assert.equal(O.lights(s).xfeedLight, 'dim'); act(s, 'xfeed', 'CLOSED'); wait(s, 2); assert.equal(O.lights(s).xfeedLight, 'off');
});
check('MAX: bleeds or packs all off light their lights in the air, not on the ground; valves are amber while they move', () => {
  const s = O.createOverhead('takeoff'); act(s, 'bleed1', 'OFF'); act(s, 'bleed2', 'OFF'); assert.ok(!lit(s).includes('bleedLight1')); air(s); assert.ok(lit(s).includes('bleedLight1') && lit(s).includes('bleedLight2')); assert.ok(!lit(s).includes('packLightL')); act(s, 'packL', 'OFF'); assert.ok(!lit(s).includes('packLightL')); act(s, 'packR', 'OFF'); assert.ok(lit(s).includes('packLightL'));
  act(s, 'engAi1', 'ON'); assert.ok(lit(s).includes('cowl1')); wait(s, 2); assert.ok(!lit(s).includes('cowl1'));
});
check('sprung controls come back, dials stop at their ends, a tap goes one step', () => {
  const s = O.createOverhead('takeoff'); O.move(s, 'winTest', 'OVHT'); assert.ok(lit(s).includes('winHotLF') && O.sprung(s, 'winTest')); O.release(s, 'winTest'); assert.equal(s.sw.winTest, '·'); assert.ok(!lit(s).includes('winHotLF'));
  O.move(s, 'altFlaps', 'UP'); assert.equal(O.release(s, 'altFlaps'), false, 'UP stays'); O.move(s, 'leTest', 'in'); assert.ok(lit(s).includes('slatF1')); O.release(s, 'leTest'); assert.ok(!lit(s).includes('slatF1'));
  O.move(s, 'fltAlt', 99999); assert.equal(s.sw.fltAlt, 42000); assert.equal(O.towards(s, 'landAlt', -1), 450); assert.equal(O.towards(s, 'packL', 1), 'HIGH'); assert.equal(O.towards(s, 'packL', -1), 'OFF'); assert.equal(O.towards(s, 'yaw', 1), 'OFF'); assert.equal(O.towards(s, 'start1', 1), 'FLT');
});
check('from cold and dark to takeoff', () => {
  const s = O.createOverhead('cold'), flow = (/** @type {string} */ text) => { for (const step of text.split(' ')) { const [id, to] = step.split('='); act(s, id, to.replace('_', ' ')); } };
  flow('bat=ON gp=ON irsL=NAV irsR=NAV yaw=ON emer=ARMED chime=ON belts=ON winLS=ON winLF=ON winRF=ON winRS=ON apu=START'); wait(s, 9); flow('apuGenL=ON apuGenR=ON apuBleed=ON bleed1=ON bleed2=ON iso=OPEN pump1A=ON pump1F=ON pump2F=ON pump2A=ON hydE1=ON hydE2=ON hydL1=ON hydL2=ON beacon=ON start2=GRD'); wait(s, 7); assert.deepEqual(s.engine, [false, true]); assert.equal(s.sw.start2, 'OFF');
  flow('start1=GRD'); wait(s, 7); flow('gen1=ON gen2=ON probeA=ON probeB=ON packL=AUTO packR=AUTO iso=AUTO apuBleed=OFF apu=OFF'); s.ctx.groundPower = false; s.ctx.flaps = 5; wait(s, 5); for (const id of lit(s)) assert.ok(['green', 'white'].includes(BY_ID[id].color), id);
});
check('gauges are finite in every preset', () => { for (const p of Object.keys(O.PRESETS)) for (const alt of [0, 10000, 41000]) { const s = O.createOverhead(p); s.ctx.alt = alt; s.ctx.onGround = alt === 0; const g = O.gauges(s); for (const v of [...Object.values(g), ...Object.values(g.meters)]) if (typeof v === 'number') assert.ok(Number.isFinite(v)); assert.ok(g.diff >= 0 && g.diff < 9.2, `${g.diff}`); } });

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
