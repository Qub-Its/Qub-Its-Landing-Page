// What the visitor is doing: choosing a situation, flying, paused or looking at the result. The aircraft lives in
// flight.svelte.js; this store starts, stops and restarts it.
import { control, displayed, flight, loadScenario, onTick, recorder, setPilot, setSlow, pause as freeze, setAssist } from './flight.svelte.js';
import { enterFullscreen, leaveFullscreen, setAwake } from './immersive.js';
import { prefs } from './prefs.svelte.js';
import { loadSettings, saveSettings } from './settings.js';
import { SCENARIO_LIST } from './scenarios.js';
import { scoreLanding } from './scoring.js';
import { loadLessons, loadProgress, saveLesson, saveProgress } from './progress.js';
import { createLessonRun, papiWhites } from './lesson-run.js';
import { LANDING_CUES, lessonAfter, lessonById, LESSONS, OUTCOMES } from '../content/lessons.js';
import { RUNWAY, setRunway } from './sim.js';
import { airportById, AIRPORTS } from '../../shared/world/airports.js';

const stored = loadSettings();
const known = (/** @type {string} */ id) => SCENARIO_LIST.some((s) => s.id === id);
/** The practice runway keeps the plain ids it had before there were others. @param {string} airport @param {string} scenario */
const resultKey = (airport, scenario) => (airport === AIRPORTS[0].id ? scenario : `${airport}:${scenario}`);
const KEYS = new Set(AIRPORTS.flatMap((a) => SCENARIO_LIST.map((s) => resultKey(a.id, s.id))));
/** @typedef {{ n: number, device: string, sink: number|null, along: number|null, grade: string|null }} Attempt */
export const session = $state({
  mode: /** @type {'briefing'|'flying'|'paused'|'debrief'|'replay'|'lessonEnd'} */ ('briefing'),
  scenario: 'final15', seed: 1,
  /** Airport of the free flight; the lessons are flown at the practice runway. */
  airport: airportById(stored.airport)?.id ?? AIRPORTS[0].id,
  fullscreen: stored.fullscreen !== false,
  rudderAssist: stored.assists?.rudder !== false,
  portraitOk: stored.portraitOk === true,
  /** The visitor is looking at the overhead panel: the flight waits. */
  overhead: false,
  padLost: false,
  attempts: /** @type {Attempt[]} */ ([]),
  /** Grade of the latest run. */
  result: /** @type {import('./scoring.js').Result|null} */ (null),
  /** The reference pilot flew it: it does not count. */
  demo: false,
  /** The latest run is the best one so far in its situation. */
  record: false,
  best: loadProgress((id) => KEYS.has(id)),
  /** The lesson chosen or being flown; null in a free flight. */
  lesson: /** @type {string|null} */ (null),
  lessonsDone: loadLessons((id) => !!lessonById(id)),
  /** Lessons run a quarter slower. */
  slow: stored.slow === true,
  /** What the instructor shows while flying; null in a free flight without a demonstration. */
  coach: /** @type {{ cue: import('../content/lessons.js').Cue|null, held: number, need: number, whites: number|null }|null} */ (null),
  /** How the latest lesson ended. */
  lessonEnd: /** @type {{ passed: boolean, reason: L10n|null, result: L10n|null }|null} */ (null),
});
/** @typedef {import('../content/lessons.js').L10n} L10n */
let pausedAt = -Infinity;

export function chooseScenario(id) { if (known(id)) { session.lesson = null; session.scenario = id; load(); } }
/** @param {string|null} id @param {boolean} [keep] remember it for the next visit */
export function chooseAirport(id, keep = true) { const a = airportById(id); if (!a) return; session.airport = a.id; if (keep) saveSettings({ airport: a.id }); load(); }
/** Where the aircraft is now. */
export const activeAirport = () => (session.lesson ? AIRPORTS[0] : airportById(session.airport) ?? AIRPORTS[0]);
/** Key of the best result of the airport and situation chosen. */
export const bestKey = () => resultKey(activeAirport().id, session.scenario);
export function setRudderAssist(on) { session.rudderAssist = on; setAssist({ rudder: on }); saveSettings({ assists: { ...loadSettings().assists, rudder: on } }); }
export function setFullscreen(on) { session.fullscreen = on; saveSettings({ fullscreen: on }); if (!on) leaveFullscreen(); else if (session.mode === 'flying') enterFullscreen(); }
export function dismissRotate() { session.portraitOk = true; saveSettings({ portraitOk: true }); }

