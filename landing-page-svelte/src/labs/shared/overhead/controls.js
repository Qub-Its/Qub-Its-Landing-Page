// Moving the controls of any overhead (pure): guards, positions, springs and steps. What each move causes belongs to the aircraft.
import { isMomentary } from './panel.js';

/** @typedef {{ sw: Record<string, string|number>, guards: Record<string, boolean> }} State */
/** @param {Record<string, import('./panel.js').Item>} BY_ID @param {(s: any, id: string, to: string) => void} set applies a position and what follows from it @param {(s: any, id: string) => void} [let_go] what follows from letting go */
export const createControls = (BY_ID, set, let_go) => ({
  /** Opens or closes a guard. Closing it puts the control back under it. @param {any} s @param {string} id @param {boolean} open @returns {boolean} whether anything changed */
  guard(s, id, open) {
    const item = BY_ID[id];
    if (!item?.guard || s.guards[id] === open) return false;
    s.guards[id] = open;
    if (!open && !isMomentary(item) && s.sw[id] !== item.guard) set(s, id, item.guard);
    return true;
  },
  /** Moves a control to a position. A closed guard stops it. @param {any} s @param {string} id @param {string|number} to @returns {boolean} whether it moved */
  move(s, id, to) {
    const item = BY_ID[id];
    if (!item || s.sw[id] === to || (item.guard && !s.guards[id])) return false;
    if (item.kind === 'dial') { const v = Math.min(Number(item.max), Math.max(Number(item.min), Number(to))); if (!Number.isFinite(v) || v === s.sw[id]) return false; s.sw[id] = v; return true; }
    if (isMomentary(item) ? to !== 'in' && to !== 'out' : !item.positions?.includes(String(to))) return false;
    set(s, id, String(to));
    return true;
  },
  /** Lets go of a sprung control or a button. @param {any} s @param {string} id @returns {boolean} whether it moved */
  release(s, id) {
    const item = BY_ID[id]; if (!item) return false;
    const back = isMomentary(item) ? 'out' : item.rest?.[String(s.sw[id])];
    if (back === undefined || back === s.sw[id]) return false;
    s.sw[id] = back; let_go?.(s, id); return true;
  },
  /** Whether a control goes back by itself when it is let go. @param {any} s @param {string} id */
  sprung(s, id) { const item = BY_ID[id]; return !!item && (isMomentary(item) || item.rest?.[String(s.sw[id])] !== undefined); },
  /** Where a tap leads: dir −1 = up or left, 1 = down or right. With two positions either half changes it. @param {any} s @param {string} id @param {number} dir @returns {string|number|null} */
  towards(s, id, dir) {
    const item = BY_ID[id]; if (!item) return null;
    if (item.kind === 'dial') return Number(s.sw[id]) + dir * Number(item.step);
    if (isMomentary(item)) return 'in';
    const all = item.positions ?? [], i = all.indexOf(String(s.sw[id]));
    return all.length === 2 ? all[1 - i] : all[i + dir] ?? null;
  },
});
