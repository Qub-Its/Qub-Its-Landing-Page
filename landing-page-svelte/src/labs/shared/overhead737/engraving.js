// The fixed drawing of the overhead (plates, titles, labels, dark lights) and the faces of its gauges, as a list of simple
// shapes in millimetres (pure). `paint` puts them on a canvas; the study page can turn the same list into SVG.
import { GAUGES, ITEMS, MODULES, PLATES } from './panel.js';

/**
 * @typedef {{ t: 'rect', x: number, y: number, w: number, h: number, r?: number, fill?: string, stroke?: string, sw?: number }
 *   | { t: 'circle', x: number, y: number, r: number, fill?: string, stroke?: string, sw?: number }
 *   | { t: 'line', x: number, y: number, x2: number, y2: number, stroke: string, sw: number }
 *   | { t: 'text', s: string, x: number, y: number, size: number, fill: string, anchor?: 'left'|'center'|'right', max?: number }} Shape
 */
const INK = { dark: '#1a2126', light: '#f2f5f5' }, PLATE = { back: '#39444d', dark: '#566675', pale: '#aab4b8' }, GLASS = '#101417', FAINT = '#6b7274';
/** Lit lights: background and letters. */
export const LIT = { amber: ['#a86200', '#ffe9b8'], blue: ['#1766b0', '#dff1ff'], green: ['#12813f', '#dcffe6'], white: ['#c9d1d3', '#14191c'] };
const DEG = Math.PI / 180;
/** Colours of the letters on paper: bright on the dark lights, dark on the white ones. */
const PAPER = { amber: ['#ffb84d', '#8a5200'], blue: ['#7cc0ff', '#0b4f96'], green: ['#5fe08f', '#0b6b33'], white: ['#ffffff', '#111111'] };
/** @typedef {{ names?: boolean, ink?: boolean, paper?: boolean }} Look  names: labels and positions; ink: white plates that save ink; paper: the lights keep the colour of their letters */

/** Angles of the positions of a rotary control, deg clockwise from the top. @param {number} n */
export function dialAngles(n) { const step = Math.min(42, 280 / Math.max(1, n - 1)); return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step); }
const text = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ size, /** @type {string} */ fill, /** @type {'left'|'center'|'right'} */ anchor = 'center', /** @type {number} */ max = 0) => /** @type {Shape} */ ({ t: 'text', s, x, y, size, fill, anchor, ...(max ? { max } : {}) });
/** A label of one or two lines around a centre. */
const lines = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ size, /** @type {string} */ fill, /** @type {number} */ max) => s.split('\n').map((l, i, all) => text(l, x, y + (i - (all.length - 1) / 2) * size * 1.12, size, fill, 'center', max));

/** @param {import('./panel.js').Item} i centred on (x, y) @param {boolean} lit @returns {Shape[]} */
export function lampShapes(i, lit, x = i.x, y = i.y, /** @type {Look} */ o = {}) {
  const c = i.color ?? 'amber', [bg, ink] = lit ? LIT[c] : o.ink ? ['#ffffff', PAPER[c][1]] : [GLASS, o.paper ? PAPER[c][0] : FAINT];
  return [{ t: 'rect', x: x - i.w / 2, y: y - i.h / 2, w: i.w, h: i.h, r: 0.7, fill: bg, stroke: o.ink ? ink : '#05070a', sw: 0.5 }, ...o.names === false ? [] : lines(i.label, x, y, i.label.includes('\n') ? 2.75 : 3.3, ink, i.w - 1.6)];
}

/** A dial with needles; the others are windows. @param {import('./panel.js').Item} i */
export const roundGauge = (i) => i.kind === 'gauge' && i.w === i.h && i.w >= 28;

