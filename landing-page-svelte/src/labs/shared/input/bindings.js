// Default bindings, stored overrides, and the resolution of a snapshot of every device into named actions. Pure JS.
import { ACTIONS, parseTarget } from './actions.js';
import { deadzone, expo, isUnipolar, normalizeAxis, radialDeadzone } from './curves.js';

/** @typedef {string|string[]} Binding  one action or several: the lab uses those that make sense at that moment */
/** @typedef {{ action: Binding, invert?: boolean, rest?: number, min?: number, max?: number, deadzone?: number, expo?: number }} AxisBinding */
/** @typedef {{ buttons: number[], holdS: number, action: string }} HeldCombo  the action starts once all of them have been held that long */
/** @typedef {{ axes: Record<string, AxisBinding|null>, buttons: Record<string, Binding|null>, holds?: HeldCombo[] }} PadBindings */
/** @typedef {{ deadzone: number, expo: number, trigger: number }} Curves */
/** @typedef {{ v: 1, devices: Record<string, { preset: 'standard'|'custom' } & PadBindings>, keys: Record<string, Binding|null>, curves: Curves }} Stored */

export const STORAGE_KEY = 'qubits.input.v1';

/** Keys by position (event.code), with 'Shift+' in front when it is needed. @type {Record<string, Binding>} */
export const DEFAULT_KEYS = {
  ArrowDown: 'pitch+', ArrowUp: 'pitch-', ArrowRight: ['roll+', 'replayScrub+'], ArrowLeft: ['roll-', 'replayScrub-'], KeyE: 'yaw+', KeyQ: 'yaw-',
  KeyA: 'throttleUp', KeyZ: 'throttleDown', 'Shift+KeyZ': 'throttleIdle', 'Shift+KeyA': 'toga', KeyX: 'reverse',
  KeyF: 'flapsDown', KeyR: 'flapsUp', KeyG: 'gearToggle', KeyV: 'spoilersArm', 'Shift+KeyV': 'speedbrake',
  KeyB: 'brake', Comma: ['brakeL', 'replayPrevEvent'], Period: ['brakeR', 'replayNextEvent'], KeyK: 'autobrakeCycle', KeyT: 'athrToggle', Backspace: 'apDisconnect', KeyS: 'trimUp', KeyW: 'trimDown',
  'Shift+ArrowRight': 'lookX+', 'Shift+ArrowLeft': 'lookX-', 'Shift+ArrowUp': 'lookY+', 'Shift+ArrowDown': 'lookY-', Backquote: 'viewReset', KeyC: 'viewCycle', KeyH: 'aidsToggle',
  KeyP: 'pause', Escape: ['pause', 'replayExit'], 'Shift+KeyR': 'reset', Enter: 'replayToggle', KeyM: 'mute', KeyY: 'mouseYoke',
  Space: 'replayPlay', BracketLeft: 'replaySlower', BracketRight: 'replayFaster',
  Digit1: 'camera1', Digit2: 'camera2', Digit3: 'camera3', Digit4: 'camera4', Digit5: 'camera5', Digit6: 'camera6',
};

/** Controllers with the browser's standard layout. @type {PadBindings & { holds: HeldCombo[], axes: Record<string, AxisBinding> }} */
export const STANDARD_GAMEPAD = {
  axes: { 0: { action: ['roll', 'replayScrub'] }, 1: { action: 'pitch' }, 2: { action: 'lookX' }, 3: { action: 'lookY', invert: true } }, // raw axes: down = +
  buttons: {
    0: ['brake', 'replayToggle', 'replayPlay'], 1: ['autobrakeCycle', 'replayExit'], 2: 'spoilersArm', 3: 'toga',
    // The simulators accept reverse only on the ground at idle, so the bumper can ask for it all the time.
    4: ['throttleDown', 'reverse', 'replaySlower'], 5: ['throttleUp', 'replayFaster'], 6: 'yaw-', 7: 'yaw+',
    8: 'viewCycle', 9: 'pause', 10: 'aidsToggle', 11: 'viewReset', 12: 'flapsUp', 13: 'flapsDown', 14: ['gearToggle', 'replayPrevEvent'], 15: ['athrToggle', 'replayNextEvent'],
  },
  holds: [{ buttons: [2], holdS: 0.5, action: 'speedbrake' }, { buttons: [8, 9], holdS: 1, action: 'reset' }],
};

