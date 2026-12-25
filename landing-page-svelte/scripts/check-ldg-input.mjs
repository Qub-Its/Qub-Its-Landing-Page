// Checks for the shared input layer: curves, bindings, resolution of fake device snapshots and the DOM facade.
// Run from landing-page-svelte/:  node scripts/check-ldg-input.mjs
import assert from 'node:assert/strict';
import { ACTIONS, parseTarget } from '../src/labs/shared/input/actions.js';
import { deadzone, expo, normalizeAxis, radialDeadzone } from '../src/labs/shared/input/curves.js';
import { createFrame, createMemory, DEFAULT_KEYS, DEFAULTS, loadStored, mergeBindings, padBindings, reassign, resolve, saveStored, STANDARD_GAMEPAD, STORAGE_KEY, withProfile } from '../src/labs/shared/input/bindings.js';
import { createInput } from '../src/labs/shared/input/input.js';
import { applyInput, createApplied } from '../src/labs/ldg/lib/apply-input.js';
import { createInitialState } from '../src/labs/ldg/lib/schema.js';
import { DT, step } from '../src/labs/ldg/lib/sim.js';

let passed = 0, failed = 0;
function check(name, fn) {
  try { const note = fn(); passed++; console.log(`  ok   ${name}${note ? `  [${note}]` : ''}`); }
  catch (e) { failed++; console.log(`  FAIL ${name}\n       ${e.message}`); }
}
const near = (a, b, eps, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} ≉ ${b}`);

/** A fake controller: pad({ 1: 0.5 }, { 7: 1 }) = axis 1 at 0.5 and button 7 fully pressed. */
const pad = (axes = {}, buttons = {}, o = {}) => ({
  id: 'Fake (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard',
  axes: Array.from({ length: 4 }, (_, i) => axes[i] ?? 0), buttons: Array.from({ length: 17 }, (_, i) => ({ value: buttons[i] ?? 0, pressed: (buttons[i] ?? 0) > 0.5 })), ...o,
});
const noPointer = () => ({ stickX: 0, stickY: 0, lookX: 0, lookY: 0, lever: null, rudder: 0, buttons: new Set() });
/** Resolves snapshots one after another, 1/60 s apart. */
function rig({ profile = {}, stored = null } = {}) {
  const bindings = mergeBindings(withProfile(DEFAULTS, profile), stored), memory = createMemory(), frame = createFrame();
  let t = 1000;
  return {
    frame, memory,
    /** One poll. */
    poll({ keys = [], pads = [], pointer = noPointer() } = {}, dtMs = 1000 / 60) { t += dtMs; return resolve(bindings, { keys: new Set(keys), pads, pointer, t }, memory, frame); },
    /** Polls the same snapshot for a while; returns the sum of the lever changes and every press. */
    hold(snap, seconds) { let lever = 0; const pressed = []; for (let i = 0, n = Math.round(seconds * 60); i < n; i++) { this.poll(snap); lever += frame.throttleDelta; pressed.push(...frame.pressed); } return { lever, pressed }; },
  };
}
const active = (frame, id) => {
  const kind = ACTIONS[id];
  return kind === 'axis' ? Math.abs(frame.axes[id]) > 0 : kind === 'level' ? frame.level[id] > 0 : kind === 'hold' ? frame.hold[id] : frame.pressed.includes(id);
};

console.log('Curves');
check('dead zone: 0 at its edge, 1 at the end, monotonic, odd', () => {
  assert.equal(deadzone(0.08, 0.08), 0); assert.equal(deadzone(1, 0.08), 1); assert.equal(deadzone(-1, 0.08), -1); near(deadzone(-0.5, 0.08), -deadzone(0.5, 0.08), 1e-12);
  for (let v = 0, last = 0; v <= 1; v += 0.01) { const o = deadzone(v, 0.08); assert.ok(o >= last); last = o; }
});
check('radial dead zone: keeps the direction, silent inside, full pull stays full with some roll', () => {
  const o = radialDeadzone(0.3, 0.4, 0.08, {}); near(o.x / o.y, 0.75, 1e-9); near(Math.hypot(o.x, o.y), 0.42 / 0.92, 1e-9);
  radialDeadzone(0.05, 0.05, 0.08, o); assert.deepEqual(o, { x: 0, y: 0 }); radialDeadzone(0.3, 1, 0.08, o); assert.equal(o.y, 1); assert.ok(o.x <= 0.32);
});
check('expo: ends fixed, odd, softer in the middle', () => { assert.equal(expo(1, 0.35), 1); assert.equal(expo(-1, 0.35), -1); near(expo(0.5, 0.35), 0.36875, 1e-12); near(expo(-0.5, 0.35), -0.36875, 1e-12); });
check('axis calibration: centred, off-centre, inverted, and resting at one end', () => {
  const c = { rest: 0.1, min: -0.8, max: 0.9, invert: false }; assert.equal(normalizeAxis(0.1, c), 0); assert.equal(normalizeAxis(0.9, c), 1); assert.equal(normalizeAxis(-0.8, c), -1); assert.equal(normalizeAxis(-1, c), -1);
  assert.equal(normalizeAxis(0.9, { ...c, invert: true }), -1);
  const t = { rest: -1, min: -1, max: 1, invert: false }; assert.deepEqual([-1, 0, 1].map((v) => normalizeAxis(v, t)), [0, 0.5, 1]); assert.equal(normalizeAxis(-1, { ...t, invert: true }), 1);
  assert.equal(normalizeAxis(1, { rest: 1, min: -1, max: 1 }), 0); assert.equal(normalizeAxis(-1, { rest: 1, min: -1, max: 1 }), 1);
  for (const bad of [NaN, undefined]) assert.equal(normalizeAxis(bad, c), 0); assert.ok(Number.isFinite(normalizeAxis(0.5, { rest: 0, min: 0, max: 0 })));
});

console.log('Default bindings');
const REQUIRED = ['pitch', 'roll', 'yaw', 'throttleUp', 'throttleDown', 'throttleIdle', 'reverse', 'toga', 'flapsDown', 'flapsUp', 'gearToggle', 'spoilersArm', 'brake',
  'autobrakeCycle', 'athrToggle', 'lookX', 'lookY', 'viewReset', 'viewCycle', 'aidsToggle', 'pause', 'reset', 'replayToggle', 'replayPlay', 'replayScrub', 'replayPrevEvent', 'replayNextEvent', 'replaySlower', 'replayFaster', 'replayExit'];
check('every binding names a known action', () => {
  for (const v of [...Object.values(DEFAULT_KEYS), ...Object.values(STANDARD_GAMEPAD.buttons), ...Object.values(STANDARD_GAMEPAD.axes).map((a) => a.action)]) for (const a of [v].flat()) assert.ok(parseTarget(a), a);
  assert.equal(parseTarget('nope'), null); assert.equal(parseTarget('toString'), null); assert.equal(parseTarget('brake-'), null); assert.equal(parseTarget(3), null);
});
check('every required action comes from the keyboard', () => {
  const missing = new Set([...REQUIRED, 'mute', 'camera1', 'camera6']);
  for (const combo of Object.keys(DEFAULT_KEYS)) {
    const r = rig(); r.poll(); r.poll({ keys: combo.startsWith('Shift+') ? ['ShiftLeft', combo.slice(6)] : [combo] });
    for (const id of [...missing]) if (active(r.frame, id)) missing.delete(id);
  }
  assert.deepEqual([...missing], []);
});
check('every required action comes from a standard controller', () => {
  const missing = new Set(REQUIRED), see = (r) => { for (const id of [...missing]) if (active(r.frame, id)) missing.delete(id); };
  for (let i = 0; i < 4; i++) { const r = rig(); r.poll({ pads: [pad({ [i]: 1 })] }); see(r); }
  for (let i = 0; i < 17; i++) { const r = rig(); r.poll({ pads: [pad()] }); r.poll({ pads: [pad({}, { [i]: 1 })] }); see(r); }
  const tap = rig(); for (const b of [1, 0, 1]) { tap.poll({ pads: [pad({}, { 4: b })] }, 60); see(tap); }
  const both = rig(); for (let i = 0; i < 70; i++) { both.poll({ pads: [pad({}, { 8: 1, 9: 1 })] }); see(both); }
  assert.deepEqual([...missing], []);
});
check('signs: pull, right, right pedal, look up are positive', () => {
  const r = rig(), at = (axes, buttons) => r.poll({ pads: [pad(axes, buttons)] }).axes;
  assert.equal(at({ 1: 1 }).pitch, 1); assert.equal(at({ 0: 1 }).roll, 1); assert.equal(at({}, { 7: 1 }).yaw, 1); assert.equal(at({}, { 6: 1 }).yaw, -1); assert.equal(at({ 3: -1 }).lookY, 1);
  for (const [k, id, sign] of [['ArrowDown', 'pitch', 1], ['ArrowUp', 'pitch', -1], ['ArrowRight', 'roll', 1], ['KeyQ', 'yaw', -1]]) { const q = rig(); q.hold({ keys: [k] }, 0.1); assert.equal(Math.sign(q.frame.axes[id]), sign, k); }
  const l = rig(); l.hold({ keys: ['ShiftLeft', 'ArrowUp'] }, 0.1); assert.ok(l.frame.axes.lookY > 0); assert.equal(l.frame.axes.pitch, 0);
});

console.log('Resolution');
check('stick: radial dead zone, then expo for pitch and roll', () => { const r = rig(); near(r.poll({ pads: [pad({ 1: 0.5 })] }).axes.pitch, expo(0.42 / 0.92, 0.35), 1e-12); assert.equal(r.poll({ pads: [pad({ 1: 0.07 })] }).axes.pitch, 0); });
check('yaw = right trigger minus left trigger, with a 0.05 threshold', () => { const r = rig(); near(r.poll({ pads: [pad({}, { 7: 0.8, 6: 0.3 })] }).axes.yaw, (0.75 - 0.25) / 0.95, 1e-12); assert.equal(r.poll({ pads: [pad({}, { 7: 0.04 })] }).axes.yaw, 0); });
check('keys ramp at 2.4 per second and return at 8', () => {
  const r = rig(); r.poll(); r.hold({ keys: ['ArrowDown'] }, 0.25); near(r.frame.axes.pitch, 0.6, 1e-9); r.hold({}, 0.05); near(r.frame.axes.pitch, 0.2, 1e-9); r.hold({}, 0.05); assert.equal(r.frame.axes.pitch, 0);
  r.hold({ keys: ['ArrowDown'] }, 1); assert.equal(r.frame.axes.pitch, 1); r.hold({ keys: ['ArrowDown', 'ArrowUp'] }, 0.2); assert.equal(r.frame.axes.pitch, 0);
});
check('sources combine by the largest magnitude, two controllers included', () => {
  const r = rig(); r.poll({ pads: [pad({ 1: 0.4 }), pad({ 1: -1 }, {}, { index: 1, id: 'Other' })] }); assert.equal(r.frame.axes.pitch, -1);
  const q = rig(); q.hold({ keys: ['ArrowDown'], pads: [pad({ 0: 1 })] }, 1); assert.equal(q.frame.axes.pitch, 1); assert.equal(q.frame.axes.roll, 1);
});
check('presses fire once per press; holds last', () => {
  const r = rig(), on = { pads: [pad({}, { 14: 1, 0: 1 })] }; let n = 0;
  for (let k = 0; k < 2; k++) { for (let i = 0; i < 20; i++) { r.poll(on); n += r.frame.pressed.filter((a) => a === 'gearToggle').length; assert.equal(r.frame.hold.brake, true); } r.poll({ pads: [pad()] }); assert.equal(r.frame.hold.brake, false); }
  assert.equal(n, 2);
});
check('lever: a tap is 0.05, a 1 s hold 0.35, in both directions', () => {
  for (const [b, k, sign] of [[5, 'KeyA', 1], [4, 'KeyZ', -1]]) for (const on of [{ pads: [pad({}, { [b]: 1 })] }, { keys: [k] }]) {
    const off = on.pads ? { pads: [pad()] } : {}, tap = rig(); tap.poll(off); const a = tap.hold(on, 0.08), z = tap.hold(off, 0.5); near(a.lever + z.lever, sign * 0.05, 1e-9, 'tap');
    const long = rig(); long.poll(off); near(long.hold(on, 1).lever + long.hold(off, 0.5).lever, sign * 0.35, 0.01, 'hold');
  }
});
check('double tap on the left bumper = idle; two slow taps are not', () => {
  const on = { pads: [pad({}, { 4: 1 })] }, off = { pads: [pad()] }, go = (gap) => { const r = rig(); r.poll(off); return [r.hold(on, 0.08), r.hold(off, gap), r.hold(on, 0.08)].flatMap((x) => x.pressed).filter((a) => a === 'throttleIdle').length; };
  assert.equal(go(0.15), 1); assert.equal(go(0.5), 0);
});
check('held combinations: Start + Back for 1 s = reset once; X held 0.5 s = speedbrake', () => {
  const r = rig(), on = { pads: [pad({}, { 8: 1, 9: 1 })] }; assert.ok(!r.hold(on, 0.9).pressed.includes('reset')); assert.equal(r.hold(on, 1).pressed.filter((a) => a === 'reset').length, 1);
  const x = rig(), sq = { pads: [pad({}, { 2: 1 })] }; x.hold(sq, 0.4); assert.equal(x.frame.hold.speedbrake, false); x.hold(sq, 0.2); assert.equal(x.frame.hold.speedbrake, true);
});
check('a controller in use that disappears asks for a pause, once; an idle one does not', () => {
  const r = rig(); r.poll({ pads: [pad({ 1: 1 })] }); r.poll({ pads: [] }); assert.ok(r.frame.pressed.includes('pause')); assert.equal(r.frame.padLost, true); assert.equal(r.frame.axes.pitch, 0);
  r.poll({ pads: [] }); assert.ok(!r.frame.pressed.includes('pause')); assert.equal(r.frame.padLost, false);
  const q = rig(); q.poll({ pads: [pad()] }); q.poll({ pads: [] }); assert.ok(!q.frame.pressed.includes('pause'));
});
check('on-screen controls: stick, rudder, lever and buttons', () => {
  const r = rig(), p = { ...noPointer(), stickX: -0.4, stickY: 0.7, rudder: 0.2, lever: 0.6, buttons: new Set(['toga', 'brake']) };
  r.poll({ pointer: p }); assert.deepEqual([r.frame.axes.pitch, r.frame.axes.roll, r.frame.axes.yaw, r.frame.level.throttleAxis, r.frame.hold.brake, r.frame.pressed], [0.7, -0.4, 0.2, 0.6, true, ['toga']]); assert.equal(r.frame.device, 'pointer');
  r.poll(); assert.equal(r.frame.level.throttleAxis, null);
});
check('the device in use is the last one that acted', () => { const r = rig(); assert.equal(r.poll({ pads: [pad()] }).device, null); assert.equal(r.poll({ keys: ['ArrowDown'], pads: [pad()] }).device, 'keyboard'); assert.equal(r.poll({ pads: [pad({ 1: 1 })] }).device, 'gamepad'); assert.equal(r.poll({ pads: [pad()] }).device, 'gamepad'); });
check('broken readings never reach the simulator', () => { const r = rig(); r.poll({ pads: [pad({ 0: NaN, 1: Infinity }, {}, { buttons: [undefined, { pressed: true, value: NaN }] })] }); for (const v of Object.values(r.frame.axes)) assert.ok(Number.isFinite(v) && Math.abs(v) <= 1); });

console.log('Profiles and stored bindings');
const storage = (init = {}) => { const m = new Map(Object.entries(init)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const FAKE = 'Fake (STANDARD GAMEPAD)';
check('order: default < profile < stored', () => {
  const profile = { buttons: { 14: 'trimDown', 15: 'trimUp' }, keys: { KeyG: 'brake' } }, on = { pads: [pad({}, { 14: 1 })] };
  const p = rig({ profile }); p.poll(on); assert.equal(p.frame.hold.trimDown, true); assert.ok(!p.frame.pressed.includes('gearToggle')); p.poll({ keys: ['KeyG'] }); assert.equal(p.frame.hold.brake, true);
  const stored = { v: 1, devices: { [FAKE]: { preset: 'standard', axes: {}, buttons: { 14: 'toga' } } }, keys: { KeyG: 'mute' }, curves: {} };
  const s = rig({ profile, stored }); s.poll(on); assert.deepEqual([s.frame.hold.trimDown, s.frame.pressed], [false, ['toga']]); s.poll({ keys: ['KeyG'], pads: [pad()] }); assert.deepEqual([s.frame.hold.brake, s.frame.pressed], [false, ['mute']]);
  assert.equal(s.poll({ pads: [pad({ 1: 1 })] }).axes.pitch, 1, 'the rest keeps its default');
});
check('a stored null removes a binding, and a rebound button leaves its held combinations', () => {
  const r = rig({ stored: { v: 1, devices: { [FAKE]: { preset: 'standard', axes: { 1: null }, buttons: { 2: 'toga' } } }, keys: { KeyG: null }, curves: {} } });
  r.poll({ keys: ['KeyG'], pads: [pad({ 1: 1 })] }); assert.equal(r.frame.axes.pitch, 0); assert.deepEqual(r.frame.pressed, []); r.hold({ pads: [pad({}, { 2: 1 })] }, 0.7); assert.equal(r.frame.hold.speedbrake, false);
});
check('a non-standard device does nothing until it is bound; then stick, throttle and pedals work together', () => {
  const stick = (axes) => pad(axes, {}, { id: 'Stick', mapping: '' }), lever = (axes) => pad(axes, {}, { id: 'Lever', mapping: '', index: 1 });
  const none = rig(); none.poll({ pads: [stick({ 0: 1, 1: 1 })] }); assert.deepEqual([none.frame.axes.pitch, none.frame.axes.roll], [0, 0]);
  const cal = { invert: false, rest: 0, min: -1, max: 1 }, up = { rest: -1, min: -1, max: 1 };
  const r = rig({ stored: { v: 1, keys: {}, curves: {}, devices: { Stick: { preset: 'custom', axes: { 0: { action: 'pitch', ...cal, invert: true }, 3: { action: 'roll', ...cal } }, buttons: { 5: 'brake' } },
    Lever: { preset: 'custom', axes: { 0: { action: 'throttleAxis', ...up, invert: false }, 1: { action: 'brakeL', ...up, invert: false } }, buttons: {} } } } });
  r.poll({ pads: [stick({ 0: -1 }), lever({ 0: -1, 1: -1 })] }); assert.equal(r.frame.axes.pitch, 1); assert.equal(r.frame.level.throttleAxis, 0); assert.equal(r.frame.level.brakeL, 0);
  r.poll({ pads: [stick({ 3: 1 }), lever({ 0: 0.5, 1: 1 })] }); assert.equal(r.frame.axes.roll, 1); near(r.frame.level.throttleAxis, 0.75, 1e-12); assert.equal(r.frame.level.brakeL, 1);
});
check('stored settings: invalid entries are dropped, valid ones survive a round trip', () => {
  const bad = { v: 1, keys: { KeyJ: 'toga', KeyL: 'nope', KeyM: 7 }, curves: { deadzone: 5, expo: 0.2, trigger: 'x' }, devices: { A: { preset: 'custom', axes: { 0: { action: 'pitch', invert: true, rest: 0, min: -1, max: 1, deadzone: 0.1 }, 1: { action: 'fly' }, x: { action: 'roll' }, 2: { action: 'roll', rest: 'a', min: 1, max: -1 } }, buttons: { 3: 'mute', 4: 'nope', '-1': 'mute' } }, B: 5 } };
  const clean = loadStored(storage({ [STORAGE_KEY]: JSON.stringify(bad) }));
  assert.deepEqual(clean.keys, { KeyJ: 'toga' }); assert.deepEqual(clean.curves, { deadzone: 0.08, expo: 0.2, trigger: 0.05 }); assert.deepEqual(Object.keys(clean.devices), ['A']); assert.deepEqual(clean.devices.A.buttons, { 3: 'mute' });
  assert.deepEqual(clean.devices.A.axes[0], { action: 'pitch', invert: true, rest: 0, min: -1, max: 1, deadzone: 0.1 }); assert.deepEqual(clean.devices.A.axes[2], { action: 'roll', invert: false, rest: 0, min: -1, max: 1 }); assert.equal(Object.keys(clean.devices.A.axes).length, 2);
  const st = storage(); saveStored(clean, st); assert.deepEqual(loadStored(st), clean);
  for (const s of ['{', 'null', '[]', '{"v":2,"keys":{"KeyJ":"toga"}}']) assert.deepEqual(loadStored(storage({ [STORAGE_KEY]: s })).keys, {});
  const closed = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } }; assert.deepEqual(loadStored(closed).devices, {}); saveStored(clean, closed); assert.deepEqual(loadStored(undefined).keys, {});
});

console.log('Facade');
const key = (target, type, code, o = {}) => { const e = Object.assign(new Event(type, { cancelable: true }), { code, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, repeat: false, ...o }); if (o.on) Object.defineProperty(e, 'target', { value: o.on }); target.dispatchEvent(e); return e; };
function live(o = {}) {
  const target = new EventTarget(), doc = Object.assign(new EventTarget(), { hidden: false }); /** @type {any} */ (target).document = doc;
  const pads = []; const input = createInput({ target, getGamepads: () => pads, storage: storage(), ...o }); let t = 0;
  return { target, doc, pads, input, poll: (n = 1) => { let f; for (let i = 0; i < n; i++) f = input.poll((t += 1000 / 60)); return f; } };
}
check('keys reach the frame; with the window blurred or hidden the axis returns to 0', () => {
  for (const leave of [(l) => l.target.dispatchEvent(new Event('blur')), (l) => { l.doc.hidden = true; l.doc.dispatchEvent(new Event('visibilitychange')); }]) {
    const l = live(); l.poll(); key(l.target, 'keydown', 'ArrowDown'); assert.ok(l.poll(30).axes.pitch > 0.9); leave(l); assert.equal(l.poll().axes.pitch, 0); key(l.target, 'keydown', 'ArrowDown', { repeat: true }); assert.equal(l.poll(5).axes.pitch, 0);
  }
});
check('a key pressed and released between two frames still counts', () => { const l = live(); l.poll(); key(l.target, 'keydown', 'KeyG'); key(l.target, 'keyup', 'KeyG'); assert.deepEqual(l.poll().pressed, ['gearToggle']); assert.deepEqual(l.poll().pressed, []); });
check('typing, browser shortcuts and Enter or Space on a button are left alone', () => {
  const el = (s) => ({ closest: (q) => (q.split(',').map((x) => x.trim()).includes(s) ? {} : null) }), l = live(); l.poll();
  for (const o of [{ on: el('input') }, { on: el('textarea') }, { ctrlKey: true }, { metaKey: true }, { altKey: true }]) { const e = key(l.target, 'keydown', 'ArrowDown', o); assert.equal(e.defaultPrevented, false); assert.equal(l.poll(5).axes.pitch, 0); }
  key(l.target, 'keydown', 'Enter', { on: el('button') }); assert.deepEqual(l.poll().pressed, []); key(l.target, 'keydown', 'KeyG', { on: el('button') }); assert.deepEqual(l.poll().pressed, ['gearToggle']);
});
check('the page keeps its own keys unless the lab asks for them', () => {
  const l = live(); assert.equal(key(l.target, 'keydown', 'ArrowDown').defaultPrevented, false); l.input.exclusive = true; assert.equal(key(l.target, 'keydown', 'ArrowUp').defaultPrevented, true); assert.equal(key(l.target, 'keydown', 'KeyJ').defaultPrevented, false);
});
check('release() drops keys and ramps without repeating a held button', () => { const l = live(); l.pads.push(pad({}, { 14: 1 })); key(l.target, 'keydown', 'ArrowDown'); l.poll(20); l.input.release(); const f = l.poll(); assert.equal(f.axes.pitch, 0); assert.deepEqual(f.pressed, []); });
check('a button still held after release() does not brake or reverse until it is pressed again', () => {
  const l = live(), hold = (on) => { l.pads[0] = pad({}, { 0: on, 4: on }); }; hold(1); assert.ok(l.poll().pressed.includes('replayToggle')); l.input.release();
  const f = l.poll(5); assert.deepEqual([f.hold.brake, f.hold.reverse, f.hold.throttleDown, f.throttleDelta], [false, false, false, 0]);
  hold(0); l.poll(); hold(1); assert.equal(l.poll().hold.brake, true); hold(0); l.poll(); l.input.release(); l.poll(); hold(1); assert.equal(l.poll().hold.brake, true, 'nothing was held: nothing to wait for');
});
check('Shift pressed for another key does not change the keys already held', () => {
  const l = live(); l.poll(); key(l.target, 'keydown', 'ArrowDown'); l.poll(40); key(l.target, 'keydown', 'ShiftLeft', { shiftKey: true }); key(l.target, 'keydown', 'KeyZ', { shiftKey: true });
  const f = l.poll(); assert.equal(f.axes.pitch, 1); assert.deepEqual(f.pressed, ['throttleIdle']); key(l.target, 'keyup', 'ShiftLeft'); assert.equal(l.poll(20).axes.pitch, 1); assert.equal(l.poll().hold.throttleDown, false);
});
check('a Shift combination a lab removes leaves the plain key', () => {
  const l = live({ profile: { keys: { 'Shift+ArrowDown': null } } }); l.poll(); key(l.target, 'keydown', 'ShiftLeft', { shiftKey: true }); key(l.target, 'keydown', 'ArrowDown', { shiftKey: true }); assert.ok(l.poll(30).axes.pitch > 0.9);
});
check('a switch or a choice that keeps the focus does not block the shortcuts, only the keys it uses itself', () => {
  const on = { matches: (q) => q.includes('checkbox'), closest: (q) => (q.startsWith('input,') ? on : null) }, l = live(); l.poll();
  key(l.target, 'keydown', 'KeyP', { on }); assert.deepEqual(l.poll().pressed, ['pause']); key(l.target, 'keydown', 'ArrowDown', { on }); assert.equal(l.poll(5).axes.pitch, 0);
});
check('letting go of the on-screen lever keeps its last position until it has been read', () => {
  const l = live(), p = l.input.pointerState; l.poll(); p.lever = 0.3; l.poll(); p.lever = 0; p.leverUp = true; assert.equal(l.poll().level.throttleAxis, 0); assert.equal(l.poll().level.throttleAxis, null);
});
check('a quick tap on an on-screen button counts once, even between two frames', () => {
  const l = live(), p = l.input.pointerState; l.poll(); p.taps.add('gearToggle'); assert.deepEqual(l.poll().pressed, ['gearToggle']); assert.deepEqual(l.poll().pressed, []);
  p.taps.add('gearToggle'); assert.deepEqual(l.poll().pressed, ['gearToggle']); l.poll(); p.taps.add('toga'); l.input.release(); assert.deepEqual(l.poll().pressed, []);
});
check('devices are listed and changes are announced; a browser that refuses is tolerated', () => {
  const l = live(); let n = 0; l.input.onchange(() => n++); l.poll(); assert.deepEqual(l.input.devices(), []); l.pads.push(pad(), null); l.poll(); assert.equal(n, 1);
  const [d] = l.input.devices(); assert.deepEqual([d.id, d.kind, d.axes.length, d.buttons.length], [FAKE, 'standard', 4, 17]); l.poll(); assert.equal(n, 1); l.pads.length = 0; l.poll(); assert.equal(n, 2);
  assert.equal(live({ getGamepads: () => { throw new Error('SecurityError'); } }).poll().axes.pitch, 0);
});
check('capture: the next moved axis, button or key; nothing flies meanwhile, nor when it ends', () => {
  const l = live(), got = [], stick = pad({ 2: -1 }, { 3: 1 }, { id: 'Stick', mapping: '' }); l.pads.push(stick); l.poll();
  l.input.capture((c) => got.push(c)); l.poll(3); assert.equal(got.length, 0, 'a trigger resting at −1 or a switch left on is not a movement');
  stick.axes[2] = 0.2; l.poll(); assert.deepEqual(got.pop(), { device: 'Stick', type: 'axis', index: 2 });
  l.input.capture((c) => got.push(c)); l.poll(); stick.buttons[5] = { pressed: true, value: 1 }; assert.deepEqual(l.poll().pressed, []); assert.deepEqual(got.pop(), { device: 'Stick', type: 'button', index: 5 });
  l.input.setBinding({ device: 'Stick', type: 'button', index: 5 }, 'toga'); assert.deepEqual(l.poll().pressed, []); stick.buttons[5] = { pressed: false, value: 0 }; l.poll(); stick.buttons[5] = { pressed: true, value: 1 }; assert.deepEqual(l.poll().pressed, ['toga']);
  l.input.capture((c) => got.push(c)); l.poll(); key(l.target, 'keydown', 'KeyG'); assert.deepEqual(l.poll().pressed, []); assert.deepEqual(got.pop(), { device: 'keyboard', type: 'key', code: 'KeyG' }); assert.deepEqual(l.poll().pressed, []);
  l.input.capture((c) => got.push(c)); l.poll(); assert.equal(got.length, 0, 'a key that was already down is not captured'); key(l.target, 'keydown', 'Escape'); l.poll(); assert.equal(got.pop(), null); key(l.target, 'keyup', 'Escape'); key(l.target, 'keyup', 'KeyG'); l.poll();
  const cancel = l.input.capture((c) => got.push(c)); cancel(); key(l.target, 'keydown', 'KeyV'); assert.deepEqual(l.poll().pressed, ['spoilersArm']); assert.equal(got.length, 0);
});
check('new bindings apply at once, are stored, and can be reset', () => {
  const st = storage(), l = live({ storage: st }); l.pads.push(pad({}, {}, { id: 'Stick', mapping: '' })); l.poll();
  l.input.setBinding({ device: 'Stick', type: 'axis', index: 3 }, { action: 'pitch', invert: true }); l.input.setBinding({ device: 'keyboard', type: 'key', code: 'KeyJ' }, 'toga');
  l.pads[0].axes[3] = -1; key(l.target, 'keydown', 'KeyJ'); const f = l.poll(); assert.equal(f.axes.pitch, 1); assert.deepEqual(f.pressed, ['toga']);
  const again = live({ storage: st }); again.pads.push(l.pads[0]); assert.equal(again.poll().axes.pitch, 1); again.input.resetBindings(); assert.equal(again.poll().axes.pitch, 0); assert.deepEqual(loadStored(st).devices, {});
  assert.throws(() => l.input.setBinding({ device: 'keyboard', type: 'key', code: 'KeyJ' }, 'nope'));
});
check('a stick without the standard layout: every control can be bound by moving it, and it survives a reload', () => {
  const st = storage(), l = live({ storage: st }), stick = pad({ 5: -1 }, {}, { id: 'Stick', mapping: '', axes: [0, 0, 0, -1, 0, -1] }); l.pads.push(stick); l.poll();
  const axis = (index) => ({ device: 'Stick', type: 'axis', index }), button = (index) => ({ device: 'Stick', type: 'button', index });
  l.input.assign('Stick', ['pitch'], axis(1), { invert: true }); l.input.assign('Stick', ['roll'], axis(0));
  l.input.assign('Stick', ['throttleAxis'], axis(3), { rest: -1, min: -1, max: 1 }); l.input.assign('Stick', ['brakeL'], axis(5), { rest: -1, min: -1, max: 1 }); l.input.assign('Stick', ['reverse'], button(4));
  stick.axes = [1, -1, 0, 0, 0, 0]; stick.buttons[4] = { pressed: true, value: 1 };
  for (const x of [l, live({ storage: st })]) { if (x !== l) x.pads.push(stick); const f = x.poll(); assert.deepEqual([f.axes.pitch, f.axes.roll, f.level.throttleAxis, f.hold.reverse], [1, 1, 0.5, true]); near(f.level.brakeL, 0.47, 0.03); }
  l.input.assign('Stick', ['pitch'], axis(4)); const own = l.input.padBindings('Stick'); assert.equal(own.axes[1], null); assert.equal(own.axes[4].action, 'pitch');
  l.input.assign('Stick', ['reverse'], null); assert.equal(l.poll().hold.reverse, false);
});
check('moving an action to another button leaves the replay on its button and one control per action', () => {
  const ids = (b) => [b ?? []].flat(), moved = reassign(STANDARD_GAMEPAD, ['reverse'], { type: 'button', index: 0 });
  assert.deepEqual(moved.buttons[4], ['throttleDown', 'replaySlower']); assert.deepEqual(moved.buttons[0], ['reverse', 'replayToggle', 'replayPlay']);
  const toYaw = reassign(STANDARD_GAMEPAD, ['yaw'], { type: 'axis', index: 2 }, { min: -1, max: 1, rest: 0 }); assert.deepEqual([toYaw.buttons[6], toYaw.buttons[7], ids(toYaw.axes[2].action)], [null, null, ['yaw']]);
  const roll = reassign(STANDARD_GAMEPAD, ['roll'], { type: 'axis', index: 2 }); assert.equal(roll.axes[0].action, 'replayScrub');
  const l = live(); l.pads.push(pad()); l.poll(); l.input.assign(FAKE, ['gearToggle'], { device: FAKE, type: 'button', index: 3 });
  const now = padBindings(DEFAULTS, l.input.bindings, FAKE, 'standard'); assert.deepEqual([ids(now.buttons[3]), ids(now.buttons[14]), now.buttons[5]], [['gearToggle'], ['replayPrevEvent'], STANDARD_GAMEPAD.buttons[5]]);
});
check('destroy() stops listening', () => { const l = live(); l.input.destroy(); key(l.target, 'keydown', 'KeyG'); assert.deepEqual(l.poll().pressed, []); });

console.log('Landing simulator');
/** Polls the same snapshot for some seconds and applies every frame to the state. */
const drive = (s, r, applied, snap, seconds = 1 / 60) => { for (let i = 0, n = Math.max(1, Math.round(seconds * 60)); i < n; i++) applyInput(s, r.poll(snap), applied, 1 / 60); return s; };
check('stick, pedals and lever reach the aircraft', () => {
  const s = createInitialState(), r = rig(), a = createApplied(); s.assist.rudder = false; r.poll(); const l0 = s.lever;
  drive(s, r, a, { pads: [pad({ 0: -1, 1: 1 }, { 7: 1 })] }); assert.deepEqual([s.stick.pitch > 0.6, s.stick.roll < -0.6, s.rudder], [true, true, 1]);
  drive(s, r, a, { pads: [pad()] }); assert.deepEqual([s.stick.pitch, s.stick.roll, s.rudder], [0, 0, 0]); drive(s, r, a, { keys: ['KeyA'], pads: [pad()] }, 1); near(s.lever, l0 + 0.35, 0.01); assert.equal(s.athr.on, true);
  drive(s, r, a, { pads: [pad()] }); drive(s, r, a, { keys: ['ShiftLeft', 'KeyZ'], pads: [pad()] }); assert.deepEqual([s.lever, s.athr.on], [0, false]); drive(s, r, a, { pads: [pad({}, { 3: 1 })] }); assert.equal(s.lever, 1);
});
check('flaps, gear, spoilers, autobrake and autothrust, one step per press', () => {
  const s = createInitialState(), r = rig(), a = createApplied(); r.poll(); const tap = (code) => { drive(s, r, a, { keys: [code] }, 0.3); drive(s, r, a, {}); };
  tap('KeyR'); assert.equal(s.flapSel, 3); tap('KeyF'); tap('KeyF'); assert.equal(s.flapSel, 4); tap('KeyG'); assert.equal(s.gearSel, false); tap('KeyV'); assert.equal(s.spoilersArmed, false);
  const modes = [0, 1, 2].map(() => { tap('KeyK'); return s.autobrake; }); assert.deepEqual(modes, ['OFF', 'LO', 'MED']); tap('KeyT'); assert.equal(s.athr.on, false); tap('KeyT'); assert.equal(s.athr.on, true);
});
check('left bumper: thrust down in the air, reverse once on the ground at idle; brakes build up in half a second', () => {
  const s = createInitialState(), r = rig(), a = createApplied(), lb = { pads: [pad({}, { 4: 1 })] }; r.poll({ pads: [pad()] }); drive(s, r, a, lb, 0.5); assert.equal(s.reverseSel, false);
  s.onGround = true; s.lever = 0; drive(s, r, a, lb); assert.equal(s.reverseSel, true); drive(s, r, a, { pads: [pad()] }); assert.equal(s.reverseSel, false);
  drive(s, r, a, { keys: ['KeyB'], pads: [pad()] }, 0.25); near(s.brake.l, 0.5, 0.05); drive(s, r, a, { keys: ['KeyB'], pads: [pad()] }, 0.5); assert.deepEqual(s.brake, { l: 1, r: 1 }); drive(s, r, a, { pads: [pad()] }); assert.deepEqual(s.brake, { l: 0, r: 0 });
});
check('a throttle device moves the lever only once it is moved', () => {
  const s = createInitialState(), r = rig(), a = createApplied(), at = (lever) => ({ pointer: { ...noPointer(), lever } }), l0 = s.lever;
  drive(s, r, a, at(0), 0.5); assert.equal(s.lever, l0); drive(s, r, a, at(0.5)); assert.equal(s.lever, 0.5); drive(s, r, a, {}); drive(s, r, a, at(0.9)); assert.equal(s.lever, 0.5); drive(s, r, a, at(0.7)); assert.equal(s.lever, 0.7);
});
check('the keyboard pull has the feel of the touchdown test', () => {
  // The same formula the test version used: 2.4 per second in, 8 back, no curve on keys.
  const s = createInitialState(), r = rig(), a = createApplied(); r.poll(); let want = 0;
  for (let i = 0; i < 240; i++) { const on = i % 40 < 14, to = on ? 1 : 0, d = (to === 0 ? 8 : 2.4) / 60; want = want < to ? Math.min(to, want + d) : Math.max(to, want - d); drive(s, r, a, on ? { keys: ['ArrowDown'] } : {}); near(s.stick.pitch, want, 1e-9); step(s, DT); }
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
