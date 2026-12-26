// The badges: each one looks at the progress stored in the trainers and at the score. Pure.
import { AIRPORT_IDS, ITEMS } from './items.js';
import { LABS } from './points.js';
/** @typedef {import('./sources.js').Progress} Progress */
/** @typedef {{ p: Progress, best: Record<string, number>, stamps: Record<string, any> }} Ctx */

const pass = (/** @type {string|undefined} */ g) => g === 'A' || g === 'B';
/** Entries of the landings, with the airport and the situation apart. @param {Progress} p */
const landings = (p) => Object.entries(p.ldg).map(([id, b]) => { const [a, s] = id.includes(':') ? id.split(':') : [null, id]; return { airport: a, scenario: s, ...b }; });
/** Has been on the runway: a go-around stores no sink rate. */
const landed = (/** @type {any} */ b) => b.sink != null && b.grade !== 'D';
const all = (/** @type {Ctx} */ c, /** @type {string} */ lab, /** @type {string} */ kind) => [ITEMS[lab][kind].filter((id) => c.best[`${lab}.${kind}.${id}`]).length, ITEMS[lab][kind].length];
const yes = (/** @type {any} */ v) => [v ? 1 : 0, 1];

/** Real airports where the visitor has landed or whose departure has been flown. @param {Progress} p @returns {string[]} */
export const airportsOf = (p) => AIRPORT_IDS.filter((id) => landings(p).some((b) => b.airport === id && landed(b)) || (p.sid[id] && p.sid[id] !== 'D'));