/** @type {Curves} */
const CURVES = { deadzone: 0.08, expo: 0.35, trigger: 0.05 };
export const DEFAULTS = { keys: /** @type {Record<string, Binding|null>} */ (DEFAULT_KEYS), pad: /** @type {PadBindings} */ (STANDARD_GAMEPAD), curves: CURVES, lever: { rate: 0.35, tap: 0.05 } };

/** `pad` with the entries of `over` on top. A button that gets a new binding also leaves its held combinations. @returns {PadBindings} */
function overlay(pad, over) {
  return { axes: { ...pad.axes, ...over.axes }, buttons: { ...pad.buttons, ...over.buttons }, holds: (pad.holds ?? []).filter((h) => !h.buttons.some((b) => over.buttons && Object.hasOwn(over.buttons, b))) };
}

/**
 * The defaults with a lab's own bindings on top.
 * @param {typeof DEFAULTS} defaults
 * @param {{ keys?: Record<string, Binding|null>, axes?: Record<string, AxisBinding|null>, buttons?: Record<string, Binding|null>, lever?: { rate?: number, tap?: number } }} profile
 *   lever: change per second while held and per tap
 * @returns {typeof DEFAULTS}
 */
export function withProfile(defaults, profile) {
  return { ...defaults, keys: { ...defaults.keys, ...profile.keys }, pad: overlay(defaults.pad, profile), lever: { ...defaults.lever, ...profile.lever } };
}

const targets = (/** @type {Binding|null|undefined} */ b) => (b == null ? [] : [b].flat().map(parseTarget).filter((t) => t !== null));

/** What each control of a controller does now, before compiling. @param {typeof DEFAULTS} defaults @param {Stored} stored @param {string} id @param {string} mapping @returns {PadBindings} */
export function padBindings(defaults, stored, id, mapping) {
  const d = stored.devices[id];
  if (mapping !== 'standard') return d ?? { axes: {}, buttons: {} };
  return !d ? defaults.pad : d.preset === 'standard' ? overlay(defaults.pad, d) : d;
}

const plain = (/** @type {string} */ a) => a.replace(/[+-]$/, '');
/**
 * Moves actions to another control of the same controller. Each action ends on one control and a control flies with one thing;
 * what a control does in the replay stays with it.
 * @param {PadBindings} pad as padBindings() gives it @param {string[]} actions
 * @param {{ type: 'axis'|'button', index: number }|null} control null = no control @param {Omit<AxisBinding, 'action'>} [travel] of an axis
 * @returns {{ axes: Record<string, AxisBinding|null>, buttons: Record<string, Binding|null> }} only what changes
 */
export function reassign(pad, actions, control, travel = {}) {
  const out = { axes: /** @type {Record<string, AxisBinding|null>} */ ({}), buttons: /** @type {Record<string, Binding|null>} */ ({}) };
  const pack = (/** @type {string[]} */ list) => (list.length > 1 ? list : list[0] ?? null);
  const all = (/** @type {Binding|null|undefined} */ b) => [b ?? []].flat(), kept = (/** @type {string[]} */ list) => list.filter((a) => a.startsWith('replay'));
  for (const [i, b] of Object.entries(pad.axes)) if (b && all(b.action).some((a) => actions.includes(plain(a)))) { const rest = pack(all(b.action).filter((a) => !actions.includes(plain(a)))); out.axes[i] = rest && { ...b, action: rest }; }
  for (const [i, b] of Object.entries(pad.buttons)) if (all(b).some((a) => actions.includes(plain(a)))) out.buttons[i] = pack(all(b).filter((a) => !actions.includes(plain(a))));
  if (control?.type === 'axis') out.axes[control.index] = { ...travel, action: /** @type {Binding} */ (pack([...actions, ...kept(all(pad.axes[control.index]?.action))])) };
  else if (control) out.buttons[control.index] = pack([...actions, ...kept(all(pad.buttons[control.index]))]);
  return out;
}

