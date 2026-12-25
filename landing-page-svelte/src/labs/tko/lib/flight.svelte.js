// Flight store of the takeoff simulator (Svelte 5 runes): the only owner of the state and of the fixed-step loop. The
// simulation runs on a plain object (`live`); `flight` is what the page reads, refreshed once per rendered frame.
// What the visitor is doing (choosing, flying, paused…) is in session.svelte.js.
import { createInitialState } from './schema.js';
import { DT, step } from './sim.js';
import { PILOTS } from './pilot.js';
import { applyInput, createApplied } from './apply-input.js';
import { createEvents } from './events.js';
import { applyScenario } from './scenarios.js';
import { createTape, TKO_FIELDS } from './tape.js';
import { touchAction } from './touch-action.js';
import { createRecorder } from '../../shared/replay/recorder.js';
import { blend, FIELDS, snapshot } from '../../ldg/lib/interp.js';

const MAX_STEPS_PER_FRAME = 8;
const live = createInitialState();
let prev = snapshot(live), cur = snapshot(live);
const sample = snapshot(live);
/** Smooth quantities of the current frame, for the readouts. */
export const shown = $state(snapshot(live));
/** The rest of what the page shows. */
export const flight = $state({
  scenario: 'calm', running: false, phase: live.phase, lever: 0, flapSel: live.flapSel, gearSel: true, onGround: true, wind: { ...live.wind }, warn: { ...live.warn }, assist: { ...live.assist },
  /** What the single touch button does now. */
  touch: /** @type {ReturnType<typeof touchAction>} */ (null), outcome: /** @type {import('./schema.js').TkoState['outcome']} */ (null),
});
/** Which device acted last, which usable controller there is, whether there is one without bindings, how many runs have been loaded, and whether the reference pilot flies. */
export const control = $state({ device: /** @type {'keyboard'|'gamepad'|'pointer'} */ ('keyboard'), pad: /** @type {string|null} */ (null), otherPad: false, runs: 0, pilot: false });
const BLENDED = new Set(FIELDS);
/** The state for the 3D view and the sound: blended where it can be. @type {any} */
export const displayed = new Proxy(live, { get: (t, k) => (BLENDED.has(/** @type {string} */ (k)) ? /** @type {any} */ (sample)[k] : /** @type {any} */ (t)[k]) });

/** The latest run, for the grade and the replay. It starts again with every run. */
export const recorder = createRecorder({ fields: TKO_FIELDS });
const tape = createTape(recorder);
/** @type {Set<(e: import('./events.js').TkoEvent) => void>} */
const listeners = new Set();
/** @type {Set<(s: typeof live, dt: number) => void>} */
const tickers = new Set();
const emit = (/** @type {import('./events.js').TkoEvent} */ e) => { recorder.mark(e.id, e.t, e.data); for (const fn of listeners) fn(e); };
const events = createEvents(emit);
/** A moment that the page adds to the run. @param {string} id */
export const mark = (id) => emit({ t: live.t, id, data: null });

/** @type {ReturnType<typeof import('../../shared/input/input.js').createInput>|null} */
let input = null;
/** @type {import('../../shared/input/bindings.js').Frame|null} */
let actions = null;
let applied = createApplied(), raf = 0, last = 0, acc = 0, rate = 1, slow = 1, fly = PILOTS.takeoff, how = /** @type {{ warnKt?: number }|undefined} */ (undefined);
/** @type {() => void} */
let onframe = () => {};

function publish() {
  const f = flight, s = live;
  f.phase = s.phase; f.lever = s.lever; f.flapSel = s.flapSel; f.gearSel = s.gearSel; f.onGround = s.onGround; f.outcome = s.outcome; f.touch = touchAction(s);
  f.warn.lowEnergy = s.warn.lowEnergy; f.warn.pitchLimit = s.warn.pitchLimit; f.warn.flapOverspeed = s.warn.flapOverspeed;
  blend(sample, prev, cur, acc / DT); Object.assign(shown, sample);
}
function frame(/** @type {number} */ now) {
  raf = requestAnimationFrame(frame);
  if (document.hidden || !last) { last = now; return; }
  const elapsed = Math.min((now - last) / 1000, 0.25); last = now;
  actions = input?.poll(performance.now()) ?? null;
  if (actions?.device && actions.device !== control.device) control.device = actions.device;
  if (flight.running) {
    if (actions && !control.pilot && !live.outcome) applyInput(live, actions, applied, elapsed);
    acc += elapsed * rate * slow;
    let n = 0;
    const max = MAX_STEPS_PER_FRAME * rate;
    while (acc >= DT && n < max) {
      [prev, cur] = [cur, prev];
      const over = live.outcome;
      if (control.pilot && !over) fly(live, DT, how);
      step(live, DT); snapshot(live, cur);
      for (const fn of tickers) fn(live, DT);
      if (!over) { tape.feed(live); events.update(live); }
      acc -= DT; n++;
    }
    if (n >= max) acc = 0;
  }
  publish(); onframe();
}

/** Puts the aircraft at the start of a situation. @param {string} [id] @param {{ start?: import('./scenarios.js').Start, endFt?: number|null, runway?: any }} [o] what a lesson changes */
export function load(id = flight.scenario, { start, endFt, runway } = {}) {
  applyScenario(live, id, { start, endFt, runway }); flight.scenario = id; Object.assign(flight.wind, live.wind);
  input?.release(); applied = createApplied(); events.reset(); tape.begin(live); control.runs++; acc = 0; snapshot(live, prev); snapshot(live, cur); publish();
}
/** Runs or freezes the simulation. @param {boolean} on */
export function run(on) { if (!on || !flight.running) input?.release(); flight.running = on; last = 0; }
/** @param {boolean} on */
export function setRudderAid(on) { live.assist.rudder = flight.assist.rudder = on; }
/** @param {boolean} on @param {string|((s: typeof live, dt: number) => void)} [who] key of PILOTS, or the pilot itself @param {{ warnKt?: number }} [o] */
export function setPilot(on, who = 'takeoff', o) { control.pilot = on; fly = typeof who === 'function' ? who : PILOTS[who]; how = o; }
/** Speed of time while practising, up to 1. @param {number} x */
export function setSlow(x) { slow = x; }
/** Called after every step. @param {(s: typeof live, dt: number) => void} fn @returns {() => void} */
export function onTick(fn) { tickers.add(fn); return () => tickers.delete(fn); }
/** Called with every moment of the run (events.js). @param {(e: import('./events.js').TkoEvent) => void} fn @returns {() => void} */
export function onEvent(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export const inputFrame = () => actions;
export const debugState = () => structuredClone(live);

/** @param {{ input: typeof input, onframe: () => void, onhide: () => void, rate?: number }} o @returns {() => void} stop */
export function start(o) {
  input = o.input; onframe = o.onframe; rate = Math.min(8, Math.max(1, Math.round(o.rate ?? 1) || 1)); last = 0;
  const onhide = () => { last = 0; if (document.hidden) o.onhide(); };
  document.addEventListener('visibilitychange', onhide); raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onhide); input = null; };
}
