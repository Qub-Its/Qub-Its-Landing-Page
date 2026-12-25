// Overhead panel of the 737-8: every module, control, light and gauge, with its place (pure data). The 3D cockpit, the
// study page and the printed sheet are all drawn from here. Own drawing: places are proportional, not measured.
// Millimetres on each plate, x to the right, y towards the windscreen (down on paper). `source`: 'S' = read in a source, 'M' = from memory, not
// confirmed (docs/superpowers/specs/2026-12-25-737-overhead-panel-design.md).

/** @typedef {'fwd'|'aft'} PlateId */
/** @typedef {{ id: string, plate: PlateId, x: number, y: number, w: number, h: number, title: string }} Module */
/**
 * @typedef {{ id: string, module: string, plate: PlateId, kind: 'toggle'|'rotary'|'dial'|'button'|'light'|'gauge', label: string, x: number, y: number, w: number, h: number,
 *   source: 'S'|'M', text: string, positions?: string[], rest?: Record<string, string>, guard?: string, guardColor?: 'red'|'black', across?: boolean, latch?: boolean, color?: 'amber'|'blue'|'green'|'white', min?: number, max?: number, step?: number, big?: boolean }} Item
 *   x, y = centre, on the plate; positions = from top to bottom (toggle) or clockwise (rotary); rest = where each sprung position goes back to;
 *   guard = position under the closed guard; across = the lever moves sideways; latch = the button stays; text = key in content/parts.js
 */

export const PLATES = /** @type {const} */ ({ fwd: { w: 640, h: 610 }, aft: { w: 640, h: 300 } });
/** @type {Module[]} */ export const MODULES = [];
/** @type {Item[]} */ export const ITEMS = [];

/** Default size of each kind of item, including the travel of its lever. */
const SIZE = { toggle: [13, 20], rotary: [19, 19], dial: [15, 15], button: [11, 11], light: [21, 8], gauge: [30, 30] };

/** @param {PlateId} plate @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {string} title @param {any[][]} items [kind, id, label, x, y, extra], place inside the module */
function module(plate, id, x, y, w, h, title, items) {
  MODULES.push({ id, plate, x, y, w, h, title });
  for (const [kind, name, label, ix, iy, o = {}] of items) {
    const [dw, dh] = SIZE[/** @type {keyof typeof SIZE} */ (kind)];
    ITEMS.push({ id: name, module: id, plate, kind, label, x: x + ix, y: y + iy, w: dw, h: dh, source: 'S', text: name, ...o });
  }
}
const sw = (id, label, x, y, positions, o = {}) => ['toggle', id, label, x, y, { positions, ...o }];
const knob = (id, label, x, y, positions, o = {}) => ['rotary', id, label, x, y, { positions, ...o }];
const lamp = (id, label, x, y, color = 'amber', o = {}) => ['light', id, label, x, y, { color, ...o }];
const push = (id, label, x, y, o = {}) => ['button', id, label, x, y, o];
const OFF_ON = ['OFF', 'ON'], M = /** @type {const} */ ({ source: 'M' });
/** The same text for the left and the right one. */
const as = (/** @type {string} */ text, /** @type {object} */ o = {}) => ({ text, ...o });

