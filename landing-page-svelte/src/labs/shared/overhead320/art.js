// The panels of the A320 overhead that are only drawn: audio, radio, keyboard, breakers, door and data loading (pure). Shapes in
// mm from the corner of their module; panel.js engraves them on the plate, because nothing on them ever changes.
/** @typedef {any} Shape */
const KEY = '#1c2226', EDGE = '#8b969b', GLASS = '#101417', SEG = '#ffd27a', GREEN = '#4fbf6a', DARK = '#14191c';
const word = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, size = 2.6, fill = '') => ({ t: 'text', s, x, y, size, ...(fill ? { fill } : {}) });
const key = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, fill = KEY) => ({ t: 'rect', x: x - w / 2, y: y - h / 2, w, h, r: 1, fill, stroke: EDGE, sw: 0.4 });
const knob = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) => [{ t: 'circle', x, y, r, fill: '#2b3236', stroke: EDGE, sw: 0.5 }, { t: 'line', x, y, x2: x, y2: y - r + 0.6, stroke: '#f2f5f5', sw: 0.7 }];
const light = (/** @type {number} */ x, /** @type {number} */ y) => ({ t: 'rect', x: x - 1.6, y: y - 0.7, w: 3.2, h: 1.4, r: 0.3, fill: '#3c464c' });

