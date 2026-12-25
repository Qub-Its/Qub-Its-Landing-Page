// The windows of the A320's overhead whose numbers change (pure): shapes centred on (0, 0), mm. What never changes is in art.js.
import { GLASS, text } from '../overhead/engraving.js';

/** @typedef {import('../overhead/engraving.js').Shape} Shape */
const SEG = '#ffd27a', GREEN = '#7dff9b', PALE = '#d9f2ff';
/** @param {import('../overhead/panel.js').Item} i @param {ReturnType<typeof import('./systems.js').gauges>} g @returns {Shape[]} */
export function gaugeShapes(i, g) {
  if (i.still) return [];
  const box = /** @type {Shape} */ ({ t: 'rect', x: -i.w / 2, y: -i.h / 2, w: i.w, h: i.h, r: 1.5, fill: GLASS });
  if (i.id === 'adirsDisplay') return [box, text(g.adirs, 0, 0.3, 9, GREEN, 'center', i.w - 6)];
  if (i.id === 'radioActive' || i.id === 'radioStby') return [box, text(!g.radio ? '' : i.id === 'radioActive' ? '118.100' : '121.500', 0, 0.4, 7, SEG)];
  if (i.id === 'loadScreen') return [box, text(g.lit ? 'SYSTEM' : '', -16, 0, 4.4, '#7fc79a')];
  // The voltmeters are joined to the batteries: they read with everything off.
  return [box, text(g[/** @type {'volts1'|'volts2'} */ (i.id)].toFixed(1), -2, 0.3, 7.5, PALE), text('V', i.w / 2 - 3, 0.6, 3.6, PALE)];
}