/** Everything fixed on a plate. @param {import('./panel.js').PlateId} plate @param {Look} [o] @returns {Shape[]} */
export function engraving(plate, o = {}) {
  const out = /** @type {Shape[]} */ ([{ t: 'rect', x: 0, y: 0, w: PLATES[plate].w, h: PLATES[plate].h, fill: o.ink ? '#ffffff' : PLATE.back }]);
  for (const m of MODULES) {
    if (m.plate !== plate) continue;
    const ink = m.pale || o.ink ? INK.dark : INK.light;
    out.push({ t: 'rect', x: m.x, y: m.y, w: m.w, h: m.h, r: 2, fill: o.ink ? '#ffffff' : m.pale ? PLATE.pale : PLATE.dark, stroke: '#1d252b', sw: 0.6 }, text(m.title, m.x + m.w / 2, m.y + 4.6, 3.6, ink, 'center', m.w - 12));
    if (!o.ink) { // bevelled edge: light from the upper left
      const e = 0.9, [x0, y0, x1, y1] = [m.x + e, m.y + e, m.x + m.w - e, m.y + m.h - e], hi = m.pale ? '#ffffff8c' : '#ffffff38', lo = '#00000047';
      out.push({ t: 'line', x: x0 + 1, y: y0, x2: x1 - 1, y2: y0, stroke: hi, sw: 0.7 }, { t: 'line', x: x0, y: y0 + 1, x2: x0, y2: y1 - 1, stroke: hi, sw: 0.7 }, { t: 'line', x: x0 + 1, y: y1, x2: x1 - 1, y2: y1, stroke: lo, sw: 0.8 }, { t: 'line', x: x1, y: y0 + 1, x2: x1, y2: y1 - 1, stroke: lo, sw: 0.8 });
    }
    if (!o.ink) for (const [cx, cy] of [[3.6, 3.6], [m.w - 3.6, 3.6], [3.6, m.h - 3.6], [m.w - 3.6, m.h - 3.6]]) out.push({ t: 'circle', x: m.x + cx, y: m.y + cy, r: 1.7, fill: '#8b969b', stroke: '#2a3339', sw: 0.5 }, { t: 'line', x: m.x + cx - 0.9, y: m.y + cy - 0.7, x2: m.x + cx + 0.9, y2: m.y + cy + 0.7, stroke: '#2a3339', sw: 0.5 });
    // The labels go before the lights, so that a long one never crosses a light.
    const own = ITEMS.filter((i) => i.module === m.id);
    for (const i of own) out.push(...marks(i, ink, o));
    for (const i of own) if (i.kind === 'light') out.push(...lampShapes(i, false, i.x, i.y, o)); else if (roundGauge(i)) out.push({ t: 'circle', x: i.x, y: i.y, r: i.w / 2, fill: o.ink ? '#ffffff' : GLASS, stroke: '#05070a', sw: 0.6 }); else if (i.kind === 'gauge') out.push({ t: 'rect', x: i.x - i.w / 2, y: i.y - i.h / 2, w: i.w, h: i.h, r: 1.5, fill: o.ink ? '#ffffff' : GLASS, stroke: '#05070a', sw: 0.6 });
  }
  return out;
}
/** Label and positions of a control. @param {import('./panel.js').Item} i @param {string} ink @param {Look} look @returns {Shape[]} */
function marks(i, ink, look) {
  const f = (/** @type {string} */ dark) => (look.ink ? '#ffffff' : dark), edge = look.ink ? '#111111' : undefined, out = /** @type {Shape[]} */ ([]), { x, y } = i, S = 3.1, L = 3.6;
  if (i.kind === 'toggle') {
    out.push({ t: 'circle', x, y, r: 4.4, fill: f('#23292d'), stroke: edge ?? '#7d888d', sw: look.ink ? 0.4 : 0.8 });
    if (look.names === false) return out;
    if (i.label) out.push(text(i.label, x, y - (i.across ? 8.6 : 13.2), L, ink));
    (i.positions ?? []).forEach((p, k, all) => {
      if (p === '·') return;
      if (!i.across) { const f = all.length === 2 ? (k ? 1 : -1) : k - 1; out.push(text(p, x + 7.6, y + f * (all.length === 2 ? 5.5 : 6.6), S, ink, 'left', i.tight)); return; }
      if (all.length === 3 && k === 1) out.push(text(p, x, y + 8.6, S, ink)); else out.push(text(p, x + (k ? 11.5 : -11.5), y, S, ink, k ? 'left' : 'right'));
    });
  } else if (i.kind === 'rotary') {
    const r = i.w / 2, all = i.positions ?? [];
    out.push({ t: 'circle', x, y, r: r * 0.92, fill: f('#2b3236'), stroke: edge, sw: 0.4 });
    if (look.names === false) return out;
    dialAngles(all.length).forEach((a, k) => {
      const sx = Math.sin(a * DEG), cy = -Math.cos(a * DEG);
      out.push({ t: 'line', x: x + sx * r, y: y + cy * r, x2: x + sx * (r + 1.8), y2: y + cy * (r + 1.8), stroke: ink, sw: 0.5 }, text(all[k], x + sx * (r + 3), y + cy * (r + 3.6), S, ink, Math.abs(sx) < 0.2 ? 'center' : sx > 0 ? 'left' : 'right'));
    });
    if (i.label) out.push(text(i.label, x, y + r + (all.length > 5 ? 5.6 : 4), L, ink));
  } else if (i.kind === 'dial') { out.push({ t: 'circle', x, y, r: 7, fill: f('#2b3236'), stroke: edge, sw: 0.4 }); if (look.names !== false) out.push(text(i.label, x, y + 11, L, ink)); }
  else if (i.kind === 'button') { out.push({ t: 'circle', x, y, r: 5, fill: f('#1c2125'), stroke: edge ?? '#8b969b', sw: look.ink ? 0.4 : 0.8 }); if (look.names !== false) out.push(text(i.label, x, y + 8.4, S, ink)); }
  return out;
}

