// Sheets of the overhead to print (pure): each one is an SVG measured in millimetres of paper.
import { controlShapes, engraving, svg } from '../../shared/overhead/engraving.js';

/** @typedef {'fwd'|'aft'} PlateId */
/** @typedef {{ plates: PlateId[], paper: 'a4'|'a3'|'poster', ink: boolean, numbers: boolean }} Options */
/** @typedef {{ w: number, h: number, body: string }} Sheet */
const GAP = 10, MARGIN = 10, HEAD = 9, FOOT = 8, KEY = 9, BAND = 42;
const INKS = /** @type {Record<string, string>} */ ({ amber: '#e08a00', white: '#ffffff', blue: '#2f8fe0', green: '#1fa65a', red: '#c42a20' });
export const PAPER = { a4: [210, 297], a3: [297, 420] };
const esc = (/** @type {string} */ s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** @param {import('../../shared/overhead/kit.js').Kit & { rows: Record<'all'|PlateId, number> }} kit rows = rows of sheets of the poster */
export function createPrint(kit) {
  const { P: { BY_ID, CONTROLS, ITEMS, SCREENS, MODULES, PLATES }, O: { createOverhead, gauges, PRESETS } } = kit;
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
    for (const g of SCREENS) if (g.plate === plate) out += `<g transform="translate(${g.x} ${g.y})">${svg(kit.face(g, faces).map((s) => (!o.ink ? s : s.t === 'text' ? { ...s, fill: '#111111' } : s.t === 'line' ? { ...s, stroke: '#111111' } : { ...s, fill: '#ffffff', stroke: '#111111', sw: 0.3 })))}</g>`;
    if (o.numbers) out += svg(ITEMS.filter((i) => i.plate === plate).flatMap((i) => [/** @type {any} */ ({ t: 'circle', x: i.x, y: i.y, r: 4.1, fill: '#ffffff', stroke: '#111111', sw: 0.4 }), { t: 'text', s: String(NUMBERS.of[i.id]), x: i.x, y: i.y, size: 4, fill: '#111111', max: 7 }]));
    return out;
  }
  /** Rectangles that a cut should not cross, in mm of the plate: letters, controls and small windows; not the lines or the plates behind. @param {PlateId} plate @returns {number[][]} */
  function blockers(plate) {
    const wide = (/** @type {any} */ q) => Math.min(q.max || Infinity, q.s.length * q.size * 0.62), left = (/** @type {any} */ q) => q.x - (q.anchor === 'left' ? 0 : q.anchor === 'right' ? wide(q) : wide(q) / 2);
    return [...engraving(kit.P, plate, { paper: true }), ...ITEMS.filter((i) => i.plate === plate && !i.still).map((i) => /** @type {any} */ ({ t: 'rect', x: i.x - i.w / 2, y: i.y - i.h / 2, w: i.w, h: i.h, much: 9 }))]
      .flatMap((q) => (q.t === 'text' ? [[left(q), q.y - q.size / 2, left(q) + wide(q), q.y + q.size / 2, 3]] : q.t === 'circle' ? [[q.x - q.r, q.y - q.r, q.x + q.r, q.y + q.r]] : q.t === 'rect' && q.w < 95 && q.h < 60 ? [[q.x, q.y, q.x + q.w, q.y + q.h, q.much ?? 3]] : []));
  }
  /** How many rectangles a cut crosses at each millimetre; a control counts for nine and a word for three. @param {number[][]} list @param {0|1} axis @param {number} size */
  const crossed = (list, axis, size) => { const out = new Array(Math.ceil(size) + 1).fill(0); for (const b of list) for (let v = Math.max(0, Math.ceil(b[axis] - 0.6)); v <= Math.min(size, b[axis + 2] + 0.6); v++) out[v] += b[4] ?? 1; return out; };
  /** Where to cut `size` mm in `n` pieces of up to `most` mm, crossing as little as possible. @param {number[]} cost @param {number} size @param {number} n @param {number} most @returns {{ cuts: number[], cost: number }} */
  function cutsOf(cost, size, n, most) {
    let row = new Map([[0, { cost: 0, cuts: [0] }]]); const end = Math.floor(size);
    for (let k = 1; k < n; k++) { const next = new Map(); for (let y = Math.max(0, Math.ceil(size - (n - k) * most)); y <= end; y++) { let best = null; for (const [from, q] of row) if (from <= y && y - from <= most && (!best || q.cost < best.cost)) best = q; if (best) next.set(y, { cost: best.cost + (y === end ? 0 : cost[y]), cuts: [...best.cuts, y] }); } row = next; }
    let best = { cost: Infinity, cuts: [0] }; for (const [from, q] of row) if (size - from <= most + 1e-6 && q.cost < best.cost) best = q;
    return { cost: best.cost, cuts: [...best.cuts, size] };
  }
  /**
   * @param {Options} o @param {{ title: string, plates: Record<PlateId, string>, notice: string, key?: { say: string, list: [string, string][] }, colours?: Record<string, string>, tile: (row: number, col: number, rows: number, cols: number) => string }} words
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
      // A4 sheets on their side, two across. What is outside the marks is cut off. The cuts go where there is least to cut, so the pieces differ in size.
      [h, w] = PAPER.a4; const cols = 2, bw = w - 2 * MARGIN, bh = h - 2 * MARGIN - FOOT, rows = kit.rows[order.length === 2 ? 'all' : order[0]], end = H, all = H + BAND;
      const list = order.flatMap((p, n) => blockers(p).map(([x0, y0, x1, y1, much]) => [x0, y0 + at[n], x1, y1 + at[n], much])); list.push([0, end + 4, W, all - 1]);
      const down = crossed(list, 1, all), most = Math.min((cols * bw) / (W + 24), (rows * bh) / all); let plan = { cost: Infinity, cuts: [0] };
      for (let k = 1; k > 0.9 && (most * k > 0.8 || plan.cost === Infinity); k -= 0.01) { const q = cutsOf(down, all, rows, bh / (most * k)); if (q.cost < plan.cost) { plan = q; scale = most * k; } }
      const { say, list: colours } = words.key ?? { say: '', list: [] }; let x = 8, y = 29;
      defs += `<g transform="translate(0 ${end})"><rect x="0" y="2" width="${W}" height="${BAND - 2}" fill="#fff"/>${text(words.title, 8, 14, 9)}${text(words.notice, W - 8, 14, 4, 'end')}${text(say, 8, 21.5, 4.4)}${colours.map(([c, name]) => { if (x > 210) { x = 8; y += 7.5; } const q = `<circle cx="${x + 2}" cy="${y}" r="2" fill="${INKS[c]}" stroke="#111" stroke-width=".4"/>${text(name, x + 6, y + 1.6, 4.4)}`; x += 14 + name.length * 2.4; return q; }).join('')}</g>`;
      for (let r = 0; r < rows; r++) {
        const [y0, y1] = [plan.cuts[r], plan.cuts[r + 1]], across = crossed(list.filter((b) => b[3] > y0 && b[1] < y1 && b[2] - b[0] < W), 0, W), half = cutsOf(across, W, cols, bw / scale).cuts;
        for (let c = 0; c < cols; c++) {
          const pw = (half[c + 1] - half[c]) * scale, ph = (y1 - y0) * scale, R = MARGIN + pw, B = MARGIN + ph;
          const cut = `<path d="M${MARGIN} 3V${MARGIN - 2}M${R} 3V${MARGIN - 2}M3 ${MARGIN}H${MARGIN - 2}M${R + 2} ${MARGIN}H${R + 7}M3 ${B}H${MARGIN - 2}M${R + 2} ${B}H${R + 7}M${MARGIN} ${B + 2}V${B + 7}M${R} ${B + 2}V${B + 7}" stroke="#111" stroke-width=".25"/>`;
          sheets.push({ w, h, body: window(MARGIN, MARGIN, pw, ph, [half[c], y0, half[c + 1] - half[c], y1 - y0]) + cut + text(words.tile(r + 1, c + 1, rows, cols), MARGIN + 2, B + 5, 3.4) + text(words.title, R - 2, B + 5, 3, 'end') });
        }
      }
    } else {
      const groups = o.paper === 'a4' ? order.map((p) => [p]) : [order], wide = order.length === 1 && order[0] === 'aft'; [w, h] = PAPER[o.paper]; if (wide) [w, h] = [h, w];
      const bw = w - 2 * MARGIN, head = HEAD + (words.key ? KEY : 0), bh = h - 2 * MARGIN - head - FOOT, key = words.key ? text(words.key.say, MARGIN, MARGIN + 10, 3) + text(words.key.list.map(([c, name]) => `${words.colours?.[c] ?? c}: ${name}`).join(' · '), MARGIN, MARGIN + 14.5, 2.6) : ''; scale = Infinity;
      for (const g of groups) {
        const y = at[order.indexOf(g[0])], tall = g.reduce((a, p) => a + PLATES[p].h, 0) + GAP * (g.length - 1), k = Math.min(bw / W, bh / tall); scale = Math.min(scale, k);
        sheets.push({ w, h, body: text(name(g), MARGIN, MARGIN + 5, 5) + key + window((w - W * k) / 2, MARGIN + head + (wide ? (bh - tall * k) / 2 : 0), W * k, tall * k, [0, y, W, tall]) + text(words.notice, MARGIN, h - MARGIN - 1, 2.8) });
      }
    }
    return { defs, sheets, page: `${w}mm ${h}mm`, scale, letter: 2.75 * 0.72 * scale };
  }
  const label = (/** @type {string} */ id) => BY_ID[id].label.replace(/\n/g, ' ');
  return { NUMBERS, makeSheets, label };
}
