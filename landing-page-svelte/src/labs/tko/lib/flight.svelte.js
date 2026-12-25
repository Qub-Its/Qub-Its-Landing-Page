// Flight store of the takeoff simulator (Svelte 5 runes): the only owner of the state and of the fixed-step loop. The
// simulation runs on a plain object (`live`); `flight` is what the views read, refreshed once per rendered frame.
import { createInitialState } from './schema.js';
import { DT, step } from './sim.js';
import { fly } from './pilot.js';
import { V } from './aircraft-737.js';
import { applyInput, createApplied } from './apply-input.js';
import { createEvents } from './events.js';
import { SQ07 } from '../../shared/world/runway.js';
import * as departure from './departure.svelte.js';
import { applyScenario } from './scenarios.js';
import { blend, FIELDS, snapshot } from '../../ldg/lib/interp.js';

const MAX_STEPS_PER_FRAME = 8;
const live = createInitialState();
let prev = snapshot(live), cur = snapshot(live);
const sample = snapshot(live);
/** Smooth quantities of the current frame, for the readouts. */
export const shown = $state(snapshot(live));
/** The rest of what the page shows. */
export const flight = $state({
  mode: /** @type {'briefing'|'flying'|'paused'|'result'} */ ('briefing'), scenario: 'calm', phase: live.phase, trim: live.trim, flapSel: live.flapSel, gearSel: true, onGround: true, wind: { ...live.wind },
  autobrakeOn: false, warn: { ...live.warn }, stickPitch: 0,
  /** Set when the run is over. */
  result: /** @type {Pick<import('./schema.js').TkoState, 'outcome'|'rotation'|'liftoff'|'at35'|'tailMinM'|'maxPitch'|'along'|'ias'>|null} */ (null),
  /** Latest call and when it was made, ms. */
  call: { id: '', at: 0 }, padLost: false, demo: false,
});
/** The state for the 3D view and the sound: blended where it can be. @type {any} */
export const displayed = new Proxy(live, { get: (t, k) => (/** @type {any} */ (sample)[k] ?? /** @type {any} */ (t)[k]) });

const events = createEvents((e) => { flight.call.id = e.id; flight.call.at = performance.now(); });
/** @type {ReturnType<typeof import('../../shared/input/input.js').createInput>|null} */
let input = null;
/** @type {import('../../shared/input/bindings.js').Frame|null} */
let actions = null;
let applied = createApplied(), raf = 0, last = 0, acc = 0, rate = 1, pilot = false, demo = false, pausedAt = -Infinity;
/** @type {() => void} */
let onframe = () => {};

function publish() {
  const f = flight, s = live;
  f.phase = s.phase; f.trim = s.trim; f.flapSel = s.flapSel; f.gearSel = s.gearSel; f.onGround = s.onGround; f.autobrakeOn = s.autobrakeOn; f.stickPitch = s.stick.pitch;
  f.warn.lowEnergy = s.warn.lowEnergy; f.warn.pitchLimit = s.warn.pitchLimit; f.warn.flapOverspeed = s.warn.flapOverspeed;
  blend(sample, prev, cur, acc / DT); Object.assign(shown, sample);
  if (s.outcome && f.mode === 'flying') {
    const { outcome, rotation, liftoff, at35, tailMinM, maxPitch, along, ias } = s;
    f.result = { outcome, rotation, liftoff, at35, tailMinM, maxPitch, along, ias }; f.mode = 'result';
  }
}
function frame(/** @type {number} */ now) {
  raf = requestAnimationFrame(frame);
  if (document.hidden || !last) { last = now; return; }
  const elapsed = Math.min((now - last) / 1000, 0.25); last = now;
  actions = input?.poll(performance.now()) ?? null;
  if (flight.mode === 'flying') {
    if (actions && !pilot && !demo) applyInput(live, actions, applied, elapsed);
    acc += elapsed * rate;
    let n = 0;
    while (acc >= DT && n < MAX_STEPS_PER_FRAME * rate) {
      [prev, cur] = [cur, prev];
      if (pilot || demo) fly(live, departure.target(live) ?? { alt: 9000, ias: V.v2 + 17 }, DT);
      step(live, DT); departure.tick(live, DT); snapshot(live, cur); events.update(live); acc -= DT; n++;
    }
    if (n >= MAX_STEPS_PER_FRAME * rate) acc = 0;
  }
  publish(); departure.publish(live); onframe();
}

/** Puts the aircraft at the start of a situation. @param {string} [id] */
export function load(id = flight.scenario) {
  const dep = departure.chosen();
  applyScenario(live, id, dep ? { runway: dep.runway, endFt: null } : { runway: SQ07.runway }); departure.begin(); flight.scenario = id; Object.assign(flight.wind, live.wind); flight.result = null; flight.call.id = '';
  input?.release(); applied = createApplied(); events.reset(); acc = 0; snapshot(live, prev); snapshot(live, cur); publish();
}
/** Starts from the beginning. @param {boolean} [show] the instructor flies it */
export function restart(show = false) { demo = flight.demo = show; load(); flight.padLost = false; flight.mode = 'flying'; }
export function pause(padLost = false) { if (flight.mode === 'flying') { input?.release(); flight.padLost = padLost; flight.mode = 'paused'; pausedAt = performance.now(); } }
export function resume() { if (flight.mode === 'paused') { flight.padLost = false; flight.mode = 'flying'; last = 0; } }
/** The pause key: leaving full screen with Escape also pauses, and the same press must not resume. */
export function togglePause() { if (flight.mode === 'flying') pause(); else if (performance.now() - pausedAt > 400) resume(); }
/** Chooses what is flown after the takeoff: a departure, or null for the straight climb at the practice runway. @param {string|null} icao */
export function chooseDeparture(icao) { departure.choose(icao); load(); }
export function toBriefing() { flight.mode = 'briefing'; load(); }
export function setRudderAid(/** @type {boolean} */ on) { live.assist.rudder = on; }
export const inputFrame = () => actions;
export const debugState = () => structuredClone(live);

/** @param {{ input: typeof input, onframe: () => void, rate?: number, pilot?: boolean }} o @returns {() => void} stop */
export function start(o) {
  input = o.input; onframe = o.onframe; rate = Math.min(8, Math.max(1, Math.round(o.rate ?? 1) || 1)); pilot = !!o.pilot; last = 0;
  const onhide = () => { last = 0; if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', onhide); raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onhide); input = null; };
}
