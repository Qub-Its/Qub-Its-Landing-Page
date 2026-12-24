// Follows a lesson while the simulation steps: what the instructor says, the time held and the verdict (pure).
import { PAPI } from '../../shared/world/runway.js';
import { setLever } from './sim.js';

/** @typedef {import('../content/lessons.js').Lesson} Lesson */
/** @typedef {import('../content/lessons.js').Cue} Cue */
/** idleFt = height at which the thrust was taken off; climbed = it has been climbing after full thrust
 *  @typedef {{ idleFt: number|null, toga: boolean, climbed: boolean, reversed: boolean }} LessonCtx */

/** A prompt stays at least this long, s, so that it can be read. */
const DWELL = 0.7;
const IDLE_FT = 20;

/** White lights of the PAPI for a glide path deviation in dots (0.35° each), the same ones the 3D view draws. The real ones are too
 *  close together to be told apart more than a mile away, so the instructor repeats them. @param {number} dots */
export const papiWhites = (dots) => { let n = 0; for (const limit of PAPI) if (-0.35 * dots > limit) n++; return n; };

/**
 * Call tick() after every simulation step.
 * @param {Pick<Lesson, 'cues'> & Partial<Lesson>} lesson
 */
export function createLessonRun(lesson) {
  /** @type {LessonCtx} */
  const c = { idleFt: null, toga: false, climbed: false, reversed: false };
  let low = false, held = 0, cue = -1, cueAt = -Infinity, verdict = /** @type {string|null} */ (null);
  return {
    lesson, ctx: c,
    /** Index of the current prompt in lesson.cues. */
    get cue() { return cue; },
    get held() { return held; },
    /** null while it is open, 'ok', or why it failed: a key of lesson.fails or an outcome. */
    get verdict() { return verdict; },
    /** @param {import('./schema.js').LdgState} s @param {number} dt */
    tick(s, dt) {
      if (verdict) return;
      if (lesson.autoIdle && !s.touchdown && s.radioAlt < IDLE_FT && s.lever > 0) setLever(s, 0);
      if (!s.touchdown && s.lever >= 0.05) c.idleFt = null; else if (!s.touchdown && c.idleFt === null) c.idleFt = s.radioAlt;
      if (s.lever === 1) c.toga = true;
      if (c.toga && s.vs > 100) c.climbed = true;
      if (s.reverseSel) c.reversed = true;
      if (s.t - cueAt >= DWELL) { const i = lesson.cues.findIndex((x) => x.when(s, c)); if (i !== cue) { cue = i; cueAt = s.t; } }
      if (lesson.exam) return; // graded from the recording, when the flight ends
      // Without these two a lesson flown away from the runway would never end.
      if (!lesson.goAroundFt && lesson.judge && !s.touchdown) {
        if (s.radioAlt < 50) low = true;
        if (low && s.radioAlt > 100) { verdict = 'balloon'; return; }
        if (s.along > 0 && s.radioAlt > 150) { verdict = 'past'; return; }
      }
      if (lesson.hold) { held = lesson.hold.ok(s, c) ? held + dt : 0; if (held >= lesson.hold.s) { verdict = 'ok'; return; } }
      verdict = lesson.judge?.(s, c) ?? s.outcome;
    },
    /** Verdict of an exam. @param {boolean} passed @param {string|null} outcome */
    close(passed, outcome) { verdict = passed ? 'ok' : outcome && outcome !== 'landed' ? outcome : 'grade'; },
  };
}
