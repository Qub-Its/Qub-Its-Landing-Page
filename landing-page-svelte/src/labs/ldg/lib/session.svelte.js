// What the visitor is doing: choosing a situation, flying, paused or looking at the result. The aircraft lives in
// flight.svelte.js; this store starts, stops and restarts it.
import { control, flight, loadScenario, recorder, setPilot, pause as freeze, setAssist } from './flight.svelte.js';
import { enterFullscreen, leaveFullscreen, setAwake } from './immersive.js';
import { loadSettings, saveSettings } from './settings.js';
import { SCENARIO_LIST } from './scenarios.js';
import { scoreLanding } from './scoring.js';
import { loadProgress, saveProgress } from './progress.js';
import { RUNWAY } from './sim.js';

const stored = loadSettings();
const known = (/** @type {string} */ id) => SCENARIO_LIST.some((s) => s.id === id);
/** @typedef {{ n: number, device: string, sink: number|null, along: number|null, grade: string|null }} Attempt */
export const session = $state({
  mode: /** @type {'briefing'|'flying'|'paused'|'debrief'|'replay'} */ ('briefing'),
  scenario: 'final15', seed: 1,
  fullscreen: stored.fullscreen !== false,
  rudderAssist: stored.assists?.rudder !== false,
  portraitOk: stored.portraitOk === true,
  padLost: false,
  attempts: /** @type {Attempt[]} */ ([]),
  /** Grade of the latest run. */
  result: /** @type {import('./scoring.js').Result|null} */ (null),
  /** The reference pilot flew it: it does not count. */
  demo: false,
  /** The latest run is the best one so far in its situation. */
  record: false,
  best: loadProgress(known),
});
let pausedAt = -Infinity;

export function chooseScenario(id) { if (known(id)) { session.scenario = id; loadScenario(id, session.seed); } }
export function setRudderAssist(on) { session.rudderAssist = on; setAssist({ rudder: on }); saveSettings({ assists: { ...loadSettings().assists, rudder: on } }); }
export function setFullscreen(on) { session.fullscreen = on; saveSettings({ fullscreen: on }); if (!on) leaveFullscreen(); else if (session.mode === 'flying') enterFullscreen(); }
export function dismissRotate() { session.portraitOk = true; saveSettings({ portraitOk: true }); }

function go() {
  session.mode = 'flying'; session.padLost = false;
  freeze(false); setAwake(true);
  if (session.fullscreen && !control.pilot) enterFullscreen();
  /** @type {HTMLElement|null} */ (document.activeElement)?.blur();
}
/** Starts the chosen situation from the beginning. */
export function fly() { start(false); }
export const restart = fly;
/** The reference pilot flies the chosen situation. */
export function demo() { start(true); }
function start(/** @type {boolean} */ pilot) {
  session.demo = pilot; setPilot(pilot || forced); session.result = null;
  setAssist({ rudder: session.rudderAssist }); loadScenario(session.scenario, session.seed); go();
}
let forced = false;
/** The reference pilot flies every run (?autopilot=1). @param {boolean} on */
export function forcePilot(on) { forced = on; setPilot(on); }
const MVP = SCENARIO_LIST.filter((s) => s.mvp);
/** The situation after the current one, or null. */
export const nextScenario = () => MVP[MVP.findIndex((s) => s.id === session.scenario) + 1] ?? null;
export function flyNext() { const next = nextScenario(); if (next) { chooseScenario(next.id); fly(); } }
export function pause(padLost = false) {
  if (session.mode !== 'flying') return;
  session.mode = 'paused'; session.padLost = padLost; pausedAt = performance.now();
  freeze(true); setAwake(false);
}
export function resume() { if (session.mode === 'paused') go(); }
/** The pause key. Leaving full screen with Escape also pauses, and the same key press must not resume. */
export function togglePause() { if (session.mode === 'flying') pause(); else if (session.mode === 'paused' && performance.now() - pausedAt > 400) resume(); }
/** Back to the choice of situation. */
export function toBriefing() { session.mode = 'briefing'; freeze(true); setAwake(false); leaveFullscreen(); loadScenario(session.scenario, session.seed); }
/** The run has an outcome: grades it. */
export function finish() {
  const t = flight.touchdown, mine = !control.pilot;
  const result = scoreLanding({ recorder, outcome: flight.outcome ?? 'landed', wind: { ...flight.wind }, lengthM: RUNWAY.lengthM, assists: { ...flight.assist } });
  const sink = t ? Math.round(Math.max(t.vs, t.hardestVs)) : null, before = session.best[session.scenario];
  session.result = result; session.mode = 'debrief'; setAwake(false);
  session.record = mine && !!result.grade && !!before && result.score > before.score;
  if (mine) session.best = saveProgress(session.best, session.scenario, { grade: result.grade, score: result.score, sink });
  session.attempts.push({ n: session.attempts.length + 1, device: control.pilot ? 'pilot' : control.device, sink, along: t ? Math.round(t.along) : null, grade: result.grade });
}
export function openReplay() { if (session.mode === 'debrief' && recorder.n > 1) { session.mode = 'replay'; setAwake(true); } }
export function closeReplay() { if (session.mode === 'replay') { session.mode = 'debrief'; setAwake(false); } }
