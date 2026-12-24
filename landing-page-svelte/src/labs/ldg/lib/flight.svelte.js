// Flight store of the landing simulator (Svelte 5 runes): the only owner of the state and of the fixed-step loop.
// The simulation runs on a plain object (`live`): stepping a $state proxy 120 times per second would cost most of the
// simulation budget. `flight` is its reactive mirror, refreshed once per rendered frame.
import { createInitialState } from './schema.js';
import { DT, setLever, setStick, step } from './sim.js';
import { flyReference } from './pilot.js';
import { blend, FIELDS, snapshot } from './interp.js';

const MAX_STEPS_PER_FRAME = 8;

let live = createInitialState();
/** Reactive mirror of the state for the views. Read-only: use the functions below to act on the aircraft. */
export const flight = $state(createInitialState());
let prev = snapshot(live), cur = snapshot(live);
const sample = snapshot(live);
const shown = $state(snapshot(live));
const SHOWN = new Set(FIELDS);
/** What the views draw: continuous quantities blended between the two latest steps, the rest from `flight`. @type {typeof flight} */
export const displayed = new Proxy(flight, { get: (t, k) => (SHOWN.has(/** @type {string} */ (k)) ? shown[/** @type {string} */ (k)] : t[k]) });

/** Which device moved the aircraft last (shown in the attempts list). */
export const control = $state({ device: /** @type {'keyboard'|'gamepad'} */ ('keyboard'), pad: /** @type {string|null} */ (null), stick: 0, pilot: false });

/** @type {Set<(s: typeof live, dt: number) => void>} */
const tickers = new Set();
/** @type {Set<() => void>} */
const framers = new Set();
let raf = 0, last = 0, acc = 0, rate = 1, running = false;

/** Timing of the current frame, ms: when its callback started, its interval, and the time spent on input and steps. */
export const cost = { start: 0, sim: 0, frame: 0 };

function publish() {
  const f = flight, s = live;
  f.t = s.t; f.paused = s.paused; f.law = s.law; f.lever = s.lever; f.onGround = s.onGround; f.autobrakeOn = s.autobrakeOn;
  f.spoilersArmed = s.spoilersArmed; f.autobrake = s.autobrake; f.bounces = s.bounces; f.outcome = s.outcome;
  f.athr.on = s.athr.on; f.athr.target = s.athr.target; f.stick.pitch = s.stick.pitch; f.stick.roll = s.stick.roll;
  f.warn.lowEnergy = s.warn.lowEnergy; f.warn.pitchLimit = s.warn.pitchLimit;
  if (f.touchdown?.t !== s.touchdown?.t || f.touchdown?.g !== s.touchdown?.g) f.touchdown = s.touchdown ? { ...s.touchdown } : null;
  blend(shown, prev, cur, acc / DT);
}

function frame(now) {
  if (!running) return;
  raf = requestAnimationFrame(frame);
  cost.start = performance.now();
  if (document.hidden || !last) { last = now; return; }
  cost.frame = now - last;
  const elapsed = Math.min(cost.frame / 1000, 0.25);
  last = now;
  if (!live.paused) {
    readInput(live, elapsed);
    acc += elapsed * rate;
    let n = 0;
    const max = MAX_STEPS_PER_FRAME * rate;
    while (acc >= DT && n < max) {
      const old = prev; prev = cur; cur = old;
      if (control.pilot) flyReference(live);
      step(live, DT);
      snapshot(live, cur);
      for (const fn of tickers) fn(live, DT);
      acc -= DT; n++;
    }
    if (n >= max) acc = 0;
  }
  cost.sim = performance.now() - cost.start;
  publish();
  for (const fn of framers) fn();
}

const onVisibility = () => { last = 0; acc = 0; releaseKeys(); if (document.hidden && !live.outcome) pause(true); };

