// Overhead panel of the A320 (CFM56 engines): every module, control, light and gauge, with its place (pure data). The 3D
// cockpit, the study page and the printed sheet are all drawn from here. Own drawing: the order comes from photographs. The
// real panel is about 610 mm wide; here everything is some 5 % larger, and the forward plate a little longer, so that the names fit. Millimetres on each plate, x to the right, y towards the windscreen (down on paper). `source`: 'S' = read in a source or seen in a
// photograph, 'M' = from memory, not confirmed (docs/superpowers/specs/2026-12-25-a320-overhead-panel-design.md).
import { as, createBuilder, indexPanel, knob, lamp, push, sw } from '../overhead/panel.js';
import * as ART from './art.js';

/** @typedef {import('../overhead/panel.js').Item} Item */

export const PLATES = /** @type {const} */ ({ fwd: { w: 640, h: 672 }, aft: { w: 640, h: 540 } });
const { MODULES, ITEMS, module } = createBuilder();

// ---------------------------------------------------------------- Push buttons with two legends
/** @type {Record<string, [string, import('../overhead/panel.js').Colour]>} */
const LEGEND = { Fault: ['FAULT', 'amber'], Off: ['OFF', 'white'], On: ['ON', 'white'], Blue: ['ON', 'blue'], Man: ['MAN', 'white'], Altn: ['ALTN', 'white'], Ovrd: ['OVRD', 'white'], Avail: ['AVAIL', 'green'], Open: ['OPEN', 'green'], Squib: ['SQUIB', 'white'], Disch: ['DISCH', 'amber'], Smoke: ['SMOKE', 'amber'], Evac: ['EVAC', 'red'], Call: ['CALL', 'amber'], Ok: ['OK', 'green'], White: ['FAULT', 'white'], Fire: ['FIRE', 'red'] };
/** `two`: names of the upper and the lower legend, '' = blank half. The id of a legend is that of its button plus its name. */
const korry = (/** @type {string} */ id, /** @type {string} */ label, /** @type {number} */ x, /** @type {number} */ y, /** @type {string[]} */ two, /** @type {string[]|null} */ positions, /** @type {object} */ o = {}) => ['korry', id, label, x, y, { legends: two.map((n) => (n ? { id: id + n, label: LEGEND[n][0], color: LEGEND[n][1] } : null)), ...(positions ? { positions, latch: true } : {}), ...o }];
const OFF_ON = ['OFF', 'ON'], OFF_AUTO = ['OFF', 'AUTO'], FAULT_OFF = ['Fault', 'Off'];
/** Colour of a guard. */
const red = { guardColor: 'red' }, black = { guardColor: 'black' };

// ---------------------------------------------------------------- Lines engraved between the buttons
const GREEN = '#4fbf6a', INKED = '#f2f5f5';
const line = (/** @type {number[]} */ ...p) => { const out = []; for (let i = 0; i + 3 < p.length; i += 2) out.push({ t: 'line', x: p[i], y: p[i + 1], x2: p[i + 2], y2: p[i + 3], stroke: GREEN, sw: 0.9 }); return out; };
/** Head of an arrow with its point at (x, y): up, down, left or right. */
const tip = (/** @type {number} */ x, /** @type {number} */ y, /** @type {'u'|'d'|'l'|'r'} */ to) => { const [a, b] = { u: [0, 1], d: [0, -1], l: [1, 0], r: [-1, 0] }[to]; return [-1, 1].flatMap((k) => line(x + a * 2.6 + b * k * 1.7, y + b * 2.6 + a * k * 1.7, x, y)); };
const box = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, w = s.length * 2.3 + 5) => [{ t: 'rect', x: x - w / 2, y: y - 3, w, h: 6, r: 0.6, fill: '#46535f', stroke: INKED, sw: 0.4 }, { t: 'text', s, x, y, size: 3.1 }];
const word = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, size = 3.1) => ({ t: 'text', s, x, y, size });

