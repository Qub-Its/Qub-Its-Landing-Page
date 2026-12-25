// Follows a lesson while the simulation steps: what the instructor says, the warnings, the time and the verdict (pure).
import { FLAPS_TAKEOFF } from './aircraft-737.js';

/** @typedef {import('../content/lessons.js').Lesson} Lesson */
/**
 * What has happened in the run. Times in s, null = not yet.
 * @typedef {{ warnAt: number|null, cutAt: number|null, cutKt: number, braked: boolean, maxCross: number, positiveAt: number|null, gearAt: number|null,
 *   flaps: { to: number, kt: number, ft: number }[], sank: boolean }} LessonCtx
 *   warnAt: the order to reject; cutAt, cutKt: thrust closed while rolling; maxCross: largest distance from the centre line on the ground, m;
 *   flaps: every retraction; sank: it descended after the first climb
 */

/** A prompt stays at least this long, s, so that it can be read. */
const DWELL = 0.7;
/** Standing still for this long ends the lesson, s. */
const STILL_S = 30;

/** Call tick() after every simulation step. @param {Pick<Lesson, 'cues'> & Partial<Lesson>} lesson */
export function createLessonRun(lesson) {
  /** @type {LessonCtx} */
  const c = { warnAt: null, cutAt: null, cutKt: 0, braked: false, maxCross: 0, positiveAt: null, gearAt: null, flaps: [], sank: false };
  let cue = -1, cueAt = -Infinity, still = 0, flapSel = FLAPS_TAKEOFF, verdict = /** @type {string|null} */ (null);
  return {
    lesson, ctx: c,
    /** Index of the current prompt in lesson.cues. */
    get cue() { return cue; },
    /** null while it is open, 'ok', or why it failed: a key of lesson.fails or an outcome. */
    get verdict() { return verdict; },
    /** @param {import('./schema.js').TkoState} s @param {number} dt */
    tick(s, dt) {
      if (verdict) return;
      if (lesson.warnKt && c.warnAt === null && c.cutAt === null && s.ias >= lesson.warnKt) c.warnAt = s.t;
      if (s.onGround && s.phase === 'reject' && c.cutAt === null) { c.cutAt = s.t; c.cutKt = s.ias; }
      if (c.cutAt !== null && s.brake.l > 0.3) c.braked = true;
      if (s.onGround && !s.liftoff) c.maxCross = Math.max(c.maxCross, Math.abs(s.cross));
      if (s.liftoff && s.vs > 300 && s.radioAlt > 35) c.positiveAt ??= s.t;
      if (s.liftoff && !s.gearSel) c.gearAt ??= s.t;
      if (s.flapSel < flapSel) c.flaps.push({ to: s.flapSel, kt: s.ias, ft: s.radioAlt });
      flapSel = s.flapSel;
      if (s.radioAlt > 200 && s.vs < -200) c.sank = true;
      if (s.t - cueAt >= DWELL) { const i = lesson.cues.findIndex((x) => x.when(s, c)); if (i !== cue) { cue = i; cueAt = s.t; } }
      still = s.onGround && s.gs < 2 && c.cutAt === null ? still + dt : 0;
      if (lesson.id && still >= STILL_S) { verdict = 'still'; return; }
      if (lesson.exam) return; // graded from the recording, when the flight ends
      verdict = lesson.judge?.(s, c) ?? s.outcome;
    },
    /** Verdict of an exam. @param {boolean} passed @param {string|null} outcome */
    close(passed, outcome) { verdict = passed ? 'ok' : outcome && outcome !== 'complete' ? outcome : 'grade'; },
  };
}
