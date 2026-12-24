// What the visitor is doing: choosing a situation, flying, paused or looking at the result. The aircraft lives in
// flight.svelte.js; this store starts, stops and restarts it.
import { control, flight, loadScenario, pause as freeze, setAssist } from './flight.svelte.js';
import { enterFullscreen, leaveFullscreen, setAwake } from './immersive.js';
import { loadSettings, saveSettings } from './settings.js';
import { SCENARIO_LIST } from './scenarios.js';

const stored = loadSettings();
/** @typedef {{ n: number, device: string, sink: number|null, along: number|null, ok: boolean }} Attempt */
export const session = $state({
  mode: /** @type {'briefing'|'flying'|'paused'|'debrief'} */ ('briefing'),
  scenario: 'final15', seed: 1,
  fullscreen: stored.fullscreen !== false,
  rudderAssist: stored.assists?.rudder !== false,
  portraitOk: stored.portraitOk === true,
  padLost: false,
  attempts: /** @type {Attempt[]} */ ([]),
});
let pausedAt = -Infinity;

export function chooseScenario(id) { if (SCENARIO_LIST.some((s) => s.id === id)) { session.scenario = id; loadScenario(id, session.seed); } }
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
export function fly() { setAssist({ rudder: session.rudderAssist }); loadScenario(session.scenario, session.seed); go(); }
export const restart = fly;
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
/** The run has an outcome. */
export function finish() {
  const t = flight.touchdown;
  session.mode = 'debrief'; setAwake(false);
  session.attempts.push({ n: session.attempts.length + 1, device: control.pilot ? 'pilot' : control.device, sink: t ? Math.round(t.vs) : null, along: t ? Math.round(t.along) : null, ok: flight.outcome === 'landed' && !!t && t.hardestVs <= 360 });
}
