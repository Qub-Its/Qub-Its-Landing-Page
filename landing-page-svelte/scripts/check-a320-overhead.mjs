// Checks for the A320 overhead panel: inventory, layout and the rules of the lights. Run from landing-page-svelte/:
//   node scripts/check-a320-overhead.mjs
import assert from 'node:assert/strict';
import { BY_ID, CONTROLS, GAUGES, itemAt, ITEMS, LAMPS, moduleAt, MODULES, PLATES, SCREENS } from '../src/labs/shared/overhead320/panel.js';
import { gaugeShapes } from '../src/labs/shared/overhead320/faces.js';
import * as O from '../src/labs/shared/overhead320/systems.js';
import { isMomentary } from '../src/labs/shared/overhead/panel.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const boxes = (a, b) => Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2) > 0.01 && Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2) > 0.01;

console.log('Inventory');
check('unique names, everything inside its module, nothing on top of anything', () => {
  assert.equal(new Set([...ITEMS, ...LAMPS.filter((l) => l.of)].map((i) => i.id)).size, ITEMS.length + LAMPS.filter((l) => l.of).length); assert.equal(new Set(MODULES.map((m) => m.id)).size, MODULES.length);
  for (const m of MODULES) { const p = PLATES[m.plate]; assert.ok(m.x >= 0 && m.y >= 0 && m.x + m.w <= p.w && m.y + m.h <= p.h, m.id); for (const n of MODULES) if (n !== m && n.plate === m.plate) assert.ok(!(m.x < n.x + n.w && n.x < m.x + m.w && m.y < n.y + n.h && n.y < m.y + m.h), `${m.id} on ${n.id}`); }
  for (const i of ITEMS) { const m = MODULES.find((x) => x.id === i.module); assert.ok(i.x - i.w / 2 >= m.x && i.x + i.w / 2 <= m.x + m.w && i.y - i.h / 2 >= m.y + 8 && i.y + i.h / 2 <= m.y + m.h, `${i.id} leaves ${m.id}`); for (const j of ITEMS) if (j !== i && j.plate === i.plate) assert.ok(!boxes(i, j), `${i.id} on ${j.id}`); }
  assert.ok(LAMPS.length <= 168, 'more lamps than the sheet of the 3D model holds');
  return `${CONTROLS.length} controls, ${LAMPS.length} lights and legends, ${GAUGES.length} gauges, ${MODULES.length} modules`;
});
check('the whole inventory of the design document is there', () => {
  const list = `ir1 ir2 ir3 irs1 irs2 irs3 adr1 adr2 adr3 adirsData adirsSys adirsKeys adirsDisplay onBat | elac1 sec1 fac1 elac2 sec2 sec3 fac2 | evac hornOff evacSel | emerTest gen1Line manOn emerFault |
    terr gpwsSys gsMode flapMode ldgFlap3 | gndCtl cvrErase cvrTest | maskOn crewOxy passOxy | callMech callFwd callAft callEmer | wiperL wiperR rainL rainR | fire1 fireApu fire2 agent11 agent12 agent21 agent22 agentApu test1 testApu test2 |
    pumpG pumpB pumpYE pumpY ptu rat | tkL1 tkL2 tkC1 tkC2 tkR1 tkR2 modeSel xfeed | bat1 bat2 gen1 gen2 apuGen extPwr busTie acEss galy commercial idg1 idg2 volts1 volts2 | pack1 pack2 bleed1 bleed2 apuBleed hotAir ramAir packFlow xbleed tempC tempF tempA |
    wingIce engIce1 engIce2 probe | ldgElev pressMode manVs ditching | strobe beacon wingLt nav rwyTurn landL landR nose | apuMaster apuStart | integ iceInd dome annLt | belts smoke emerExit emerOff | cargoHot cargoIso cargoTemp | cargoFwd cargoAft cargoTest smokeFwd smokeAft |
    blower extract cabFans | man1 man2 | acp rmp | oxyReset svceInt avionicsLt blueOvrd leakG leakB leakY apuTest apuReset fadec1 fadec2 | elt eltLight doorPanel readL readR dataLoad audioSw breakers`;
  for (const id of list.split(/[\s|]+/)) assert.ok(BY_ID[id], id);
  assert.equal(list.split(/[\s|]+/).length, ITEMS.length, `not in the list: ${ITEMS.filter((i) => !list.includes(i.id)).map((i) => i.id)}`);
  assert.ok(!ITEMS.some((i) => /N1/.test(i.label)) && !MODULES.some((m) => /N1/.test(m.title)), 'N1 MODE belongs to other engines');
});
check('colours: amber asks for attention, red warns, and no other legend uses them', () => {
  for (const l of LAMPS) { if (l.label === 'FAULT') assert.equal(l.color, l.id === 'emerFault' ? 'red' : l.id === 'oxyResetWhite' ? 'white' : 'amber', l.id); if (l.label === 'OFF') assert.equal(l.color, l.id === 'emerOff' ? 'amber' : 'white', l.id); if (['AVAIL', 'OPEN', 'OK'].includes(l.label)) assert.equal(l.color, 'green', l.id); if (l.color === 'red') assert.ok(/^(fire|evac|emerFault|smoke)/.test(l.id), l.id); }
});
check('positions, guards and springs make sense', () => {
  for (const c of CONTROLS) {
    assert.ok(c.kind === 'dial' || isMomentary(c) || (c.positions?.length ?? 0) >= 2, c.id);
    if (c.guard) assert.ok(isMomentary(c) ? c.guard === 'out' : c.positions.includes(c.guard), c.id);
    for (const [a, b] of Object.entries(c.rest ?? {})) assert.ok(c.positions.includes(a) && c.positions.includes(b), `${c.id} ${a}`);
    for (const [name, preset] of Object.entries(O.PRESETS)) { const v = preset[c.id]; assert.ok(c.kind === 'dial' ? v >= c.min && v <= c.max : isMomentary(c) ? v === 'out' : c.positions.includes(v), `${name} ${c.id} ${v}`); }
  }
  for (const p of Object.values(O.PRESETS)) assert.equal(Object.keys(p).length, CONTROLS.length);
});
check('a point finds its item and its module', () => { for (const i of ITEMS) { assert.equal(itemAt(i.plate, i.x, i.y), i); assert.equal(moduleAt(i.plate, i.x, i.y).id, i.module); } });

