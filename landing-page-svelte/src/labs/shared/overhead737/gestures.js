// Fingers and mouse over the panel (pure): a tap moves a control, a press holds it, a drag only moves the picture.
/** Px that a tap may wander; ms until a press counts as holding; ms before a held knob repeats, and between steps. */
export const TAP = { px: 8, hold: 180, repeat: 450, every: 110 };

/**
 * @param {{ tap: (x: number, y: number) => void, hold: (x: number, y: number) => boolean, repeat: () => void, release: () => void, pan: (dx: number, dy: number) => void, zoom: (k: number, x: number, y: number) => void }} on
 *   hold answers whether it took hold of something; every hold that did is followed by one release, however the finger goes away
 */
export function createGestures(on) {
  const fingers = /** @type {Map<number, { x: number, y: number }>} */ (new Map());
  let first = /** @type {{ id: number, x: number, y: number, t: number }|null} */ (null), state = /** @type {'idle'|'press'|'held'|'drag'} */ ('idle'), asked = false, next = 0;
  const letGo = () => { if (state === 'held') on.release(); };
  const spread = () => { const [a, b] = [...fingers.values()]; return { d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  return {
    /** @param {number} id @param {number} x @param {number} y @param {number} t */
    down(id, x, y, t) {
      if (fingers.size >= 2 && !fingers.has(id)) return;
      fingers.set(id, { x, y });
      if (fingers.size === 1) { first = { id, x, y, t }; state = 'press'; asked = false; } else { letGo(); state = 'drag'; }
    },
    move(/** @type {number} */ id, /** @type {number} */ x, /** @type {number} */ y) {
      const f = fingers.get(id); if (!f) return;
      if (state === 'press' && first && Math.hypot(x - first.x, y - first.y) > TAP.px) state = 'drag';
      if (state !== 'drag') return;
      if (fingers.size === 2) { const a = spread(); f.x = x; f.y = y; const b = spread(); on.pan(b.x - a.x, b.y - a.y); on.zoom(b.d / a.d, b.x, b.y); return; }
      on.pan(x - f.x, y - f.y); f.x = x; f.y = y;
    },
    up(/** @type {number} */ id) {
      if (!fingers.delete(id)) return;
      if (state === 'press' && first) on.tap(first.x, first.y); else letGo();
      state = fingers.size ? 'drag' : 'idle';
    },
    /** The browser took the finger away, the page lost the focus, the view closed… */
    cancel() { letGo(); fingers.clear(); state = 'idle'; },
    /** Once per frame. @param {number} t */
    tick(t) {
      if (state === 'press' && first && !asked && t - first.t >= TAP.hold) { asked = true; if (on.hold(first.x, first.y)) { state = 'held'; next = t + TAP.repeat; } }
      else if (state === 'held' && t >= next) { next = t + TAP.every; on.repeat(); }
    },
    state: () => state,
  };
}
