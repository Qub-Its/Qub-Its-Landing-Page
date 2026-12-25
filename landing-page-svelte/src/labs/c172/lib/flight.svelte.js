// Flight store of the C172 simulator (Svelte 5 runes): the only owner of the state and of the fixed-step loop.
// The simulation runs on a plain object (`live`); `flight` is its reactive mirror, refreshed once per frame. To act on the
// aeroplane use the functions below, never the mirror.
import { createInitialState } from './schema.js';
import * as sim from './sim.js';
import { applyScenario, SCENARIO_LIST, setCrosswind, windById, WINDS } from './scenarios.js';
import { AIRPORT, AIRPORT_LIST, knownAirport, setAirport, setGround } from './world.js';
import { createTerrain, loadPicture, terrainUrl } from '../../shared/world/terrain.js';
import { offset } from '../../shared/world/airports.js';
import { blend, FIELDS, snapshot } from './interp.js';
import { applyInput, createApplied } from './input-profile.js';

const DT = 1 / 60, MAX_STEPS = 4, SETTINGS_KEY = 'qubits.c172.settings.v1';
export const SCENARIOS = SCENARIO_LIST;
export { AIRPORT_LIST, WINDS };

const live = applyScenario(createInitialState(), 'cruise');
/** Reactive mirror of the state. */
export const flight = $state(structuredClone(live));
let prev = snapshot(live), cur = snapshot(live);
const shown = $state(snapshot(live));
const SHOWN = new Set(FIELDS), REST = Object.keys(live).filter((k) => !SHOWN.has(k) && typeof live[k] !== 'object');
/** What the views draw: continuous quantities blended between the two latest steps, the rest from `flight`. @type {typeof flight} */
export const displayed = new Proxy(flight, { get: (t, k) => (SHOWN.has(/** @type {string} */ (k)) ? shown[/** @type {string} */ (k)] : t[k]) });

/** auto = the instructor has the controls; padLost = the controller in use has been unplugged. */
export const control = $state({ auto: false, padLost: false });

/** @returns {{ autoRudder: boolean, readouts: boolean, baroUnit: 'inHg'|'hPa', wind: string, airport: string, sound: boolean }} */
function loadSettings() {
  let o = /** @type {any} */ ({}); // the figures are shown by default where the dials are small
  try { o = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') ?? {}; } catch { /* storage unavailable or damaged: defaults */ }
  return { autoRudder: o.autoRudder !== false, readouts: o.readouts ?? matchMedia('(max-width: 700px)').matches, baroUnit: o.baroUnit === 'hPa' ? 'hPa' : 'inHg', wind: windById(o.wind).id, airport: knownAirport(o.airport), sound: o.sound === true };
}
export const settings = $state(loadSettings());
live.autoRudder = flight.autoRudder = settings.autoRudder;
/** Stores the settings. */
export function saveSettings() {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* storage unavailable: they last for this visit */ }
}

/** The visitor's choice of rudder, applied at once. */
export function setAutoRudder(/** @type {boolean} */ on) { settings.autoRudder = on; restoreRudder(); saveSettings(); }
/** Back to that choice after a lesson or manoeuvre that is flown with the pedals. */
export function restoreRudder() { live.autoRudder = settings.autoRudder; publish(); }

/** @type {Set<(s: typeof live, dt: number) => void>} */
const tickers = new Set();
/** @type {Set<(pressed: string[]) => void>} */
const pressers = new Set();
/** @type {ReturnType<typeof import('../../shared/input/input.js').createInput>|null} */
let input = null;
let applied = createApplied(), raf = 0, last = 0, acc = 0, running = false;

function publish() {
  for (const k of REST) if (flight[k] !== live[k]) flight[k] = live[k];
  for (const k of FIELDS) flight[k] = live[k];
  flight.crashed = live.crashed;
  flight.yoke.pitch = live.yoke.pitch; flight.yoke.roll = live.yoke.roll; flight.wind.dir = live.wind.dir; flight.wind.kt = live.wind.kt;
  if (flight.touchdown?.t !== live.touchdown?.t) flight.touchdown = live.touchdown ? { ...live.touchdown } : null;
  blend(shown, prev, cur, acc / DT);
}