export function start() {
  if (running) return;
  running = true; last = 0; acc = 0;
  document.addEventListener('visibilitychange', onVisibility);
  raf = requestAnimationFrame(frame);
}
export function stop() {
  running = false; cancelAnimationFrame(raf); raf = 0;
  document.removeEventListener('visibilitychange', onVisibility);
}
/** Restarts the timing and the blend after the state has been replaced. */
export function resync() { acc = 0; last = 0; snapshot(live, prev); snapshot(live, cur); publish(); }
/** Restarts the run (Phase 0 has one scenario). */
export function loadScenario() {
  const paused = live.paused;
  live = createInitialState(); live.paused = paused;
  keyPitch = keyRoll = 0; lever.dir = 0; lever.tap = 0;
  resync();
}
export function pause(on) { live.paused = !!on; releaseKeys(); flight.paused = live.paused; last = 0; }
export function setPilot(on) { control.pilot = !!on; }
export function setRate(x) { rate = Math.min(8, Math.max(1, Math.round(Number(x)) || 1)); }
/** Called after every step. @param {(s: typeof live, dt: number) => void} fn @returns {() => void} */
export function onTick(fn) { tickers.add(fn); return () => tickers.delete(fn); }
/** Called once per animation frame, after the steps. @returns {() => void} */
export function onFrame(fn) { framers.add(fn); return () => framers.delete(fn); }
/** Interpolated sample for the 3D view (the same object every time). */
export function frameSample() { return blend(sample, prev, cur, acc / DT); }
/** Plain copy of the state for the debug hook. */
export const debugState = () => structuredClone(live);

// ---- Raw input, for this phase only: Task 1.2 replaces it with the shared input layer. ----
const keys = new Set();
let keyPitch = 0, keyRoll = 0;
const lever = { t: -1, tap: 0, dir: 0 }; // press time, previous release time and direction of the lever keys / bumpers
const ramp = (v, to, dt) => { const d = (to === 0 || to * v < 0 ? 8 : 2.4) * dt; return v < to ? Math.min(to, v + d) : Math.max(to, v - d); };
const DEAD = 0.08, EXPO = 0.35;
const curve = (raw) => {
  const a = Math.abs(raw);
  if (!(a > DEAD)) return 0;
  const v = Math.min(1, (a - DEAD) / (1 - DEAD));
  return Math.sign(raw) * ((1 - EXPO) * v + EXPO * v * v * v);
};
const FLY_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyA', 'KeyZ']);

/** @returns {boolean} whether the key is used to fly */
export function keyDown(code, shift = false) {
  if (!FLY_KEYS.has(code)) return false;
  if (code === 'KeyZ' && shift) { if (!control.pilot) setLever(live, 0); return true; }
  keys.add(code); control.device = 'keyboard';
  return true;
}
export function keyUp(code) { keys.delete(code); }
export function releaseKeys() { keys.clear(); lever.dir = 0; }

/** First connected standard controller. */
function pad() {
  const list = navigator.getGamepads?.();
  if (list) for (let i = 0; i < list.length; i++) { const p = list[i]; if (p?.connected && p.mapping === 'standard') return p; }
  return null;
}
let padHeld = false;
/** Whether A / ✕ or Start has just been pressed on the controller (start, restart). Call once per frame. */
export function padStart() {
  const p = pad(), down = !!(p?.buttons[0]?.pressed || p?.buttons[9]?.pressed), edge = down && !padHeld;
  padHeld = down;
  if (p) control.pad = p.id;
  if (edge) control.device = 'gamepad';
  return edge;
}

function readInput(s, dt) {
  if (control.pilot) return;
  keyPitch = ramp(keyPitch, (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0), dt);
  keyRoll = ramp(keyRoll, (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), dt);
  const p = pad();
  let pitch = keyPitch, roll = keyRoll;
  if (p) {
    const py = curve(p.axes[1]), px = curve(p.axes[0]); // stick back = down = + = pull
    if (Math.abs(py) > Math.abs(pitch)) pitch = py;
    if (Math.abs(px) > Math.abs(roll)) roll = px;
    if (py !== 0 || px !== 0 || p.buttons[4]?.pressed || p.buttons[5]?.pressed) control.device = 'gamepad';
  }
  setStick(s, pitch, roll);
  // Thrust lever: 0.35 per second while held, 0.05 for a tap under 150 ms, idle on a double tap.
  const dir = (keys.has('KeyA') || p?.buttons[5]?.pressed ? 1 : 0) - (keys.has('KeyZ') || p?.buttons[4]?.pressed ? 1 : 0);
  const now = performance.now();
  if (dir !== lever.dir) {
    if (lever.dir === 0) {
      if (dir < 0 && now - lever.tap < 300) setLever(s, 0);
      lever.t = now;
    } else if (now - lever.t < 150) { setLever(s, s.lever + lever.dir * 0.05); if (lever.dir < 0) lever.tap = now; }
    lever.dir = dir;
  }
  if (dir !== 0 && now - lever.t >= 150) setLever(s, s.lever + dir * 0.35 * dt);
}
