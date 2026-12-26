// What the board shows. The panels (Learn, Explore) write here; the views (Board, Flat, view3d) only read.
import { loadProgress } from './progress.js';
/** @typedef {import('./geo.js').Metres} Metres */
/** @typedef {import('../content/lessons.js').Show} Show */

export const study = $state({ progress: loadProgress() });
class Board {
  show = $state.raw(/** @type {Show} */ ({}));
  /** Altitude of the slider, the sheet and the aeroplane, ft. */
  alt = $state(3500);
  /** Taps and answers. @type {{ at: Metres, good: boolean|null }[]} */
  marks = $state.raw([]);
  /** End of the ruler that starts at show.from. @type {Metres|null} */
  to = $state.raw(null);
  /** The chart lies on the table, without heights. */
  low = $state(false);
  /** Angle set with the dial, degrees from true north. */
  dial = $state(0);
  /** Minutes flown on show.trip. */
  clock = $state(0);
  /** The aeroplane of a graded flight, where it has been, and whether the view goes with it. @type {{ at: Metres, hdg: number, bank?: number }|null} */
  me = $state.raw(null);
  /** @type {Metres[]} */
  track = $state.raw([]);
  follow = $state(false);
  /** What a tap on the board does. @type {((at: Metres) => void)|null} */
  tap = $state.raw(null);
}
export const board = new Board();
/** @param {Show} [show] @param {boolean} [low] */
export function lay(show = {}, low = false) { board.show = show; board.low = low; board.marks = []; board.to = null; board.me = null; board.track = []; board.follow = false; }
