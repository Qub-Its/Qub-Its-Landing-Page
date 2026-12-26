// Tower frequency during an approach (pure): decides what is heard and when. Our clearance comes first, then random traffic, and
// nothing new starts when it would run into the last 120 ft. Feed it once per frame with real time, because speech does not slow down.
import { clearanceId, frequency } from '../content/atc.js';
import DURATIONS from '../audio/radio/durations.json' with { type: 'json' };

/** @typedef {import('../content/atc.js').Line} Line */
/** @typedef {import('../content/atc.js').Talk} Talk */
/** Height at which the frequency goes quiet, ft, and ground speed at which the tower speaks again, kt. */
export const QUIET_FT = 120, VACATE_KT = 75;
const FIRST = 1.5, REPLY = 0.45;
export const secondsOf = (/** @type {Line} */ l) => /** @type {Record<string, number>} */ (DURATIONS)[l.id] ?? 0;
const lengthOf = (/** @type {Line[]} */ lines) => lines.reduce((sum, l) => sum + REPLY + secondsOf(l), 0);

/**
 * @param {(line: Line|null, seconds: number) => void} emit a transmission starts, or null: the current one is cut
 * @param {(ids: string[]) => void} [prepare] clips that will be needed soon
 * @param {() => number} [random]
 */
export function createRadio(emit, prepare = () => {}, random = Math.random) {
  /** @type {Line[]} */ let queue = [];
  let current = /** @type {Line|null} */ (null), left = 0, wait = 0, opened = false, around = false, vacated = false;
  /** @type {Talk[]} */ let bag = [];
  let next = /** @type {Talk|null} */ (null), latest = '';
  let runway = /** @type {any} */ (null), air = /** @type {ReturnType<typeof frequency>|null} */ (null);
  /** Every exchange is heard once before any is repeated, also from one flight to the next. */
  function draw() {
    if (!bag.length) {
      bag = [.../** @type {ReturnType<typeof frequency>} */ (air).chatter];
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      if (bag[bag.length - 1].id === latest) bag.reverse();
    }
    next = /** @type {Talk} */ (bag.pop()); latest = next.id;
    prepare(next.lines.map((l) => l.id));
  }
  const ask = (/** @type {Line[]} */ lines, /** @type {number} */ delay) => { queue = [...lines]; wait = delay; prepare(lines.map((l) => l.id)); };
  const pauseLength = () => 2 + 5 * random();
  function cut() { queue = []; if (current) { current = null; emit(null, 0); } }
  return {
    /** A new flight. @param {import('../../shared/world/runway.js').Runway} rw runway in use */
    begin(rw) {
      if (runway?.id !== rw.id || runway?.lat !== rw.lat) { // San José and the practice runway are both 07
        bag = []; next = null; air = frequency(rw); }
      runway = { ...rw }; queue = []; current = null; left = 0; wait = 0; opened = around = vacated = false;
    },
    /** After a pause, the interrupted message is said again. */
    resume() { if (current) { left = secondsOf(current); emit(current, left); } },
    current: () => current?.id ?? null,
    /** @param {any} s flight state @param {number} dt real seconds */
    tick(s, dt) {
      if (s.outcome || !air) return;
      if (!opened) { opened = true; const id = clearanceId(s.wind, runway); ask([...air.clearances.filter((l) => l.id === id), air.readback], FIRST); }
      if (!around && !s.touchdown && s.lever > 0.99 && s.vs > 300) { around = true; cut(); ask([air.around], 1.2); }
      if (!vacated && s.touchdown && s.onGround && s.gs < VACATE_KT) { vacated = true; cut(); ask([air.leave], 0.3); }
      if (current) { left -= dt; if (left > 0) return; current = null; wait = queue.length ? REPLY : pauseLength(); }
      wait -= dt;
      if (!queue.length) {
        if (!next) draw();
        if (wait > 0 || s.touchdown || !next) return;
        // Seconds until the quiet height; in level flight or climbing there is no hurry.
        const time = s.vs < -100 ? (s.radioAlt - QUIET_FT) / (-s.vs / 60) : s.radioAlt > 500 ? Infinity : 0;
        if (lengthOf(next.lines) > time) return;
        queue = [...next.lines]; next = null;
      }
      if (wait > 0) return;
      current = /** @type {Line} */ (queue.shift()); left = secondsOf(current);
      emit(current, left);
    },
  };
}