/**
 * The same for the screen, taken apart so that the page can slide or turn it: what to draw as if in the middle or pointing up, and
 * how it is moved now, as CSS around the centre of the control. @param {import('./panel.js').Item} i @param {string|number} at
 */
export function movingParts(i, at) {
  const all = i.positions?.length ?? 0, n = (i.positions ?? []).indexOf(String(at)), { x, y } = i;
  if (i.kind === 'toggle') {
    const d = all === 2 ? (n ? 1 : -1) : n - 1, axis = i.across ? 'X' : 'Y';
    return [{ shapes: /** @type {Shape[]} */ ([{ t: 'line', x, y, x2: i.across ? x + 6 : x, y2: i.across ? y : y + 6, stroke: '#aeb6ba', sw: 3 }]), move: `scale${axis}(${d})` }, { shapes: /** @type {Shape[]} */ ([{ t: 'circle', x, y, r: 2.7, fill: '#eef1f1', stroke: '#0d1114', sw: 0.4 }]), move: `translate${axis}(${d * 6}px)` }];
  }
  if (i.kind === 'rotary') return [{ shapes: controlShapes({ ...i, guard: undefined, positions: ['·'] }, '·'), move: `rotate(${dialAngles(all)[n] ?? 0}deg)` }];
  if (i.kind === 'dial') return [{ shapes: controlShapes(i, 0), move: `rotate(${(Number(at) / Number(i.step)) * 15}deg)` }];
  return [{ shapes: controlShapes({ ...i, guard: undefined }, i.positions?.[0] ?? 'out'), move: at !== 'out' && n !== 0 ? 'scale(.8)' : 'scale(1)' }];
}
/** The guard: its outline, which stays, and the lid, drawn shut. @param {import('./panel.js').Item} i @returns {[Shape[], Shape[]]} */
export function guardParts(i) { const all = controlShapes(i, i.positions?.[0] ?? '', false), k = all.findIndex((q) => q.t === 'rect'), lid = all.slice(k), edge = /** @type {any} */ ({ ...lid[0] }); delete edge.fill; return [[edge], lid]; }

