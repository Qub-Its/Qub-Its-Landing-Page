// Notice that goes wherever an airport of Costa Rica can be flown: where its numbers come from and what they are not for.
import { AIP_AMENDMENT, AIP_EFFECTIVE } from './airports-cr.data.js';

/** Index of the AIP in force. */
export const AIP_URL = 'https://www.cocesna.org/aipca/history.html';
const day = (/** @type {string} */ lang) => new Date(`${AIP_EFFECTIVE}T12:00:00Z`).toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const CR_NOTICE = {
  es: {
    title: 'Aviso sobre este aeropuerto',
    /** Where the whole notice may be out of sight. */
    short: 'Datos simplificados: no sirven para navegar. Sin afiliación oficial.',
    text: `Solo para jugar y aprender: no lo uses para navegar, planificar vuelos ni entrenar de verdad. Los datos de la pista vienen del AIP de Costa Rica (enmienda ${AIP_AMENDMENT}, vigente desde el ${day('es')}), están simplificados, pueden tener errores o quedar desactualizados y no tienen garantía. El dibujo es nuestro y aproximado. Qub-its no está afiliado a la DGAC, a COCESNA ni a los aeropuertos, y ninguno de ellos ha revisado ni aprobado este simulador.`,
    link: 'Consulta siempre el AIP oficial', credit: 'Relieve: U.S. Geological Survey (SRTM y GMTED2010).',
  },
  en: {
    title: 'Notice about this airport',
    short: 'Simplified data: not for navigation. No official affiliation.',
    text: `Only for playing and learning: do not use it for navigation, flight planning or real training. The runway data come from the AIP of Costa Rica (amendment ${AIP_AMENDMENT}, in effect from ${day('en')}); they are simplified, may contain errors or go out of date, and carry no warranty. The scenery is our own and approximate. Qub-its is not affiliated with the DGAC, COCESNA or the airports, and none of them has reviewed or approved this simulator.`,
    link: 'Always check the official AIP', credit: 'Terrain: U.S. Geological Survey (SRTM and GMTED2010).',
  },
};
