// The replay: which moment of the recording is on screen, how fast it runs and from where it is seen. App.svelte advances
// it once per frame and draws the state; components/ReplayBar.svelte shows and changes the store.
import { RUNWAY, wheelHeights } from './sim.js';
import { createReplayState, stateAt, WHEEL_DOWN } from './tape.js';
import { directorPace, directorView, MARKS, REPLAY_CAMERAS, rigFor } from './cameras.js';
import { orbitFrom } from '../../ldg/lib/camera.js';

/** @typedef {import('./cameras.js').ReplayCamera} ReplayCamera */
export const SPEEDS = [0.1, 0.25, 0.5, 1, 2, 4];
const FRAME = 1 / 60;

export const replay = $state({
  t: 0, t0: 0, t1: 0, playing: false, speed: 1, camera: /** @type {ReplayCamera} */ ('chase'), director: true, path: true,
  /** The automatic direction is showing slow motion. */
  slow: false,
  marks: /** @type {{ t: number, id: string }[]} */ ([]),
});
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, NO_WIND = { dir: 0, kt: 0, gust: 0 };
let rec = /** @type {import('./tape.js').Recorder|null} */ (null), state = createReplayState(NO_WIND), start = 0, along = 1100, outcome = /** @type {any} */ (null);
let events = /** @type {{ t: number, id: string, data: any }[]} */ ([]);
const lag = /** @type {Record<string, number>} */ ({}), orbit = { yaw: 205, pitch: 12, dist: 62 }, rig = { pos: [0, 0, 0], target: [0, 0, 0], fov: 45 };

/** Loads a recording and places it a little before the rotation. @param {import('./tape.js').Recorder} recorder @param {{ wind: { dir: number, kt: number, gust: number }, outcome: any }} o
 *  @returns what the view needs in loadReplay() */
export function open(recorder, o) {
  rec = recorder; state = createReplayState(o.wind); events = recorder.events; outcome = o.outcome;
  const vr = events.find((e) => e.id === 'rotate' || e.id === 'reject'), off = events.find((e) => e.id === 'liftoff');
  along = off?.data?.along ?? 1100; replay.t0 = rec.t0; replay.t1 = rec.t1; replay.marks = events.filter((e) => MARKS.includes(e.id)).map(({ t, id }) => ({ t, id }));
  start = Math.max(rec.t0, (vr ? vr.t : rec.t1 - 10) - 6); replay.camera = 'chase'; replay.director = true; replay.speed = 1; replay.playing = true; seek(start);
  const path = [], step = Math.max(0.2, (rec.t1 - rec.t0) / 1500), s = /** @type {any} */ ({});
  for (let t = off?.t ?? Infinity; t <= rec.t1; t += step) { rec.sample(t, s); path.push({ t: s.t, x: s.x, y: s.y, h: s.h - WHEEL_DOWN, vs: s.vs }); }
  return { contacts: [], path, line: [] };
}
const clamp = (/** @type {number} */ t) => Math.min(replay.t1, Math.max(replay.t0, t));
/** @param {number} t */
export function seek(t) { replay.t = clamp(t); replay.slow = false; }
/** Moves the picture one or more frames and stops there. @param {number} n */
export function stepFrames(n) { replay.playing = false; seek(replay.t + n * FRAME); }
/** At the end it starts again a little before the rotation. */
export function togglePlay() { if (!replay.playing && replay.t >= replay.t1 - 0.01) seek(start); replay.playing = !replay.playing; }
/** @param {number} x */
export function setSpeed(x) { if (SPEEDS.includes(x)) replay.speed = x; }
/** @param {1|-1} d */
export function changeSpeed(d) { setSpeed(SPEEDS[Math.min(SPEEDS.length - 1, Math.max(0, SPEEDS.indexOf(replay.speed) + d))]); }
/** @param {string} id a camera, or 'director' */
export function setCamera(id) {
  if (id === 'director') replay.director = true;
  else if (/** @type {readonly string[]} */ (REPLAY_CAMERAS).includes(id)) { replay.director = false; replay.camera = /** @type {ReplayCamera} */ (id); }
}
export function nextCamera() { const i = REPLAY_CAMERAS.indexOf(replay.camera); setCamera(replay.director ? REPLAY_CAMERAS[0] : REPLAY_CAMERAS[i + 1] ?? 'director'); }
/** Previous or next mark. Going back while it plays skips the mark that has just gone by. @param {1|-1} d */
export function jump(d) {
  const t = replay.t, to = d > 0 ? replay.marks.find((m) => m.t > t + 0.02) : replay.marks.findLast((m) => m.t < t - (replay.playing ? 0.8 : 0.02));
  seek(to ? to.t : d > 0 ? replay.t1 : replay.t0);
}
/** The last mark already passed. */
export const lastMark = () => replay.marks.findLast((m) => m.t <= replay.t + 0.001) ?? null;
/** Height of the tail above the runway at this moment, m. */
export const tailHeight = () => wheelHeights(/** @type {any} */ (state)).tail;

