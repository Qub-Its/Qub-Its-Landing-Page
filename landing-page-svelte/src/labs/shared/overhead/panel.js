// How an overhead panel is described, for any aircraft (pure data and look-ups). Each aircraft has its own panel.js, which
// lists its modules with `createBuilder` and is finished with `indexPanel`. Millimetres on each plate, x to the right, y towards the
// windscreen (down on paper). `source`: 'S' = read in a source, 'M' = from memory, not confirmed.

/** @typedef {'fwd'|'aft'} PlateId */
/** @typedef {'amber'|'blue'|'green'|'white'|'red'} Colour */
/** @typedef {{ id: string, plate: PlateId, x: number, y: number, w: number, h: number, title: string, pale: boolean, art?: any[] }} Module  pale = light grey plate, as the main systems of the 737 have; art = lines and words engraved on it (shapes of engraving.js, from its corner) */
/** @typedef {{ id: string, label: string, color: Colour }} Legend  one of the two lights inside a korry */
/**
 * @typedef {{ id: string, module: string, plate: PlateId, kind: 'toggle'|'rotary'|'dial'|'button'|'korry'|'light'|'gauge', label: string, x: number, y: number, w: number, h: number,
 *   source: 'S'|'M', text: string, positions?: string[], rest?: Record<string, string>, guard?: string, guardColor?: 'red'|'black', across?: boolean, latch?: boolean, tight?: number, color?: Colour, min?: number, max?: number, step?: number, big?: boolean,
 *   legends?: (Legend|null)[], pops?: boolean, called?: string, full?: string, still?: boolean, windows?: [string, number, number, number, number][] }} Item
 *   x, y = centre, on the plate; positions = from top to bottom (toggle) or clockwise (rotary); rest = where each sprung position goes back to;
 *   guard = position under the closed guard; across = the lever moves sideways; latch = the button stays; tight = room for the names of the positions, mm; text = key in content/;
 *   korry = push button with up to two lights in it, `legends` from top to bottom; pops = it comes out when it is pushed, as the FIRE ones; called = key of the word for it, when its kind does not say what it is;
 *   full = its name with the system it belongs to, when the label alone is repeated;
 *   still = its picture is part of its module's `art`, and never changes except in its `windows`: [id, x, y, w, h] from its centre
 */
/** @typedef {{ id: string, plate: PlateId, x: number, y: number, w: number, h: number, label: string, color?: Colour, of?: string }} Lamp  a light, or a legend `of` a korry */
/** @typedef {ReturnType<typeof indexPanel>} Panel */

/** Default size of each kind of item, including the travel of its lever. */
const SIZE = { toggle: [13, 20], rotary: [19, 19], dial: [15, 15], button: [11, 11], korry: [16, 16], light: [21, 8], gauge: [30, 30] };

export function createBuilder() {
  const MODULES = /** @type {Module[]} */ ([]), ITEMS = /** @type {Item[]} */ ([]);
  /** @param {PlateId} plate @param {string} id @param {number} x @param {number} y @param {number} w @param {number} h @param {string} title @param {any[][]} items [kind, id, label, x, y, extra], place inside the module @param {boolean} [pale] @param {any[]} [art] */
  function module(plate, id, x, y, w, h, title, items, pale = false, art) {
    MODULES.push({ id, plate, x, y, w, h, title, pale, ...(art ? { art } : {}) });
    for (const [kind, name, label, ix, iy, o = {}] of items) {
      const [dw, dh] = SIZE[/** @type {keyof typeof SIZE} */ (kind)];
      ITEMS.push({ id: name, module: id, plate, kind, label, x: x + ix, y: y + iy, w: dw, h: dh, source: 'S', text: name, ...o });
    }
  }
  return { MODULES, ITEMS, module };
}
export const sw = (id, label, x, y, positions, o = {}) => ['toggle', id, label, x, y, { positions, ...o }];
export const knob = (id, label, x, y, positions, o = {}) => ['rotary', id, label, x, y, { positions, ...o }];
export const lamp = (id, label, x, y, color = 'amber', o = {}) => ['light', id, label, x, y, { color, ...o }];
export const push = (id, label, x, y, o = {}) => ['button', id, label, x, y, o];
/** A switch that moves sideways. */
export const side = (id, label, x, y, positions, o = {}) => ['toggle', id, label, x, y, { positions, across: true, w: 20, h: 13, ...o }];
/** The same text for the left and the right one. */
export const as = (/** @type {string} */ text, /** @type {object} */ o = {}) => ({ text, ...o });

