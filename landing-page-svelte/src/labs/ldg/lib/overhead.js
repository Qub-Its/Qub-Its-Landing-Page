// The overhead panel of the A320 in the landing simulator: the shared one, with what this aircraft tells it.
import { createCockpitPanel } from '../../shared/overhead/cockpit.svelte.js';
import { KIT } from '../../shared/overhead320/kit.js';

export { KIT };
/** Whether the engines run is part of each setting of the panel. @param {Omit<Parameters<typeof createCockpitPanel>[1], 'follow'>} o */
export const createPanel = (o) => createCockpitPanel(KIT, { ...o, follow(a, c) {
  const gear = Number(a.gear), changed = c.onGround !== a.onGround || Math.abs(c.gear - gear) > 0.005;
  c.onGround = a.onGround; c.alt = a.alt; c.gear = gear; return changed;
} });
