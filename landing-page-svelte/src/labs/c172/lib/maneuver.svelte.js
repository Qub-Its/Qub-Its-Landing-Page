// Session of the Manoeuvres mode: which one is being flown and by whom, the live phase and deviations, the scan cue and
// the debrief. The rules are in maneuvers.js and in the shared run engine.
import { createRun, scoreRun } from '../../shared/maneuvers/run.js';
import { AXES, best, maneuverById, setupManeuver, tolOf } from './maneuvers.js';
import { applyCommand, instructor } from './instructor.js';
import { control, onTick, pause, restoreRudder, setHdgBug, setUp } from './flight.svelte.js';

const SCAN_S = 1.2; // seconds on each instrument of the scan

export const mv = $state({
  /** @type {string|null} */ id: null,
  /** @type {'demo'|'fly'} */ mode: 'fly',
  /** @type {'idle'|'running'|'done'} */ status: 'idle',
  phase: 0, T: 0,
  /** @type {Record<string, number>} */ dev: {},
  /** @type {Record<string, any>} */ target: {},
  /** @type {string[]} */ scored: [],
  /** @type {string|null} */ scanPart: null,
  scanAid: true,
  /** @type {(ReturnType<typeof scoreRun> & { samples: any[], lost: number })|null} */ result: null,
  /** @type {Record<string, 'A'|'B'|'C'|'D'>} */ best: best.load(),
});

/** @type {ReturnType<typeof createRun>|null} */
let run = null;
let off = /** @type {(() => void)|null} */ (null), sinceShown = 0, scenario = '';

function show(view) {
  mv.phase = view.index; mv.T = view.T; mv.dev = view.dev; mv.target = view.target; mv.scored = view.phase.score;
  const scan = view.phase.scan;
  mv.scanPart = mv.scanAid ? scan[Math.floor(view.t / SCAN_S) % scan.length] : null;
  if (view.target.hdg != null) setHdgBug(view.target.hdg);
}

function tick(s, dt) {
  if (!run || mv.status !== 'running') return;
  if (s.scenario !== scenario) { endManeuver(); return; } // another situation was loaded from the controls
  const before = run.index;
  run.tick(s, dt);
  if (run.ended || s.crashed) { finish(); return; }
  const view = run.view(s);
  // The gauges change ten times per second: enough to read them, and cheap on a phone.
  sinceShown += dt;
  if (sinceShown > 0.1 || run.index !== before) { sinceShown = 0; show(view); }
  if (mv.mode === 'demo') applyCommand(s, instructor(s, view.target, dt));
}

function finish() {
  if (!run) return;
  const man = /** @type {import('./maneuvers.js').C172Maneuver} */ (run.man), score = scoreRun(run, { tol: tolOf(man) });
  mv.result = { ...score, samples: run.samples.slice(), lost: Math.max(0, (man.setup.alt ?? 0) - run.minAlt) };
  mv.status = 'done'; mv.scanPart = null;
  if (mv.mode === 'fly' && run.complete) mv.best = best.save(mv.best, man.id, score.grade);
  pause(true); // the picture stays for the debrief
}

/** @param {string} id @param {'demo'|'fly'} mode */
export function startManeuver(id, mode) {
  const man = maneuverById(id);
  if (!man) return;
  control.auto = mode === 'demo';
  let first = /** @type {any} */ (null);
  run = createRun(man, { axes: AXES });
  setUp((s) => { setupManeuver(s, man); scenario = s.scenario; first = run?.view(s); });
  Object.assign(mv, { id, mode, status: 'running', result: null });
  if (mode === 'demo') mv.scanAid = true;
  sinceShown = 0; show(first);
  off ??= onTick(tick);
}

/** Leaves the mode; the aeroplane stays where it is, in the visitor's hands. */
export function endManeuver() {
  run = null; off?.(); off = null; control.auto = false;
  Object.assign(mv, { id: null, status: 'idle', result: null, scanPart: null });
  restoreRudder(); pause(false);
}

/** Tolerance bands of the axes graded right now, for the dials. @returns {Record<string, { target: number, tol: import('../../shared/maneuvers/run.js').Tol }>|null} */
export function bands() {
  if (mv.status !== 'running') return null;
  const tol = tolOf(maneuverById(mv.id)), out = {};
  for (const a of mv.scored) if (mv.target[a] != null) out[a] = { target: mv.target[a], tol: tol[a] };
  return out;
}
