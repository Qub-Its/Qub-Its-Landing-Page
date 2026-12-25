// The study page of the 737 MAX overhead.
import { KIT } from '../../shared/overhead737/kit.js';
import { UI } from '../i18n.js';
import { KEYS } from '../lib/progress.js';

/** @typedef {{ kit: import('../../shared/overhead/kit.js').Kit & { rows: Record<'all'|'fwd'|'aft', number> }, UI: Record<'es'|'en', any>, seo: 'ovh'|'ovh320', key: string, progress: string, skip: string[], tours: () => Promise<import('../lib/tours.js').Tour[]> }} Aircraft
 *   seo = entry of src/seo.js; key, progress = where the settings and what the visitor has completed are kept; skip = texts that the quiz does not ask about */
/** @type {Aircraft} */
export const AIRCRAFT = { kit: { ...KIT, rows: { all: 5, fwd: 3, aft: 2 } }, UI, seo: 'ovh', key: 'qubits.ovh.v1', progress: KEYS.ovh, skip: ['irsKeys'], tours: () => import('../content/tours-737.js').then((m) => m.TOURS) };
