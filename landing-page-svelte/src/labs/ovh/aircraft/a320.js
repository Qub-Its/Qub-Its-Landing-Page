// The study page of the A320 overhead.
import { KIT } from '../../shared/overhead320/kit.js';
import { UI as BASE } from '../i18n.js';
import { KEYS } from '../lib/progress.js';

const presets = { es: { flight: 'Listo para despegar', beforeStart: 'Antes de arrancar', cold: 'Apagado' }, en: { flight: 'Ready for takeoff', beforeStart: 'Before the start', cold: 'Switched off' } };
/** The words of the page are those of the 737, except what names the aircraft. */
export const UI = {
  es: { ...BASE.es, title: 'Panel superior A320', short: 'Panel A320', how: `${BASE.es.how} Un botón con el borde claro está fuera; con el borde oscuro, pulsado.`, simHref: '/labs/landing-trainer/?view=overhead', langHref: '/en/labs/a320-overhead/', presets: presets.es,
    legal: 'Dibujo propio de un A320 con motores CFM56, para estudiar, sin relación con Airbus. No sirve para entrenamiento oficial ni para operar, y no sustituye al manual de tu avión. Las fuentes están en la ficha de cada elemento.', print: { ...BASE.es.print, title: 'Panel superior A320 (motores CFM56)', colourKey: [['amber', 'atención o fallo'], ['white', 'no está en su posición normal'], ['blue', 'algo de uso temporal funciona'], ['green', 'disponible o abierto'], ['red', 'actuar ya']], notice: 'Dibujo propio para estudiar. No sirve para operar. Sin relación con Airbus.' } },
  en: { ...BASE.en, title: 'A320 Overhead Panel', short: 'A320 Panel', how: `${BASE.en.how} A button with a light edge is out; with a dark edge, pushed in.`, simHref: '/en/labs/landing-trainer/?view=overhead', langHref: '/labs/a320-overhead/', presets: presets.en,
    legal: 'Our own drawing of an A320 with CFM56 engines, for study, not affiliated with Airbus. Not for official training or operation, and it does not replace your aircraft’s manual. The sources are on the card of each item.', print: { ...BASE.en.print, title: 'A320 Overhead Panel (CFM56 engines)', colourKey: [['amber', 'attention or failure'], ['white', 'not in its normal position'], ['blue', 'something used at times is working'], ['green', 'available or open'], ['red', 'act now']], notice: 'Our own drawing, for study. Not for operation. Not affiliated with Airbus.' } },
};
/** @type {import('./737.js').Aircraft} */
export const AIRCRAFT = { kit: { ...KIT, rows: { all: 6, fwd: 4, aft: 3 } }, UI, seo: 'ovh320', key: 'qubits.ovh320.v1', progress: KEYS.ovh320, skip: ['adirsKeys'], tours: () => import('../content/tours-a320.js').then((m) => m.TOURS) };
