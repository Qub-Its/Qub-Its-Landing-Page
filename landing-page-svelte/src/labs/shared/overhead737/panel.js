// Overhead panel of the 737-8: every module, control, light and gauge, with its place (pure data). The 3D cockpit, the
// study page and the printed sheet are all drawn from here. Own drawing: places are proportional, not measured.
// Millimetres on each plate, x to the right, y towards the windscreen (down on paper). `source`: 'S' = read in a source, 'M' = from memory, not
// confirmed (docs/superpowers/specs/2026-12-25-737-overhead-panel-design.md).

/** @typedef {'fwd'|'aft'} PlateId */
/** @typedef {{ id: string, plate: PlateId, x: number, y: number, w: number, h: number, title: string, pale: boolean }} Module  pale = light grey plate, as the main systems have */
/**
 * @typedef {{ id: string, module: string, plate: PlateId, kind: 'toggle'|'rotary'|'dial'|'button'|'light'|'gauge', label: string, x: number, y: number, w: number, h: number,
 *   source: 'S'|'M', text: string, positions?: string[], rest?: Record<string, string>, guard?: string, guardColor?: 'red'|'black', across?: boolean, latch?: boolean, tight?: number, color?: 'amber'|'blue'|'green'|'white', min?: number, max?: number, step?: number, big?: boolean }} Item
 *   x, y = centre, on the plate; positions = from top to bottom (toggle) or clockwise (rotary); rest = where each sprung position goes back to;
 *   guard = position under the closed guard; across = the lever moves sideways; latch = the button stays; tight = room for the names of the positions, mm; text = key in content/parts.js
 */

export const PLATES = /** @type {const} */ ({ fwd: { w: 640, h: 634 }, aft: { w: 640, h: 300 } });
/** @type {Module[]} */ export const MODULES = [];
/** @type {Item[]} */ export const ITEMS = [];

/** Default size of each kind of item, including the travel of its lever. */
const SIZE = { toggle: [13, 20], rotary: [19, 19], dial: [15, 15], button: [11, 11], light: [21, 8], gauge: [30, 30] };

/** @param {PlateId} plate @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {string} title @param {any[][]} items [kind, id, label, x, y, extra], place inside the module @param {boolean} [pale] */
function module(plate, id, x, y, w, h, title, items, pale = false) {
  MODULES.push({ id, plate, x, y, w, h, title, pale });
  for (const [kind, name, label, ix, iy, o = {}] of items) {
    const [dw, dh] = SIZE[/** @type {keyof typeof SIZE} */ (kind)];
    ITEMS.push({ id: name, module: id, plate, kind, label, x: x + ix, y: y + iy, w: dw, h: dh, source: 'S', text: name, ...o });
  }
}
const sw = (id, label, x, y, positions, o = {}) => ['toggle', id, label, x, y, { positions, ...o }];
const knob = (id, label, x, y, positions, o = {}) => ['rotary', id, label, x, y, { positions, ...o }];
const lamp = (id, label, x, y, color = 'amber', o = {}) => ['light', id, label, x, y, { color, ...o }];
const push = (id, label, x, y, o = {}) => ['button', id, label, x, y, o];
/** A switch that moves sideways. */
const side = (id, label, x, y, positions, o = {}) => ['toggle', id, label, x, y, { positions, across: true, w: 20, h: 13, ...o }];
const OFF_ON = ['OFF', 'ON'];
/** The same text for the left and the right one. */
const as = (/** @type {string} */ text, /** @type {object} */ o = {}) => ({ text, ...o });

