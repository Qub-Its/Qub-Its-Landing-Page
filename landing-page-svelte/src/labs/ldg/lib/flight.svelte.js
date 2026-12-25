// Flight store of the landing simulator (Svelte 5 runes): the only owner of the state and of the fixed-step loop.
// The simulation runs on a plain object (`live`): stepping a $state proxy 120 times per second would cost most of the
// simulation budget. `flight` is its reactive mirror, refreshed once per rendered frame.
import { createInitialState } from './schema.js';
import { DT, setAutobrake, step } from './sim.js';
import { PILOTS } from './pilot.js';
import { applyInput, createApplied } from './apply-input.js';
import { createEvents } from './events.js';
import { applyScenario } from './scenarios.js';
import { createTape, LDG_FIELDS } from './tape.js';
import { createRecorder } from '../../shared/replay/recorder.js';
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

/** Which device acted last, which usable controller there is, whether there is one without bindings, how many runs have been loaded, and whether the reference pilot flies. */
export const control = $state({ device: /** @type {'keyboard'|'gamepad'|'pointer'} */ ('keyboard'), pad: /** @type {string|null} */ (null), otherPad: false, /** its controls have been changed */ custom: false, runs: 0, pilot: false });

/** @type {Set<(s: typeof live, dt: number) => void>} */
const tickers = new Set();
/** @type {Set<() => void>} */
const framers = new Set();
/** @type {Set<(e: import('./events.js').LdgEvent) => void>} */
const listeners = new Set();
/** The latest run, for the grade and the replay. It starts again with every run. */
export const recorder = createRecorder({ fields: LDG_FIELDS });
const tape = createTape(recorder);
const events = createEvents((e) => { recorder.mark(e.id, e.t, e.data); for (const fn of listeners) fn(e); });
/** @type {ReturnType<typeof import('../../shared/input/input.js').createInput>|null} */
let input = null;
let applied = createApplied();
let raf = 0, last = 0, acc = 0, rate = 1, slow = 1, fly = PILOTS.land, running = false;

/** Timing of the current frame, ms: when its callback started, its interval, and the time spent on input and steps. */
export const cost = { start: 0, sim: 0, frame: 0 };

function publish() {
  const f = flight, s = live;
  f.t = s.t; f.scenario = s.scenario; f.paused = s.paused; f.law = s.law; f.lever = s.lever; f.onGround = s.onGround; f.autobrakeOn = s.autobrakeOn;
  f.spoilersArmed = s.spoilersArmed; f.autobrake = s.autobrake; f.bounces = s.bounces; f.outcome = s.outcome;
  f.athr.on = s.athr.on; f.athr.target = s.athr.target; f.stick.pitch = s.stick.pitch; f.stick.roll = s.stick.roll;
  f.flapSel = s.flapSel; f.gearSel = s.gearSel; f.reverseSel = s.reverseSel; f.brake.l = s.brake.l; f.brake.r = s.brake.r;
  f.windNow.x = s.windNow.x; f.windNow.y = s.windNow.y; f.windNow.z = s.windNow.z;
  f.warn.lowEnergy = s.warn.lowEnergy; f.warn.pitchLimit = s.warn.pitchLimit; f.warn.flapOverspeed = s.warn.flapOverspeed;
  const v = f.speeds, w = s.speeds; v.vls = w.vls; v.vapp = w.vapp; v.vmax = w.vmax; v.vaProt = w.vaProt; v.vaMax = w.vaMax;
  if (f.touchdown?.t !== s.touchdown?.t || f.touchdown?.g !== s.touchdown?.g || f.touchdown?.hardestVs !== s.touchdown?.hardestVs) f.touchdown = s.touchdown ? { ...s.touchdown } : null;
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
  readInput(elapsed);
  if (!live.paused) {
    acc += elapsed * rate * slow;
    let n = 0;
    const max = MAX_STEPS_PER_FRAME * rate;
    while (acc >= DT && n < max) {
      const old = prev; prev = cur; cur = old;
      if (control.pilot) fly(live);
      const over = live.outcome;
      step(live, DT);
      snapshot(live, cur);
      for (const fn of tickers) fn(live, DT);
      if (!over) { tape.feed(live); events.update(live); }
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
/** Puts the aircraft at the start of a scenario. @param {string} [id] @param {number} [seed] of the gusts
 *  @param {{ start?: Partial<import('./scenarios.js').Start>, goAroundFt?: number, autobrake?: 'OFF'|'LO'|'MED' }} [lesson] what a lesson or the settings change */
export function loadScenario(id = 'final15', seed = 1, { start: change, goAroundFt, autobrake } = {}) {
  applyScenario(live, id, seed, change);
  if (goAroundFt) live.goAroundFt = goAroundFt;
  if (autobrake) setAutobrake(live, autobrake);
  Object.assign(flight.wind, live.wind);
  releaseKeys(); applied = createApplied(); events.reset(); tape.begin(live); control.runs++;
  resync();
}
/** Pilot aids that change the flight. @param {{ rudder?: boolean }} assist */
export function setAssist(assist) { Object.assign(live.assist, assist); Object.assign(flight.assist, live.assist); }
export function pause(on) { live.paused = !!on; releaseKeys(); flight.paused = live.paused; last = 0; }
/** @param {boolean} on @param {string} [who] key of PILOTS */
export function setPilot(on, who = 'land') { control.pilot = !!on; fly = PILOTS[who]; }
/** Speed of time while practising, up to 1. */
export function setSlow(x) { slow = x; }
export function setRate(x) { rate = Math.min(8, Math.max(1, Math.round(Number(x)) || 1)); }
/** Called after every step. @param {(s: typeof live, dt: number) => void} fn @returns {() => void} */
export function onTick(fn) { tickers.add(fn); return () => tickers.delete(fn); }
/** Called with every event of the run (see events.js). @param {(e: import('./events.js').LdgEvent) => void} fn @returns {() => void} */
export function onEvent(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/** Called once per animation frame, after the steps. @returns {() => void} */
export function onFrame(fn) { framers.add(fn); return () => framers.delete(fn); }
/** Interpolated sample for the 3D view (the same object every time). */
export function frameSample() { return blend(sample, prev, cur, acc / DT); }
/** Plain copy of the state for the debug hook. */
export const debugState = () => structuredClone(live);

// ---- input ----
/** The shared input facade that flies the aircraft; null to disconnect it. @param {typeof input} next */
export function setInput(next) { input = next; }
/** Actions of the current animation frame, for the page (pause, restart, view). Null before the first frame.
 *  @type {import('../../shared/input/bindings.js').Frame|null} */
let actions = null;
export const inputFrame = () => actions;
export function releaseKeys() { input?.release(); }

function readInput(dt) {
  actions = input?.poll(performance.now()) ?? null;
  if (!actions) return;
  if (actions.device && actions.device !== control.device) control.device = actions.device;
  if (!live.paused && !live.outcome && !control.pilot) applyInput(live, actions, applied, dt);
}
