// Working an overhead panel: what a tap, a press or a button of the card does to it, with its clicks and warnings. Shared by
// the simulator and the study page; each one draws the state in its own way.
import { isMomentary, isPush } from './panel.js';
import { clickOf } from './sound.js';

/** How long a tap keeps a sprung switch, or a test, before letting it go, ms. */
export const BACK = { switch: 700, button: 1500 };

/** @param {import('./kit.js').Kit} kit @param {{ preset?: string, play?: (id: import('./sound.js').Sound) => void, quiet?: () => void, playing?: () => string|null, moved?: (id: string, to: string|number) => void }} [on] moved: after each move made by the visitor */
export function deskOf(kit, { preset = kit.ready, play = () => {}, quiet = () => {}, playing = () => null, moved = () => {} } = {}) {
  const { O, P: { BY_ID } } = kit;
  let grabbed = /** @type {string|null} */ (null), back = /** @type {{ id: string, at: number }|null} */ (null), turning = 0;
  const desk = {
    s: O.createOverhead(preset),
    /** Something has to be drawn again. */ changed: true,
    /** Lets go of whatever is being pressed. */
    settle() { for (const id of [back?.id, grabbed]) if (id && O.release(desk.s, id)) { play(clickOf(BY_ID[id])); if (!kit.keeps(id)) quiet(); desk.changed = true; } back = grabbed = null; turning = 0; },
    /** @param {string} id @param {string|number|null} next @returns {boolean} whether it moved */
    to(id, next) {
      if (next === null) return false;
      desk.settle();
      if (!O.move(desk.s, id, next)) return false;
      desk.changed = true; const item = BY_ID[id]; play(clickOf(item));
      const noise = kit.noise(item, next, playing(), desk.s); if (noise === 'quiet') quiet(); else if (noise) play(noise);
      moved(id, next);
      return true;
    },
    /** @param {string} id @param {boolean} open */
    cover(id, open) { desk.settle(); if (O.guard(desk.s, id, open)) { play('guard'); desk.changed = true; } },
    /** Moves to a position, and lets it go after a while if it is sprung. @param {string} id @param {string|number|null} next */
    set(id, next) { const done = desk.to(id, next); if (done && O.sprung(desk.s, id)) back = { id, at: performance.now() + (isPush(BY_ID[id]) ? BACK.button : BACK.switch) }; return done; },
    /** A tap: opens a closed guard, or moves the control one step. @param {string} id @param {number} dir */
    tap(id, dir) { if (BY_ID[id].guard && !desk.s.guards[id]) desk.cover(id, true); else desk.set(id, O.towards(desk.s, id, dir)); },
    /** The start of a long press. @param {string} id @param {number} dir @returns {boolean} whether the control stays held */
    hold(id, dir) {
      const i = BY_ID[id];
      if (i.kind === 'light' || i.kind === 'gauge' || (i.guard && !desk.s.guards[id])) return false;
      const next = O.towards(desk.s, id, dir);
      if (next === null || !(i.kind === 'dial' || (isPush(i) ? isMomentary(i) : i.rest?.[String(next)] !== undefined))) return false;
      desk.to(id, next); grabbed = id; turning = i.kind === 'dial' ? dir : 0; return true;
    },
    /** A held knob goes on turning. */
    repeat() { if (!grabbed || !turning) return; const id = grabbed, d = turning; desk.to(id, O.towards(desk.s, id, d)); grabbed = id; turning = d; },
    /** @param {string} [to] */
    reset(to = kit.ready) { desk.settle(); quiet(); desk.s = O.createOverhead(to); desk.changed = true; },
    /** Once per frame. @param {number} now @param {number} dt s */
    tick(now, dt) { if (back && now >= back.at) desk.settle(); O.advance(desk.s, dt); },
  };
  return desk;
}
