// Sharpness of the picture: a fixed choice, or lowered step by step while the frames take too long (pure).
/** Largest number of screen pixels per CSS pixel. Automatic starts from the best. */
export const PIXELS = /** @type {const} */ ({ auto: 2, low: 1, med: 1.5, high: 2 });
const SLOW_MS = 22, STEP = 0.85, FLOOR = 0.4;
const WINDOW_MS = 1000, HICCUP_MS = 150;

/** Feed it the interval of every frame while flying. It only goes down, so the picture does not keep changing. */
export function createQuality() {
  let scale = 1, sum = 0, n = 0, slow = 0, before = 0, useless = 0, sharp = 1, done = false;
  return {
    get scale() { return scale; },
    /** @param {number} ms @returns {boolean} the scale has changed */
    update(ms) {
      if (done || ms > HICCUP_MS * 2) return false; // loading, or coming back to the page
      sum += Math.min(ms, HICCUP_MS); n++;
      if (sum < WINDOW_MS) return false;
      const mean = sum / n; sum = n = 0;
      if (mean <= SLOW_MS) { slow = 0; before = 0; return false; }
      if (++slow < 2) return false;
      slow = 0;
      // Not the drawing: a phone that saves battery at 30 frames, or a slow processor. Fewer pixels would only look worse.
      if (before && mean > before * 0.95) { if (++useless >= 2) { scale = sharp; done = true; return true; } } else { useless = 0; sharp = scale; }
      if (scale * STEP < FLOOR) { done = true; return false; }
      before = mean; scale *= STEP;
      return true;
    },
  };
}