console.log('Rules');
const lit = (s) => Object.entries(O.lights(s)).filter(([, v]) => v !== 'off').map(([k]) => k);
const has = (s, ...ids) => { const l = lit(s); for (const id of ids) assert.ok(l.includes(id), `${id} is out`); };
const hasNot = (s, ...ids) => { const l = lit(s); for (const id of ids) assert.ok(!l.includes(id), `${id} is on`); };
/** Opens the guard if there is one, moves, lets go. */
const act = (s, id, to = 'in') => { O.guard(s, id, true); assert.ok(O.move(s, id, to), `${id} → ${to}`); O.release(s, id); };
const press = (s, id) => { O.guard(s, id, true); assert.ok(O.move(s, id, 'in'), id); };
const wait = (s, sec) => { for (let i = 0; i < sec * 20; i++) O.advance(s, 0.05); };
const air = (s) => Object.assign(s.ctx, { onGround: false, alt: 30000, groundPower: false });
const flow = (s, text) => { for (const step of text.split(' ')) { const [id, to] = step.split('='); act(s, id, to); } };

check('every light has a rule or is known never to come on', () => {
  const seen = new Set(), note = (s) => lit(s).forEach((l) => seen.add(l)); let runs = 0;
  for (const preset of Object.keys(O.PRESETS)) for (const up of [false, true]) for (const c of CONTROLS) for (const to of c.kind === 'dial' || c.id === 'annLt' ? [] : isMomentary(c) ? ['in'] : c.positions) {
    const s = O.createOverhead(preset); if (up) air(s); O.advance(s, 0.05); if (c.guard) O.guard(s, c.id, true); O.move(s, c.id, to); note(s); O.advance(s, 3); note(s); runs++;
  }
  const s = O.createOverhead('cold'); act(s, 'bat1', 'AUTO'); act(s, 'apuMaster', 'ON'); act(s, 'apuStart'); note(s); for (const id of ['tkL1', 'tkL2', 'tkC1', 'tkC2', 'tkR1', 'tkR2']) act(s, id, 'ON'); note(s);
  const e = O.createOverhead('beforeStart'); act(e, 'extPwr', 'ON'); note(e); for (const f of ['fire1', 'fire2', 'fireApu']) act(e, f, 'OUT'); for (const a of ['agent11', 'agent12', 'agent21', 'agent22', 'agentApu']) act(e, a); wait(e, 3); note(e);
  const d = O.createOverhead('flight'); air(d); d.ctx.engines = [false, false]; act(d, 'pumpYE', 'ON'); note(d);
  for (const l of LAMPS) assert.ok(seen.has(l.id) || O.NEVER.includes(l.id), `${l.id} never lights`); for (const id of O.NEVER) assert.ok(LAMPS.some((l) => l.id === id) && !seen.has(id), id);
  return `${runs} moves`;
});
check('ready for flight: every light is out, on the ground and in the air', () => { for (const up of [false, true]) { const s = O.createOverhead('flight'); if (up) air(s); wait(s, 5); assert.deepEqual(lit(s), []); } });
check('without power everything goes out, also FAULT; with power it comes back', () => {
  const s = O.createOverhead('cold'); assert.deepEqual(lit(s), []); act(s, 'bat1', 'AUTO'); wait(s, 9); const before = lit(s); assert.ok(before.includes('gen1Fault') && before.includes('tkL1Off') && before.includes('extPwrAvail') && before.includes('acEssFault'));
  act(s, 'bat1', 'OFF'); assert.deepEqual(lit(s), []); wait(s, 1); act(s, 'bat1', 'AUTO'); wait(s, 9); assert.deepEqual(lit(s), before);
  const f = O.createOverhead('cold'); act(f, 'bat2', 'AUTO'); act(f, 'annLt', 'TEST'); act(f, 'bat2', 'OFF'); assert.deepEqual(lit(f), []);
});
check('flight control computers: FAULT for 8 s when the power comes, and not if they are OFF', () => {
  const s = O.createOverhead('cold'); act(s, 'sec3', 'OFF'); act(s, 'bat1', 'AUTO'); has(s, 'elac1Fault', 'fac2Fault', 'sec3Off'); hasNot(s, 'sec3Fault'); wait(s, 7.8); has(s, 'elac1Fault'); wait(s, 0.4); hasNot(s, 'elac1Fault', 'fac2Fault');
});
check('who feeds the buses: engine, external power, APU', () => {
  const s = O.createOverhead('beforeStart'); assert.deepEqual(O.power(s).from, ['apu', 'apu']); has(s, 'extPwrAvail'); act(s, 'extPwr', 'ON'); assert.deepEqual(O.power(s).from, ['ext', 'ext']); has(s, 'extPwrBlue'); hasNot(s, 'extPwrAvail');
  s.ctx.engines = [true, false]; assert.deepEqual(O.power(s).from, ['gen1', 'ext']); hasNot(s, 'gen1Fault'); has(s, 'gen2Fault'); act(s, 'extPwr', 'OFF'); assert.deepEqual(O.power(s).from, ['gen1', 'apu']); act(s, 'apuGen', 'OFF'); assert.deepEqual(O.power(s).from, ['gen1', 'gen1']); has(s, 'apuGenOff');
  act(s, 'busTie', 'OFF'); assert.deepEqual(O.power(s).from, ['gen1', null]); has(s, 'busTieOff'); act(s, 'acEss', 'ALTN'); has(s, 'acEssAltn', 'acEssFault'); act(s, 'busTie', 'AUTO'); hasNot(s, 'acEssFault');
  act(s, 'extPwr', 'ON'); s.ctx.groundPower = false; wait(s, 0.1); assert.equal(s.sw.extPwr, 'OFF', 'the cable was taken away'); hasNot(s, 'extPwrAvail', 'extPwrBlue');
});
check('generators: OFF, GEN 1 LINE and the drive, which does not come back', () => {
  const s = O.createOverhead('flight'); act(s, 'gen1Line', 'OFF'); has(s, 'gen1LineOff', 'gen1Fault'); assert.deepEqual(O.power(s).from, ['gen2', 'gen2']); act(s, 'gen1Line', 'ON'); act(s, 'idg2'); has(s, 'gen2Fault'); act(s, 'gen2', 'OFF'); has(s, 'gen2Off'); hasNot(s, 'gen2Fault'); act(s, 'gen2', 'ON'); has(s, 'gen2Fault');
});
check('both AC buses lost in flight: the turbine comes out and its generator puts the red light out', () => {
  const s = O.createOverhead('flight'); air(s); act(s, 'gen1', 'OFF'); act(s, 'gen2', 'OFF'); has(s, 'emerFault', 'acEssFault', 'onBat', 'tkL1Fault'); wait(s, 3.2); hasNot(s, 'emerFault', 'acEssFault'); assert.ok(O.hydraulics(s).blue); has(s, 'tkL1Fault');
});
check('APU: MASTER, START, available, and off', () => {
  const s = O.createOverhead('cold'); act(s, 'apuStart'); act(s, 'bat1', 'AUTO'); act(s, 'apuStart'); assert.equal(s.apu.state, 'off', 'without MASTER'); act(s, 'apuMaster', 'ON'); act(s, 'apuStart'); has(s, 'apuMasterBlue', 'apuStartBlue'); wait(s, 5.2); has(s, 'apuStartAvail'); hasNot(s, 'apuStartBlue', 'emerFault', 'acEssFault');
  act(s, 'apuMaster', 'OFF'); hasNot(s, 'apuMasterBlue', 'apuStartAvail'); wait(s, 3.2); assert.equal(s.apu.state, 'off'); act(s, 'apuMaster', 'ON'); act(s, 'apuStart'); act(s, 'bat1', 'OFF'); assert.deepEqual(lit(s), []); assert.equal(s.apu.state, 'off');
});
check('hydraulics: blue pump, its override, the PTU and the faults of a stopped engine', () => {
  const s = O.createOverhead('beforeStart'); assert.deepEqual([O.hydraulics(s).blue, O.hydraulics(s).green], [false, false]); hasNot(s, 'pumpGFault', 'pumpYFault', 'pumpBFault'); act(s, 'blueOvrd', 'ON'); assert.ok(O.hydraulics(s).blue); act(s, 'pumpYE', 'ON'); has(s, 'pumpYEOn'); assert.ok(O.hydraulics(s).yellow && O.hydraulics(s).green, 'through the PTU'); act(s, 'ptu', 'OFF'); assert.ok(!O.hydraulics(s).green);
  const f = O.createOverhead('flight'); air(f); f.ctx.engines = [false, true]; has(f, 'pumpGFault'); assert.ok(O.hydraulics(f).green); act(f, 'pumpG', 'OFF'); has(f, 'pumpGOff'); hasNot(f, 'pumpGFault');
});
check('fuel: pumps, X FEED and manual centre tank', () => {
  const s = O.createOverhead('flight'); act(s, 'tkL1', 'OFF'); has(s, 'tkL1Off'); act(s, 'xfeed', 'ON'); has(s, 'xfeedOn'); hasNot(s, 'xfeedOpen'); wait(s, 2); has(s, 'xfeedOn', 'xfeedOpen'); act(s, 'xfeed', 'OFF'); hasNot(s, 'xfeedOn'); has(s, 'xfeedOpen'); wait(s, 2); hasNot(s, 'xfeedOpen'); act(s, 'modeSel', 'MAN'); has(s, 'modeSelMan');
});
check('air: X BLEED in AUTO follows the APU bleed', () => {
  const s = O.createOverhead('beforeStart'); assert.ok(O.xbleedOpen(s)); assert.deepEqual(O.air(s), [true, true]); act(s, 'apuBleed', 'OFF'); assert.ok(!O.xbleedOpen(s)); assert.deepEqual(O.air(s), [false, false]); s.ctx.engines = [true, false]; assert.deepEqual(O.air(s), [true, false]); act(s, 'xbleed', 'OPEN'); assert.deepEqual(O.air(s), [true, true]); act(s, 'wingIce', 'ON'); has(s, 'wingIceBlue', 'wingIceFault'); wait(s, 2); hasNot(s, 'wingIceFault'); act(s, 'xbleed', 'SHUT'); has(s, 'wingIceFault');
});
check('fire: the button arms the bottles and stops its engine; the bottle only empties if it is armed', () => {
  const s = O.createOverhead('flight'); act(s, 'agent11'); wait(s, 3); hasNot(s, 'agent11Disch'); assert.equal(O.move(s, 'fire1', 'OUT'), false, 'guard shut'); act(s, 'fire1', 'OUT'); has(s, 'agent11Squib', 'agent12Squib', 'gen1Fault'); hasNot(s, 'agent21Squib', 'fire1Fire'); assert.ok(!O.running(s, 0) && O.running(s, 1)); assert.equal(O.air(s)[0], false);
  act(s, 'agent11'); hasNot(s, 'agent11Disch'); wait(s, 2.2); has(s, 'agent11Disch'); hasNot(s, 'agent12Disch'); O.guard(s, 'fire1', false); assert.equal(s.sw.fire1, 'IN'); hasNot(s, 'agent11Squib'); has(s, 'agent11Disch');
});
check('fire tests light their own side while they are held', () => {
  const s = O.createOverhead('flight'); press(s, 'test1'); has(s, 'fire1Fire', 'agent11Squib', 'agent11Disch', 'agent12Squib', 'agent12Disch'); hasNot(s, 'fire2Fire', 'fireApuFire'); assert.ok(O.release(s, 'test1')); assert.deepEqual(lit(s), []); press(s, 'testApu'); has(s, 'fireApuFire', 'agentApuSquib'); O.release(s, 'testApu'); press(s, 'cargoTest'); has(s, 'smokeFwd', 'smokeAft', 'cargoFwdDisch'); O.release(s, 'cargoTest'); assert.deepEqual(lit(s), []);
});
check('evacuation: light and horn, which can be silenced, and starts again with a new order', () => {
  const s = O.createOverhead('flight'); assert.ok(!O.horn(s)); act(s, 'evac', 'ON'); has(s, 'evacEvac', 'evacOn'); assert.ok(O.horn(s)); wait(s, 0.75); hasNot(s, 'evacEvac'); act(s, 'hornOff'); assert.ok(!O.horn(s)); has(s, 'evacOn'); act(s, 'evac', 'OFF'); act(s, 'evac', 'ON'); assert.ok(O.horn(s));
});
check('oxygen: the masks light SYS ON until the timer reset; the recorder goes back to AUTO with an engine', () => {
  const s = O.createOverhead('beforeStart'); act(s, 'maskOn'); has(s, 'passOxy'); press(s, 'oxyReset'); hasNot(s, 'passOxy'); has(s, 'oxyResetOn'); O.release(s, 'oxyReset'); act(s, 'gndCtl', 'ON'); has(s, 'gndCtlBlue'); s.ctx.engines = [false, true]; wait(s, 0.1); assert.equal(s.sw.gndCtl, 'AUTO');
});
check('inertial units: on battery for an instant at the start of the alignment', () => {
  const s = O.createOverhead('beforeStart'); hasNot(s, 'onBat'); act(s, 'irs1', 'OFF'); act(s, 'irs1', 'NAV'); has(s, 'onBat'); assert.ok(s.align[0] > s.t); wait(s, 3.2); hasNot(s, 'onBat'); wait(s, 5); s.sw.adirsSys = '1'; assert.notEqual(O.gauges(s).adirs, 'ALIGN');
});
check('ANN LT: TEST lights every legend, DIM lowers them', () => { const s = O.createOverhead('beforeStart'); act(s, 'annLt', 'TEST'); assert.equal(lit(s).length, LAMPS.length); act(s, 'annLt', 'DIM'); assert.equal(O.lights(s).apuMasterBlue, 'dim'); });
check('a guard stops the control, and closing it puts the control back', () => {
  const s = O.createOverhead('flight'); assert.equal(O.move(s, 'ditching', 'ON'), false); O.guard(s, 'ditching', true); assert.ok(O.move(s, 'ditching', 'ON')); has(s, 'ditchingOn'); O.guard(s, 'ditching', false); hasNot(s, 'ditchingOn'); assert.equal(O.move(s, 'idg1', 'in'), false); assert.equal(O.towards(s, 'packFlow', 1), 'HI'); assert.equal(O.towards(s, 'gen1', 1), 'OFF'); O.move(s, 'tempC', 99); assert.equal(s.sw.tempC, 30);
});
check('from cold and dark to flight', () => {
  const s = O.createOverhead('cold'); flow(s, 'bat1=AUTO bat2=AUTO extPwr=ON crewOxy=ON irs1=NAV irs2=NAV irs3=NAV nav=1 strobe=AUTO belts=ON smoke=AUTO emerExit=ARM tkL1=ON tkL2=ON tkC1=ON tkC2=ON tkR1=ON tkR2=ON apuMaster=ON apuStart=in'); wait(s, 9); flow(s, 'apuBleed=ON extPwr=OFF beacon=ON'); s.ctx.groundPower = false;
  s.ctx.engines = [false, true]; wait(s, 0.1); hasNot(s, 'gen2Fault'); has(s, 'gen1Fault'); s.ctx.engines = [true, true]; wait(s, 0.1); flow(s, 'apuBleed=OFF apuMaster=OFF rwyTurn=ON landL=ON landR=ON nose=T.O. strobe=ON'); wait(s, 4); assert.deepEqual(lit(s), []); assert.deepEqual(s.sw, O.PRESETS.flight);
});
check('switched off, the voltmeters still read and the other windows are dark', () => { const g = O.gauges(O.createOverhead('cold')), words = Object.fromEntries(SCREENS.map((i) => [i.id, gaugeShapes(i, g).filter((q) => q.t === 'text').map((q) => q.s).join('')])); assert.equal(words.volts1, '26.2V'); for (const id of ['adirsDisplay', 'radioActive', 'radioStby', 'loadScreen']) assert.equal(words[id], '', id); });
check('displays are finite in every preset', () => { for (const p of Object.keys(O.PRESETS)) { const g = O.gauges(O.createOverhead(p)); for (const v of Object.values(g)) if (typeof v === 'number') assert.ok(Number.isFinite(v)); assert.ok(g.volts1 >= 25 && g.volts1 <= 31); } });

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
