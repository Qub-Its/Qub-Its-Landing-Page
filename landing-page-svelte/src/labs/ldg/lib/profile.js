// Data for the drawings of the result screen, taken from the recording (pure).
import { createReplayState, pathHeight, stateAt } from './tape.js';

const FROM = -1500;
/**
 * From 1,500 m before the threshold to the end of the run.
 * @param {import('./tape.js').Recorder} rec @param {{ dir: number, kt: number, gust: number }} wind @param {number} [n] points
 */
export function profileOf(rec, wind, n = 240) {
  const s = createReplayState(wind);
  let a = rec.t0, b = rec.t1;
  // The distance only grows, so halving finds the moment of passing FROM.
  if (stateAt(rec, a, s).along < FROM) for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (stateAt(rec, m, s).along < FROM) a = m; else b = m; }
  const t0 = a, t1 = rec.t1, points = [];
  for (let i = 0; i <= n; i++) {
    stateAt(rec, t0 + ((t1 - t0) * i) / n, s);
    points.push({ t: s.t, along: s.along, cross: s.cross, height: s.radioAlt, path: Math.max(0, pathHeight(s.along)), stick: s.stick.pitch, thrust: s.athr.on ? s.thr : s.lever, reverse: s.rev, vs: s.vs });
  }
  return { t0, t1, points };
}
