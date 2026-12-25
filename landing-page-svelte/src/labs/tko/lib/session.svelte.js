// What the visitor is doing: choosing a situation or a lesson, flying, paused, looking at the result or at the replay. The
// aircraft lives in flight.svelte.js; this store starts, stops and restarts it.
import { control, flight, load as place, mark, onTick, recorder, run as go, setPilot, setRudderAid, setSlow, displayed } from './flight.svelte.js';
import { enterFullscreen, leaveFullscreen, setAwake } from '../../ldg/lib/immersive.js';
import { loadSettings, saveSettings } from './settings.js';
import { SCENARIO_LIST } from './scenarios.js';
import { scoreTakeoff } from './scoring.js';
import { loadLessons, loadProgress, saveLesson, saveProgress } from './progress.js';
import { createLessonRun } from './lesson-run.js';
import { SQ07 } from '../../shared/world/runway.js';
import * as departure from './departure.svelte.js';
import { lessonAfter, lessonById, LESSONS, OUTCOMES, TAKEOFF_CUES } from '../content/lessons.js';

const stored = loadSettings(), SLOW = 0.75;
const known = (/** @type {string} */ id) => SCENARIO_LIST.some((s) => s.id === id);
/** @typedef {import('../content/lessons.js').L10n} L10n */
export const session = $state({
  /** The visitor is looking at the overhead panel: the flight waits. */
  overhead: false,
  mode: /** @type {'briefing'|'flying'|'paused'|'debrief'|'replay'|'lessonEnd'} */ ('briefing'),
  scenario: 'calm', fullscreen: stored.fullscreen !== false, rudderAid: stored.rudderAid !== false, portraitOk: stored.portraitOk === true, padLost: false,
  /** Grade of the latest run. */
  result: /** @type {import('./scoring.js').Result|null} */ (null),
  /** The reference pilot flew it: it does not count. */
  demo: false,
  /** The latest run is the best one so far in its situation. */
  record: false, best: loadProgress(known),
  /** The lesson chosen or being flown; null in a free flight. */
  lesson: /** @type {string|null} */ (null), lessonsDone: loadLessons((id) => !!lessonById(id)),
  /** Lessons run a quarter slower. */
  slow: stored.slow === true,
  /** What the instructor says while flying; null in a free flight without a demonstration. */
  coach: /** @type {{ cue: import('../content/lessons.js').Cue|null }|null} */ (null),
  /** How the latest lesson ended. */
  lessonEnd: /** @type {{ passed: boolean, reason: L10n|null, result: L10n|null }|null} */ (null),
});
let pausedAt = -Infinity, forced = false, follow = /** @type {ReturnType<typeof createLessonRun>|null} */ (null), warned = false;

/** Puts the aircraft at the start of the chosen lesson or situation. Lessons and the straight climb use the practice runway. */
function load() {
  const lesson = lessonById(session.lesson), dep = lesson ? undefined : departure.chosen();
  setRudderAid(lesson ? lesson.rudderAssist !== false : session.rudderAid);
  place(lesson?.scenario ?? session.scenario, { start: lesson?.start, endFt: dep ? null : lesson?.endFt, runway: dep?.runway ?? SQ07.runway });
  departure.begin(!!dep);
}
/** What is flown after the takeoff in the free flight: a published departure, or null for the straight climb. @param {string|null} icao */
export function chooseDeparture(icao) { departure.choose(icao); session.lesson = null; load(); }
export function chooseScenario(/** @type {string} */ id) { if (known(id)) { session.lesson = null; session.scenario = id; load(); } }
export function chooseLesson(/** @type {string} */ id) { if (lessonById(id)) { session.lesson = id; load(); } }
/** Start screen: the lessons or the free flight. @param {boolean} on */
export function showLessons(on) { saveSettings({ lessons: on }); if (on) chooseLesson(session.lesson ?? (LESSONS.find((l) => !session.lessonsDone[l.id]) ?? LESSONS[0]).id); else chooseScenario(session.scenario); }
export const wantsLessons = () => stored.lessons === true;
export function setRudderChoice(/** @type {boolean} */ on) { session.rudderAid = on; setRudderAid(on); saveSettings({ rudderAid: on }); }
export function setFullscreen(/** @type {boolean} */ on) { session.fullscreen = on; saveSettings({ fullscreen: on }); if (!on) leaveFullscreen(); else if (session.mode === 'flying') enterFullscreen(); }
export function setSlowTime(/** @type {boolean} */ on) { session.slow = on; saveSettings({ slow: on }); }
export function dismissRotate() { session.portraitOk = true; saveSettings({ portraitOk: true }); }

