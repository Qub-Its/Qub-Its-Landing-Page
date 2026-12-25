// What is heard during a takeoff, derived from the state (pure). The spoken calls are moments of the run (events.js); here
// are their names and the noises, which follow the state step by step.

/** Calls that are spoken: one clip each in audio/voice/. */
export const CALLS = ['kt80', 'v1', 'rotate', 'positiveRate', 'gearUp', 'flapsUp', 'warning'];

/** @param {(id: string, strength: number) => void} emit 'touchdown', 'nose', 'spoilers', 'reverse', 'crash' */
export function createSounds(emit) {
  let t = Infinity, main = true, vs = 0, gear = 1, spoilers = false, reverse = false, over = false;
  /** Feed it every step, or every frame of the replay. @param {any} s */
  return function feed(s) {
    // A new run, or a jump in the replay: what has already happened is not news.
    if (s.t < t || s.t > t + 0.5) { main = s.wow.l || s.wow.r; vs = s.vs; gear = s.gear; spoilers = s.spoilers > 0.02; reverse = s.rev > 0.02; over = !!s.outcome; }
    t = s.t;
    const on = s.wow.l || s.wow.r;
    // The struts slow the descent within a few steps: use the fastest recent sink rate.
    vs = Math.min(s.vs, vs + 6);
    if (on && !main) emit('touchdown', Math.min(1, Math.max(0.12, -vs / 700)));
    if (s.gear === 0 && gear > 0) emit('nose', 0.3); // the gear locks up
    if (s.spoilers > 0.02 && !spoilers) emit('spoilers', 1);
    if (s.rev > 0.02 && !reverse) emit('reverse', 1);
    if (!over && ['crash', 'tailStrike', 'gearUp'].includes(s.outcome)) emit('crash', 1);
    // A skip shorter than a moment is the same contact.
    if (on) main = true; else if (s.radioAlt > 0.5) main = false;
    gear = s.gear; spoilers = s.spoilers > 0.02; reverse = s.rev > 0.02; over = !!s.outcome;
  };
}