/** Bindings of one controller, ready to be read every frame. @param {PadBindings} pad @param {Curves} curves */
function compilePad(pad, curves) {
  const axes = Object.entries(pad.axes).flatMap(([i, b]) => {
    const to = targets(b?.action);
    return b && to.length ? [{ index: Number(i), calib: { rest: b.rest ?? 0, min: b.min ?? -1, max: b.max ?? 1, invert: !!b.invert }, deadzone: b.deadzone, expo: b.expo, unipolar: isUnipolar(b), to, value: 0 }] : [];
  });
  // Two axes of one stick share a radial dead zone, unless one of them has its own.
  const find = (id) => axes.find((a) => a.deadzone === undefined && !a.unipolar && a.to[0].id === id);
  const sticks = [['roll', 'pitch'], ['lookX', 'lookY']].map(([x, y]) => [find(x), find(y)]).filter(([x, y]) => x && y);
  for (const a of axes) a.deadzone ??= sticks.flat().includes(a) ? 0 : a.unipolar ? curves.trigger : curves.deadzone;
  return { axes, sticks, buttons: Object.entries(pad.buttons).map(([i, b]) => ({ index: Number(i), to: targets(b) })).filter((b) => b.to.length),
    holds: (pad.holds ?? []).map((h) => ({ ...h, to: targets(h.action) })) };
}

/**
 * Everything resolve() needs. Order: defaults < profile (withProfile) < stored overrides.
 * @param {typeof DEFAULTS} defaults @param {Stored|null} [stored]
 */
export function mergeBindings(defaults, stored = null) {
  const curves = { ...defaults.curves, ...stored?.curves }, devices = stored?.devices ?? {};
  const keys = new Map(Object.entries({ ...defaults.keys, ...stored?.keys }).map(([k, b]) => [k, targets(b)]));
  const standard = compilePad(defaults.pad, curves), none = compilePad({ axes: {}, buttons: {} }, curves);
  /** @type {Map<string, ReturnType<typeof compilePad>>} */
  const own = new Map();
  for (const [id, d] of Object.entries(devices)) {
    own.set(`standard ${id}`, compilePad(d.preset === 'standard' ? overlay(defaults.pad, d) : d, curves));
    own.set(` ${id}`, compilePad(d, curves));
  }
  return {
    keys, curves, lever: defaults.lever,
    /** Bindings of a controller; one without the standard layout has none until the person binds it. */
    pad: (/** @type {string} */ id, /** @type {string} */ mapping) => (own.size ? own.get(mapping === 'standard' ? `standard ${id}` : ` ${id}`) : undefined) ?? (mapping === 'standard' ? standard : none),
  };
}

const of = (/** @type {string} */ kind) => Object.keys(ACTIONS).filter((id) => ACTIONS[id] === kind);
const AXES = of('axis'), LEVELS = of('level'), HOLDS = of('hold'), PRESSES = of('press');
const zeros = (/** @type {string[]} */ ids) => /** @type {Record<string, number>} */ (Object.fromEntries(ids.map((id) => [id, 0])));

/** What resolve() writes. The same object can be reused for every frame. */
export function createFrame() {
  return {
    axes: zeros(AXES),
    /** throttleAxis is null while no lever with a position is bound. */
    level: /** @type {Record<string, number|null>} */ ({ ...zeros(LEVELS), throttleAxis: null }),
    hold: /** @type {Record<string, boolean>} */ (Object.fromEntries(HOLDS.map((id) => [id, false]))),
    pressed: /** @type {string[]} */ ([]),
    /** Change of the thrust lever since the previous frame, from keys, bumpers and `throttleRate`. */
    throttleDelta: 0,
    /** A controller in use has just disappeared: `pressed` then contains 'pause', which must pause and never resume. */
    padLost: false,
    /** The kind of device that acted last. */
    device: /** @type {'keyboard'|'gamepad'|'pointer'|null} */ (null),
  };
}
/** @typedef {ReturnType<typeof createFrame>} Frame */