// ================================================================ Left column
module('fwd', 'adirs', 4, 4, 156, 214, 'ADIRS', [
  ['gauge', 'adirsDisplay', '', 48, 20, { w: 84, h: 16, called: 'display' }], ['gauge', 'adirsKeys', '', 125, 40, { w: 50, h: 56, called: 'keys', still: true }],
  knob('adirsData', 'DATA', 24, 50, ['TEST', 'TK/GS', 'PPOS', 'WIND', 'HDG', 'STS']), knob('adirsSys', 'SYS', 74, 50, ['OFF', '1', '3', '2']),
  lamp('onBat', 'ON BAT', 78, 84),
  ...[1, 3, 2].flatMap((n, k) => { const x = 28 + k * 50; return [korry(`ir${n}`, `IR ${n}`, x, 108, FAULT_OFF, OFF_ON, as('ir')), knob(`irs${n}`, '', x, 140, ['OFF', 'NAV', 'ATT'], as('irs', { w: 22, h: 22 })), korry(`adr${n}`, `ADR ${n}`, x, 188, FAULT_OFF, OFF_ON, as('adr'))]; }),
], false, [...[28, 78, 128].flatMap((x) => line(x, 156, x, 171)), ...ART.keyboard()]);
const CTL = { h: 42, y: 31 };
module('fwd', 'fltL', 4, 220, 156, CTL.h, 'FLT CTL', [korry('elac1', 'ELAC 1', 28, CTL.y, FAULT_OFF, OFF_ON, as('elac')), korry('sec1', 'SEC 1', 78, CTL.y, FAULT_OFF, OFF_ON, as('sec')), korry('fac1', 'FAC 1', 128, CTL.y, FAULT_OFF, OFF_ON, as('fac'))]);
module('fwd', 'evacMod', 4, 264, 156, 44, 'EVAC', [korry('evac', 'COMMAND', 28, 32, ['Evac', 'On'], OFF_ON, { guard: 'OFF', ...black }), push('hornOff', 'HORN SHUT OFF', 78, 28), sw('evacSel', '', 120, 28, ['CAPT & PURS', 'CAPT'])]);
module('fwd', 'emerElec', 4, 310, 156, 46, 'EMER ELEC PWR', [
  korry('emerTest', 'EMER GEN\nTEST', 20, 34, ['', ''], null, { guard: 'out', ...black }), korry('gen1Line', 'GEN 1\nLINE', 56, 34, ['Smoke', 'Off'], OFF_ON), lamp('emerFault', 'FAULT', 94, 34, 'red'), korry('manOn', 'MAN ON', 134, 34, ['', ''], null, { guard: 'out', ...red }),
], false, [word('RAT & EMER GEN', 94, 26), word('AUTO', 118, 34)]);
module('fwd', 'gpws', 4, 358, 156, 44, 'GPWS', [korry('terr', 'TERR', 17, 33, FAULT_OFF, OFF_ON), korry('gpwsSys', 'SYS', 47.5, 33, FAULT_OFF, OFF_ON), korry('gsMode', 'G/S\nMODE', 78, 33, ['', 'Off'], OFF_ON), korry('flapMode', 'FLAP\nMODE', 108.5, 33, ['', 'Off'], OFF_ON), korry('ldgFlap3', 'LDG\nFLAP 3', 139, 33, ['', 'On'], OFF_ON)]);
module('fwd', 'rcdr', 4, 404, 156, 40, 'RCDR', [korry('gndCtl', 'GND CTL', 28, 30, ['', 'Blue'], ['AUTO', 'ON']), push('cvrErase', 'CVR ERASE', 78, 24), push('cvrTest', 'CVR TEST', 128, 24)], false, [word('AUTO', 43, 30)]);
module('fwd', 'oxygen', 4, 446, 156, 42, 'OXYGEN', [korry('maskOn', 'MASK MAN ON', 28, 31, ['', ''], null, { guard: 'out', ...red }), lamp('passOxy', 'SYS ON', 78, 31, 'white'), korry('crewOxy', 'CREW SUPPLY', 128, 31, ['', 'Off'], OFF_ON)], false, [word('AUTO', 45, 31), word('PASSENGER', 78, 24)]);
module('fwd', 'calls', 4, 490, 156, 42, 'CALLS', [push('callMech', 'MECH', 20, 26), push('callFwd', 'FWD', 56, 26, as('callCabin')), push('callAft', 'AFT', 92, 26, as('callCabin')), korry('callEmer', 'EMER', 132, 31, ['On', 'Call'], OFF_ON, { guard: 'OFF', ...black })]);
module('fwd', 'wipL', 4, 534, 156, 60, 'WIPER', [push('rainL', 'RAIN RPLNT', 44, 30, as('rain')), knob('wiperL', '', 112, 38, ['OFF', 'SLOW', 'FAST'], as('wiper', { w: 22, h: 22 }))]);