function enter() {
  session.mode = 'flying'; session.padLost = false; go(!session.overhead); setAwake(true);
  if (session.fullscreen && !control.pilot) enterFullscreen();
  /** @type {HTMLElement|null} */ (document.activeElement)?.blur();
}
function begin(/** @type {boolean} */ pilot, overhead = false) {
  session.overhead = overhead;
  const lesson = lessonById(session.lesson), dep = lesson ? undefined : departure.chosen();
  session.demo = pilot || forced; setPilot(session.demo, dep ? departure.pilot : lesson?.pilot, lesson ?? undefined); session.result = null; session.lessonEnd = null;
  load();
  follow = lesson ? createLessonRun(lesson) : pilot && !dep ? createLessonRun({ cues: TAKEOFF_CUES }) : null; warned = false;
  // The test is flown alone and at real speed.
  setSlow(lesson && !lesson.exam && session.slow ? SLOW : 1);
  session.coach = follow && (pilot || !lesson?.exam) ? { cue: null } : null;
  enter();
}
/** Starts the chosen situation or lesson from the beginning. */
export function fly() { begin(false); }
export const restart = fly;
/** Opens the overhead panel, or goes back to the flight. From the start screen, a flight begins and waits. @param {boolean} on */
export function lookUp(on) { if (session.mode === 'briefing' && on) begin(false, true); else if (session.mode === 'flying' && session.overhead !== on) { session.overhead = on; go(!on); } }
/** The reference pilot flies it. */
export function demo() { begin(true); }
/** The reference pilot flies every run (?autopilot=1). */
export function forcePilot() { forced = true; }
export function flyNextLesson() { const next = lessonAfter(session.lesson); if (next) { session.lesson = next.id; fly(); } }
export function pause(padLost = false) { if (session.mode === 'flying') { session.mode = 'paused'; session.padLost = padLost; pausedAt = performance.now(); go(false); setAwake(false); } }
export function resume() { if (session.mode === 'paused') enter(); }
/** The pause key. Leaving full screen with Escape also pauses, and the same key press must not resume. */
export function togglePause() { if (session.mode === 'flying') pause(); else if (session.mode === 'paused' && performance.now() - pausedAt > 400) resume(); }
export function toBriefing() { session.mode = 'briefing'; session.overhead = false; go(false); setAwake(false); leaveFullscreen(); load(); }

onTick((s, dt) => { departure.tick(s, dt); if (follow && session.mode === 'flying') { follow.tick(s, dt); if (follow.ctx.warnAt !== null && !warned) { warned = true; mark('warning'); } } });
/** Once per frame while flying: shows what the instructor says, and ends the run when it is over. */
export function attend() {
  if (session.mode !== 'flying') return;
  const lesson = lessonById(session.lesson);
  if (follow && session.coach) { const cue = follow.lesson.cues[follow.cue] ?? null; if (session.coach.cue?.say !== cue?.say) session.coach.cue = cue; }
  if (!lesson && departure.sid.on) { if (departure.sid.result) { departure.finish(session.demo); go(false); setAwake(false); session.mode = 'debrief'; } return; }
  if (!lesson) { if (flight.outcome) { grade(); session.mode = 'debrief'; } return; }
  if (!follow || !(follow.verdict || (lesson.exam && flight.outcome))) return;
  if (lesson.exam && flight.outcome) { session.scenario = lesson.scenario; grade(); follow.close(session.result?.grade === 'A' || session.result?.grade === 'B', flight.outcome); }
  const v = /** @type {string} */ (follow.verdict), passed = v === 'ok';
  session.lessonEnd = { passed, reason: passed ? null : lesson.fails?.[v] ?? OUTCOMES[v], result: lesson.result?.(/** @type {any} */ (displayed), follow.ctx) ?? null };
  if (passed && !session.demo) session.lessonsDone = saveLesson(session.lessonsDone, lesson.id);
  session.mode = 'lessonEnd'; go(false); setAwake(false);
}
function grade() {
  const result = scoreTakeoff({ recorder, outcome: /** @type {string} */ (flight.outcome), wind: { ...flight.wind }, assists: { ...flight.assist } }), before = session.best[session.scenario];
  session.result = result; go(false); setAwake(false);
  session.record = !session.demo && !!result.grade && !!before && result.score > before.score;
  if (!session.demo) session.best = saveProgress(session.best, session.scenario, result);
}
/** From the end of the test to its full result, which belongs to the free flight in the same situation. */
export function openResult() { if (session.mode === 'lessonEnd' && session.result) { session.lesson = null; session.mode = 'debrief'; } }
export function openReplay() { if (session.mode === 'debrief' && recorder.n > 1) { session.mode = 'replay'; setAwake(true); } }
export function closeReplay() { if (session.mode === 'replay') { session.mode = 'debrief'; setAwake(false); } }
/** The main button of the start screen and of the end of a lesson, for the keyboard and the controller. */
export function carryOn() { const won = session.mode === 'lessonEnd' && session.lessonEnd?.passed && !session.demo; if (won && lessonAfter(session.lesson)) flyNextLesson(); else if (won && session.result) openResult(); else fly(); }
