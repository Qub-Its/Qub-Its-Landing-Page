// Connected controllers. The browser shows them only after a button has been pressed with the page visible.
/** @param {() => ArrayLike<Gamepad|null>} getGamepads */
export function createPads(getGamepads) {
  /** @type {Gamepad[]} */
  const pads = [];
  let count = 0, ids = /** @type {string[]} */ ([]);
  return {
    pads,
    /** Refreshes `pads`. @returns {boolean} whether a controller has appeared or disappeared */
    read() {
      pads.length = 0;
      let list = null;
      try { list = getGamepads(); } catch { /* the page is not allowed to use controllers */ }
      if (list) for (let i = 0; i < list.length; i++) { const p = list[i]; if (p?.connected) pads.push(p); }
      let changed = pads.length !== count;
      for (let i = 0; i < pads.length && !changed; i++) changed = pads[i].id !== ids[i];
      if (changed) { count = pads.length; ids = pads.map((p) => p.id); }
      return changed;
    },
  };
}
