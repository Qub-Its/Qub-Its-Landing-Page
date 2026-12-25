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
/** Circuit breakers; the green ones are watched by the warning computer. @returns {Shape[]} */
export const breakers = () => [
  ...['FLIGHT CONTROLS', 'NAVIGATION', 'COMMUNICATIONS', 'ELEC', 'ENGINES', 'HYDRAULICS'].flatMap((s, n) => [word(s, 57 + n * 103.6, 13, 2.8), ...(n ? [{ t: 'line', x: 5.4 + n * 103.6, y: 12, x2: 5.4 + n * 103.6, y2: 73, stroke: EDGE, sw: 0.4 }] : [])]),
  ...Array.from({ length: 3 * 54 }, (_, n) => { const c = n % 54, r = Math.floor(n / 54), x = 13.8 + c * 11.05 + Math.floor(c / 9) * 4.15, y = 24 + r * 19; return [{ t: 'circle', x, y, r: 3.5, fill: DARK, stroke: (c * 5 + r * 3) % 7 < 3 ? GREEN : EDGE, sw: 0.8 }, word(['2', '3', '5', '7½', '10', '15'][(c * 3 + r) % 6], x, y, 2.6, '#f2f5f5'), { t: 'line', x: x - 3, y: y + 6, x2: x + 3, y2: y + 6, stroke: EDGE, sw: 0.4 }]; }).flat(),
];
/** Status of the cockpit door. @returns {Shape[]} */
export const door = () => [word('STRIKE', 24, 20, 3), word('PRESS SENSOR', 76, 20, 3), { t: 'line', x: 48, y: 17, x2: 48, y2: 64, stroke: EDGE, sw: 0.4 },
  ...['TOP', 'MID', 'BOT'].flatMap((s, n) => [{ t: 'circle', x: 16, y: 31 + n * 13, r: 2.4, fill: '#3c464c', stroke: EDGE, sw: 0.4 }, word(s, 31, 31 + n * 13, 3)]),
  ...['CHAN 1', 'CHAN 2'].flatMap((s, n) => [{ t: 'circle', x: 60, y: 35 + n * 17, r: 2.4, fill: '#3c464c', stroke: EDGE, sw: 0.4 }, word(s, 80, 35 + n * 17, 3)])];
/** Data loading selector. @returns {Shape[]} */
export const loading = () => [key(52, 26, 80, 13, GLASS), word('SYSTEM', 28, 26, 4, '#7fc79a'), ...['PREV', 'NEXT', 'SEL'].flatMap((s, n) => [key(20 + n * 22, 50, 16, 11), word(s, 20 + n * 22, 50, 3)]), key(88, 50, 9, 15), word('ON', 88, 39.6), word('OFF', 88, 60.8)];
