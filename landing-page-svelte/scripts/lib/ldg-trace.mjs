// The ten landing scenarios flown by the reference pilot, sampled every 0.5 s.
import { flyReference } from '../../src/labs/ldg/lib/pilot.js';
import { applyScenario, SCENARIO_LIST } from '../../src/labs/ldg/lib/scenarios.js';
import { createInitialState } from '../../src/labs/ldg/lib/schema.js';
import { DT, step } from '../../src/labs/ldg/lib/sim.js';

export const SCENARIO_IDS = SCENARIO_LIST.map((s) => s.id);
/** Rows of [x, y, h, pitch, bank, ias, vs, outcome]; the last one is the end of the run. @param {string} id */
export function flyTrace(id) {
  const s = createInitialState(), rows = [];
  applyScenario(s, id, 1);
  const row = () => rows.push([s.x, s.y, s.h, s.pitch, s.bank, s.ias, s.vs, s.outcome]);
  row();
  for (let i = 1; i <= 400 * 120 && !s.outcome; i++) { flyReference(s); step(s, DT); if (i % 60 === 0) row(); }
  row();
  return rows;
}