/** The part of a control that moves, seen from the front. @param {import('./panel.js').Item} i @param {string|number} at @param {boolean} [open] its guard @param {Look} [o] @returns {Shape[]} */
export function controlShapes(i, at, open = true, o = {}) {
  const { x, y } = i, n = (i.positions ?? []).indexOf(String(at)), all = i.positions?.length ?? 0, out = /** @type {Shape[]} */ ([]);
  const body = o.ink ? '#ffffff' : '#343b40', edge = o.ink ? '#111111' : '#0d1114', mark = o.ink ? '#111111' : '#f2f5f5';
  const pointer = (/** @type {number} */ deg, /** @type {number} */ r, /** @type {number} */ from) => { const s = Math.sin(deg * DEG), c = -Math.cos(deg * DEG); return /** @type {Shape} */ ({ t: 'line', x: x + s * r * from, y: y + c * r * from, x2: x + s * r, y2: y + c * r, stroke: mark, sw: 1.3 }); };
  if (i.kind === 'toggle') {
    const d = (all === 2 ? (n ? 1 : -1) : n - 1) * 6, [tx, ty] = i.across ? [x + d, y] : [x, y + d];
    out.push({ t: 'line', x, y, x2: tx, y2: ty, stroke: o.ink ? '#111111' : '#aeb6ba', sw: o.ink ? 1.4 : 3 }, { t: 'circle', x: tx, y: ty, r: 2.7, fill: o.ink ? '#ffffff' : '#eef1f1', stroke: edge, sw: 0.4 });
  } else if (i.kind === 'rotary') { const r = i.w * 0.4; out.push({ t: 'circle', x, y, r, fill: body, stroke: edge, sw: 0.5 }, pointer(dialAngles(all)[n] ?? 0, r * 0.95, 0.15)); }
  else if (i.kind === 'dial') out.push({ t: 'circle', x, y, r: 6, fill: body, stroke: edge, sw: 0.5 }, pointer((Number(at) / Number(i.step)) * 15, 5.6, 0.4));
  else if (i.kind === 'button') { const pressed = at !== 'out' && n !== 0; out.push({ t: 'circle', x, y, r: pressed ? 3.4 : 4.1, fill: pressed && !o.ink ? '#c9d1d3' : body, stroke: edge, sw: 0.5 }); }
  if (i.guard) {
    const colour = i.guardColor === 'red' ? '#c42a20' : o.ink || o.paper ? '#111111' : '#15191c', shut = !open && !o.paper && !o.ink;
    out.push({ t: 'rect', x: x - 5.4, y: y - 9.4, w: 10.8, h: 18.8, r: 1, stroke: colour, sw: 0.9, ...(shut ? { fill: colour } : {}) });
    if (shut) for (const q of [-5, 0, 5]) out.push({ t: 'line', x: x - 3.4, y: y + q, x2: x + 3.4, y2: y + q, stroke: '#ffffff40', sw: 0.6 });
  }
  return out;
}

// ---------------------------------------------------------------- Gauges
const WHITE = '#eef2f2', SEG = '#d9f2ff';
/** Round scale: marks, numbers and needles. @param {{ r: number, from: number, to: number, a0: number, a1: number, step: number, each: number, fmt?: (v: number) => string }} o */
function scale(o) {
  const out = /** @type {Shape[]} */ ([]), at = (/** @type {number} */ v) => (o.a0 + ((o.a1 - o.a0) * (v - o.from)) / (o.to - o.from)) * DEG;
  for (let v = o.from; v <= o.to + 1e-6; v += o.step) {
    const a = at(v), big = Math.abs(v / o.each - Math.round(v / o.each)) < 1e-6, q = big ? 0.84 : 0.91;
    out.push({ t: 'line', x: Math.sin(a) * o.r * q, y: -Math.cos(a) * o.r * q, x2: Math.sin(a) * o.r, y2: -Math.cos(a) * o.r, stroke: WHITE, sw: big ? 0.6 : 0.35 });
    if (big) out.push(text((o.fmt ?? String)(v), Math.sin(a) * o.r * 0.68, -Math.cos(a) * o.r * 0.68, o.r * 0.16, WHITE));
  }
  return { out, needle: (/** @type {number} */ v, colour = WHITE, len = 0.86) => { const a = at(Math.min(o.to, Math.max(o.from, v))); return /** @type {Shape} */ ({ t: 'line', x: -Math.sin(a) * o.r * 0.15, y: Math.cos(a) * o.r * 0.15, x2: Math.sin(a) * o.r * len, y2: -Math.cos(a) * o.r * len, stroke: colour, sw: Math.max(0.7, o.r * 0.05) }); } };
}
/** Face of a gauge, centred on (0, 0). @param {import('./panel.js').Item} i @param {ReturnType<typeof import('./systems.js').gauges>} g @returns {Shape[]} */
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
export const GAUGE_LIST = GAUGES;