/** Whether an item is pushed, not turned or flicked. @param {{ kind: string }} i */
export const isPush = (i) => i.kind === 'button' || i.kind === 'korry';
/** Whether it goes back out by itself. @param {Item} i */
export const isMomentary = (i) => isPush(i) && !i.latch;
/** Whether a button is in at a position: OFF is out, and so is the normal one of those that have no OFF. @param {Item} i @param {string|number} at */
export const isIn = (i, at) => (isMomentary(i) ? at === 'in' : i.kind === 'button' ? at !== i.positions?.[0] : i.pops ? at === i.positions?.[0] : i.positions?.includes('OFF') ? at !== 'OFF' : at !== i.positions?.[0]);

/** The two halves of a korry: where each legend is. @param {Item} i @returns {Lamp[]} */
export const lampsOf = (i) => (i.legends ?? []).flatMap((l, n, all) => { if (!l) return []; const h = (i.h - 2) / all.length; return [{ ...l, plate: i.plate, x: i.x, y: i.y - i.h / 2 + 1 + h * (n + 0.5), w: i.w - 2, h: h - 0.4, of: i.id }]; });

/** Everything that is looked up in a panel. @param {Record<PlateId, { w: number, h: number }>} PLATES @param {Module[]} MODULES @param {Item[]} ITEMS */
export function indexPanel(PLATES, MODULES, ITEMS) {
  const LIGHTS = ITEMS.filter((i) => i.kind === 'light');
  return {
    PLATES, MODULES, ITEMS,
    BY_ID: /** @type {Record<string, Item>} */ (Object.fromEntries(ITEMS.map((i) => [i.id, i]))),
    LIGHTS, GAUGES: ITEMS.filter((i) => i.kind === 'gauge'),
    /** Every picture that changes: the gauges, and the windows of the panels that are only drawn. */
    SCREENS: /** @type {Item[]} */ (ITEMS.flatMap((g) => (g.kind !== 'gauge' ? [] : !g.still ? [g] : (g.windows ?? []).map(([id, x, y, w, h]) => ({ ...g, id, x: g.x + x, y: g.y + y, w, h, still: false }))))), CONTROLS: ITEMS.filter((i) => i.kind !== 'light' && i.kind !== 'gauge'),
    /** Everything that can light up: the lights and the legends. */ LAMPS: /** @type {Lamp[]} */ ([...LIGHTS, ...ITEMS.flatMap(lampsOf)]),
    /** Item under a point of a plate, mm; a small margin makes controls easier to hit. @param {PlateId} plate @param {number} x @param {number} y @param {number} [margin] @returns {Item|null} */
    itemAt(plate, x, y, margin = 3) {
      let best = null, dist = Infinity;
      for (const i of ITEMS) {
        if (i.plate !== plate) continue;
        const m = i.kind === 'light' || i.kind === 'gauge' ? 0 : margin, dx = Math.abs(x - i.x) - i.w / 2, dy = Math.abs(y - i.y) - i.h / 2;
        if (dx > m || dy > m) continue;
        const d = Math.max(0, dx) + Math.max(0, dy);
        if (d < dist) { best = i; dist = d; }
      }
      return best;
    },
    /** Module under a point of a plate. @param {PlateId} plate @param {number} x @param {number} y */
    moduleAt: (plate, x, y) => MODULES.find((m) => m.plate === plate && x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h) ?? null,
  };
}
