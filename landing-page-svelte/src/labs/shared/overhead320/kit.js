// The overhead of the A320, put together for the shared parts of overhead/ (cockpit.svelte.js, desk.js, ItemCard.svelte, three/overhead.js).
import * as P from './panel.js';
import * as O from './systems.js';
import * as V from './view.js';
import { gaugeShapes } from './faces.js';
import { TEXT } from './content/ui.js';
import { deskOf } from '../overhead/desk.js';

/** @typedef {import('../overhead/sound.js').Sound} Sound */
/** Tests that sound the fire warning while they are pressed. */
const TESTS = ['test1', 'testApu', 'test2', 'cargoTest'];
/** Calls and signs, heard once. */
const ONCE = /** @type {Record<string, Sound>} */ ({ callMech: 'ground', callFwd: 'chime', callAft: 'chime', callEmer: 'chime' });
/** What a move also sounds like: 'quiet' silences what is sounding. Without electrical power nothing sounds. @param {import('../overhead/panel.js').Item} item @param {string|number} to @param {string|null} playing @param {any} s the panel after the move @returns {Sound|'quiet'|null} */
export function noiseOf(item, to, playing, s) {
  const { id } = item, on = O.power(s).dc;
  if (on && to === 'in' && TESTS.includes(id)) return 'fire';
  if (O.horn(s)) return playing === 'evac' ? null : 'evac';
  if (playing === 'evac') return 'quiet';
  if (!on || to === 'out' || to === 'OFF' && id === 'callEmer') return null;
  return id === 'belts' || id === 'smoke' ? 'single' : ONCE[id] ?? null;
}

/** @type {import('../overhead/kit.js').Kit} */
export const KIT = {
  id: 'a320', P, O, V, face: gaugeShapes, TEXT, ready: 'flight',
  noise: noiseOf, keeps: (id) => !TESTS.includes(id),
  parts: (lang) => (lang === 'en' ? import('./content/en.js') : import('./content/es.js')).then((m) => m.PARTS),
  help: (lang) => Promise.all([import('./help.js'), lang === 'en' ? import('./content/more.en.js') : import('./content/more.es.js')]).then(([h, m]) => ({ ...h, ...m })),
};
/** @param {Parameters<typeof deskOf>[1]} [o] */
export const createDesk = (o) => deskOf(KIT, o);
