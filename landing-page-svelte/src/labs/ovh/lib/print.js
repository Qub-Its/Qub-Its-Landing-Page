// Sheets of the overhead to print (pure): each one is an SVG measured in millimetres of paper.
import { controlShapes, engraving, svg } from '../../shared/overhead/engraving.js';

/** @typedef {'fwd'|'aft'} PlateId */
/** @typedef {{ plates: PlateId[], paper: 'a4'|'a3'|'poster', ink: boolean, numbers: boolean }} Options */
/** @typedef {{ w: number, h: number, body: string }} Sheet */
const GAP = 10, MARGIN = 10, HEAD = 9, FOOT = 8;
export const PAPER = { a4: [210, 297], a3: [297, 420] };
const esc = (/** @type {string} */ s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** @param {import('../../shared/overhead/kit.js').Kit & { rows: Record<'all'|PlateId, number> }} kit rows = rows of sheets of the poster */
export function createPrint(kit) {
  const { P: { BY_ID, CONTROLS, GAUGES, ITEMS, MODULES, PLATES }, O: { createOverhead, gauges, PRESETS } } = kit;
  /** Numbers of the key: things with the same name in the same module share one. */
  const NUMBERS = (() => {
    const of = /** @type {Record<string, number>} */ ({}), list = /** @type {{ n: number, item: import('../../shared/overhead/panel.js').Item, module: string, times: number }[]} */ ([]);
    for (const m of MODULES) for (const i of ITEMS) {
      if (i.module !== m.id) continue;
      let e = list.find((q) => q.item.module === m.id && q.item.text === i.text && q.item.label === i.label && i.kind !== 'gauge');
      if (e) e.times++; else list.push((e = { n: list.length + 1, item: i, module: m.title, times: 1 })); of[i.id] = e.n;
    }
    return { of, list };
  })();

  /** One plate, with its switches as for takeoff. @param {PlateId} plate @param {Options} o */
  function drawing(plate, o) {
    const look = { ink: o.ink, paper: true, names: !o.numbers }, set = PRESETS[kit.ready], faces = gauges(createOverhead(kit.ready));
    let out = svg(engraving(kit.P, plate, look)) + svg(CONTROLS.filter((c) => c.plate === plate).flatMap((c) => controlShapes(c, set[c.id], true, look)));
    for (const g of GAUGES) if (g.plate === plate) out += `<g transform="translate(${g.x} ${g.y})">${svg(kit.face(g, faces).map((s) => (!o.ink ? s : s.t === 'text' ? { ...s, fill: '#111111' } : s.t === 'line' ? { ...s, stroke: '#111111' } : { ...s, fill: '#ffffff', stroke: '#111111', sw: 0.3 })))}</g>`;
    if (o.numbers) out += svg(ITEMS.filter((i) => i.plate === plate).flatMap((i) => [/** @type {any} */ ({ t: 'circle', x: i.x, y: i.y, r: 4.1, fill: '#ffffff', stroke: '#111111', sw: 0.4 }), { t: 'text', s: String(NUMBERS.of[i.id]), x: i.x, y: i.y, size: 4, fill: '#111111', max: 7 }]));
    return out;
  }
  /**
   * @param {Options} o @param {{ title: string, plates: Record<PlateId, string>, notice: string, tile: (row: number, col: number, rows: number, cols: number) => string }} words
   * @returns {{ defs: string, sheets: Sheet[], page: string, scale: number, letter: number }} defs = the drawing that all the sheets use; page = size for @page; scale = mm of paper per mm of panel; letter = height of the smallest letters on paper, mm
   */
  function makeSheets(o, words) {
    // The aft plate is above, as on the ceiling when the front of the aircraft is at the bottom.
    const order = /** @type {PlateId[]} */ (['aft', 'fwd'].filter((p) => o.plates.includes(/** @type {PlateId} */ (p)))), W = PLATES.fwd.w; let H = 0, defs = '';
    const at = order.map((p) => { const y = H; H += PLATES[p].h + GAP; defs += `<g transform="translate(0 ${y})">${drawing(p, o)}</g>`; return y; }); H -= GAP;
    const sheets = /** @type {Sheet[]} */ ([]), name = (/** @type {PlateId[]} */ list) => `${words.title} · ${list.map((p) => words.plates[p]).join(' + ')}`;
    const text = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ size, anchor = 'start') => `<text x="${x}" y="${y}" font-size="${size}" fill="#111" text-anchor="${anchor}">${esc(s)}</text>`;
    const window = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number[]} */ v) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${v.join(' ')}"><use href="#ovh-print"/></svg>`;
    let scale = 1, w = 0, h = 0;
    if (o.paper === 'poster') {
      // A4 sheets on their side, two across. The strip under each one is cut off, or covered by the next.
      [h, w] = PAPER.a4; const cols = 2, bw = w - 2 * MARGIN, bh = h - 2 * MARGIN - FOOT, rows = kit.rows[order.length === 2 ? 'all' : order[0]];
      scale = Math.min((cols * bw) / W, (rows * bh) / H); const x0 = (cols * bw - W * scale) / 2, tw = bw / scale, th = bh / scale;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const cut = `<path d="M${MARGIN} 3V${MARGIN - 2}M${MARGIN + bw} 3V${MARGIN - 2}M3 ${MARGIN}H${MARGIN - 2}M${w - 3} ${MARGIN}H${w - MARGIN + 2}M3 ${MARGIN + bh}H${MARGIN - 2}M${w - 3} ${MARGIN + bh}H${w - MARGIN + 2}" stroke="#111" stroke-width=".25"/>`;
        sheets.push({ w, h, body: window(MARGIN, MARGIN, bw, bh, [c * tw - x0 / scale, r * th, tw, th]) + cut + text(words.tile(r + 1, c + 1, rows, cols), MARGIN, MARGIN + bh + 5, 3.4) + text(words.notice, w - MARGIN, MARGIN + bh + 5, 2.5, 'end') });
      }
    } else {
      const groups = o.paper === 'a4' ? order.map((p) => [p]) : [order], wide = order.length === 1 && order[0] === 'aft'; [w, h] = PAPER[o.paper]; if (wide) [w, h] = [h, w];
      const bw = w - 2 * MARGIN, bh = h - 2 * MARGIN - HEAD - FOOT; scale = Infinity;
      for (const g of groups) {
        const y = at[order.indexOf(g[0])], tall = g.reduce((a, p) => a + PLATES[p].h, 0) + GAP * (g.length - 1), k = Math.min(bw / W, bh / tall); scale = Math.min(scale, k);
        sheets.push({ w, h, body: text(name(g), MARGIN, MARGIN + 5, 5) + window((w - W * k) / 2, MARGIN + HEAD + (wide ? (bh - tall * k) / 2 : 0), W * k, tall * k, [0, y, W, tall]) + text(words.notice, MARGIN, h - MARGIN - 1, 2.8) });
      }
    }
    return { defs, sheets, page: `${w}mm ${h}mm`, scale, letter: 2.75 * 0.72 * scale };
  }
  const label = (/** @type {string} */ id) => BY_ID[id].label.replace(/\n/g, ' ');
  return { NUMBERS, makeSheets, label };
}