/** What resolve() remembers between frames. */
export function createMemory() {
  return {
    t: /** @type {number|null} */ (null), ramp: zeros(AXES), keyDir: zeros(AXES), held: zeros(PRESSES), now: zeros(PRESSES), sum: zeros(AXES),
    lever: { dir: 0, t: 0, tap: -Infinity, moving: false },
    /** Whether Shift was down when each held key was pressed: pressing it later for another key must not change this one. */
    shifted: /** @type {Map<string, boolean>} */ (new Map()),
    /** Held actions that wait for their control to be let go. `arm` = take those held in the next frame. */
    wait: { arm: false, ids: /** @type {Set<string>} */ (new Set()) },
    /** Per controller: whether it has been used, whether it is still there, and since when each combination is held. */
    pads: /** @type {Map<string, { used: boolean, seen: boolean, since: (number|null)[] }>} */ (new Map()),
  };
}
/** Forgets held keys and ramps, but not which buttons are down: releasing never repeats a press, and a button still held
 *  (the one that started the run, for example) does not brake until it is pressed again. @param {ReturnType<typeof createMemory>} m */
export function releaseMemory(m) { for (const id of AXES) m.ramp[id] = m.keyDir[id] = 0; m.lever.dir = 0; m.lever.tap = -Infinity; m.wait.arm = true; m.wait.ids.clear(); }

const KEY_IN = 2.4, KEY_BACK = 8; // per second
const TAP_MS = 150, DOUBLE_MS = 300;
const stick = { x: 0, y: 0 };
const finite = (/** @type {any} */ v) => (Number.isFinite(v) ? Math.min(1, Math.max(-1, v)) : 0);

/** Largest magnitude wins. @param {Frame} f */
function axis(f, id, v) { if (Math.abs(v) > Math.abs(f.axes[id])) f.axes[id] = v; }
/** A digital control on a hold, a press or a level. @param {Frame} f @param {ReturnType<typeof createMemory>} m */
function digital(f, m, to) {
  if (to.kind === 'hold') f.hold[to.id] = true;
  else if (to.kind === 'press') m.now[to.id] = 1;
  else if (to.kind === 'level') f.level[to.id] = 1;
}

/**
 * Turns a snapshot of every device into actions.
 * @param {ReturnType<typeof mergeBindings>} bindings
 * @param {{ keys: Set<string>, pads: ArrayLike<{ id: string, index?: number, mapping: string, axes: ArrayLike<number>, buttons: ArrayLike<{ pressed: boolean, value: number }> }>,
 *   pointer: { stickX: number, stickY: number, lookX: number, lookY: number, lever: number|null, rudder: number, buttons: Set<string>, taps?: Set<string> }, t: number }} snapshot
 *   keys = codes held down; pointer.buttons = action ids of the on-screen buttons held; taps = those pressed since the previous call; t in ms
 * @param {ReturnType<typeof createMemory>} m @param {Frame} frame
 */