// ================================================================ Centre
const fire = { w: 24, h: 24, pops: true, ...red }, FIRE = ['IN', 'OUT'];
module('fwd', 'fire', 164, 4, 312, 88, 'FIRE', [
  korry('agent11', 'AGENT 1', 18, 36, ['Squib', 'Disch'], null, as('agent')), korry('fire1', 'ENG 1', 52, 38, ['Fire'], FIRE, { guard: 'IN', ...fire, ...as('fireEng') }), korry('agent12', 'AGENT 2', 86, 36, ['Squib', 'Disch'], null, as('agent')), push('test1', 'TEST', 18, 66, as('fireTest', { full: 'ENG 1 TEST' })),
  korry('fireApu', 'APU', 156, 32, ['Fire'], FIRE, { guard: 'IN', ...fire }), korry('agentApu', 'AGENT', 138, 72, ['Squib', 'Disch'], null, as('agent')), push('testApu', 'TEST', 181, 68, as('fireTest', { full: 'APU TEST' })),
  korry('agent21', 'AGENT 1', 226, 36, ['Squib', 'Disch'], null, as('agent')), korry('fire2', 'ENG 2', 260, 38, ['Fire'], FIRE, { guard: 'IN', ...fire, ...as('fireEng') }), korry('agent22', 'AGENT 2', 294, 36, ['Squib', 'Disch'], null, as('agent')), push('test2', 'TEST', 294, 66, as('fireTest', { full: 'ENG 2 TEST' })),
], false, [...line(104, 12, 104, 84), ...line(208, 12, 208, 84)].map((l) => ({ ...l, stroke: '#c9d1d3', sw: 0.5 })));
module('fwd', 'hyd', 164, 94, 312, 86, 'HYD', [
  korry('pumpG', 'ENG 1 PUMP', 40, 60, FAULT_OFF, OFF_ON, as('hydEng')), korry('rat', 'RAT MAN ON', 98, 60, ['', ''], null, { guard: 'out', ...red }), korry('pumpB', 'ELEC PUMP', 142, 60, FAULT_OFF, OFF_AUTO, { guard: 'AUTO', ...black }), korry('ptu', 'PTU', 190, 30, FAULT_OFF, OFF_AUTO), korry('pumpY', 'ENG 2 PUMP', 232, 60, FAULT_OFF, OFF_ON, as('hydEng')), korry('pumpYE', 'ELEC PUMP', 280, 60, ['Fault', 'On'], OFF_ON),
], false, [...line(40, 21, 40, 46), ...line(120, 21, 120, 60), ...line(108.5, 60, 131, 60), ...line(256, 21, 256, 40, 232, 40, 232, 46), ...line(256, 40, 280, 40, 280, 46), ...line(40, 30, 116, 30), ...line(124, 30, 181, 30), ...line(199, 30, 256, 30), ...box('GREEN', 40, 18), ...box('BLUE', 120, 18), ...box('YELLOW', 256, 18), word('AUTO', 158, 60), word('AUTO', 206, 34)]);
module('fwd', 'fuel', 164, 182, 312, 92, 'FUEL', [
  korry('xfeed', 'X FEED', 156, 32, ['Open', 'On'], OFF_ON),
  korry('tkL1', '1', 24, 66, FAULT_OFF, OFF_ON, as('wingPump', { full: 'L TK 1' })), korry('tkL2', '2', 58, 66, FAULT_OFF, OFF_ON, as('wingPump', { full: 'L TK 2' })), korry('tkC1', '1', 106, 66, FAULT_OFF, OFF_ON, as('ctrPump', { full: 'CTR TK 1' })), korry('modeSel', 'MODE SEL', 156, 66, ['Fault', 'Man'], ['AUTO', 'MAN']), korry('tkC2', '2', 206, 66, FAULT_OFF, OFF_ON, as('ctrPump', { full: 'CTR TK 2' })), korry('tkR1', '1', 254, 66, FAULT_OFF, OFF_ON, as('wingPump', { full: 'R TK 1' })), korry('tkR2', '2', 288, 66, FAULT_OFF, OFF_ON, as('wingPump', { full: 'R TK 2' })),
], false, [...line(41, 22, 41, 52), ...line(271, 22, 271, 52), ...line(24, 52, 106, 52), ...line(206, 52, 288, 52), ...line(41, 32, 148, 32), ...line(164, 32, 271, 32), ...line(100, 22, 100, 32), ...box('ENG 1', 41, 19), ...box('APU', 100, 19), ...box('ENG 2', 271, 19), word('L TK PUMPS', 41, 81), word('CTR TK PUMP', 106, 81), word('CTR TK PUMP', 206, 81), word('R TK PUMPS', 271, 81), word('AUTO', 156, 81)]);
// The lines of these two follow the pictures of FlyByWire: which bus feeds which, and where the air goes.
module('fwd', 'elec', 164, 276, 312, 128, 'ELEC', [
  korry('commercial', 'COMMERCIAL', 22, 32, ['', 'Off'], OFF_ON, { source: 'S' }), korry('galy', 'GALY & CAB', 22, 66, FAULT_OFF, OFF_AUTO),
  ['gauge', 'volts1', '', 113, 32, { w: 26, h: 13, called: 'display', ...as('volts') }], korry('bat1', 'BAT 1', 142, 32, FAULT_OFF, OFF_AUTO, as('bat')), korry('bat2', 'BAT 2', 160, 32, FAULT_OFF, OFF_AUTO, as('bat')), ['gauge', 'volts2', '', 189, 32, { w: 26, h: 13, called: 'display', ...as('volts') }],
  korry('acEss', 'AC ESS FEED', 205, 62, ['Fault', 'Altn'], ['NORMAL', 'ALTN']), korry('busTie', 'BUS TIE', 156, 84, ['', 'Off'], OFF_AUTO),
  korry('idg1', 'IDG 1', 22, 110, ['Fault', ''], null, { guard: 'out', ...red, ...as('idg') }), korry('gen1', 'GEN 1', 72, 110, FAULT_OFF, OFF_ON, as('gen')), korry('apuGen', 'APU GEN', 114, 110, FAULT_OFF, OFF_ON), korry('extPwr', 'EXT PWR', 198, 110, ['Avail', 'Blue'], OFF_ON), korry('gen2', 'GEN 2', 240, 110, FAULT_OFF, OFF_ON, as('gen')), korry('idg2', 'IDG 2', 290, 110, ['Fault', ''], null, { guard: 'out', ...red, ...as('idg') }),
], false, [...[72, 240].flatMap((x) => [...line(x, 56, x, 25), ...tip(x, 25, 'u'), ...line(x, 95, x, 65), ...tip(x, 65, 'u')]), ...line(72, 80, 147, 80), ...line(165, 80, 240, 80), ...line(123, 110, 151, 110, 151, 93), ...line(189, 110, 161, 110, 161, 93), ...line(84, 60, 140, 60), ...tip(140, 60, 'r'), ...line(196, 60, 172, 60), ...tip(172, 60, 'l'), ...line(33, 110, 63, 110), ...line(249, 110, 279, 110), ...box('DC BUS 1', 72, 20), ...box('DC BUS 2', 240, 20), ...box('AC BUS 1', 72, 60), ...box('AC ESS BUS', 156, 60), ...box('AC BUS 2', 240, 60), word('AUTO', 142, 44), word('AUTO', 160, 44), word('AUTO', 22, 78), word('AUTO', 171, 88)]);
module('fwd', 'air', 164, 406, 312, 128, 'AIR COND', [
  knob('packFlow', 'PACK FLOW', 38, 30, ['LO', 'NORM', 'HI']), ...[['tempC', 'COCKPIT', 109], ['tempF', 'FWD CABIN', 157], ['tempA', 'AFT CABIN', 205]].map(([id, label, x]) => ['dial', id, label, x, 24, { min: 18, max: 30, step: 1, w: 18, h: 18, ...as('temp') }]), korry('hotAir', 'HOT AIR', 284, 34, FAULT_OFF, OFF_ON),
  korry('pack1', 'PACK 1', 28, 76, FAULT_OFF, OFF_ON, as('pack')), knob('xbleed', 'X BLEED', 205, 104, ['SHUT', 'AUTO', 'OPEN']), korry('pack2', 'PACK 2', 284, 76, FAULT_OFF, OFF_ON, as('pack')),
  korry('bleed1', 'ENG 1 BLEED', 66, 110, FAULT_OFF, OFF_ON, as('bleed')), korry('ramAir', 'RAM AIR', 112, 110, ['', 'On'], OFF_ON, { guard: 'OFF', ...black }), korry('apuBleed', 'APU BLEED', 160, 110, ['Fault', 'Blue'], OFF_ON), korry('bleed2', 'ENG 2 BLEED', 252, 110, FAULT_OFF, OFF_ON, as('bleed')),
], false, [...[109, 157, 205].flatMap((x) => [word('COLD', x - 14, 32, 2.6), word('HOT', x + 14, 32, 2.6), ...line(x, 50, x, 41), ...tip(x, 41, 'u')]), ...line(66, 58, 66, 50, 252, 50, 252, 58), ...[66, 252].flatMap((x) => [...line(x, 95, x, 65), ...tip(x, 65, 'u')]),
  ...line(66, 76, 109, 76, 109, 73, 115, 73, 115, 76, 200.5, 76), ...line(209.5, 76, 252, 76), { t: 'circle', x: 205, y: 76, r: 4.5, stroke: GREEN, sw: 0.9 }, ...line(112, 93, 112, 50), ...tip(112, 50, 'u'), ...line(160, 95, 160, 76), ...tip(160, 76, 'u'), ...line(136, 86, 136, 76), ...tip(136, 76, 'u'), word('GND HP', 136, 89.4, 2.6), ...[88, 230].flatMap((x) => [...line(x, 76, x, 85), ...tip(x, 85, 'd'), word('START', x, 88.6, 2.6)]), ...box('PACK 1', 66, 61), ...box('PACK 2', 252, 61)]);
