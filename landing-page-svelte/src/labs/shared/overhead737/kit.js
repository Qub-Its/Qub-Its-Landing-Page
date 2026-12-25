// The overhead of the 737 MAX, put together for the shared parts of overhead/ (cockpit.svelte.js, desk.js, ItemCard.svelte, three/overhead.js).
import * as P from './panel.js';
import * as O from './systems.js';
import * as V from './view.js';
import { gaugeShapes } from './faces.js';
import { TEXT } from './content/ui.js';
import { deskOf } from '../overhead/desk.js';

/** What pressing a test or a call also sets off, while it is pressed (chime and ground: once). */
const WARNINGS = /** @type {Record<string, import('../overhead/sound.js').Sound>} */ ({ mach1: 'clacker', mach2: 'clacker', stall1: 'shaker', stall2: 'shaker', attend: 'chime', grdCall: 'ground' });
/** Warning or call that a move sets off, or null. @param {import('../overhead/panel.js').Item} item @param {string|number} to @returns {import('../overhead/sound.js').Sound|null} */
export const warningOf = (item, to) => (to === 'in' ? WARNINGS[item.id] ?? null : null);

/** @type {import('../overhead/kit.js').Kit} */
export const KIT = {
  id: '737', P, O, V, face: gaugeShapes, TEXT, ready: 'takeoff',
  /** ALT HORN CUTOUT starts the horn to hear it, and silences it; letting go of the button does not. */
  noise: (item, to, playing) => (item.id === 'hornCut' ? (playing === 'horn' ? 'quiet' : 'horn') : warningOf(item, to)), keeps: (id) => id === 'hornCut',
  parts: (lang) => (lang === 'en' ? import('./content/en.js') : import('./content/es.js')).then((m) => m.PARTS),
  help: (lang) => Promise.all([import('./help.js'), lang === 'en' ? import('./content/more.en.js') : import('./content/more.es.js')]).then(([h, m]) => ({ ...h, ...m })),
};
/** @param {Parameters<typeof deskOf>[1]} [o] */
export const createDesk = (o) => deskOf(KIT, o);
