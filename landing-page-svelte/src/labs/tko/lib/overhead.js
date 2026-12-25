// The overhead panel of the 737 in the takeoff simulator: the shared one, with what this aircraft tells it.
import { createCockpitPanel } from '../../shared/overhead/cockpit.svelte.js';
import { KIT } from '../../shared/overhead737/kit.js';
import { FLAPS } from './aircraft-737.js';

export { KIT };
/** @param {Omit<Parameters<typeof createCockpitPanel>[1], 'follow'>} o */
export const createPanel = (o) => createCockpitPanel(KIT, { ...o, follow(a, c) {
  const flaps = Number(FLAPS[a.flapSel]) || 0, changed = c.onGround !== a.onGround || c.flaps !== flaps || Math.abs(c.gear - a.gear) > 0.005;
  c.onGround = a.onGround; c.alt = a.alt; c.flaps = flaps; c.gear = a.gear; return changed;
} });