const low = 536;
module('fwd', 'ice', 164, low, 100, 42, 'ANTI ICE · PROBE/WINDOW HEAT', [korry('wingIce', 'WING', 14, 30, ['Fault', 'Blue'], OFF_ON), korry('engIce1', 'ENG 1', 38, 30, ['Fault', 'Blue'], OFF_ON, as('engIce')), korry('engIce2', 'ENG 2', 62, 30, ['Fault', 'Blue'], OFF_ON, as('engIce')), korry('probe', 'PROBE/\nWINDOW', 86, 30, ['', 'Blue'], ['AUTO', 'ON'])]);
module('fwd', 'press', 266, low, 210, 42, 'CABIN PRESS', [sw('manVs', 'MAN V/S', 28, 30, ['UP', '·', 'DN'], { rest: { UP: '·', DN: '·' } }), korry('pressMode', 'MODE SEL', 70, 30, ['Fault', 'Man'], ['AUTO', 'MAN']), knob('ldgElev', '', 126, 27, ['AUTO', '-2', '0', '2', '4', '6', '8', '10', '12', '14'], { w: 18, h: 18 }), korry('ditching', 'DITCHING', 188, 30, ['', 'On'], ['NORMAL', 'ON'], { guard: 'NORMAL', ...black })], false, [word('LDG ELEV', 152, 16)]);
module('fwd', 'extLt', 164, low + 44, 142, 90, 'EXT LT', [
  sw('strobe', 'STROBE', 18, 31, ['ON', 'AUTO', 'OFF']), sw('beacon', 'BEACON', 53, 31, ['ON', 'OFF']), sw('wingLt', 'WING', 88, 31, ['ON', 'OFF']), sw('nav', 'NAV & LOGO', 122, 31, ['2', '1', 'OFF']),
  sw('rwyTurn', 'RWY TURN OFF', 18, 74, ['ON', 'OFF']), sw('landL', 'LAND L', 53, 74, ['ON', 'OFF', 'RETRACT'], as('land')), sw('landR', 'LAND R', 88, 74, ['ON', 'OFF', 'RETRACT'], as('land')), sw('nose', 'NOSE', 122, 74, ['T.O.', 'TAXI', 'OFF']),
]);
module('fwd', 'apu', 308, low + 44, 36, 90, 'APU', [korry('apuMaster', 'MASTER SW', 18, 32, ['Fault', 'Blue'], OFF_ON), korry('apuStart', 'START', 18, 70, ['Avail', 'Blue'], null)], false, line(18, 41, 18, 56));
module('fwd', 'intLt', 346, low + 44, 130, 44, 'INT LT', [knob('integ', 'OVHD INTEG', 20, 25, ['OFF', 'DIM', 'BRT'], { w: 15, h: 15 }), sw('iceInd', 'STBY COMPASS', 54, 31, ['ON', 'OFF']), sw('dome', 'DOME', 84, 31, ['BRT', 'DIM', 'OFF']), sw('annLt', 'ANN LT', 112, 31, ['TEST', 'BRT', 'DIM'])]);
module('fwd', 'signs', 346, low + 90, 130, 44, 'SIGNS', [sw('belts', 'SEAT BELTS', 18, 31, ['ON', 'OFF']), sw('smoke', 'NO SMOKING', 50, 31, ['ON', 'AUTO', 'OFF']), sw('emerExit', 'EMER EXIT LT', 84, 31, ['ON', 'ARM', 'OFF']), lamp('emerOff', 'OFF', 114, 31, 'amber', { w: 16 })]);