function go() {
  session.mode = 'flying'; session.padLost = false;
  freeze(session.overhead); setAwake(true);
  if (session.fullscreen && !control.pilot) enterFullscreen();
  /** @type {HTMLElement|null} */ (document.activeElement)?.blur();
}
/** Starts the chosen situation from the beginning. */
export function fly() { start(false); }
export const restart = fly;
/** The reference pilot flies the chosen situation. */
export function demo() { start(true); }
/** Opens the overhead panel, or goes back to the flight. From the start screen, a flight begins and waits. @param {boolean} on */
export function lookUp(on) { if (session.mode === 'briefing' && on) start(false, true); else if (session.mode === 'flying' && session.overhead !== on) { session.overhead = on; freeze(on); } }
function start(/** @type {boolean} */ pilot, overhead = false) {
  session.overhead = overhead;
  const lesson = lessonById(session.lesson);
  session.demo = pilot; setPilot(pilot || forced, lesson?.pilot); session.result = null; session.lessonEnd = null;
  load();
  run = lesson ? createLessonRun(lesson) : pilot ? createLessonRun({ cues: LANDING_CUES }) : null;
  // The test is flown alone and at real speed.
  setSlow(lesson && !lesson.exam && session.slow ? SLOW : 1);
  seen = null;
  session.coach = run && (pilot || !lesson?.exam) ? { cue: null, held: 0, need: lesson?.hold?.s ?? 0, whites: null } : null;
  go();
}
/** Puts the aircraft at the start of the chosen lesson or situation. */
function load() {
  const lesson = lessonById(session.lesson);
  setRunway(activeAirport().runway);
  setAssist({ rudder: lesson ? lesson.rudderAssist !== false : session.rudderAssist });
  loadScenario(lesson?.scenario ?? session.scenario, session.seed, lesson ?? (session.demo || forced ? undefined : { start: prefs.athr ? {} : { athr: false }, autobrake: prefs.autobrake }));
}

// ---- lessons ----
const SLOW = 0.75;
let run = /** @type {ReturnType<typeof createLessonRun>|null} */ (null), seen = /** @type {import('../content/lessons.js').Cue|null} */ (null);
onTick((s, dt) => { if (session.mode === 'flying') run?.tick(s, dt); });
const firstPending = () => (LESSONS.find((l) => !session.lessonsDone[l.id]) ?? LESSONS[0]).id;
export function chooseLesson(/** @type {string} */ id) { if (lessonById(id)) { session.lesson = id; load(); } }
/** Start screen: the lessons or the free flight. @param {boolean} on */
export function showLessons(on) { saveSettings({ lessons: on }); if (on) chooseLesson(session.lesson ?? firstPending()); else chooseScenario(session.scenario); }
export const wantsLessons = () => stored.lessons === true;
export function setSlowTime(/** @type {boolean} */ on) { session.slow = on; saveSettings({ slow: on }); }
export function flyNextLesson() { const next = lessonAfter(session.lesson); if (next) { session.lesson = next.id; fly(); } }
/** Once per frame while flying: shows what the instructor says and ends the lesson. @returns {boolean} the flight is over */
export function followLesson() {
  if (!run) return false;
  const c = session.coach, cue = run.lesson.cues[run.cue] ?? null, held = Math.floor(run.held * 10) / 10;
  if (c) { if (seen !== cue) c.cue = seen = cue; if (c.held !== held) c.held = held; c.whites = displayed.radioAlt > 100 && displayed.lever < 1 ? papiWhites(displayed.gsDev) : null; }
  const lesson = lessonById(session.lesson);
  if (!lesson || !(run.verdict || (lesson.exam && flight.outcome))) return false;
  if (lesson.exam) { session.scenario = lesson.scenario; finish(); run.close(session.result?.grade === 'A' || session.result?.grade === 'B', flight.outcome); }
  const v = /** @type {string} */ (run.verdict), passed = v === 'ok';
  session.lessonEnd = { passed, reason: passed ? null : lesson.fails?.[v] ?? OUTCOMES[v], result: lesson.result && flight.touchdown ? lesson.result(/** @type {any} */ (displayed), run.ctx) : null };
  if (passed && !control.pilot) session.lessonsDone = saveLesson(session.lessonsDone, lesson.id);
  session.mode = 'lessonEnd'; freeze(true); setAwake(false);
  return true;
}
/** From the end of the test to its full result, which belongs to the free flight in the same situation and place. */
export function openResult() { if (session.mode === 'lessonEnd' && session.result) { session.lesson = null; session.airport = AIRPORTS[0].id; session.mode = 'debrief'; } }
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
export function toBriefing() { session.mode = 'briefing'; session.overhead = false; freeze(true); setAwake(false); leaveFullscreen(); load(); }
/** The run has an outcome: grades it. */
export function finish() {
  const t = flight.touchdown, mine = !control.pilot;
  const result = scoreLanding({ recorder, outcome: flight.outcome ?? 'landed', wind: { ...flight.wind }, lengthM: RUNWAY.lengthM, aimM: RUNWAY.aimM, gpDeg: RUNWAY.gpDeg, assists: { ...flight.assist } });
  const sink = t ? Math.round(Math.max(t.vs, t.hardestVs)) : null, key = bestKey(), before = session.best[key];
  session.result = result; session.mode = 'debrief'; setAwake(false);
  session.record = mine && !!result.grade && !!before && result.score > before.score;
  if (mine) session.best = saveProgress(session.best, key, { grade: result.grade, score: result.score, sink });
  session.attempts.push({ n: session.attempts.length + 1, device: control.pilot ? 'pilot' : control.device, sink, along: t ? Math.round(t.along) : null, grade: result.grade });
}
export function openReplay() { if (session.mode === 'debrief' && recorder.n > 1) { session.mode = 'replay'; setAwake(true); } }
export function closeReplay() { if (session.mode === 'replay') { session.mode = 'debrief'; setAwake(false); } }
/** The main button of the start screen and of the end of a lesson, for the keyboard and the controller. */
export function carryOn() { const e = session.mode === 'lessonEnd' ? session.lessonEnd : null; if (e?.passed && !session.demo && lessonAfter(session.lesson)) flyNextLesson(); else if (e?.passed && !session.demo && session.result) openResult(); else fly(); }
