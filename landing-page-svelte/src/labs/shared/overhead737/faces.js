// Faces of the gauges and windows of the 737's overhead (pure): shapes centred on (0, 0), mm.
import { GLASS, INK, roundGauge, scale, text, WHITE } from '../overhead/engraving.js';

/** @typedef {import('../overhead/engraving.js').Shape} Shape */
const SEG = '#d9f2ff', DEG = Math.PI / 180;
/** Face of a gauge, centred on (0, 0). @param {import('../overhead/panel.js').Item} i @param {ReturnType<typeof import('./systems.js').gauges>} g @returns {Shape[]} */
export function gaugeShapes(i, g) {
  const box = /** @type {Shape} */ (roundGauge(i) ? { t: 'circle', x: 0, y: 0, r: i.w / 2, fill: GLASS } : { t: 'rect', x: -i.w / 2, y: -i.h / 2, w: i.w, h: i.h, r: 1.5, fill: GLASS }), R = Math.min(i.w, i.h) / 2 - 1.2, cap = /** @type {Shape} */ ({ t: 'circle', x: 0, y: 0, r: R * 0.11, fill: '#c9d1d3' });
  const digits = (/** @type {number|string} */ v, /** @type {number} */ x, /** @type {number} */ y, size = 7) => text(g.lit ? String(v) : '', x, y, size, SEG);
  switch (i.id) {
    case 'meters': {
      const m = g.meters, cell = (/** @type {string} */ l, /** @type {number|string} */ v, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ up) => [text(l, x, y + up * 6.2, 2.5, WHITE), digits(v, x, y)];
      return [box, ...cell('DC AMPS', m.dcAmps, -36, -6, -1), ...cell('CPS FREQ', m.hz, 36, -6, -1), ...cell('DC VOLTS', m.dcVolts, -36, 6, 1), ...cell('AC AMPS', m.acAmps, 0, 6, 1), ...cell('AC VOLTS', m.acVolts, 36, 6, 1)];
    }
    case 'fuelTemp': { const s = scale({ r: R, from: -60, to: 60, a0: -130, a1: 130, step: 10, each: 20 }); return [box, ...s.out, text('°C', 0, R * 0.45, 2.8, WHITE), text('FUEL TEMP', 0, R * 0.78, 2.3, WHITE), s.needle(g.fuelTemp), cap]; }
    case 'airTemp': { const s = scale({ r: R, from: 0, to: 100, a0: -130, a1: 130, step: 10, each: 20 }); return [box, ...s.out, text('TEMP °C', 0, R * 0.6, 2.6, WHITE), s.needle(g.airTemp), cap]; }
    case 'duct': { const s = scale({ r: R, from: 0, to: 80, a0: -130, a1: 130, step: 10, each: 20 }); return [box, ...s.out, text('DUCT', 0, R * 0.36, 2.6, WHITE), text('PRESS PSI', 0, R * 0.86, 2.6, WHITE), s.needle(g.left), { ...s.needle(g.right, '#9fb4bd', 0.7) }, text('L', -R * 0.85, R * 0.85, 2.6, WHITE), text('R', R * 0.85, R * 0.85, 2.6, '#9fb4bd'), cap]; }
    case 'cabAlt': { // outside: pressure difference; inside: cabin altitude
      const d = scale({ r: R, from: 0, to: 10, a0: -150, a1: 150, step: 0.5, each: 1 }), a = scale({ r: R * 0.56, from: 0, to: 50, a0: -150, a1: 150, step: 5, each: 10 });
      return [box, ...d.out, ...a.out, text('DIFF PRESS PSI', 0, R * 0.92, 2.5, WHITE), text('CABIN', 0, -R * 0.2, 2.1, WHITE), text('1000 FT', 0, R * 0.2, 2.1, WHITE), d.needle(g.diff, '#ffd27a', 0.9), a.needle(g.cabin / 1000, WHITE, 0.95), cap];
    }
    case 'cabVs': { const s = scale({ r: R, from: -4, to: 4, a0: -230, a1: 50, step: 0.5, each: 1, fmt: (v) => String(Math.abs(v)) }); return [box, ...s.out, text('CABIN CLIMB', 0, -R * 0.3, 2.2, WHITE), text('1000 FT/MIN', 0, R * 0.35, 2.2, WHITE), s.needle(g.cabinVs / 1000), cap]; }
    case 'crewOxy': { const s = scale({ r: R, from: 0, to: 2000, a0: -130, a1: 130, step: 100, each: 500 }); return [box, ...s.out, text('CREW', 0, R * 0.32, 2.6, WHITE), text('OXYGEN PSI', 0, R * 0.92, 2.6, WHITE), s.needle(g.crewOxy), cap]; }
    case 'valve': { const a = (-60 + 120 * g.outflow) * DEG, y = i.h / 2 - 5, r = i.h - 11; return [box, text('CLOSE', -i.w / 2 + 6, i.h / 2 - 3, 2.5, WHITE), text('OPEN', i.w / 2 - 6, i.h / 2 - 3, 2.5, WHITE), text('VALVE', 0, -i.h / 2 + 3.4, 2.5, WHITE), { t: 'line', x: 0, y, x2: Math.sin(a) * r, y2: y - Math.cos(a) * r * 0.9, stroke: WHITE, sw: 1 }, { t: 'circle', x: 0, y, r: 1.6, fill: '#c9d1d3' }]; }
    case 'fltAltWin': return [box, digits(g.fltAlt, 0, 0.3, 9)];
    case 'landAltWin': return [box, digits(g.landAlt, 0, 0.3, 9)];
    case 'irsDisplay': return [box, digits(g.irs, 0, 0.3, 11)];
    case 'irsKeys': return [box, ...['1', 'N 2', '3', 'W 4', 'H 5', 'E 6', '7', 'S 8', '9', 'ENT', '0', 'CLR'].flatMap((k, n) => { const x = (n % 3 - 1) * 18, y = (Math.floor(n / 3) - 1.5) * 15.5; return [/** @type {Shape} */ ({ t: 'rect', x: x - 7.5, y: y - 6.2, w: 15, h: 12.4, r: 1.4, fill: '#dfe4e4' }), text(k, x, y, 4, INK.dark)]; })];
    case 'cvrMic': return [box, ...Array.from({ length: 7 }, (_, n) => { const a = (n * 60) * DEG, r = n === 6 ? 0 : 4; return /** @type {Shape} */ ({ t: 'circle', x: Math.sin(a) * r, y: Math.cos(a) * r, r: 1, fill: '#59636a' }); })];
    default: return [box];
  }
}
