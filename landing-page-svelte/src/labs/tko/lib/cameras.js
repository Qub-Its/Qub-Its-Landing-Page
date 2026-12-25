// Replay cameras of the takeoff (pure): the landing simulator's, one behind the tail, and which one the automatic direction uses.
import { replayRig } from '../../ldg/lib/camera.js';

export const REPLAY_CAMERAS = /** @type {const} */ (['chase', 'side', 'tower', 'tail', 'orbit', 'top', 'cockpit']);
/** @typedef {typeof REPLAY_CAMERAS[number]} ReplayCamera */
/** Moments with a mark on the timeline. */
export const MARKS = ['kt80', 'v1', 'rotate', 'liftoff', 'ft35', 'gearUp', 'flapsUp', 'reject', 'warning', 'end:complete', 'end:stopped', 'end:crash', 'end:tailStrike', 'end:offRunway', 'end:overrun', 'end:gearUp'];

/** @param {ReplayCamera} id @param {any} s @param {any} ctx @param {{ pos: number[], target: number[], fov: number }} out what replayRig() takes */
export function rigFor(id, s, ctx, out) {
  if (id !== 'tail') return replayRig(id, s, ctx, out);
  // Low, behind and to one side, looking along the belly: the gap under the tail is what matters in the rotation.
  const h = (ctx.lagHdg * Math.PI) / 180, sin = Math.sin(h), cos = Math.cos(h), at = (/** @type {number} */ ahead, /** @type {number} */ right) => [s.x + ahead * sin + right * cos, s.y + ahead * cos - right * sin];
  [out.pos[0], out.pos[1]] = at(-32, 13); out.pos[2] = Math.max(1.2, s.h - 1.4);
  [out.target[0], out.target[1]] = at(-13, 0); out.target[2] = s.h - 0.6; out.fov = 44;
  return out;
}

/** @param {number} t @param {{ t: number, id: string }[]} events @returns {ReplayCamera} */
export function directorView(t, events) {
  const when = (/** @type {string} */ id) => events.find((e) => e.id === id)?.t, vr = when('rotate'), off = when('liftoff'), strike = when('end:tailStrike');
  if (vr === undefined || t < vr - 1.5) return 'chase';
  if (t < (off ?? strike ?? vr + 6) + 1.2) return 'tail';
  return off !== undefined && t < off + 9 ? 'side' : 'chase';
}
/** Speed of the automatic direction: slower while the tail is close to the runway. @param {number} t @param {{ t: number, id: string }[]} events */
export function directorPace(t, events) {
  const off = events.find((e) => e.id === 'liftoff' || e.id === 'end:tailStrike')?.t;
  return off !== undefined && t > off - 1.8 && t < off + 0.8 ? 0.4 : 1;
}