// ================================================================ Right column
module('fwd', 'acpMod', 480, 4, 156, 104, 'AUDIO CONTROL PANEL 3', [['gauge', 'acp', '', 78, 54, { w: 146, h: 90, called: 'panel', still: true }]], false, ART.audio());
module('fwd', 'rmpMod', 480, 110, 156, 90, 'RADIO MANAGEMENT PANEL 3', [['gauge', 'rmp', '', 78, 47, { w: 146, h: 76, called: 'panel', still: true, windows: [['radioActive', -40, -27, 42, 11], ['radioStby', 40, -27, 42, 11]] }]], false, ART.radio());
module('fwd', 'fltR', 480, 220, 156, CTL.h, 'FLT CTL', [korry('elac2', 'ELAC 2', 20, CTL.y, FAULT_OFF, OFF_ON, as('elac')), korry('sec2', 'SEC 2', 58.5, CTL.y, FAULT_OFF, OFF_ON, as('sec')), korry('sec3', 'SEC 3', 97.5, CTL.y, FAULT_OFF, OFF_ON, as('sec')), korry('fac2', 'FAC 2', 136, CTL.y, FAULT_OFF, OFF_ON, as('fac'))]);
module('fwd', 'cargoHeat', 480, 264, 156, 48, 'CARGO HEAT', [korry('cargoHot', 'HOT AIR', 28, 33, FAULT_OFF, OFF_ON), korry('cargoIso', 'AFT ISOL VALVE', 78, 33, FAULT_OFF, OFF_ON), ['dial', 'cargoTemp', 'AFT', 128, 28, { min: 5, max: 26, step: 1 }]], false, [word('COLD', 113, 36, 2.6), word('HOT', 143, 36, 2.6)]);
module('fwd', 'cargoSmoke', 480, 314, 156, 50, 'CARGO SMOKE', [
  korry('cargoFwd', 'FWD AGENT', 18, 34, ['', 'Disch'], null, { guard: 'out', ...red, ...as('cargoAgent') }), lamp('smokeFwd', 'SMOKE', 50, 34, 'red', as('cargoLamp')), push('cargoTest', 'TEST', 78, 28), lamp('smokeAft', 'SMOKE', 106, 34, 'red', as('cargoLamp')), korry('cargoAft', 'AFT AGENT', 138, 34, ['', 'Disch'], null, { guard: 'out', ...red, ...as('cargoAgent') }),
], false, [word('FWD', 50, 27), word('AFT', 106, 27)]);
module('fwd', 'vent', 480, 366, 156, 44, 'VENTILATION', [korry('blower', 'BLOWER', 28, 31, ['Fault', 'Ovrd'], ['AUTO', 'OVRD'], as('avVent')), korry('extract', 'EXTRACT', 78, 31, ['Fault', 'Ovrd'], ['AUTO', 'OVRD'], as('avVent')), korry('cabFans', 'CAB FANS', 128, 31, ['', 'Off'], OFF_ON)]);
module('fwd', 'manStart', 480, 412, 156, 44, 'ENG MAN START', [korry('man1', '1', 52, 32, ['', 'Blue'], OFF_ON, { guard: 'OFF', ...black, ...as('man') }), korry('man2', '2', 104, 32, ['', 'Blue'], OFF_ON, { guard: 'OFF', ...black, ...as('man') })]);
module('fwd', 'wipR', 480, 534, 156, 60, 'WIPER', [knob('wiperR', '', 44, 38, ['OFF', 'SLOW', 'FAST'], as('wiper', { w: 22, h: 22 })), push('rainR', 'RAIN RPLNT', 112, 30, as('rain'))]);