/** Audio control panel: keys to talk, knobs to listen. @returns {Shape[]} */
export const audio = () => [
  ...['VHF1', 'VHF2', 'VHF3', 'HF1', 'HF2', 'INT', 'CAB', 'PA'].flatMap((s, n) => { const x = 16 + n * 17.7; return [key(x, 21, 13, 13), light(x, 16.8), light(x, 25.2), word(s, x, 21, 3), ...knob(x, 41, 5.4), word(s, x, 50, 2.5)]; }),
  key(17, 68, 9, 15), word('INT', 17, 57.6), word('RAD', 17, 78.6), { t: 'circle', x: 17, y: 65, r: 2.4, fill: EDGE },
  ...['VOR1', 'VOR2', 'MKR', 'ILS', 'MLS', 'ADF1', 'ADF2'].flatMap((s, n) => { const x = 35 + n * 17.3; return [...knob(x, 66, 5.4), word(s, x, 75, 2.5)]; }),
  key(60, 90, 24, 9), word('VOICE ONLY', 60, 90), key(98, 90, 20, 9), word('RESET', 98, 90),
];
/** Radio management panel. @returns {Shape[]} */
export const radio = () => [
  key(38, 20, 44, 13, GLASS), word('118.100', 38, 20.4, 7, SEG), word('ACTIVE', 38, 30), key(118, 20, 44, 13, GLASS), word('121.500', 118, 20.4, 7, SEG), word('STBY/CRS', 118, 30), key(78, 20, 13, 11), word('< >', 78, 20, 4),
  ...['VHF1', 'VHF2', 'VHF3', 'HF1', 'HF2', 'AM'].flatMap((s, n) => { const x = 15 + (n % 3) * 17, y = 42 + Math.floor(n / 3) * 15; return [key(x, y, 13, 10), word(s, x, y - 0.6, 3), light(x, y + 3)]; }),
  { t: 'rect', x: 6, y: 66, w: 116, h: 19, r: 1.5, fill: '#2f3a42', stroke: EDGE, sw: 0.4 },
  ...['NAV', 'VOR', 'ILS', 'MLS', 'ADF', 'BFO'].flatMap((s, n) => { const x = 16 + n * 19; return [key(x, 75.5, 13, 10), word(s, x, 75, 3), light(x, 78.6)]; }),
  ...knob(118, 49, 11), ...knob(118, 49, 6.4), key(139, 76, 9, 13), word('ON', 139, 66.8), word('OFF', 139, 85.4), word('SEL', 78, 40), light(78, 44),
];
/** Keyboard of the inertial units. @returns {Shape[]} */
export const keyboard = () => ['1', 'N 2', '3', 'W 4', 'H 5', 'E 6', '7', 'S 8', '9', 'ENT', '0', 'CLR'].flatMap((s, n) => { const x = 109 + (n % 3) * 16, y = 19.5 + Math.floor(n / 3) * 13.6; return [key(x, y, 13.4, 11, '#dfe4e4'), word(s, x, y, 4, DARK)]; });
/** Rows of circuit breakers, from the back of the aircraft to the front: letter, and [name, first column, last one]. @type {[string, [string, number, number][]][]} */
const ROWS = [
  ['HA', [['OXYGEN', 1, 8], ['COM', 9, 12]]], ['H', [['LIGHTING', 3, 8], ['ELEC', 10, 12], ['NAV', 14, 14]]], ['G', [['COM', 1, 10], ['NAV', 11, 14]]], ['F', [['FWS', 1, 1], ['SDAC', 2, 5], ['NAV & PROBES', 6, 9], ['NAV', 10, 14]]], ['E', [['EIS', 1, 12], ['COM', 13, 14]]],
  ['D', [['ANTI ICE', 1, 4], ['AIR COND', 5, 10], ['AIR BLEED', 11, 13], ['HYD', 14, 14]]], ['C', [['ANTI ICE', 1, 4], ['AIR COND', 5, 8], ['L/G', 9, 10], ['HYD', 11, 14]]], ['B', [['AUTO FLT', 1, 5], ['FLIGHT CONTROLS', 6, 12], ['APU', 14, 14]]], ['A', [['ENGINE', 1, 7], ['FUEL', 8, 14]]],
];
/** Circuit breakers; the green ones are watched by the warning computer. Which ones are green is only an example. @returns {Shape[]} */
export const breakers = () => {
  const at = (/** @type {number} */ c) => 24 + (c - 1) * 20.4;
  return [...ROWS.flatMap(([letter, groups], r) => { const y = 38 + r * 43; return [word(letter, 9, y, 4), word(letter, 303, y, 4),
    ...groups.flatMap(([name, a, b]) => [{ t: 'line', x: at(a) - 7, y: y - 11, x2: at(b) + 7, y2: y - 11, stroke: '#c9d1d3', sw: 0.4 }, word(name, (at(a) + at(b)) / 2, y - 15, 3)]),
    { t: 'rect', x: 15, y: y - 8, w: 282, h: 16, r: 1, fill: '#2f3a42' },
    ...Array.from({ length: 14 }, (_, n) => { const on = groups.some(([, a, b]) => n + 1 >= a && n + 1 <= b); return on ? [{ t: 'circle', x: at(n + 1), y, r: 5.4, fill: DARK, stroke: (n * 5 + r * 3) % 7 < 3 ? GREEN : EDGE, sw: 1.1 }, word(['3', '3', '5', '7½', '3', '10'][(n * 3 + r) % 6], at(n + 1), y, 3.4, '#f2f5f5')] : [{ t: 'circle', x: at(n + 1), y, r: 4.6, fill: '#3c464c', stroke: EDGE, sw: 0.4 }]; }).flat()]; }),
    ...Array.from({ length: 14 }, (_, n) => word(String(n + 1), at(n + 1), 396, 3.4))];
};
/** Plates without controls: [x, y, w, h] on the plate, for the module whose corner is at (ox, oy). @param {number[][]} list @param {number} ox @param {number} oy @returns {Shape[]} */
export const covers = (list, ox, oy) => list.flatMap(([x, y, w, h]) => [{ t: 'rect', x: x - ox, y: y - oy, w, h, r: 2, fill: '#566675', stroke: '#1d252b', sw: 0.6 }, ...[[4, 4], [w - 4, 4], [4, h - 4], [w - 4, h - 4]].map(([a, b]) => ({ t: 'circle', x: x - ox + a, y: y - oy + b, r: 1.7, fill: EDGE, stroke: '#2a3339', sw: 0.5 }))]);
/** Glass of a lamp. @param {number} x @param {number} y @returns {Shape[]} */
export const lampGlass = (x, y) => [{ t: 'circle', x, y, r: 25, fill: DARK, stroke: EDGE, sw: 0.5 }, { t: 'circle', x, y, r: 18, fill: '#c9d1d3', stroke: EDGE, sw: 0.5 }, ...[5, 10, 14].map((r) => ({ t: 'circle', x, y, r, stroke: '#8b969b', sw: 0.5 }))];
const spot = (/** @type {number} */ x, /** @type {number} */ y) => ({ t: 'circle', x, y, r: 2.4, fill: '#3c464c', stroke: EDGE, sw: 0.4 });
/** Status of the cockpit door. @returns {Shape[]} */
export const door = () => [word('STRIKE', 22, 15, 3), word('CKPT DOOR CONT', 78, 29, 3.6), word('CHAN', 134, 15, 3), ...['TOP', 'MID', 'BOT'].flatMap((s, n) => [spot(14, 22 + n * 9), word(s, 26, 22 + n * 9, 3)]), ...['1', '2'].flatMap((s, n) => [spot(130, 24 + n * 12), word(s, 140, 24 + n * 12, 3)])];
/** Data loading selector. @returns {Shape[]} */
export const loading = () => [...['NEXT', 'PREV', 'SEL CTL'].flatMap((s, n) => [key(20, 25 + n * 19, 20, 12), word(s, 20, 25 + n * 19, 3)]), key(78, 40, 72, 18, GLASS), word('SYSTEM', 62, 40, 4.4, '#7fc79a'), key(136, 40, 9, 15), word('ON', 136, 28), word('OFF', 136, 52)];
