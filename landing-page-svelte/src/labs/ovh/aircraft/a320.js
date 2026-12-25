// The study page of the A320 overhead.
import { KIT } from '../../shared/overhead320/kit.js';
import { UI as BASE } from '../i18n.js';

const presets = { es: { flight: 'Como en vuelo', beforeStart: 'Antes de arrancar', cold: 'Apagado' }, en: { flight: 'As in flight', beforeStart: 'Before the start', cold: 'Switched off' } };
/** The words of the page are those of the 737, except what names the aircraft. */
export const UI = {
  es: { ...BASE.es, title: 'Panel superior A320', simHref: '/labs/landing-trainer/?view=overhead', langHref: '/en/labs/a320-overhead/', presets: presets.es,
    legal: 'Dibujo propio de un A320 con motores CFM56, para estudiar, sin relación con Airbus. No sirve para entrenamiento oficial ni para operar, y no sustituye al manual de tu avión. Los avisos «sin confirmar» están en la ficha de cada elemento.', print: { ...BASE.es.print, notice: 'Dibujo propio para estudiar. No sirve para operar. Sin relación con Airbus.' } },
  en: { ...BASE.en, title: 'A320 Overhead Panel', simHref: '/en/labs/landing-trainer/?view=overhead', langHref: '/labs/a320-overhead/', presets: presets.en,
    legal: 'Our own drawing of an A320 with CFM56 engines, for study, not affiliated with Airbus. Not for official training or operation, and it does not replace your aircraft’s manual. “Not confirmed” notes are on the card of each item.', print: { ...BASE.en.print, notice: 'Our own drawing, for study. Not for operation. Not affiliated with Airbus.' } },
};
/** @type {import('./737.js').Aircraft} */
export const AIRCRAFT = { kit: { ...KIT, rows: { all: 5, fwd: 3, aft: 1 } }, UI, seo: 'ovh320', key: 'qubits.ovh320.v1', skip: ['adirsKeys'], tours: () => import('../content/tours-a320.js').then((m) => m.TOURS) };