function frame(now) {
  if (!running) return;
  raf = requestAnimationFrame(frame);
  if (document.hidden || !last) { last = now; return; }
  const elapsed = Math.min((now - last) / 1000, 0.25);
  last = now;
  readInput(elapsed);
  if (!live.paused && !live.crashed) {
    acc += elapsed;
    let n = 0;
    while (acc >= DT && n < MAX_STEPS && !live.paused) {
      const old = prev; prev = cur; cur = old;
      sim.step(live, DT);
      snapshot(live, cur);
      for (const fn of tickers) fn(live, DT);
      acc -= DT; n++;
    }
    if (n >= MAX_STEPS) acc = 0;
  }
  publish();
}
const onVisibility = () => { last = 0; acc = 0; input?.release(); };

/** @param {typeof input} [device] the shared input facade */
export function start(device) {
  if (device) input = device;
  if (running) return;
  running = true; last = 0; acc = 0;
  document.addEventListener('visibilitychange', onVisibility);
  raf = requestAnimationFrame(frame);
}
export function stop() { running = false; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onVisibility); }

/** Restarts the timing and the blend after the state has been replaced. */
export function resync() { acc = 0; last = 0; snapshot(live, prev); snapshot(live, cur); publish(); }
/** Goes up when the airport or its hills change: the runway and the ground are not part of the state. */
export const scenery = $state({ n: 0 });
const asked = new Set();
/** The hills of a real airport are solid once its picture arrives; the flight does not wait for it. @param {string} id */
function loadGround(id) {
  const real = AIRPORT_LIST.find((a) => a.id === id)?.real, url = terrainUrl(id);
  if (!real?.site || !url || asked.has(id)) return;
  asked.add(id); const [ox, oy] = offset(real.site.ref, /** @type {any} */ (real.runway)), h = (real.runway.hdg * Math.PI) / 180;
  loadPicture(url).then(({ px }) => {
    const t = createTerrain(px, 4, id);
    // Some private browsing modes change the pixels a page reads: then the level runway is not level.
    if ([0, 0.5, 1].every((k) => Math.abs(t.height(ox + k * real.runway.lengthM * Math.sin(h), oy + k * real.runway.lengthM * Math.cos(h))) < 2)) { setGround(id, (x, y) => t.height(x + ox, y + oy)); scenery.n++; }
  }).catch(() => asked.delete(id));
}
/** Replaces the state: `fn` writes on the simulation itself, and may turn the automatic rudder off. @param {(s: typeof live) => void} fn @param {string} [airport] the lessons and manoeuvres use the practice runway */
export function setUp(fn, airport = 'SQ01') { if (airport !== AIRPORT.id) { setAirport(airport); scenery.n++; } loadGround(airport); live.paused = false; live.autoRudder = settings.autoRudder; fn(live); input?.release(); applied = createApplied(); control.padLost = false; resync(); }
export function loadScenario(/** @type {string} */ id) { setUp((s) => { applyScenario(s, id); setCrosswind(s, windById(settings.wind).cross); }, settings.airport); }
export function pause(/** @type {boolean} */ on) { live.paused = on; if (!on) control.padLost = false; input?.release(); last = 0; publish(); }
export function togglePause() { pause(!live.paused); }
/** Called after every step with the simulation itself. @param {(s: typeof live, dt: number) => void} fn @returns {() => void} */
export function onTick(fn) { tickers.add(fn); return () => tickers.delete(fn); }
/** Called with the actions pressed in a frame that are not for the aeroplane. @param {(pressed: string[]) => void} fn @returns {() => void} */
export function onPress(fn) { pressers.add(fn); return () => pressers.delete(fn); }
/** Plain copy of the state for the debug hook. */
export const debugState = () => structuredClone(live);

function readInput(dt) {
  const f = input?.poll(performance.now());
  if (!f) return;
  if (f.padLost) { live.paused = true; control.padLost = true; }
  else if (f.pressed.includes('pause')) togglePause();
  if (f.pressed.length) for (const fn of pressers) fn(f.pressed);
  if (!live.paused && !live.crashed && !control.auto) applyInput(live, f, applied, dt);
}

// ---- controls of the page: without effect while the instructor flies ----
const hands = (/** @type {(...a: any[]) => void} */ fn) => (/** @type {any[]} */ ...a) => { if (!control.auto && !live.crashed) { fn(live, ...a); publish(); } };
export const setYoke = hands(sim.setYoke), setThrottle = hands(sim.setThrottle), setTrim = hands(sim.setTrim), setFlaps = hands(sim.setFlaps), setRudder = hands(sim.setRudder), setBrake = hands(sim.setBrake);
export function setHdgBug(/** @type {number} */ deg) { live.hdgBug = ((deg % 360) + 360) % 360; }