export function resolve(bindings, snapshot, m, frame) {
  const f = frame, { t, keys, pads, pointer } = snapshot, dt = m.t === null ? 0 : Math.min(0.25, Math.max(0, (t - m.t) / 1000));
  m.t = t;
  for (const id of AXES) f.axes[id] = m.keyDir[id] = 0;
  for (const id of LEVELS) f.level[id] = 0;
  f.level.throttleAxis = null;
  for (const id of HOLDS) f.hold[id] = false;
  for (const id of PRESSES) m.now[id] = 0;
  f.pressed.length = 0; f.throttleDelta = 0; f.padLost = false;

  // Keyboard: directions add up, then ramp.
  const shift = keys.has('ShiftLeft') || keys.has('ShiftRight');
  for (const code of m.shifted.keys()) if (!keys.has(code)) m.shifted.delete(code);
  for (const code of keys) {
    if (!m.shifted.has(code)) m.shifted.set(code, shift);
    const combo = m.shifted.get(code) ? bindings.keys.get(`Shift+${code}`) : undefined, to = combo?.length ? combo : bindings.keys.get(code);
    if (!to?.length) continue;
    f.device = 'keyboard';
    for (const a of to) { if (a.kind === 'axis') m.keyDir[a.id] += a.sign; else digital(f, m, a); }
  }
  for (const id of AXES) {
    const to = Math.max(-1, Math.min(1, m.keyDir[id])), v = m.ramp[id], d = (to === 0 || to * v < 0 ? KEY_BACK : KEY_IN) * dt;
    f.axes[id] = m.ramp[id] = v < to ? Math.min(to, v + d) : Math.max(to, v - d);
  }

  // On-screen controls: they already give the value they show.
  if (pointer.stickX || pointer.stickY || pointer.rudder || pointer.lookX || pointer.lookY || pointer.buttons.size || pointer.taps?.size) f.device = 'pointer';
  axis(f, 'roll', finite(pointer.stickX)); axis(f, 'pitch', finite(pointer.stickY)); axis(f, 'yaw', finite(pointer.rudder)); axis(f, 'lookX', finite(pointer.lookX)); axis(f, 'lookY', finite(pointer.lookY));
  if (pointer.lever !== null) f.level.throttleAxis = Math.max(0, finite(pointer.lever));
  for (const set of [pointer.buttons, pointer.taps]) if (set) for (const id of set) { const kind = ACTIONS[id]; if (kind) digital(f, m, { id, kind }); }

  for (const p of m.pads.values()) p.seen = false;
  for (let i = 0; i < pads.length; i++) padInput(bindings, pads[i], i, t, m, f);
  for (const [key, p] of m.pads) {
    if (p.seen) continue;
    if (p.used) { f.pressed.push('pause'); f.padLost = true; }
    m.pads.delete(key);
  }

  for (const id of HOLDS) {
    if (m.wait.arm && f.hold[id]) m.wait.ids.add(id);
    if (m.wait.ids.size && m.wait.ids.has(id)) { if (f.hold[id]) f.hold[id] = false; else m.wait.ids.delete(id); }
  }
  m.wait.arm = false;

  leverInput(bindings.lever, m, f, t, dt);
  for (const id of PRESSES) {
    if (m.now[id] && !m.held[id] && !f.pressed.includes(id)) f.pressed.push(id);
    m.held[id] = m.now[id];
  }
  return f;
}

function padInput(bindings, pad, i, t, m, f) {
  const b = bindings.pad(pad.id, pad.mapping), key = `${pad.index ?? i} ${pad.id}`;
  let mem = m.pads.get(key), acted = false;
  if (!mem) m.pads.set(key, (mem = { used: false, seen: true, since: b.holds.map(() => null) }));
  mem.seen = true;

  for (const a of b.axes) { const v = normalizeAxis(pad.axes[a.index], a.calib); a.value = a.to[0].id === 'throttleAxis' ? v : deadzone(v, a.deadzone); }
  for (const [x, y] of b.sticks) { radialDeadzone(x.value, y.value, bindings.curves.deadzone, stick); x.value = stick.x; y.value = stick.y; }
  for (const a of b.axes) for (const to of a.to) {
    if (to.id === 'throttleAxis') { f.level.throttleAxis = Math.max(f.level.throttleAxis ?? 0, a.unipolar ? a.value : (a.value + 1) / 2); continue; }
    if (a.value !== 0) acted = true;
    if (to.kind === 'axis') axis(f, to.id, to.sign * expo(a.value, a.expo ?? (to.id === 'pitch' || to.id === 'roll' ? bindings.curves.expo : 0)));
    else if (to.kind === 'level') f.level[to.id] = Math.max(f.level[to.id], a.value);
    else if (a.value > 0.5) digital(f, m, to);
  }

  // Buttons: on an axis they add up with their analogue value (right trigger minus left trigger).
  for (const id of AXES) m.sum[id] = 0;
  for (const x of b.buttons) {
    const s = pad.buttons[x.index]; if (!s) continue;
    const v = deadzone(Math.max(0, finite(s.value)) || (s.pressed ? 1 : 0), bindings.curves.trigger), down = s.pressed || v > 0.5;
    if (v > 0 || down) acted = true;
    for (const to of x.to) {
      if (to.kind === 'axis') m.sum[to.id] += to.sign * v;
      else if (to.kind === 'level') f.level[to.id] = Math.max(f.level[to.id], v);
      else if (down) digital(f, m, to);
    }
  }
  for (const id of AXES) axis(f, id, finite(m.sum[id]));
  for (let k = 0; k < b.holds.length; k++) {
    const h = b.holds[k];
    let down = true; for (const n of h.buttons) down &&= !!pad.buttons[n]?.pressed;
    if (!down) mem.since[k] = null; else if ((mem.since[k] ??= t) !== null && t - mem.since[k] >= h.holdS * 1000) for (const to of h.to) digital(f, m, to);
  }
  if (acted) { mem.used = true; f.device = 'gamepad'; }
}

