// Shared input for the flight labs: keyboard, controllers, flight sticks and on-screen controls as named actions.
// Call poll() once per animation frame, before stepping the simulation.
import { parseTarget } from './actions.js';
import { createFrame, createMemory, DEFAULTS, loadStored, mergeBindings, padBindings, reassign, releaseMemory, resolve, saveStored, validate, withProfile } from './bindings.js';
import { createPads } from './gamepad.js';
import { createKeyboard } from './keyboard.js';

/** @typedef {{ device: string, type: 'axis'|'button', index: number } | { device: 'keyboard', type: 'key', code: string }} Control */

const local = () => { try { return globalThis.localStorage; } catch { return undefined; } };
const MOVED = 0.5; // travel that counts as moving an axis on purpose

/**
 * @param {{ target: any, profile?: Parameters<typeof withProfile>[1], getGamepads?: () => ArrayLike<Gamepad|null>, storage?: Pick<Storage, 'getItem'|'setItem'> }} o
 *   target = the window; profile = the lab's own default bindings
 */
export function createInput({ target, profile = {}, getGamepads = () => navigator.getGamepads?.() ?? [], storage = local() }) {
  const base = withProfile(DEFAULTS, profile);
  let stored = loadStored(storage), bindings = mergeBindings(base, stored);
  const memory = createMemory(), frame = createFrame(), idle = createFrame(), pads = createPads(getGamepads);
  /** @type {Set<() => void>} */
  const listeners = new Set();
  const changed = () => { for (const fn of listeners) fn(); };
  /** Written by the on-screen controls; `buttons` holds action ids while they are held; `taps`, those just pressed, which last until
   *  they have been read. leverUp = the finger has left the lever, whose last
   *  position still has to be read: a quick flick can end before the next frame. */
  const pointerState = { stickX: 0, stickY: 0, lookX: 0, lookY: 0, lever: /** @type {number|null} */ (null), leverUp: false, rudder: 0, buttons: /** @type {Set<string>} */ (new Set()), taps: /** @type {Set<string>} */ (new Set()) };
  const release = () => {
    keyboard.clear(); releaseMemory(memory);
    pointerState.stickX = pointerState.stickY = pointerState.lookX = pointerState.lookY = pointerState.rudder = 0; pointerState.buttons.clear(); pointerState.taps.clear();
  };
  const input = {
    /** While true, the page does not react to the keys that are bound (scrolling with the arrows, for example). */
    exclusive: false,
    pointerState,
    get bindings() { return stored; },
    /** Reads every device. The same frame object is returned every time. @param {number} nowMs */
    poll(nowMs) {
      if (pads.read()) changed();
      const keys = keyboard.read();
      resolve(bindings, { keys, pads: pads.pads, pointer: pointerState, t: nowMs }, memory, frame);
      pointerState.taps.clear();
      if (pointerState.leverUp) { pointerState.lever = null; pointerState.leverUp = false; }
      if (listening) { listen(keys); return idle; }
      if (waiting) { if (isDown(waiting, keys)) return idle; waiting = null; }
      return frame;
    },
    /** Lets go of keys, ramps and on-screen controls (pause, restart). */
    release,
    devices: () => pads.pads.map((p) => ({ id: p.id, mapping: p.mapping, kind: p.mapping === 'standard' ? 'standard' : 'other', axes: [...p.axes], buttons: p.buttons.map((b) => ({ pressed: b.pressed, value: b.value })) })),
    /**
     * Waits for the next axis moved, button or key pressed. Meanwhile the frames are empty.
     * @param {(c: Control|null) => void} cb null = cancelled with Escape
     * @returns {() => void} cancel, without calling cb
     */
    capture(cb) { const mine = (listening = { cb, rest: null, keys: keyboard.held() }); return () => { if (listening === mine) listening = null; }; },
    /**
     * Binds a control and stores it. null removes the binding.
     * @param {Control} control @param {any} value an action ('toga', 'yaw-'), or for an axis { action, invert, rest, min, max, deadzone, expo }
     */
    setBinding(control, value) {
      const isAxis = control.type === 'axis', to = isAxis && typeof value === 'string' ? { action: value } : value;
      if (to !== null && ![isAxis ? to.action : to].flat().every((a) => parseTarget(a))) throw new Error(`unknown action: ${JSON.stringify(value)}`);
      const next = structuredClone(stored);
      if (control.type === 'key') next.keys[control.code] = to;
      else {
        const pad = pads.pads.find((p) => p.id === control.device);
        const d = (next.devices[control.device] ??= { preset: pad?.mapping === 'standard' ? 'standard' : 'custom', axes: {}, buttons: {} });
        d[isAxis ? 'axes' : 'buttons'][control.index] = to;
      }
      apply(next);
    },
    /** What each control of a connected controller does now. @param {string} id */
    padBindings: (id) => padBindings(base, stored, id, pads.pads.find((p) => p.id === id)?.mapping ?? ''),
    /** Moves actions to a control of that controller and takes them off the one they had. @param {string} id @param {string[]} actions
     *  @param {{ type: 'axis'|'button', index: number }|null} control @param {Parameters<typeof reassign>[3]} [travel] */
    assign(id, actions, control, travel) {
      const change = reassign(input.padBindings(id), actions, control, travel), next = structuredClone(stored);
      const d = (next.devices[id] ??= { preset: pads.pads.find((p) => p.id === id)?.mapping === 'standard' ? 'standard' : 'custom', axes: {}, buttons: {} });
      Object.assign(d.axes, change.axes); Object.assign(d.buttons, change.buttons);
      apply(next);
    },
    resetBindings() { apply(null); },
    /** Called when a controller comes or goes and when a binding changes. @param {() => void} fn @returns {() => void} */
    onchange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    destroy() { keyboard.destroy(); listeners.clear(); listening = null; release(); },
  };
  const keyboard = createKeyboard({ target, onrelease: release, wants: (code, shift) => input.exclusive && !!((shift && bindings.keys.get(`Shift+${code}`)?.length) || bindings.keys.get(code)?.length) });

  /** @param {any} next */
  function apply(next) { stored = validate(next); bindings = mergeBindings(base, stored); saveStored(stored, storage); changed(); }

  // ---- capture ----
  let listening = /** @type {{ cb: (c: Control|null) => void, rest: { axes: number[], down: boolean[] }[]|null, keys: Set<string> }|null} */ (null);
  /** The control just captured: nothing acts until it is let go. */
  let waiting = /** @type {Control|null} */ (null);
  const isDown = (/** @type {Control} */ c, /** @type {Set<string>} */ keys) => (c.type === 'key' ? keys.has(c.code) : c.type === 'button' && pads.pads.some((p) => p.id === c.device && p.buttons[c.index]?.pressed));
  function listen(keys) {
    const l = listening;
    if (!l) return;
    const done = (/** @type {Control|null} */ c, wait = c) => { listening = null; waiting = wait; l.cb(c); };
    for (const code of l.keys) if (!keys.has(code)) l.keys.delete(code);
    for (const code of keys) {
      if (l.keys.has(code)) continue;
      if (code === 'Escape') { done(null, { device: 'keyboard', type: 'key', code }); return; }
      if (!code.startsWith('Shift')) { done({ device: 'keyboard', type: 'key', code }); return; }
    }
    // Compared with the position when the capture began: a trigger may rest at −1 and a switch may be left on.
    if (!l.rest || l.rest.length !== pads.pads.length) { l.rest = pads.pads.map((p) => ({ axes: [...p.axes], down: p.buttons.map((b) => b.pressed) })); return; }
    for (const [i, p] of pads.pads.entries()) {
      const rest = l.rest[i];
      for (let k = 0; k < p.buttons.length; k++) {
        if (!p.buttons[k].pressed) rest.down[k] = false; else if (!rest.down[k]) { done({ device: p.id, type: 'button', index: k }); return; }
      }
      for (let k = 0; k < p.axes.length; k++) if (Math.abs(p.axes[k] - rest.axes[k]) > MOVED) { done({ device: p.id, type: 'axis', index: k }); return; }
    }
  }
  return input;
}
