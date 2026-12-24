// Reactive session of the Manoeuvres mode: which manoeuvre is being flown (by the trainee or by the instructor),
// the live phase and deviations, the scan highlight and the debrief. The logic is in maneuvers.js (pure).
import { flight, onTick, resync } from './flight.svelte.js';
import { applyStick } from './sim.js';
import { maneuverById, setupManeuver, instructor, applyCommand, createRun, scoreRun, loadBest, saveBest, TOL } from './maneuvers.js';

const SCAN_S = 1.1; // seconds on each instrument of the scan

export const mv = $state({
  /** @type {string|null} */ id: null,
  /** @type {'demo'|'fly'} */ mode: 'fly',
  /** @type {'idle'|'running'|'done'} */ status: 'idle',
  phase: 0,
  T: 0,
  blind: false,
  /** @type {Record<string, number>} */ dev: {},
  /** @type {Record<string, number>} */ target: {},
  /** @type {string[]} */ scored: [],
  /** @type {string|null} */ scanPart: null,
  scanAid: true,
  /** @type {(ReturnType<typeof scoreRun> & {samples: any[]})|null} */ result: null,
  best: loadBest(),
});

/** @type {ReturnType<typeof createRun>|null} */
let run = null;
let off = /** @type {(() => void)|null} */ (null);

function show(view) {
  const man = /** @type {NonNullable<typeof run>} */ (run).man;
  mv.phase = view.index;
  mv.T = view.T;
  mv.dev = view.dev;
  mv.target = view.target;
  mv.scored = view.phase.score;
  mv.blind = mv.mode === 'fly' && !!man.blind && view.T < man.blind;
  const scan = view.phase.scan;
  mv.scanPart = mv.scanAid && !mv.blind ? scan[Math.floor(view.t / SCAN_S) % scan.length] : null;
}

function tick(s, dt) {
  if (!run || mv.status !== 'running') return;
  if (s.scenario !== 'manual') return endManeuver(); // another scenario was loaded from the controls
  const view = run.tick(s, dt);
  show(view);
  if (run.ended) return finish();
  // The instructor's hands for the next step. In a demo the trainee's inputs are overridden.
  if (mv.mode === 'demo') applyCommand(s, instructor(s, view.target, dt));
}

function finish() {
  if (!run) return;
  const sc = scoreRun(run);
  mv.result = { ...sc, samples: run.samples.slice() };
  mv.status = 'done';
  mv.scanPart = null;
  mv.blind = false;
  if (mv.mode === 'fly' && run.complete) mv.best = saveBest(mv.best, run.man.id, sc.grade);
  applyStick(flight, 0, 0);
  flight.paused = true; // freeze the picture for the debrief
}

/** @param {string} id @param {'demo'|'fly'} mode */
export function startManeuver(id, mode) {
  const man = maneuverById(id);
  if (!man) return;
  setupManeuver(flight, man);
  resync();
  run = createRun(man);
  mv.id = id; mv.mode = mode; mv.status = 'running'; mv.result = null;
  mv.scanAid = mode === 'demo' ? true : mv.scanAid;
  show(run.view(flight));
  off ??= onTick(tick);
}

/** Leaves the mode: back to free hand flying from wherever the aircraft is. */
export function endManeuver() {
  run = null;
  off?.(); off = null;
  mv.id = null; mv.status = 'idle'; mv.result = null; mv.scanPart = null; mv.blind = false;
  applyStick(flight, 0, 0);
  flight.paused = false;
}

/** Tolerance bands to draw on the PFD for the axes scored right now. */
export function bands() {
  if (mv.status !== 'running' || mv.blind) return null;
  /** @type {Record<string, {target: number, tol: number}>} */
  const out = {};
  for (const a of mv.scored) if (mv.target[a] != null) out[a] = { target: mv.target[a], tol: TOL[a] };
  return out;
}