/** Thrust lever moved by keys or buttons: a short tap is one notch, holding moves it steadily, a double tap down is idle. */
function leverInput({ rate, tap }, m, f, t, dt) {
  const l = m.lever, dir = (f.hold.throttleUp ? 1 : 0) - (f.hold.throttleDown ? 1 : 0);
  if (dir !== l.dir) {
    if (l.dir === 0) {
      if (dir < 0 && t - l.tap < DOUBLE_MS) f.pressed.push('throttleIdle');
      l.t = t; l.moving = false;
    } else if (!l.moving) { f.throttleDelta += l.dir * tap; if (l.dir < 0) l.tap = t; }
    if (l.dir !== 0) { l.t = t; l.moving = false; }
    l.dir = dir;
  } else if (dir !== 0) {
    if (l.moving) f.throttleDelta += dir * rate * dt;
    else if (t - l.t >= TAP_MS) { l.moving = true; f.throttleDelta += (dir * rate * (t - l.t)) / 1000; }
  }
  f.throttleDelta += f.axes.throttleRate * rate * dt;
}

const isIndex = (/** @type {string} */ k) => /^\d{1,2}$/.test(k);
const isObject = (/** @type {any} */ o) => !!o && typeof o === 'object' && !Array.isArray(o);
const isBinding = (/** @type {any} */ b) => b === null || (Array.isArray(b) ? b.length > 0 && b.every((x) => parseTarget(x)) : !!parseTarget(b));
const inRange = (v, lo, hi) => typeof v === 'number' && v >= lo && v <= hi;
const pick = (o, ok, to = (/** @type {any} */ v) => v) => (isObject(o) ? Object.fromEntries(Object.entries(o).filter(([k, v]) => k !== '__proto__' && ok(k, v)).map(([k, v]) => [k, to(v)])) : {});

/** @param {any} b @returns {AxisBinding|null} */
function cleanAxis(b) {
  if (b === null) return null;
  const travel = inRange(b.min, -2, 2) && inRange(b.max, -2, 2) && b.min < b.max;
  const min = travel ? b.min : -1, max = travel ? b.max : 1;
  return { action: b.action, invert: b.invert === true, rest: inRange(b.rest, min, max) ? b.rest : Math.min(max, Math.max(min, 0)), min, max,
    ...(inRange(b.deadzone, 0, 0.9) ? { deadzone: b.deadzone } : {}), ...(inRange(b.expo, 0, 1) ? { expo: b.expo } : {}) };
}

/** Keeps what is valid of a stored object. @param {any} o @returns {Stored} */
export function validate(o) {
  const s = isObject(o) && o.v === 1 ? o : {}, c = isObject(s.curves) ? s.curves : {};
  return {
    v: 1,
    devices: pick(s.devices, (_, d) => isObject(d), (d) => ({
      preset: d.preset === 'standard' ? 'standard' : 'custom',
      axes: pick(d.axes, (k, b) => isIndex(k) && (b === null || (isObject(b) && b.action !== null && isBinding(b.action))), cleanAxis),
      buttons: pick(d.buttons, (k, b) => isIndex(k) && isBinding(b)),
    })),
    keys: pick(s.keys, (_, b) => isBinding(b)),
    curves: { deadzone: inRange(c.deadzone, 0, 0.9) ? c.deadzone : CURVES.deadzone, expo: inRange(c.expo, 0, 1) ? c.expo : CURVES.expo, trigger: inRange(c.trigger, 0, 0.9) ? c.trigger : CURVES.trigger },
  };
}

/** @param {Pick<Storage, 'getItem'>|undefined} storage @returns {Stored} */
export function loadStored(storage) {
  try { return validate(JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null')); } catch { return validate(null); }
}
/** @param {Stored} obj @param {Pick<Storage, 'setItem'>|undefined} storage */
export function saveStored(obj, storage) {
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(validate(obj))); } catch { /* private mode or full: the bindings last for this visit */ }
}