/** Draws shapes on a canvas. @param {CanvasRenderingContext2D} g @param {Shape[]} shapes @param {number} k px per mm @param {number} [ox] mm at the left edge @param {number} [oy] mm at the top edge */
export function paint(g, shapes, k, ox = 0, oy = 0) {
  g.save(); g.scale(k, k); g.translate(-ox, -oy); g.textBaseline = 'middle'; g.lineCap = 'round';
  for (const s of shapes) {
    if (s.t === 'text') { if (!s.s) continue; g.fillStyle = s.fill; g.textAlign = s.anchor ?? 'center'; g.font = `600 ${s.size}px "IBM Plex Sans", "Arial Narrow", Arial, sans-serif`; if (s.max) g.fillText(s.s, s.x, s.y, s.max); else g.fillText(s.s, s.x, s.y); continue; }
    g.beginPath();
    if (s.t === 'line') { g.moveTo(s.x, s.y); g.lineTo(s.x2, s.y2); g.strokeStyle = s.stroke; g.lineWidth = s.sw; g.stroke(); continue; }
    if (s.t === 'circle') g.arc(s.x, s.y, s.r, 0, 2 * Math.PI); else if (s.r) g.roundRect(s.x, s.y, s.w, s.h, s.r); else g.rect(s.x, s.y, s.w, s.h);
    if (s.fill) { g.fillStyle = s.fill; g.fill(); }
    if (s.stroke) { g.strokeStyle = s.stroke; g.lineWidth = s.sw ?? 0.5; g.stroke(); }
  }
  g.restore();
}

const esc = (/** @type {string} */ s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const no = (/** @type {number} */ v) => String(Math.round(v * 100) / 100);
/** The same shapes as SVG. @param {Shape[]} shapes @returns {string} */
export const svg = (shapes) => shapes.map((s) => {
  if (s.t === 'text') {
    if (!s.s) return '';
    const tight = s.max && s.s.length * s.size * 0.62 > s.max ? ` textLength="${no(s.max)}" lengthAdjust="spacingAndGlyphs"` : '';
    return `<text x="${no(s.x)}" y="${no(s.y + s.size * 0.36)}" font-size="${no(s.size)}" fill="${s.fill}"${s.anchor === 'left' ? '' : ` text-anchor="${s.anchor === 'right' ? 'end' : 'middle'}"`}${tight}>${esc(s.s)}</text>`;
  }
  if (s.t === 'line') return `<path d="M${no(s.x)} ${no(s.y)}L${no(s.x2)} ${no(s.y2)}" stroke="${s.stroke}" stroke-width="${no(s.sw)}" stroke-linecap="round"/>`;
  const look = ` fill="${s.fill ?? 'none'}"${s.stroke ? ` stroke="${s.stroke}" stroke-width="${no(s.sw ?? 0.5)}"` : ''}`;
  return s.t === 'circle' ? `<circle cx="${no(s.x)}" cy="${no(s.y)}" r="${no(s.r)}"${look}/>` : `<rect x="${no(s.x)}" y="${no(s.y)}" width="${no(s.w)}" height="${no(s.h)}"${s.r ? ` rx="${no(s.r)}"` : ''}${look}/>`;
}).join('');