// ---------------------------------------------------------------- Forward overhead, first column
module('fwd', 'flt', 4, 4, 150, 178, 'FLT CONTROLS', [
  sw('fltA', 'FLT CONTROL A', 24, 42, ['STBY RUD', 'OFF', 'ON'], { guard: 'ON', guardColor: 'red', ...as('fltCtl') }), sw('fltB', 'FLT CONTROL B', 60, 42, ['STBY RUD', 'OFF', 'ON'], { guard: 'ON', guardColor: 'red', ...as('fltCtl') }),
  lamp('fltLowA', 'LOW\nPRESSURE', 24, 72, 'amber', as('fltLow')), lamp('fltLowB', 'LOW\nPRESSURE', 60, 72, 'amber', as('fltLow')),
  sw('altMaster', 'ALT FLAPS', 98, 42, ['OFF', 'ARM'], { guard: 'OFF', guardColor: 'red' }), sw('altFlaps', 'FLAPS', 131, 42, ['UP', 'OFF', 'DOWN'], { rest: { DOWN: 'OFF' } }),
  sw('splA', 'SPOILER A', 24, 108, OFF_ON, { guard: 'ON', ...as('spoiler') }), sw('splB', 'SPOILER B', 60, 108, OFF_ON, { guard: 'ON', ...as('spoiler') }),
  lamp('stbyQty', 'LOW\nQUANTITY', 114, 72), lamp('stbyPress', 'LOW\nPRESSURE', 114, 82), lamp('stbyRud', 'STBY\nRUD ON', 114, 92),
  lamp('yawLight', 'YAW\nDAMPER', 24, 136), sw('yaw', 'YAW DAMPER', 60, 152, OFF_ON),
  lamp('feel', 'FEEL\nDIFF PRESS', 114, 112), lamp('speedTrim', 'SPEED\nTRIM FAIL', 114, 124), lamp('machTrim', 'MACH\nTRIM FAIL', 114, 136), lamp('autoSlat', 'AUTO\nSLAT FAIL', 114, 148), lamp('spoilers', 'SPOILERS', 114, 160),
]);
module('fwd', 'nav', 4, 186, 150, 100, 'NAVIGATION / DISPLAYS', [
  knob('vhfNav', 'VHF NAV', 26, 33, ['BOTH ON 1', 'NORMAL', 'BOTH ON 2'], M), knob('irsSel', 'IRS', 75, 33, ['BOTH ON L', 'NORMAL', 'BOTH ON R'], M), knob('fmcSel', 'FMC', 124, 33, ['BOTH ON L', 'NORMAL', 'BOTH ON R'], M),
  knob('dispSource', 'SOURCE', 46, 78, ['ALL ON 1', 'AUTO', 'ALL ON 2'], M), knob('dispPanel', 'CONTROL PANEL', 104, 78, ['BOTH ON 1', 'NORMAL', 'BOTH ON 2'], M),
]);
module('fwd', 'fuel', 4, 290, 150, 218, 'FUEL', [
  lamp('engValve1', 'ENG VALVE\nCLOSED', 22, 20, 'blue', as('engValve')), lamp('engValve2', 'ENG VALVE\nCLOSED', 128, 20, 'blue', as('engValve')), lamp('spar1', 'SPAR VALVE\nCLOSED', 22, 30, 'blue', as('spar')), lamp('spar2', 'SPAR VALVE\nCLOSED', 128, 30, 'blue', as('spar')),
  ['gauge', 'fuelTemp', 'FUEL TEMP', 75, 38, { w: 28, h: 28 }],
  lamp('filter1', 'FILTER\nBYPASS', 22, 52, 'amber', as('filter')), lamp('filter2', 'FILTER\nBYPASS', 128, 52, 'amber', as('filter')),
  lamp('xfeedLight', 'VALVE\nOPEN', 75, 66, 'blue'), knob('xfeed', 'CROSS FEED', 75, 86, ['CLOSED', 'OPEN']),
  lamp('ctrLowL', 'LOW\nPRESSURE', 50, 115, 'amber', as('ctrLow')), lamp('ctrLowR', 'LOW\nPRESSURE', 100, 115, 'amber', as('ctrLow')), sw('ctrL', 'CTR L', 50, 140, OFF_ON, as('ctrPump')), sw('ctrR', 'CTR R', 100, 140, OFF_ON, as('ctrPump')),
  lamp('low1A', 'LOW\nPRESSURE', 18, 167, 'amber', as('mainLow')), lamp('low1F', 'LOW\nPRESSURE', 54, 167, 'amber', as('mainLow')), lamp('low2F', 'LOW\nPRESSURE', 96, 167, 'amber', as('mainLow')), lamp('low2A', 'LOW\nPRESSURE', 132, 167, 'amber', as('mainLow')),
  sw('pump1A', '1 AFT', 18, 194, OFF_ON, as('mainPump')), sw('pump1F', '1 FWD', 54, 194, OFF_ON, as('mainPump')), sw('pump2F', '2 FWD', 96, 194, OFF_ON, as('mainPump')), sw('pump2A', '2 AFT', 132, 194, OFF_ON, as('mainPump')),
]);
// ---------------------------------------------------------------- Second column
module('fwd', 'meters', 158, 4, 146, 162, 'DC / AC METERS · BATTERY', [
  ['gauge', 'meters', '', 73, 30, { w: 116, h: 32 }],
  lamp('batDis', 'BAT\nDISCHARGE', 32, 57), lamp('trUnit', 'TR UNIT', 73, 57), lamp('elec', 'ELEC', 114, 57),
  knob('dcSel', 'DC', 30, 88, ['STBY PWR', 'BAT BUS', 'BAT', 'AUX BAT', 'TR1', 'TR2', 'TR3', 'TEST']), push('elecMaint', 'MAINT', 73, 84), knob('acSel', 'AC', 116, 88, ['STBY PWR', 'GRD PWR', 'GEN1', 'APU GEN', 'GEN2', 'INV', 'TEST']),
  sw('bat', 'BAT', 28, 137, OFF_ON, { guard: 'ON' }), sw('cabUtil', 'CAB/UTIL', 73, 137, OFF_ON), sw('ife', 'IFE/PASS SEAT', 118, 137, OFF_ON),
]);
module('fwd', 'drive', 158, 170, 146, 88, 'GENERATOR DRIVE · STANDBY POWER', [
  lamp('drive1', 'DRIVE', 24, 22, 'amber', as('drive')), lamp('stbyOff', 'STANDBY\nPWR OFF', 73, 22), lamp('drive2', 'DRIVE', 122, 22, 'amber', as('drive')),
  sw('disc1', 'DISCONNECT 1', 24, 58, ['DISCONNECT', 'NORMAL'], { guard: 'NORMAL', guardColor: 'red', rest: { DISCONNECT: 'NORMAL' }, ...as('disc') }), sw('stbyPwr', 'STANDBY POWER', 73, 58, ['BAT', 'OFF', 'AUTO'], { guard: 'AUTO', guardColor: 'red' }), sw('disc2', 'DISCONNECT 2', 122, 58, ['DISCONNECT', 'NORMAL'], { guard: 'NORMAL', guardColor: 'red', rest: { DISCONNECT: 'NORMAL' }, ...as('disc') }),
]);
const SPRUNG = { rest: { OFF: '·', ON: '·' } }, OFF_MID_ON = ['OFF', '·', 'ON'];
module('fwd', 'gens', 158, 262, 146, 168, 'BUS SWITCHING', [
  lamp('gpAvail', 'GRD POWER\nAVAILABLE', 73, 20, 'blue'), sw('gp', 'GRD PWR', 40, 44, OFF_MID_ON, SPRUNG), sw('busTrans', 'BUS TRANSFER', 104, 44, ['OFF', 'AUTO'], { guard: 'AUTO' }),
  lamp('xferOff1', 'TRANSFER\nBUS OFF', 22, 80, 'amber', as('xferOff')), lamp('xferOff2', 'TRANSFER\nBUS OFF', 124, 80, 'amber', as('xferOff')), lamp('srcOff1', 'SOURCE\nOFF', 22, 90, 'amber', as('srcOff')), lamp('srcOff2', 'SOURCE\nOFF', 124, 90, 'amber', as('srcOff')),
  lamp('genOff1', 'GEN OFF\nBUS', 22, 100, 'blue', as('genOff')), lamp('genOff2', 'GEN OFF\nBUS', 124, 100, 'blue', as('genOff')), lamp('apuGenOff', 'APU GEN\nOFF BUS', 73, 100, 'blue'),
  sw('gen1', 'GEN 1', 18, 138, OFF_MID_ON, { ...SPRUNG, ...as('gen') }), sw('apuGenL', 'APU GEN', 55, 138, OFF_MID_ON, { ...SPRUNG, ...as('apuGen') }), sw('apuGenR', 'APU GEN', 91, 138, OFF_MID_ON, { ...SPRUNG, ...as('apuGen') }), sw('gen2', 'GEN 2', 128, 138, OFF_MID_ON, { ...SPRUNG, ...as('gen') }),
]);
module('fwd', 'apu', 158, 434, 146, 74, 'APU · PANEL LIGHTS', [
  lamp('apuDoor', 'DOOR', 20, 20), lamp('apuOil', 'LOW OIL\nPRESSURE', 55, 20), lamp('apuFault', 'FAULT', 91, 20), lamp('apuSpeed', 'OVER\nSPEED', 126, 20),
  knob('cbLight', 'CIRCUIT BREAKER', 42, 52, ['OFF', 'DIM', 'BRT'], M), knob('panelLight', 'PANEL', 104, 52, ['OFF', 'DIM', 'BRT'], M),
]);
// ---------------------------------------------------------------- Third column
module('fwd', 'cooling', 308, 4, 88, 98, 'EQUIP COOLING', [
  sw('coolSup', 'SUPPLY', 24, 40, ['NORM', 'ALTN'], as('cooling')), sw('coolExh', 'EXHAUST', 64, 40, ['NORM', 'ALTN'], as('cooling')), lamp('coolSupOff', 'OFF', 24, 68, 'amber', as('coolOff')), lamp('coolExhOff', 'OFF', 64, 68, 'amber', as('coolOff')), lamp('equipSmoke', 'EQUIP\nSMOKE', 44, 84),
]);
module('fwd', 'emer', 308, 106, 88, 74, 'EMER EXIT LIGHTS', [lamp('notArmed', 'NOT\nARMED', 24, 40), sw('emer', '', 60, 42, ['OFF', 'ARMED', 'ON'], { guard: 'ARMED' })]);
module('fwd', 'signs', 308, 184, 88, 74, 'PASSENGER SIGNS', [sw('chime', 'NO SMOKING', 24, 45, ['OFF', 'AUTO', 'ON'], M), sw('belts', 'FASTEN BELTS', 64, 45, ['OFF', 'AUTO', 'ON'])]);
module('fwd', 'calls', 308, 262, 88, 56, 'CALL', [push('attend', 'ATTEND', 20, 36), lamp('callLight', 'CALL', 44, 18, 'blue', M), push('grdCall', 'GRD CALL', 66, 36)]);
module('fwd', 'wipers', 308, 322, 88, 92, 'WIPER', [knob('wiperL', 'L', 44, 32, ['PARK', 'INT', 'LOW', 'HIGH'], { ...M, ...as('wiper') }), knob('wiperR', 'R', 44, 70, ['PARK', 'INT', 'LOW', 'HIGH'], { ...M, ...as('wiper') })]);
module('fwd', 'cvr', 308, 418, 88, 90, 'VOICE RECORDER', [push('cvrTest', 'TEST', 24, 36), push('cvrErase', 'ERASE', 64, 36), ['gauge', 'cvrMic', 'MICROPHONE', 44, 66, { ...M, w: 30, h: 16 }]]);
// ---------------------------------------------------------------- Fourth column
module('fwd', 'window', 400, 4, 112, 94, 'WINDOW HEAT', [
  ...[['LS', 'L SIDE', 12], ['LF', 'L FWD', 33], ['RF', 'R FWD', 79], ['RS', 'R SIDE', 100]].flatMap(([k, label, x]) => [
    lamp(`winHot${k}`, 'OVER\nHEAT', Number(x), 20, 'amber', { w: 18, ...as('winHot') }), lamp(`winOn${k}`, 'ON', Number(x), 30, 'green', { w: 18, ...as('winOn') }), sw(`win${k}`, String(label), Number(x), 64, OFF_ON, as('win'))]),
  sw('winTest', 'TEST', 56, 64, ['OVHT', '·', 'PWR TEST'], { rest: { OVHT: '·', 'PWR TEST': '·' } }),
]);
module('fwd', 'probe', 400, 102, 112, 88, 'PROBE HEAT', [
  sw('probeA', 'A', 42, 48, OFF_ON, as('probe')), sw('probeB', 'B', 70, 48, OFF_ON, as('probe')),
  ...['CAPT\nPITOT', 'L ELEV\nPITOT', 'L ALPHA\nVANE', 'TEMP\nPROBE'].map((l, i) => lamp(`prA${i}`, l, 15, 24 + i * 14, 'amber', { ...M, ...as('probeLight') })), ...['F/O\nPITOT', 'R ELEV\nPITOT', 'R ALPHA\nVANE', 'AUX\nPITOT'].map((l, i) => lamp(`prB${i}`, l, 97, 24 + i * 14, 'amber', { ...M, ...as('probeLight') })),
]);
module('fwd', 'ice', 400, 194, 112, 100, 'WING · ENG ANTI-ICE', [
  lamp('wingValveL', 'L VALVE', 14, 32, 'amber', as('wingValve')), lamp('wingValveR', 'R VALVE', 38, 32, 'amber', as('wingValve')), lamp('engIce1', 'ENG\nANTI-ICE', 72, 22, 'amber', as('engIceLight')), lamp('engIce2', 'ENG\nANTI-ICE', 98, 22, 'amber', as('engIceLight')),
  lamp('cowl1', 'COWL\nVALVE', 72, 32, 'amber', as('cowl')), lamp('cowl2', 'COWL\nVALVE', 98, 32, 'amber', as('cowl')), sw('wingIce', 'WING', 26, 68, OFF_ON), sw('engAi1', 'ENG 1', 72, 68, OFF_ON, as('engAi')), sw('engAi2', 'ENG 2', 98, 68, OFF_ON, as('engAi')),
]);
module('fwd', 'hyd', 400, 298, 112, 102, 'HYD PUMPS', [
  lamp('hotA', 'OVERHEAT', 43, 20, 'amber', as('hydHot')), lamp('hotB', 'OVERHEAT', 69, 20, 'amber', as('hydHot')), ...[['hydE1', 15, 'ENG 1', 'hydEng'], ['hydL2', 43, 'ELEC 2', 'hydElec'], ['hydL1', 69, 'ELEC 1', 'hydElec'], ['hydE2', 97, 'ENG 2', 'hydEng']].flatMap(([id, x, label, text]) => [
    lamp(`${id}Low`, 'LOW\nPRESSURE', Number(x), 32, 'amber', { w: 22, ...as('hydLow') }), sw(String(id), String(label), Number(x), 66, OFF_ON, as(String(text)))]),
]);
module('fwd', 'doors', 400, 404, 112, 104, 'DOORS', [
  ...['FWD\nENTRY', 'AFT\nENTRY', 'L FWD\nOVERWING', 'L AFT\nOVERWING', 'FWD\nCARGO'].map((l, i) => lamp(`doorL${i}`, l, 30, 24 + i * 16, 'amber', { ...M, w: 24, ...as('door') })), ...['FWD\nSERVICE', 'AFT\nSERVICE', 'R FWD\nOVERWING', 'R AFT\nOVERWING', 'AFT\nCARGO'].map((l, i) => lamp(`doorR${i}`, l, 82, 24 + i * 16, 'amber', { ...M, w: 24, ...as('door') })),
]);
// ---------------------------------------------------------------- Fifth column
module('fwd', 'cabAlt', 516, 4, 120, 104, 'CABIN ALTITUDE', [
  ['gauge', 'cabAlt', 'CABIN ALT', 34, 48, { w: 50, h: 50 }], ['gauge', 'cabVs', 'CABIN CLIMB', 91, 40, { w: 40, h: 40 }], push('hornCut', 'ALT HORN CUTOUT', 91, 84),
]);
module('fwd', 'temp', 516, 112, 120, 112, 'AIR TEMPERATURE', [
  ['gauge', 'airTemp', 'TEMP', 24, 32, { w: 30, h: 30 }], knob('airSel', 'AIR TEMP', 70, 36, ['CONT CAB', 'FWD', 'AFT', 'FWD CAB', 'AFT CAB', 'R PACK', 'L PACK']), sw('trimAir', 'TRIM AIR', 106, 36, OFF_ON),
  ...[['zoneC', 'CONT CAB', 20], ['zoneF', 'FWD CAB', 60], ['zoneA', 'AFT CAB', 100]].flatMap(([id, label, x]) => [lamp(`${id}Light`, 'ZONE\nTEMP', Number(x), 66, 'amber', as('zoneLight')), knob(String(id), String(label), Number(x), 90, ['OFF', 'C', 'AUTO', 'W'], as('zone'))]),
]);
module('fwd', 'bleed', 516, 228, 120, 158, 'BLEED AIR · PACKS', [
  sw('recircL', 'L RECIRC FAN', 18, 38, ['OFF', 'AUTO'], as('recirc')), sw('recircR', 'R RECIRC FAN', 102, 38, ['OFF', 'AUTO'], as('recirc')), ['gauge', 'duct', 'DUCT PRESS', 60, 34, { w: 32, h: 32 }],
  lamp('dualBleed', 'DUAL\nBLEED', 60, 59), push('ovhtTest', 'OVHT TEST', 18, 68), push('tripReset', 'TRIP RESET', 102, 68),
  sw('packL', 'L PACK', 18, 100, ['OFF', 'AUTO', 'HIGH'], as('pack')), sw('iso', 'ISOLATION VALVE', 60, 86, ['CLOSE', 'AUTO', 'OPEN']), sw('packR', 'R PACK', 102, 100, ['OFF', 'AUTO', 'HIGH'], as('pack')),
  lamp('packLightL', 'PACK', 38, 110, 'amber', { w: 14, ...as('packLight') }), lamp('packLightR', 'PACK', 82, 110, 'amber', { w: 14, ...as('packLight') }), lamp('wbL', 'WING-BODY\nOVERHEAT', 38, 121, 'amber', { w: 22, ...as('wingBody') }), lamp('wbR', 'WING-BODY\nOVERHEAT', 82, 121, 'amber', { w: 22, ...as('wingBody') }), lamp('bleedLight1', 'BLEED', 38, 132, 'amber', { w: 14, ...as('bleedLight') }), lamp('bleedLight2', 'BLEED', 82, 132, 'amber', { w: 14, ...as('bleedLight') }),
  sw('bleed1', 'BLEED 1', 18, 139, OFF_ON, as('bleed')), sw('apuBleed', 'APU', 60, 139, OFF_ON), sw('bleed2', 'BLEED 2', 102, 139, OFF_ON, as('bleed')),
]);
module('fwd', 'press', 516, 390, 120, 118, 'CABIN PRESSURIZATION', [
  lamp('autoFail', 'AUTO FAIL', 16, 20, 'amber', { w: 23 }), lamp('offSched', 'OFF SCHED\nDESCENT', 45, 20, 'amber', { w: 23 }), lamp('altn', 'ALTN', 75, 20, 'green', { w: 23 }), lamp('manual', 'MANUAL', 104, 20, 'green', { w: 23 }),
  ['gauge', 'fltAltWin', 'FLT ALT', 28, 44, { w: 32, h: 12 }], ['dial', 'fltAlt', '', 28, 62, { min: -1000, max: 42000, step: 500 }], ['gauge', 'landAltWin', 'LAND ALT', 28, 86, { w: 32, h: 12 }], ['dial', 'landAlt', '', 28, 104, { min: -1000, max: 14000, step: 50 }],
  ['gauge', 'valve', 'VALVE', 92, 46, { w: 34, h: 17 }], sw('outflow', '', 92, 66, ['CLOSE', '·', 'OPEN'], { across: true, w: 20, h: 13, rest: { CLOSE: '·', OPEN: '·' } }), knob('pressMode', '', 92, 96, ['AUTO', 'ALTN', 'MAN']),
]);
// ---------------------------------------------------------------- Front edge
module('fwd', 'landing', 4, 512, 210, 94, 'LANDING · TURNOFF · TAXI', [
  sw('retL', 'RETR L', 18, 50, ['RETRACT', 'EXTEND', 'ON'], { ...M, ...as('landRet') }), sw('retR', 'RETR R', 50, 50, ['RETRACT', 'EXTEND', 'ON'], { ...M, ...as('landRet') }), sw('fixL', 'FIXED L', 82, 50, OFF_ON, { ...M, ...as('landFix') }), sw('fixR', 'FIXED R', 110, 50, OFF_ON, { ...M, ...as('landFix') }),
  sw('turnL', 'TURNOFF L', 138, 50, OFF_ON, as('turnoff')), sw('turnR', 'TURNOFF R', 166, 50, OFF_ON, as('turnoff')), sw('taxi', 'TAXI', 194, 50, OFF_ON),
]);
module('fwd', 'apuSw', 218, 512, 44, 94, 'APU', [sw('apu', '', 22, 50, ['OFF', 'ON', 'START'], { rest: { START: 'ON' } })]);
const START = ['GRD', 'OFF', 'CONT', 'FLT'];
module('fwd', 'start', 266, 512, 152, 94, 'ENGINE START', [knob('start1', '1', 32, 54, START, as('engStart', { big: true, w: 26, h: 26 })), sw('ign', '', 76, 54, ['IGN L', 'BOTH', 'IGN R'], { across: true, w: 20, h: 13 }), knob('start2', '2', 120, 54, START, as('engStart', { big: true, w: 26, h: 26 }))]);
module('fwd', 'ext', 422, 512, 214, 94, 'EXTERIOR LIGHTS', [
  sw('logo', 'LOGO', 20, 50, OFF_ON), sw('position', 'POSITION', 64, 50, ['STROBE', 'OFF', 'STEADY']), sw('beacon', 'ANTI COLLISION', 108, 50, OFF_ON), sw('wing', 'WING', 152, 50, OFF_ON), sw('well', 'WHEEL WELL', 194, 50, OFF_ON),
]);
// ---------------------------------------------------------------- Aft overhead
module('aft', 'irsDisp', 4, 4, 206, 92, 'IRS DISPLAY', [
  ['gauge', 'irsDisplay', '', 70, 32, { w: 104, h: 20 }], knob('dsplSel', 'DSPL SEL', 34, 70, ['TK/GS', 'PPOS', 'WIND', 'HDG/STS']), sw('sysDspl', 'SYS DSPL', 92, 70, ['L', '·', 'R'], { ...M, across: true, w: 20, h: 13, rest: { '·': 'L' } }), ['gauge', 'irsKeys', '', 166, 50, { ...M, w: 58, h: 62 }],
]);
module('aft', 'irsMode', 4, 100, 206, 114, 'IRS MODE', [
  ...[['L', 34], ['R', 122]].flatMap(([k, x]) => [lamp(`align${k}`, 'ALIGN', Number(x), 22, 'white', as('align')), lamp(`onDc${k}`, 'ON DC', Number(x) + 25, 22, 'amber', as('onDc')), lamp(`irsFault${k}`, 'FAULT', Number(x), 32, 'amber', as('irsFault')), lamp(`dcFail${k}`, 'DC FAIL', Number(x) + 25, 32, 'amber', as('dcFail')),
    knob(`irs${k}`, String(k), Number(x) + 12, 74, ['OFF', 'ALIGN', 'NAV', 'ATT'], as('irs', { w: 26, h: 26, big: true }))]),
  lamp('gps', 'GPS', 188, 30), lamp('ils', 'ILS', 188, 42), lamp('gls', 'GLS', 188, 54),
]);
module('aft', 'elt', 4, 218, 206, 78, 'ELT · DOME LIGHT · INTERPHONE', [
  lamp('eltLight', 'ELT', 24, 44), sw('eltSw', 'ELT', 56, 46, ['ARM', 'ON'], { guard: 'ARM', guardColor: 'red' }), sw('dome', 'DOME', 112, 46, ['DIM', 'OFF', 'BRIGHT']), sw('service', 'SERVICE INTERPHONE', 168, 46, OFF_ON, M),
]);
module('aft', 'le', 214, 4, 212, 144, 'LE DEVICES', [
  ...Array.from({ length: 8 }, (_, i) => { const x = i < 4 ? 16 + i * 21.5 : 131.5 + (i - 4) * 21.5; return [lamp(`slatT${i + 1}`, 'TRANSIT', x, 34, 'amber', { ...M, w: 20, ...as('leLight') }), lamp(`slatE${i + 1}`, 'EXT', x, 44, 'green', { ...M, w: 20, ...as('leLight') }), lamp(`slatF${i + 1}`, 'FULL EXT', x, 54, 'green', { ...M, w: 20, ...as('leLight') })]; }).flat(),
  ...Array.from({ length: 4 }, (_, i) => { const x = i < 2 ? 58 + i * 22 : 132 + (i - 2) * 22; return [lamp(`flapT${i + 1}`, 'TRANSIT', x, 88, 'amber', { ...M, w: 20, ...as('leLight') }), lamp(`flapE${i + 1}`, 'EXT', x, 98, 'green', { ...M, w: 20, ...as('leLight') })]; }).flat(), push('leTest', 'TEST', 106, 122),
]);
module('aft', 'gear', 214, 152, 212, 62, 'LANDING GEAR', [lamp('gearL', 'LEFT\nGEAR', 70, 44, 'green', as('gear')), lamp('gearN', 'NOSE\nGEAR', 106, 28, 'green', as('gear')), lamp('gearR', 'RIGHT\nGEAR', 142, 44, 'green', as('gear'))]);
module('aft', 'jam', 214, 218, 212, 78, 'ELEVATOR JAM LANDING ASSIST · MAINT', [lamp('assist', 'ASSIST\nON', 36, 46), sw('jam', '', 78, 46, OFF_ON, { ...M, guard: 'OFF' }), lamp('maint', 'MAINT', 160, 46)]);
module('aft', 'eng', 430, 4, 206, 92, 'ENGINE', [
  ...[[1, 24], [2, 158]].flatMap(([n, x]) => [lamp(`rev${n}`, 'REVERSER\nCOMMAND', Number(x), 22, 'amber', { ...M, ...as('revCommand') }), lamp(`revAir${n}`, 'REVERSER\nAIR/GRD', Number(x), 32, 'amber', { ...M, ...as('revAir') }), lamp(`engCtl${n}`, 'ENGINE\nCONTROL', Number(x) + 24, 22, 'amber', as('engCtl')),
    lamp(`eecOn${n}`, 'ON', Number(x), 56, 'white', { w: 18, ...as('eecOn') }), lamp(`eecAlt${n}`, 'ALTN', Number(x), 65, 'amber', { w: 18, ...as('eecAlt') }), ['button', `eec${n}`, `EEC ${n}`, Number(x) + 24, 60, { latch: true, positions: ['ON', 'ALTN'], guard: 'ON', ...as('eec') }]]),
]);
module('aft', 'oxy', 430, 100, 206, 88, 'OXYGEN', [['gauge', 'crewOxy', 'CREW OXYGEN', 44, 48, { w: 40, h: 40 }], lamp('passOxyLight', 'PASS OXY\nON', 112, 46), sw('passOxy', 'PASS OXYGEN', 160, 48, ['NORMAL', 'ON'], { guard: 'NORMAL', guardColor: 'red' })]);
module('aft', 'warn', 430, 192, 206, 104, 'FLIGHT RECORDER · WARNING TESTS', [
  lamp('recOff', 'OFF', 26, 38), sw('recorder', 'RECORDER', 26, 70, ['TEST', 'NORMAL'], { guard: 'NORMAL' }), push('mach1', 'MACH TEST 1', 78, 40, as('machTest')), push('mach2', 'MACH TEST 2', 134, 40, as('machTest')), push('stall1', 'STALL TEST 1', 78, 78, as('stallTest')), push('stall2', 'STALL TEST 2', 134, 78, as('stallTest')),
]);