/** Once per frame. @param {number} dt s @param {number} scrub −1…1 from the arrows or the stick @returns the state at that moment (the same object every time) */
export function advance(dt, scrub) {
  if (!rec) return state;
  if (scrub) seek(replay.t + scrub * dt * 6);
  else if (replay.playing) {
    const factor = replay.director && replay.speed === 1 && !calm() ? directorPace(replay.t, events) : 1;
    replay.slow = factor < 1; replay.t = clamp(replay.t + dt * replay.speed * factor);
    if (replay.t >= replay.t1) { replay.playing = false; replay.slow = false; }
  }
  if (replay.director) { const c = directorView(replay.t, events); if (c !== replay.camera) replay.camera = c; }
  stateAt(rec, replay.t, state); state.outcome = replay.t >= replay.t1 - 0.001 ? outcome : null;
  return state;
}
/** Camera of this moment. @param {number} aspect of the picture */
export function camera(aspect) {
  rec?.sample(replay.t - 0.6, lag);
  rigFor(replay.camera, state, { hdg: RUNWAY.hdg, along, orbit, lagHdg: lag.hdg ?? RUNWAY.hdg }, rig);
  // On a narrow screen the view opens up, so the aircraft still fits across.
  const k = Math.min(1, aspect / 1.2);
  if (k < 1) rig.fov = Math.min(100, (Math.atan(Math.tan((rig.fov * Math.PI) / 360) / k) * 360) / Math.PI);
  return rig;
}

// ---- dragging turns the picture around the aircraft ----
const fingers = /** @type {Map<number, { x: number, y: number }>} */ (new Map());
const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
const zoom = (/** @type {number} */ k) => { orbit.dist = Math.min(220, Math.max(26, orbit.dist * k)); };
function hold() { if (replay.camera !== 'orbit') { Object.assign(orbit, orbitFrom(rig.pos, state, RUNWAY.hdg)); setCamera('orbit'); } else replay.director = false; }
export const pointer = {
  /** @param {PointerEvent} e */
  down(e) { if (e.button !== 0 || fingers.size > 1) return; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); /** @type {Element} */ (e.currentTarget).setPointerCapture(e.pointerId); },
  /** @param {PointerEvent} e */
  move(e) {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    if (replay.camera !== 'orbit' && fingers.size === 1 && Math.hypot(dx, dy) < 4) return; // a click is not a drag
    hold();
    const before = fingers.size === 2 ? gap() : 0;
    f.x = e.clientX; f.y = e.clientY;
    if (fingers.size === 2) zoom(before / Math.max(20, gap())); else { orbit.yaw = (orbit.yaw + dx * 0.35 + 360) % 360; orbit.pitch = Math.min(85, Math.max(-5, orbit.pitch + dy * 0.25)); }
  },
  /** @param {PointerEvent} e */
  up(e) { fingers.delete(e.pointerId); },
  /** @param {WheelEvent} e */
  wheel(e) { hold(); zoom(Math.exp(Math.sign(e.deltaY) * 0.12)); },
};