/** `at` returns [how many, of how many]: earned when they are equal. @type {{ id: string, icon: string, lab: string|null, es: [string, string], en: [string, string], at: (c: Ctx) => number[] }[]} */
export const BADGES = [
  { id: 'six', icon: '6', lab: 'c172', es: ['Los seis básicos', 'Termina el primer nivel del Cessna 172'], en: ['The basic six', 'Finish the first level of the Cessna 172'], at: (c) => all(c, 'c172', 'task') },
  { id: 'solo', icon: '1', lab: 'c172', es: ['Vuelo solo', 'Aprueba las lecciones de despegue y aterrizaje del Cessna'], en: ['Solo flight', 'Pass the Cessna takeoff and landing lessons'], at: ({ p }) => [(p.c172.takeoff ? 1 : 0) + (p.c172.land ? 1 : 0), 2] },
  { id: 'stall', icon: '↓', lab: 'c172', es: ['Morro abajo', 'Recupera una pérdida con el Cessna con nota A o B'], en: ['Nose down', 'Recover from a stall in the Cessna with grade A or B'], at: ({ p }) => yes(pass(p.c172man.stall)) },
  { id: 'crosswind', icon: '⇉', lab: 'ldg', es: ['Viento de lado', 'Aterriza con viento cruzado en el Cessna y en el A320, con nota A o B'], en: ['Crosswind', 'Land in a crosswind in the Cessna and in the A320, with grade A or B'], at: ({ p }) => [(pass(p.c172man.xwindLanding) ? 1 : 0) + (landings(p).some((b) => b.scenario.startsWith('xwind') && b.sink != null && pass(b.grade)) ? 1 : 0), 2] },
  { id: 'silk', icon: 'A', lab: 'ldg', es: ['Seda', 'Aterriza el A320 con nota A'], en: ['Butter', 'Land the A320 with grade A'], at: ({ p }) => yes(landings(p).some((b) => b.sink != null && b.grade === 'A')) },
  { id: 'goaround', icon: '↗\uFE0E', lab: 'ldg', es: ['Buena decisión', 'Vete al aire cuando la aproximación del A320 no está estabilizada'], en: ['Good call', 'Go around when the A320 approach is not stabilised'], at: ({ p }) => yes(p.ldgLessons.goAround || landings(p).some((b) => b.sink === null && b.grade === 'A')) },
  { id: 'v1', icon: 'V1', lab: 'tko', es: ['Antes de V1', 'Aborta un despegue del 737 MAX a tiempo en las dos lecciones'], en: ['Before V1', 'Reject a 737 MAX takeoff in time in both lessons'], at: ({ p }) => [(p.tkoLessons.rejectLow ? 1 : 0) + (p.tkoLessons.rejectV1 ? 1 : 0), 2] },
  { id: 'overhead', icon: '737', lab: 'ovh', es: ['Todo en su sitio', 'Termina los recorridos del panel superior del 737 sin ayuda y acierta 9 de 10 con el panel entero'], en: ['Everything in its place', 'Finish the 737 overhead tours without help and get 9 out of 10 with the whole panel'], at: ({ p }) => [ITEMS.ovh.lesson.filter((id) => p.ovh.own[id]).length + (p.ovh.best.all >= 9 ? 1 : 0), ITEMS.ovh.lesson.length + 1] },
  { id: 'overhead320', icon: '320', lab: 'ovh320', es: ['Panel a oscuras', 'Termina los recorridos del panel superior del A320 sin ayuda y acierta 9 de 10 con el panel entero'], en: ['Dark panel', 'Finish the A320 overhead tours without help and get 9 out of 10 with the whole panel'], at: ({ p }) => [ITEMS.ovh320.lesson.filter((id) => p.ovh320.own[id]).length + (p.ovh320.best.all >= 9 ? 1 : 0), ITEMS.ovh320.lesson.length + 1] },
  { id: 'departure', icon: '⤴\uFE0E', lab: 'tko', es: ['Salida publicada', 'Vuela una salida real con el 737 MAX con nota A o B'], en: ['Published departure', 'Fly a real departure in the 737 MAX with grade A or B'], at: ({ p }) => yes(Object.values(p.sid).some(pass)) },
  { id: 'passport', icon: '✈\uFE0E', lab: 'ldg', es: ['Pasaporte', 'Consigue el sello de tres aeropuertos reales'], en: ['Passport', 'Get the stamps of three real airports'], at: ({ stamps }) => [Math.min(3, Object.keys(stamps).length), 3] },
  { id: 'reader', icon: 'PFD', lab: 'pfd', es: ['Ojos en el PFD', 'Termina todos los ejercicios del PFD'], en: ['Eyes on the PFD', 'Finish every PFD exercise'], at: (c) => all(c, 'pfd', 'task') },
  { id: 'upset', icon: '⟲', lab: 'pfd', es: ['Alas niveladas', 'Recupera las dos actitudes anormales del PFD con nota A o B'], en: ['Wings level', 'Recover from both PFD upsets with grade A or B'], at: ({ p }) => [(pass(p.pfdman.upsetLow) ? 1 : 0) + (pass(p.pfdman.upsetHigh) ? 1 : 0), 2] },
  { id: 'alone', icon: '★', lab: 'mcdu', es: ['Sin ayuda', 'Completa cinco niveles del MCDU sin pistas ni errores'], en: ['On your own', 'Finish five MCDU levels without hints or errors'], at: ({ p }) => [Math.min(5, ITEMS.mcdu.level.filter((id) => p.mcdu[id]?.solo).length), 5] },
  { id: 'dispatch', icon: '80', lab: 'mcdu', es: ['Listo para volar', 'Prepara un vuelo completo en el MCDU con 80 puntos o más'], en: ['Ready to fly', 'Prepare a whole flight on the MCDU with 80 points or more'], at: ({ p }) => yes(ITEMS.mcdu.grade.some((id) => p.mcdu[id]?.grade >= 80)) },
  { id: 'avionics', icon: 'G', lab: 'g1000', es: ['Cabina de cristal', 'Termina el curso G1000'], en: ['Glass cockpit', 'Finish the G1000 course'], at: (c) => all(c, 'g1000', 'task') },
  { id: 'streak', icon: '10', lab: 'e6b', es: ['Diez seguidos', 'Resuelve diez problemas seguidos del E6B'], en: ['Ten in a row', 'Solve ten E6B problems in a row'], at: ({ p }) => [Math.min(10, p.practice.best), 10] },
  { id: 'weather', icon: '☁\uFE0E', lab: 'wx', es: ['Ojo al cielo', 'Consigue nota A o B en los ocho vuelos del curso de meteorología'], en: ['Eye on the sky', 'Get grade A or B in the eight flights of the weather course'], at: ({ p }) => [ITEMS.wx.grade.filter((id) => pass(p.wx.best[id])).length, ITEMS.wx.grade.length] },
  { id: 'chartwork', icon: 'N', lab: 'chart', es: ['Carta en mano', 'Termina sin ayuda las ocho lecciones de cartas de navegación'], en: ['Chart in hand', 'Finish the eight navigation chart lessons without help'], at: (c) => all(c, 'chart', 'lesson') },
  { id: 'fix', icon: '⌖', lab: 'chart', es: ['Sé dónde estoy', 'Encuéntrate en la carta y llega a Gillespie con nota A o B'], en: ['I know where I am', 'Find yourself on the chart and reach Gillespie with grade A or B'], at: ({ p }) => yes(pass(p.chart.flights.where)) },
  { id: 'navigator', icon: '✦', lab: 'chart', es: ['Navegante', 'Haz los cuatro vuelos de cartas con nota A o B'], en: ['Navigator', 'Fly the four chart flights with grade A or B'], at: ({ p }) => [ITEMS.chart.grade.filter((id) => pass(p.chart.flights[id])).length, ITEMS.chart.grade.length] },
  { id: 'allround', icon: '◎', lab: null, es: ['Piloto completo', 'Gana puntos en todos los simuladores'], en: ['All-round pilot', 'Earn points in every simulator'], at: ({ best }) => [LABS.filter((lab) => Object.keys(best).some((k) => k.startsWith(`${lab}.`))).length, LABS.length] },
];
/** @param {Ctx} c @returns {string[]} */
export const earned = (c) => BADGES.filter((b) => { const [n, of] = b.at(c); return n >= of; }).map((b) => b.id);