export const BY_ID = /** @type {Record<string, Item>} */ (Object.fromEntries(ITEMS.map((i) => [i.id, i])));
export const LIGHTS = ITEMS.filter((i) => i.kind === 'light'), GAUGES = ITEMS.filter((i) => i.kind === 'gauge'), CONTROLS = ITEMS.filter((i) => i.kind !== 'light' && i.kind !== 'gauge');

/** Item under a point of a plate, mm; a small margin makes controls easier to hit. @param {PlateId} plate @param {number} x @param {number} y @param {number} [margin] @returns {Item|null} */
export function itemAt(plate, x, y, margin = 3) {
  let best = null, dist = Infinity;
  for (const i of ITEMS) {
    if (i.plate !== plate) continue;
    const m = i.kind === 'light' || i.kind === 'gauge' ? 0 : margin, dx = Math.abs(x - i.x) - i.w / 2, dy = Math.abs(y - i.y) - i.h / 2;
    if (dx > m || dy > m) continue;
    const d = Math.max(0, dx) + Math.max(0, dy);
    if (d < dist) { best = i; dist = d; }
  }
  return best;
}
/** Module under a point of a plate. @param {PlateId} plate @param {number} x @param {number} y */
export const moduleAt = (plate, x, y) => MODULES.find((m) => m.plate === plate && x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h) ?? null;
