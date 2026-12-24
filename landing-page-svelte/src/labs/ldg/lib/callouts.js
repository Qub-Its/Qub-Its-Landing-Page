// Height callouts and sound events of a run, derived from the state (pure). Feed it every simulation step.
/** Heights called on the way down, ft. */
export const HEIGHTS = [500, 200, 100, 50, 40, 30, 20, 10, 5];
const RETARD_EVERY = 1.1, RETARD_MAX = 6;

/** @typedef {{ id: string, strength: number }} SoundEvent id: 'h500'…'h5', 'retard', 'touchdown', 'nose', 'spoilers', 'reverse', 'crash' */

/** @param {(id: string, strength: number) => void} emit */
export function createCallouts(emit) {
  let t = Infinity, ra = 0, called = 0, retards = 0, retardAt = 0, main = false, nose = false, vs = 0, spoilers = false, reverse = false, over = false;
  /** @param {any} s */
  return function feed(s) {
    // A new run, or a jump in the replay: what is already out or already on the ground is not news.
    if (s.t < t || s.t > t + 0.5) { ra = s.radioAlt; called = 0; retards = 0; main = s.onGround; nose = s.wow.n; vs = s.vs; spoilers = s.spoilers > 0.02; reverse = s.rev > 0.02; over = false; }
    t = s.t;
    if (!s.touchdown) {
      // Each height once per run, so a balloon does not repeat them; only the lowest one when a step crosses two.
      let hit = -1;
      for (let i = called; i < HEIGHTS.length; i++) if (s.radioAlt <= HEIGHTS[i]) { if (ra > HEIGHTS[i]) hit = i; called = i + 1; }
      if (hit >= 0) emit(`h${HEIGHTS[hit]}`, 1);
    }
    // RETARD: at 20 ft, then again until the levers are at idle.
    if (s.radioAlt <= 20 && retards < RETARD_MAX && (retards === 0 ? s.radioAlt < 18.5 : s.lever >= 0.05 && s.t - retardAt >= RETARD_EVERY) && (retards > 0 || !s.touchdown)) {
      retards++; retardAt = s.t; emit('retard', 1);
    }
    const on = s.wow.l || s.wow.r;
    // The struts slow the descent within a few steps: use the fastest recent sink rate.
    vs = Math.min(s.vs, vs + 6);
    if (on && !main) emit('touchdown', Math.min(1, Math.max(0.12, -vs / 700)));
    if (s.wow.n && !nose) emit('nose', 0.35);
    if (s.spoilers > 0.02 && !spoilers) emit('spoilers', 1);
    if (s.rev > 0.02 && !reverse) emit('reverse', 1);
    if (!over && (s.outcome === 'crash' || s.outcome === 'tailStrike' || s.outcome === 'gearUp')) emit('crash', 1);
    // A skip shorter than a moment is the same contact.
    if (on) main = true; else if (s.radioAlt > 0.5) main = false;
    if (s.wow.n) nose = true; else if (s.radioAlt > 0.5) nose = false;
    spoilers = s.spoilers > 0.02; reverse = s.rev > 0.02; over = !!s.outcome; ra = s.radioAlt;
  };
}