// ---------------------------------------------------------------- Forward overhead, first column
module('fwd', 'flt', 4, 4, 150, 178, 'FLT CONTROL', [
  sw('fltA', 'A', 24, 42, ['STBY RUD', 'OFF', 'ON'], { guard: 'ON', ...as('fltCtl') }), sw('fltB', 'B', 60, 42, ['STBY RUD', 'OFF', 'ON'], { guard: 'ON', ...as('fltCtl') }),
  lamp('fltLowA', 'LOW\nPRESSURE', 24, 66, 'amber', as('fltLow')), lamp('fltLowB', 'LOW\nPRESSURE', 60, 66, 'amber', as('fltLow')),
  lamp('stbyQty', 'LOW\nQUANTITY', 114, 18), lamp('stbyPress', 'LOW\nPRESSURE', 114, 27), lamp('stbyRud', 'STBY\nRUD ON', 114, 36),
  sw('altMaster', 'ALTERNATE', 94, 72, ['OFF', 'ARM'], { guard: 'OFF', guardColor: 'red' }), sw('altFlaps', 'FLAPS', 128, 72, ['UP', 'OFF', 'DOWN'], { rest: { DOWN: 'OFF' } }),
  sw('splA', 'SPOILER A', 24, 98, OFF_ON, { guard: 'ON', ...as('spoiler') }), sw('splB', 'SPOILER B', 60, 98, OFF_ON, { guard: 'ON', ...as('spoiler') }),
  lamp('yawLight', 'YAW\nDAMPER', 42, 124), sw('yaw', 'YAW DAMPER', 42, 152, OFF_ON),
  lamp('feel', 'FEEL\nDIFF PRESS', 114, 112), lamp('speedTrim', 'SPEED\nTRIM FAIL', 114, 121), lamp('machTrim', 'MACH\nTRIM FAIL', 114, 130), lamp('autoSlat', 'AUTO\nSLAT FAIL', 114, 139), lamp('spoilers', 'SPOILERS', 114, 148),
]);
module('fwd', 'nav', 4, 186, 150, 100, 'NAVIGATION / DISPLAYS', [
  side('vhfNav', 'VHF NAV', 36, 28, ['BOTH ON 1', 'NORMAL', 'BOTH ON 2']), side('irsSel', 'IRS', 112, 28, ['BOTH ON L', 'NORMAL', 'BOTH ON R']), side('fmcSel', 'FMC', 112, 54, ['BOTH ON L', 'NORMAL', 'BOTH ON R']),
  knob('dispSource', 'SOURCE', 36, 76, ['ALL ON 1', 'AUTO', 'ALL ON 2']), side('dispPanel', 'CONTROL PANEL', 112, 80, ['BOTH ON 1', 'NORMAL', 'BOTH ON 2']),
]);
module('fwd', 'fuel', 4, 290, 150, 246, 'FUEL', [
  ['gauge', 'fuelTemp', 'FUEL TEMP', 75, 26, { w: 32, h: 32 }],
  lamp('engValve1', 'ENG VALVE\nCLOSED', 22, 50, 'blue', as('engValve')), lamp('engValve2', 'ENG VALVE\nCLOSED', 128, 50, 'blue', as('engValve')), lamp('spar1', 'SPAR VALVE\nCLOSED', 22, 60, 'blue', as('spar')), lamp('spar2', 'SPAR VALVE\nCLOSED', 128, 60, 'blue', as('spar')),
  lamp('filter1', 'FILTER\nBYPASS', 22, 78, 'amber', as('filter')), lamp('filter2', 'FILTER\nBYPASS', 128, 78, 'amber', as('filter')),
  lamp('xfeedLight', 'VALVE\nOPEN', 75, 58, 'blue'), knob('xfeed', 'CROSS FEED', 75, 84, ['CLOSED', 'OPEN']),
  lamp('ctrLowL', 'LOW\nPRESSURE', 50, 120, 'amber', as('ctrLow')), lamp('ctrLowR', 'LOW\nPRESSURE', 100, 120, 'amber', as('ctrLow')), sw('ctrL', 'CTR L', 50, 148, OFF_ON, as('ctrPump')), sw('ctrR', 'CTR R', 100, 148, OFF_ON, as('ctrPump')),
  lamp('low1A', 'LOW\nPRESSURE', 18, 182, 'amber', as('mainLow')), lamp('low1F', 'LOW\nPRESSURE', 54, 182, 'amber', as('mainLow')), lamp('low2F', 'LOW\nPRESSURE', 96, 182, 'amber', as('mainLow')), lamp('low2A', 'LOW\nPRESSURE', 132, 182, 'amber', as('mainLow')),
  sw('pump1A', '1 AFT', 18, 212, OFF_ON, as('mainPump')), sw('pump1F', '1 FWD', 54, 212, OFF_ON, as('mainPump')), sw('pump2F', '2 FWD', 96, 212, OFF_ON, as('mainPump')), sw('pump2A', '2 AFT', 132, 212, OFF_ON, as('mainPump')),
], true);
// ---------------------------------------------------------------- Second column
module('fwd', 'meters', 158, 4, 146, 166, 'DC / AC METERS · BATTERY', [
  ['gauge', 'meters', '', 73, 30, { w: 116, h: 32 }],
  lamp('batDis', 'BAT\nDISCHARGE', 34, 55), lamp('trUnit', 'TR UNIT', 57, 55), lamp('elec', 'ELEC', 80, 55), push('elecMaint', 'MAINT', 122, 58),
  knob('dcSel', 'DC', 38, 92, ['STBY PWR', 'BAT BUS', 'BAT', 'AUX BAT', 'TR1', 'TR2', 'TR3', 'TEST']), knob('acSel', 'AC', 108, 92, ['STBY PWR', 'GRD PWR', 'GEN1', 'APU GEN', 'GEN2', 'INV', 'TEST']),
  sw('bat', 'BAT', 30, 142, OFF_ON, { guard: 'ON' }), sw('cabUtil', 'CAB/UTIL', 76, 142, OFF_ON), sw('ife', 'IFE/PASS SEAT', 120, 142, OFF_ON),
], true);
module('fwd', 'drive', 158, 174, 146, 92, 'STANDBY POWER', [
  lamp('drive1', 'DRIVE', 24, 22, 'amber', as('drive')), lamp('stbyOff', 'STANDBY\nPWR OFF', 69, 22), lamp('drive2', 'DRIVE', 122, 22, 'amber', as('drive')),
  sw('disc1', 'DISCONNECT 1', 22, 60, ['DISCONNECT', 'NORMAL'], { guard: 'NORMAL', guardColor: 'red', rest: { DISCONNECT: 'NORMAL' }, ...as('disc') }), sw('stbyPwr', 'STANDBY', 69, 60, ['BAT', 'OFF', 'AUTO'], { guard: 'AUTO' }), sw('disc2', 'DISCONNECT 2', 116, 60, ['DISCONNECT', 'NORMAL'], { guard: 'NORMAL', guardColor: 'red', rest: { DISCONNECT: 'NORMAL' }, ...as('disc') }),
]);
const SPRUNG = { rest: { OFF: '·', ON: '·' } }, OFF_MID_ON = ['OFF', '·', 'ON'];
module('fwd', 'gens', 158, 270, 146, 172, 'GRD PWR · GENERATORS', [
  lamp('gpAvail', 'GRD POWER\nAVAILABLE', 73, 18, 'blue'), sw('gp', 'GRD PWR', 40, 46, OFF_MID_ON, SPRUNG), sw('busTrans', 'BUS TRANSFER', 104, 46, ['OFF', 'AUTO'], { guard: 'AUTO' }),
  lamp('xferOff1', 'TRANSFER\nBUS OFF', 22, 82, 'amber', as('xferOff')), lamp('xferOff2', 'TRANSFER\nBUS OFF', 124, 82, 'amber', as('xferOff')), lamp('srcOff1', 'SOURCE\nOFF', 22, 92, 'amber', as('srcOff')), lamp('srcOff2', 'SOURCE\nOFF', 124, 92, 'amber', as('srcOff')),
  lamp('genOff1', 'GEN OFF\nBUS', 22, 102, 'blue', as('genOff')), lamp('genOff2', 'GEN OFF\nBUS', 124, 102, 'blue', as('genOff')), lamp('apuGenOff', 'APU GEN\nOFF BUS', 73, 102, 'blue'),
  sw('gen1', 'GEN 1', 18, 140, OFF_MID_ON, { ...SPRUNG, ...as('gen') }), sw('apuGenL', 'APU GEN', 55, 140, OFF_MID_ON, { ...SPRUNG, ...as('apuGen') }), sw('apuGenR', 'APU GEN', 91, 140, OFF_MID_ON, { ...SPRUNG, ...as('apuGen') }), sw('gen2', 'GEN 2', 128, 140, OFF_MID_ON, { ...SPRUNG, ...as('gen') }),
], true);
module('fwd', 'apu', 158, 446, 146, 90, 'APU · L WIPER', [
  lamp('apuDoor', 'DOOR', 20, 20), lamp('apuOil', 'LOW OIL\nPRESSURE', 55, 20), lamp('apuFault', 'FAULT', 91, 20), lamp('apuSpeed', 'OVER\nSPEED', 126, 20), knob('wiperL', 'L WIPER', 104, 56, ['PARK', 'INT', 'LOW', 'HIGH'], as('wiper')),
]);
// ---------------------------------------------------------------- Third column
module('fwd', 'panelLights', 308, 4, 88, 100, 'PANEL LIGHTS', [knob('cbLight', 'CIRCUIT BREAKER', 44, 34, ['OFF', 'DIM', 'BRIGHT']), knob('panelLight', 'PANEL', 44, 74, ['OFF', 'DIM', 'BRIGHT'])]);
module('fwd', 'cooling', 308, 108, 88, 96, 'EQUIP COOLING', [
  sw('coolSup', 'SUPPLY', 24, 40, ['NORM', 'ALTN'], as('cooling')), sw('coolExh', 'EXHAUST', 64, 40, ['NORM', 'ALTN'], as('cooling')), lamp('coolSupOff', 'OFF', 24, 68, 'amber', as('coolOff')), lamp('coolExhOff', 'OFF', 64, 68, 'amber', as('coolOff')), lamp('equipSmoke', 'EQUIP\nSMOKE', 44, 84, 'amber', { source: 'M' }),
]);
module('fwd', 'emer', 308, 208, 88, 78, 'EMER EXIT LIGHTS', [lamp('notArmed', 'NOT\nARMED', 20, 42), sw('emer', '', 54, 42, ['OFF', 'ARMED', 'ON'], { guard: 'ARMED' })]);
module('fwd', 'signs', 308, 290, 88, 74, 'PASSENGER SIGNS', [sw('chime', 'NO SMOKING', 22, 45, ['OFF', 'AUTO', 'ON']), sw('belts', 'FASTEN BELTS', 64, 45, ['OFF', 'AUTO', 'ON'])]);
module('fwd', 'calls', 308, 368, 88, 64, 'CALL', [push('attend', 'ATTEND', 24, 26), push('grdCall', 'GRD CALL', 64, 26), lamp('callLight', 'CALL', 44, 52, 'blue')]);
module('fwd', 'wiper', 308, 436, 88, 100, 'R WIPER', [knob('wiperR', 'R WIPER', 44, 56, ['PARK', 'INT', 'LOW', 'HIGH'], as('wiper'))]);
// ---------------------------------------------------------------- Fourth column
module('fwd', 'window', 400, 4, 112, 84, 'WINDOW HEAT', [
  ...[['LS', 'L SIDE', 12], ['LF', 'L FWD', 33], ['RF', 'R FWD', 76], ['RS', 'R SIDE', 97]].flatMap(([k, label, x]) => [
    lamp(`winHot${k}`, 'OVER\nHEAT', Number(x), 18, 'amber', { w: 18, ...as('winHot') }), lamp(`winOn${k}`, 'ON', Number(x), 28, 'green', { w: 18, ...as('winOn') }), sw(`win${k}`, String(label), Number(x), 57, OFF_ON, as('win'))]),
  sw('winTest', 'TEST', 54.5, 57, ['OVHT', '·', 'PWR TEST'], { tight: 9, rest: { OVHT: '·', 'PWR TEST': '·' } }),
]);
module('fwd', 'probe', 400, 92, 112, 78, 'PROBE HEAT', [
  sw('probeA', 'A', 42, 46, OFF_ON, as('probe')), sw('probeB', 'B', 70, 46, OFF_ON, as('probe')),
  ...['CAPT\nPITOT', 'L ELEV\nPITOT', 'L ALPHA\nVANE', 'TEMP\nPROBE'].map((l, i) => lamp(`prA${i}`, l, 15, 22 + i * 13, 'amber', { source: 'M', ...as('probeLight') })), ...['F/O\nPITOT', 'R ELEV\nPITOT', 'R ALPHA\nVANE', 'AUX\nPITOT'].map((l, i) => lamp(`prB${i}`, l, 97, 22 + i * 13, 'amber', { source: 'M', ...as('probeLight') })),
]);
module('fwd', 'ice', 400, 174, 112, 78, 'WING · ENG ANTI-ICE', [
  lamp('wingValveL', 'L VALVE', 14, 27, 'amber', as('wingValve')), lamp('wingValveR', 'R VALVE', 38, 27, 'amber', as('wingValve')), lamp('engIce1', 'ENG\nANTI-ICE', 72, 18, 'amber', as('engIceLight')), lamp('engIce2', 'ENG\nANTI-ICE', 98, 18, 'amber', as('engIceLight')),
  lamp('cowl1', 'COWL\nVALVE', 72, 27, 'amber', as('cowl')), lamp('cowl2', 'COWL\nVALVE', 98, 27, 'amber', as('cowl')), sw('wingIce', 'WING', 26, 55, OFF_ON), sw('engAi1', 'ENG 1', 72, 55, OFF_ON, as('engAi')), sw('engAi2', 'ENG 2', 95, 55, OFF_ON, as('engAi')),
]);
module('fwd', 'hyd', 400, 256, 112, 80, 'HYD PUMPS', [
  lamp('hotA', 'OVERHEAT', 43, 18, 'amber', { w: 22, ...as('hydHot') }), lamp('hotB', 'OVERHEAT', 69, 18, 'amber', { w: 22, ...as('hydHot') }), ...[['hydE1', 15, 'ENG 1', 'hydEng'], ['hydL2', 43, 'ELEC 2', 'hydElec'], ['hydL1', 69, 'ELEC 1', 'hydElec'], ['hydE2', 95, 'ENG 2', 'hydEng']].flatMap(([id, x, label, text]) => [
    lamp(`${id}Low`, 'LOW\nPRESSURE', Number(x), 27, 'amber', { w: 22, ...as('hydLow') }), sw(String(id), String(label), Number(x), 56, OFF_ON, as(String(text)))]),
], true);
module('fwd', 'doors', 400, 340, 112, 62, 'DOORS', ['FWD\nENTRY', 'L FWD\nOVERWING', 'R FWD\nOVERWING', 'FWD\nSERVICE', 'AFT\nENTRY', 'L AFT\nOVERWING', 'R AFT\nOVERWING', 'AFT\nSERVICE', 'FWD\nCARGO', 'EQUIP', 'AFT\nCARGO'].map((l, i) => lamp(`door${i}`, l, 15.5 + (i % 4) * 27, 20 + Math.floor(i / 4) * 14, 'amber', { source: 'M', w: 24, ...as('door') })));
module('fwd', 'cvr', 400, 406, 112, 34, 'VOICE RECORDER', [['gauge', 'cvrMic', '', 18, 21, { w: 18, h: 18 }], push('cvrErase', 'ERASE', 54, 19), push('cvrTest', 'TEST', 86, 19)]);
module('fwd', 'cabAlt', 400, 444, 112, 92, 'CABIN ALTITUDE', [
  ['gauge', 'cabAlt', '', 34, 48, { w: 56, h: 56 }], push('hornCut', 'ALT HORN CUTOUT', 88, 22), ['gauge', 'cabVs', '', 88, 64, { w: 40, h: 40 }],
]);
// ---------------------------------------------------------------- Fifth column
module('fwd', 'temp', 516, 4, 120, 130, 'AIR TEMPERATURE', [
  ['gauge', 'airTemp', '', 24, 32, { w: 34, h: 34 }], knob('airSel', 'AIR TEMP', 66, 36, ['CONT CAB', 'FWD', 'AFT', 'FWD CAB', 'AFT CAB', 'R PACK', 'L PACK'], { source: 'M' }), sw('trimAir', 'TRIM AIR', 104, 36, OFF_ON),
  ...[['zoneC', 'CONT CAB', 20], ['zoneF', 'FWD CAB', 60], ['zoneA', 'AFT CAB', 100]].flatMap(([id, label, x]) => [lamp(`${id}Light`, 'ZONE\nTEMP', Number(x), 74, 'amber', as('zoneLight')), knob(String(id), String(label), Number(x), 106, ['OFF', 'C', 'AUTO', 'W'], as('zone'))]),
]);
module('fwd', 'bleed', 516, 138, 120, 214, 'BLEED AIR · PACKS', [
  push('ovhtTest', 'OVHT TEST', 18, 26), ['gauge', 'duct', '', 60, 34, { w: 40, h: 40 }], sw('recircL', 'L RECIRC FAN', 18, 64, ['OFF', 'AUTO'], as('recirc')), sw('recircR', 'R RECIRC FAN', 99, 64, ['OFF', 'AUTO'], as('recirc')), lamp('dualBleed', 'DUAL\nBLEED', 60, 62),
  sw('packL', 'L PACK', 18, 112, ['OFF', 'AUTO', 'HIGH'], as('pack')), sw('iso', 'ISOLATION VALVE', 60, 92, ['CLOSE', 'AUTO', 'OPEN']), sw('packR', 'R PACK', 99, 112, ['OFF', 'AUTO', 'HIGH'], as('pack')),
  lamp('packLightL', 'PACK', 30, 142, 'amber', { w: 23, ...as('packLight') }), lamp('packLightR', 'PACK', 90, 142, 'amber', { w: 23, ...as('packLight') }), lamp('wbL', 'WING-BODY\nOVERHEAT', 30, 151, 'amber', { w: 23, ...as('wingBody') }), lamp('wbR', 'WING-BODY\nOVERHEAT', 90, 151, 'amber', { w: 23, ...as('wingBody') }), lamp('bleedLight1', 'BLEED', 30, 160, 'amber', { w: 23, ...as('bleedLight') }), lamp('bleedLight2', 'BLEED', 90, 160, 'amber', { w: 23, ...as('bleedLight') }),
  push('tripReset', 'TRIP RESET', 60, 146), sw('bleed1', 'BLEED 1', 18, 190, OFF_ON, as('bleed')), sw('apuBleed', 'APU BLEED', 60, 184, OFF_ON), sw('bleed2', 'BLEED 2', 99, 190, OFF_ON, as('bleed')),
], true);
module('fwd', 'press', 516, 356, 120, 180, 'CABIN PRESSURIZATION', [
  lamp('autoFail', 'AUTO FAIL', 16, 20, 'amber', { w: 25 }), lamp('offSched', 'OFF SCHED\nDESCENT', 45, 20, 'amber', { w: 25 }), lamp('altn', 'ALTN', 75, 20, 'green', { w: 25 }), lamp('manual', 'MANUAL', 104, 20, 'green', { w: 25 }),
  ['gauge', 'fltAltWin', '', 30, 48, { w: 40, h: 15 }], ['dial', 'fltAlt', 'FLT ALT', 30, 78, { min: -1000, max: 42000, step: 500 }], ['gauge', 'landAltWin', '', 30, 108, { w: 40, h: 15 }], ['dial', 'landAlt', 'LAND ALT', 30, 138, { min: -1000, max: 14000, step: 50 }],
  ['gauge', 'valve', 'VALVE', 90, 54, { w: 38, h: 28 }], sw('outflow', '', 90, 88, ['CLOSE', '·', 'OPEN'], { across: true, w: 20, h: 13, rest: { CLOSE: '·', OPEN: '·' } }), knob('pressMode', '', 90, 134, ['AUTO', 'ALTN', 'MAN'], { big: true, w: 26, h: 26 }),
]);
// ---------------------------------------------------------------- Front edge
module('fwd', 'landing', 4, 540, 182, 90, 'LANDING · TURNOFF · TAXI', [
  sw('landL', 'LANDING L', 20, 48, OFF_ON, { source: 'M', ...as('land') }), sw('landR', 'LANDING R', 56, 48, OFF_ON, { source: 'M', ...as('land') }), sw('turnL', 'TURNOFF L', 92, 48, OFF_ON, as('turnoff')), sw('turnR', 'TURNOFF R', 126, 48, OFF_ON, as('turnoff')), sw('taxi', 'TAXI', 160, 48, OFF_ON),
]);
module('fwd', 'apuSw', 190, 540, 56, 90, 'APU', [sw('apu', '', 28, 48, ['OFF', 'ON', 'START'], { rest: { START: 'ON' } })]);
const START = ['GRD', 'OFF', 'CONT', 'FLT'];
module('fwd', 'start', 250, 540, 164, 90, 'ENGINE START', [knob('start1', '1', 34, 52, START, as('engStart', { big: true, w: 26, h: 26 })), sw('ign', '', 82, 52, ['IGN L', 'BOTH', 'IGN R'], { across: true, w: 20, h: 13 }), knob('start2', '2', 130, 52, START, as('engStart', { big: true, w: 26, h: 26 }))]);
module('fwd', 'ext', 418, 540, 218, 90, 'EXTERIOR LIGHTS', [
  sw('logo', 'LOGO', 20, 48, OFF_ON), sw('position', 'POSITION', 62, 48, ['STROBE & STEADY', 'OFF', 'STEADY']), sw('beacon', 'ANTI COLLISION', 116, 48, OFF_ON), sw('wing', 'WING', 156, 48, OFF_ON), sw('well', 'WHEEL WELL', 194, 48, OFF_ON),
]);
// ---------------------------------------------------------------- Aft overhead
module('aft', 'irsDisp', 4, 4, 206, 92, 'IRS DISPLAY', [
  ['gauge', 'irsDisplay', '', 70, 24, { w: 110, h: 20 }], knob('dsplSel', 'DSPL SEL', 38, 66, ['TK/GS', 'PPOS', 'WIND', 'HDG/STS']), sw('sysDspl', 'SYS DSPL', 98, 66, ['L', 'R'], { source: 'M', across: true, w: 20, h: 13 }), ['gauge', 'irsKeys', '', 166, 50, { source: 'M', w: 58, h: 66 }],
]);
module('aft', 'irsMode', 4, 100, 206, 114, 'IRS MODE', [
  ...[['L', 30], ['R', 110]].flatMap(([k, x]) => [lamp(`align${k}`, 'ALIGN', Number(x), 22, 'white', as('align')), lamp(`onDc${k}`, 'ON DC', Number(x) + 25, 22, 'amber', as('onDc')), lamp(`irsFault${k}`, 'FAULT', Number(x), 32, 'amber', as('irsFault')), lamp(`dcFail${k}`, 'DC FAIL', Number(x) + 25, 32, 'amber', as('dcFail')),
    knob(`irs${k}`, String(k), Number(x) + 12, 76, ['OFF', 'ALIGN', 'NAV', 'ATT'], as('irs', { w: 26, h: 26, big: true }))]),
  lamp('gps', 'GPS', 184, 30), lamp('ils', 'ILS', 184, 42), lamp('gls', 'GLS', 184, 54),
]);
module('aft', 'jam', 4, 218, 206, 78, 'ELEVATOR JAM LANDING ASSIST', [lamp('assist', 'ASSIST\nON', 60, 44), sw('jam', '', 110, 44, OFF_ON, { source: 'M', guard: 'OFF' })]);
module('aft', 'le', 214, 4, 212, 144, 'LE DEVICES', [
  ...Array.from({ length: 8 }, (_, i) => { const x = i < 4 ? 16 + i * 21.5 : 131.5 + (i - 4) * 21.5; return [lamp(`slatT${i + 1}`, 'TRANSIT', x, 34, 'amber', { source: 'M', w: 20, ...as('leLight') }), lamp(`slatE${i + 1}`, 'EXT', x, 44, 'green', { source: 'M', w: 20, ...as('leLight') }), lamp(`slatF${i + 1}`, 'FULL EXT', x, 54, 'green', { source: 'M', w: 20, ...as('leLight') })]; }).flat(),
  ...Array.from({ length: 4 }, (_, i) => { const x = i < 2 ? 58 + i * 22 : 132 + (i - 2) * 22; return [lamp(`flapT${i + 1}`, 'TRANSIT', x, 86, 'amber', { source: 'M', w: 20, ...as('leLight') }), lamp(`flapE${i + 1}`, 'EXT', x, 96, 'green', { source: 'M', w: 20, ...as('leLight') })]; }).flat(), push('leTest', 'TEST', 106, 122),
]);
module('aft', 'gear', 214, 152, 212, 62, 'LANDING GEAR', [lamp('gearL', 'LEFT\nGEAR', 70, 44, 'green', as('gear')), lamp('gearN', 'NOSE\nGEAR', 106, 28, 'green', as('gear')), lamp('gearR', 'RIGHT\nGEAR', 142, 44, 'green', as('gear'))]);
module('aft', 'elt', 214, 218, 212, 78, 'ELT · DOME · INTERPHONE · MAINT', [
  lamp('eltLight', 'ELT', 18, 44), sw('eltSw', 'ELT', 46, 44, ['ARM', 'ON'], { guard: 'ARM', guardColor: 'red' }), sw('dome', 'DOME', 92, 44, ['DIM', 'OFF', 'BRIGHT']), sw('service', 'SERVICE INTPH', 142, 44, OFF_ON, { source: 'M' }), lamp('maint', 'MAINT', 190, 44),
]);
module('aft', 'eng', 430, 4, 206, 92, 'ENGINE', [
  ...[[1, 20], [2, 120]].flatMap(([n, x]) => [lamp(`rev${n}`, 'REVERSER\nCOMMAND', Number(x), 20, 'amber', { source: 'M', ...as('revCommand') }), lamp(`revAir${n}`, 'REVERSER\nAIR/GRD', Number(x) + 23, 20, 'amber', { source: 'M', ...as('revAir') }), lamp(`revLim${n}`, 'REVERSER\nLIMITED', Number(x) + 46, 20, 'amber', { source: 'M', ...as('revLimited') }), lamp(`engCtl${n}`, 'ENGINE\nCONTROL', Number(x) + 23, 30, 'amber', as('engCtl')),
    lamp(`eecOn${n}`, 'ON', Number(x) + 8, 56, 'white', { w: 18, ...as('eecOn') }), lamp(`eecAlt${n}`, 'ALTN', Number(x) + 8, 65, 'amber', { w: 18, ...as('eecAlt') }), ['button', `eec${n}`, `EEC ${n}`, Number(x) + 38, 60, { latch: true, positions: ['ON', 'ALTN'], guard: 'ON', ...as('eec') }]]),
]);
module('aft', 'oxy', 430, 100, 206, 88, 'OXYGEN', [['gauge', 'crewOxy', '', 44, 48, { w: 50, h: 50 }], lamp('passOxyLight', 'PASS OXY\nON', 104, 48), sw('passOxy', 'PASS OXYGEN', 154, 48, ['NORMAL', 'ON'], { guard: 'NORMAL', guardColor: 'red' })]);
module('aft', 'warn', 430, 192, 206, 104, 'FLIGHT RECORDER · WARNING TESTS', [
  lamp('recOff', 'OFF', 26, 30), sw('recorder', 'RECORDER', 26, 64, ['TEST', 'NORMAL'], { guard: 'NORMAL' }), push('mach1', 'MACH TEST 1', 92, 32, as('machTest')), push('mach2', 'MACH TEST 2', 154, 32, as('machTest')), push('stall1', 'STALL TEST 1', 92, 72, as('stallTest')), push('stall2', 'STALL TEST 2', 154, 72, as('stallTest')),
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