// ================================================================ Behind: circuit breakers and maintenance. Its places and proportions come
// from photographs of a real cockpit with a tape measure (519 mm long) and from two makers of replicas: help.js.
module('aft', 'eltMod', 4, 56, 156, 48, 'ELT', [sw('elt', '', 38, 28, ['ON', 'ARMED', 'RESET/TEST'], { rest: { 'RESET/TEST': 'ARMED' } }), lamp('eltLight', 'ON/TEST', 112, 28, 'amber')]);
module('aft', 'doorMod', 4, 106, 156, 50, 'COCKPIT DOOR', [['gauge', 'doorPanel', '', 78, 29, { w: 146, h: 36, called: 'panel', still: true }]], false, ART.door());
const reading = (/** @type {string} */ id) => knob(id, 'READING LT', 118, 38, ['OFF', 'BRT'], as('reading'));
module('aft', 'readModL', 4, 236, 156, 78, 'READING LT', [reading('readL')], false, ART.lampGlass(46, 42));
module('aft', 'cbMod', 164, 4, 312, 424, 'CIRCUIT BREAKERS', [['gauge', 'breakers', '', 156, 216, { w: 304, h: 408, called: 'panel', still: true }]], false, [...ART.breakers(), ...ART.covers([[4, 4, 156, 50], [4, 158, 156, 76], [4, 316, 156, 220], [480, 172, 156, 198]], 164, 4)]);
module('aft', 'audioMod', 164, 430, 312, 106, 'AUDIO SWITCHING', [knob('audioSw', '', 250, 58, ['CAPT 3', 'NORM', 'F/O 3'])], false, [...ART.lampGlass(156, 58), { t: 'rect', x: 216, y: 30, w: 68, h: 50, r: 0.5, stroke: INKED, sw: 0.4 }]);
module('aft', 'maint', 480, 4, 156, 166, 'MAINTENANCE', [
  korry('oxyReset', 'OXYGEN\nTMR RESET', 26, 42, ['White', 'On'], null), korry('svceInt', 'SVCE INT\nOVRD', 74, 42, ['', 'On'], ['AUTO', 'ON']), korry('avionicsLt', 'AVIONICS\nCOMPT LT', 122, 42, ['', 'On'], ['AUTO', 'ON']),
  korry('blueOvrd', 'BLUE PUMP\nOVRD', 26, 91, ['', 'On'], OFF_ON, { guard: 'OFF', ...black }), ...[['leakB', 'B', 74], ['leakG', 'G', 102], ['leakY', 'Y', 130]].map(([id, label, x]) => korry(/** @type {string} */ (id), /** @type {string} */ (label), /** @type {number} */ (x), 91, ['', 'Off'], OFF_ON, { guard: 'ON', ...black, ...as('leak') })),
  ...[1, 2].map((n) => korry(`fadec${n}`, String(n), n * 32 - 6, 144, ['', 'On'], OFF_ON, { guard: 'OFF', ...black, ...as('fadec') })), korry('apuTest', 'TEST', 102, 144, ['Ok', 'On'], null), push('apuReset', 'RESET', 134, 142),
], false, [word('CVR HEAD SET', 112, 16), { t: 'circle', x: 138, y: 16, r: 4, fill: '#14191c', stroke: '#c9d1d3', sw: 1.2 }, word('AUTO', 137, 42), word('HYD', 78, 63), word('LEAK MEASUREMENT VALVES', 102, 70), word('ENG', 42, 115), word('FADEC GND PWR', 42, 121), word('APU', 118, 115), word('AUTO EXTING', 118, 121), ...[[6, 57, 150, 57], [6, 108, 150, 108], [82, 111, 82, 160], [50, 26, 50, 52], [98, 26, 98, 52]].map(([x, y, x2, y2]) => ({ t: 'line', x, y, x2, y2, stroke: '#c9d1d3', sw: 0.5 }))]);
module('aft', 'readModR', 480, 372, 156, 78, 'READING LT', [reading('readR')], false, ART.lampGlass(46, 42));
module('aft', 'loadMod', 480, 452, 156, 84, 'DATA LOADING', [['gauge', 'dataLoad', '', 78, 46, { w: 146, h: 66, called: 'panel', still: true, windows: [['loadScreen', 0, -6, 70, 16]] }]], false, ART.loading());

export { ITEMS, MODULES };
export const { BY_ID, LIGHTS, GAUGES, SCREENS, CONTROLS, LAMPS, itemAt, moduleAt } = indexPanel(PLATES, MODULES, ITEMS);
