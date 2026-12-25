// Graded manoeuvres of the C172 simulator: what to fly, in which phases and with which tolerances. The run and the
// grade come from the shared engine (src/labs/shared/maneuvers/run.js). Pure JS.
import { createBestStore } from '../../shared/maneuvers/run.js';
import { V } from './aircraft.js';
import { applyScenario, setCrosswind } from './scenarios.js';
import { refresh, trimFor } from './sim.js';

/** @typedef {{ es: string, en: string }} L10n */
/** @typedef {'alt'|'ias'|'hdg'|'bank'|'vs'} Axis */
/** @typedef {import('../../shared/maneuvers/run.js').Tol} Tol */
/**
 * @typedef {object} C172Maneuver
 * @property {string} id
 * @property {L10n} name
 * @property {L10n} brief
 * @property {L10n} why
 * @property {{ scenario: string, alt?: number, ias?: number, hdg?: number, bank?: number, flaps?: number, wind?: number }} setup  wind = kt across the runway, + from the right
 * @property {boolean} [pedals]  flown without the automatic rudder
 * @property {Partial<Record<Axis, Tol>>} [tol]
 * @property {number} maxTime
 * @property {(s: any, c: any, phase: any) => string|null} [rules]
 * @property {(run: any) => 0|1|2|3} [gradeBy]
 * @property {any[]} phases
 */

export const AXES = /** @type {Axis[]} */ (['alt', 'ias', 'hdg', 'bank', 'vs']);
/** Tolerances of a private pilot's flight test. @type {Record<Axis, Tol>} */
export const TOL = { alt: 100, ias: 10, hdg: 10, bank: 5, vs: 200 };
export const UNITS = { alt: 'ft', ias: 'kt', hdg: '°', bank: '°', vs: 'ft/min' };
/** @param {C172Maneuver|null|undefined} man @returns {Record<Axis, Tol>} */
export const tolOf = (man) => ({ ...TOL, ...man?.tol });

const angleDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
const near = (v, t, tol) => Math.abs(v - t) <= tol;
/** The scan always goes back to the attitude indicator. */
const scan = (...parts) => parts.flatMap((p) => ['attitude', p]);
const overspeed = (s) => (s.flapOverspeed ? 'flapOverspeed' : null);
/** Altitude at the start of the stall manoeuvre. */
const STALL_ALT = 3000;

/** @type {C172Maneuver[]} */
export const MANEUVERS = [
  {
    id: 'level', maxTime: 90, setup: { scenario: 'cruise', alt: 3060, ias: 96, hdg: 86, bank: 7 },
    name: { es: 'Recto y nivelado', en: 'Straight and level' },
    brief: { es: 'El avión empieza algo alto, lento y alabeado. Llévalo a 3000 ft, rumbo 090 y 100 kt, y mantenlo 30 s.', en: 'The aeroplane starts a little high, slow and banked. Bring it to 3,000 ft, heading 090 and 100 kt, and hold it for 30 s.' },
    why: { es: 'Es la base de todo: fijas una actitud y una potencia, compruebas el resultado en los demás instrumentos y corriges poco. Cuando esté estable, compensa para volar sin fuerza en los cuernos.', en: 'Everything builds on it: you set an attitude and a power, check the result on the other instruments and correct a little. Once it is steady, trim so that you hold no force on the yoke.' },
    phases: [
      { id: 'capture', score: [], scan: scan('altimeter', 'headingIndicator', 'asi'), target: () => ({ alt: 3000, hdg: 90, ias: 100 }),
        say: { es: 'Nivela las alas, baja con suavidad a 3000 ft y ajusta la potencia para 100 kt.', en: 'Level the wings, ease down to 3,000 ft and set the power for 100 kt.' },
        until: (s, c) => c.t > 40 || (c.t > 4 && near(s.alt, 3000, 40) && near(angleDiff(s.hdg, 90), 0, 4) && near(s.ias, 100, 5) && Math.abs(s.vs) < 200) },
      { id: 'hold', score: ['alt', 'hdg', 'ias'], scan: scan('altimeter', 'vsi', 'headingIndicator', 'asi'), target: () => ({ alt: 3000, hdg: 90, ias: 100 }),
        say: { es: 'Mantén 3000 ft, rumbo 090 y 100 kt. Horizonte, altímetro, horizonte, rumbo, horizonte, velocidad.', en: 'Hold 3,000 ft, heading 090 and 100 kt. Horizon, altimeter, horizon, heading, horizon, airspeed.' },
        until: (s, c) => c.t >= 30 },
    ],
  },
  {
    id: 'climb', maxTime: 220, setup: { scenario: 'cruise', alt: 3000, ias: 100 },
    name: { es: 'Ascenso y nivelada', en: 'Climb and level-off' },
    brief: { es: `Sube de 3000 a 4000 ft a ${V.y} kt con toda la potencia, y nivela sin pasarte.`, en: `Climb from 3,000 to 4,000 ft at ${V.y} kt with full power, and level off without overshooting.` },
    why: { es: `En el ascenso la potencia es fija y la velocidad se controla con el cabeceo: ${V.y} kt es la velocidad que más altura gana por minuto. Al nivelar, baja el morro primero, deja que acelere y reduce potencia después.`, en: `In the climb the power is fixed and you control the speed with pitch: ${V.y} kt gains the most height per minute. To level off, lower the nose first, let it accelerate and then reduce power.` },
    phases: [
      { id: 'entry', score: [], scan: scan('asi', 'tachometer'), target: () => ({ law: 'climb', ias: V.y, hdg: 90 }),
        say: { es: `Toda la potencia y morro arriba, unos 10°. Deja que la velocidad baje a ${V.y} kt.`, en: `Full power and nose up, about 10°. Let the speed come down to ${V.y} kt.` },
        until: (s, c) => c.t > 40 || (c.t > 2 && near(s.ias, V.y, 4)) },
      { id: 'climb', score: ['ias', 'hdg'], scan: scan('asi', 'headingIndicator', 'altimeter'), target: () => ({ law: 'climb', ias: V.y, hdg: 90 }),
        say: { es: `Mantén ${V.y} kt con el cabeceo. Si la velocidad baja, baja un poco el morro. Nivelas a 4000 ft.`, en: `Hold ${V.y} kt with pitch. If the speed drops, lower the nose slightly. You level at 4,000 ft.` },
        until: (s) => s.alt >= 3940 },
      { id: 'leveloff', score: [], scan: scan('altimeter', 'vsi', 'asi'), target: () => ({ alt: 4000, ias: 100, hdg: 90 }),
        say: { es: 'Baja el morro al horizonte. Cuando llegues a 100 kt, reduce la potencia y compensa.', en: 'Lower the nose to the horizon. When you reach 100 kt, reduce the power and trim.' },
        until: (s, c) => c.t > 40 || (c.t > 3 && near(s.alt, 4000, 50) && Math.abs(s.vs) < 200) },
      { id: 'hold', score: ['alt', 'hdg'], scan: scan('altimeter', 'headingIndicator', 'asi'), target: () => ({ alt: 4000, ias: 100, hdg: 90 }),
        say: { es: 'Mantén 4000 ft y rumbo 090 durante 12 s.', en: 'Hold 4,000 ft and heading 090 for 12 s.' },
        until: (s, c) => c.t >= 12 },
    ],
  },
  {
    id: 'descent', maxTime: 220, setup: { scenario: 'cruise', alt: 4000, ias: 100 },
    name: { es: 'Descenso a régimen constante', en: 'Constant-rate descent' },
    brief: { es: 'Baja de 4000 a 3000 ft a 500 ft/min manteniendo 100 kt, y nivela.', en: 'Descend from 4,000 to 3,000 ft at 500 ft/min holding 100 kt, and level off.' },
    why: { es: 'Quitar potencia sin tocar el compensador ya hace bajar el avión a la misma velocidad. 500 ft/min es un descenso cómodo para los oídos y fácil de calcular: mil pies cada dos minutos.', en: 'Taking off power without touching the trim already makes the aeroplane descend at the same speed. 500 ft/min is easy on the ears and easy to plan: a thousand feet every two minutes.' },
    phases: [
      { id: 'entry', score: [], scan: scan('tachometer', 'vsi'), target: () => ({ vs: -500, ias: 100, hdg: 90 }),
        say: { es: 'Reduce unas 300 rpm y deja que el morro baje solo. El variómetro tarda unos segundos en marcar.', en: 'Reduce about 300 rpm and let the nose drop by itself. The vertical speed indicator takes a few seconds to settle.' },
        until: (s, c) => c.t > 20 || (c.t > 5 && near(s.vsiShown, -500, 120)) },
      { id: 'descent', score: ['vs', 'ias', 'hdg'], scan: scan('vsi', 'asi', 'altimeter', 'headingIndicator'), target: () => ({ vs: -500, ias: 100, hdg: 90 }),
        say: { es: 'Mantén 500 ft/min de descenso y 100 kt. Nivelas a 3000 ft.', en: 'Hold a 500 ft/min descent and 100 kt. You level at 3,000 ft.' },
        until: (s) => s.alt <= 3060 },
      { id: 'leveloff', score: [], scan: scan('altimeter', 'vsi', 'tachometer'), target: () => ({ alt: 3000, ias: 100, hdg: 90 }),
        say: { es: 'Devuelve la potencia y sube el morro al horizonte, 50 ft antes de llegar.', en: 'Put the power back and raise the nose to the horizon, 50 ft before you get there.' },
        until: (s, c) => c.t > 40 || (c.t > 2 && near(s.alt, 3000, 50) && Math.abs(s.vs) < 200) },
      { id: 'hold', score: ['alt', 'hdg', 'ias'], scan: scan('altimeter', 'asi', 'headingIndicator'), target: () => ({ alt: 3000, ias: 100, hdg: 90 }),
        say: { es: 'Mantén 3000 ft y 100 kt durante 12 s.', en: 'Hold 3,000 ft and 100 kt for 12 s.' },
        until: (s, c) => c.t >= 12 },
    ],
  },
  {
    id: 'turn', maxTime: 90, setup: { scenario: 'cruise', alt: 3000, ias: 100 },
    name: { es: 'Viraje a un rumbo', en: 'Turn to a heading' },
    brief: { es: 'Vira a la derecha con 30° de alabeo del rumbo 090 al 180, sin perder altitud.', en: 'Turn right with 30° of bank from heading 090 to 180, without losing altitude.' },
    why: { es: 'Al alabear, parte de la sustentación se usa para virar y falta para sostener el peso: hay que tirar un poco. Para salir en el rumbo, empieza a nivelar cuando falte la mitad del alabeo: 15°.', en: 'In a bank, part of the lift goes into turning and too little is left to hold the weight up: you have to pull a little. To roll out on the heading, start levelling with half the bank angle to go: 15°.' },
    phases: [
      { id: 'rollin', score: [], scan: scan('attBankScale', 'altimeter'), target: () => ({ bank: 30, alt: 3000, ias: 100 }),
        say: { es: 'Alabea a la derecha hasta la marca de 30° y centra los cuernos: el avión mantiene el alabeo.', en: 'Roll right to the 30° mark and centre the yoke: the aeroplane keeps its bank.' },
        until: (s, c) => c.t > 10 || s.bank > 26 },
      { id: 'turn', score: ['bank', 'alt', 'ias'], scan: scan('altimeter', 'attBankScale', 'headingIndicator', 'vsi'), target: () => ({ bank: 30, alt: 3000, ias: 100 }),
        say: { es: 'Tira un poco para no bajar. Vigila el rumbo: empiezas a nivelar en 165.', en: 'Pull a little so as not to descend. Watch the heading: you start rolling out at 165.' },
        until: (s, c) => c.t > 50 || angleDiff(180, s.hdg) < 15 },
      { id: 'rollout', score: [], scan: scan('headingIndicator', 'altimeter'), target: () => ({ hdg: 180, alt: 3000, ias: 100 }),
        say: { es: 'Nivela las alas en 180 y afloja lo que estabas tirando.', en: 'Level the wings on 180 and relax what you were pulling.' },
        until: (s, c) => c.t > 20 || (c.t > 1 && near(angleDiff(s.hdg, 180), 0, 5) && Math.abs(s.bank) < 4) },
      { id: 'hold', score: ['hdg', 'alt'], scan: scan('headingIndicator', 'altimeter'), target: () => ({ hdg: 180, alt: 3000, ias: 100 }),
        say: { es: 'Mantén rumbo 180 y 3000 ft durante 10 s.', en: 'Hold heading 180 and 3,000 ft for 10 s.' },
        until: (s, c) => c.t >= 10 },
    ],
  },
  {
    id: 'steep', maxTime: 120, setup: { scenario: 'cruise', alt: 3000, ias: 95 },
    name: { es: 'Viraje pronunciado de 45°', en: '45° steep turn' },
    brief: { es: 'Un viraje completo a la derecha con 45° de alabeo a 95 kt, saliendo en el rumbo inicial.', en: 'A full turn to the right at 45° of bank and 95 kt, rolling out on the initial heading.' },
    why: { es: `Con 45° el avión pesa 1,4 veces más y la velocidad de pérdida sube un 19 %, de ${V.s1} a ${Math.round(V.s1 * Math.SQRT2 ** 0.5)} kt. Hace falta tirar bastante y añadir potencia.`, en: `At 45° the aeroplane weighs 1.4 times more and the stall speed rises by 19 %, from ${V.s1} to ${Math.round(V.s1 * Math.SQRT2 ** 0.5)} kt. It takes a firm pull and more power.` },
    rules: (s) => (s.stalled ? 'stalled' : null),
    phases: [
      { id: 'rollin', score: [], scan: scan('attBankScale', 'vsi'), target: () => ({ bank: 45, alt: 3000, ias: 95 }),
        say: { es: 'Alabea a 45°. Al pasar de 30°, tira y añade potencia.', en: 'Roll to 45°. Passing 30°, pull and add power.' },
        until: (s, c) => c.t > 12 || s.bank > 41 },
      { id: 'turn', score: ['bank', 'alt', 'ias'], scan: scan('attBankScale', 'altimeter', 'vsi', 'asi'), target: () => ({ bank: 45, alt: 3000, ias: 95 }),
        say: { es: 'Mantén el morro en el mismo punto del horizonte. Si bajas, reduce un poco el alabeo antes de tirar más.', en: 'Keep the nose on the same point of the horizon. If you descend, take off a little bank before pulling harder.' },
        until: (s, c) => c.t > 80 || c.turned >= 338 },
      { id: 'rollout', score: [], scan: scan('headingIndicator', 'altimeter'), target: (c) => ({ hdg: c.start.hdg, alt: 3000, ias: 95 }),
        say: { es: 'Nivela las alas y afloja: si sigues tirando, el avión sube.', en: 'Level the wings and relax: keep pulling and the aeroplane climbs.' },
        until: (s, c) => c.t > 20 || (c.t > 1 && near(angleDiff(s.hdg, c.start.hdg), 0, 5) && Math.abs(s.bank) < 4) },
      { id: 'hold', score: ['hdg', 'alt'], scan: scan('headingIndicator', 'altimeter'), target: (c) => ({ hdg: c.start.hdg, alt: 3000, ias: 95 }),
        say: { es: 'Mantén el rumbo inicial y 3000 ft durante 8 s.', en: 'Hold the initial heading and 3,000 ft for 8 s.' },
        until: (s, c) => c.t >= 8 },
    ],
  },
  {
    id: 'slow', maxTime: 180, setup: { scenario: 'cruise', alt: 3000, ias: 90 }, tol: { ias: { lo: 5, hi: 10 } },
    name: { es: 'Vuelo lento', en: 'Slow flight' },
    brief: { es: 'Reduce de 90 a 55 kt con flaps 30° sin perder altitud, y mantenlo 30 s.', en: 'Slow from 90 to 55 kt with flaps 30° without losing altitude, and hold it for 30 s.' },
    why: { es: `Cerca de la pérdida los mandos responden poco y hace falta más potencia para ir más despacio. Es la zona en la que se aterriza. Flaps 10° por debajo de ${V.fe10} kt, 20° y 30° por debajo de ${V.fe}.`, en: `Near the stall the controls respond weakly and it takes more power to fly slower. This is where you land. Flaps 10° below ${V.fe10} kt, 20° and 30° below ${V.fe}.` },
    rules: (s) => (s.stalled ? 'stalled' : overspeed(s)),
    phases: [
      { id: 'reduce', score: ['alt', 'hdg'], scan: scan('altimeter', 'asi'), target: () => ({ alt: 3000, hdg: 90, ias: 70, flaps: 10 }),
        say: { es: `Reduce la potencia a unas 1500 rpm y sube el morro poco a poco. Pon flaps 10° y espera a bajar de ${V.fe} kt.`, en: `Reduce the power to about 1,500 rpm and raise the nose little by little. Set flaps 10° and wait to be below ${V.fe} kt.` },
        until: (s, c) => c.t > 60 || s.ias < V.fe - 3 },
      { id: 'flaps', score: ['alt', 'hdg'], scan: scan('flapIndicator', 'asi', 'altimeter'), target: () => ({ alt: 3000, hdg: 90, ias: 55, flaps: 30 }),
        say: { es: 'Flaps 20° y 30°. Al llegar a 55 kt añade potencia: necesitarás más que antes.', en: 'Flaps 20° and 30°. As you reach 55 kt add power: you will need more than before.' },
        until: (s, c) => c.t > 60 || (c.t > 3 && s.flaps > 29 && near(s.ias, 55, 4)) },
      { id: 'hold', score: ['alt', 'hdg', 'ias'], scan: scan('asi', 'altimeter', 'stallWarning'), target: () => ({ alt: 3000, hdg: 90, ias: 55, flaps: 30 }),
        say: { es: 'Mantén 55 kt, 3000 ft y rumbo 090. Correcciones suaves.', en: 'Hold 55 kt, 3,000 ft and heading 090. Gentle corrections.' },
        until: (s, c) => c.t >= 30 },
    ],
  },
  {
    id: 'stall', maxTime: 120, setup: { scenario: 'cruise', alt: STALL_ALT, ias: 70, flaps: 30 },
    name: { es: 'Pérdida y recuperación', en: 'Stall and recovery' },
    brief: { es: 'Con flaps 30° y sin potencia, mantén la altitud hasta la pérdida y recupera perdiendo la menor altura posible.', en: 'With flaps 30° and no power, hold altitude until it stalls, then recover losing as little height as possible.' },
    why: { es: 'Un avión entra en pérdida por exceso de ángulo de ataque, no por falta de motor. Lo que recupera es bajar el morro; la potencia solo reduce la altura perdida.', en: 'An aeroplane stalls because of too much angle of attack, not because of the engine. Lowering the nose is what recovers it; power only reduces the height lost.' },
    rules: (s, c, phase) => (phase.id === 'recover' && c.t > 4 && s.stalled ? 'secondaryStall' : null),
    gradeBy: (run) => { const lost = STALL_ALT - run.minAlt; return lost < 150 ? 0 : lost < 250 ? 1 : lost < 400 ? 2 : 3; },
    phases: [
      { id: 'entry', score: ['hdg'], scan: scan('altimeter', 'asi', 'stallWarning'), target: () => ({ law: 'stall', alt: STALL_ALT, hdg: 90 }),
        say: { es: 'Motor al ralentí. Tira poco a poco para mantener 3000 ft hasta que suene el aviso y caiga el morro.', en: 'Throttle to idle. Pull little by little to hold 3,000 ft until the warning sounds and the nose drops.' },
        until: (s) => s.stalled },
      { id: 'recover', score: ['hdg'], scan: scan('asi', 'altimeter', 'flapIndicator'), target: () => ({ law: 'recover', hdg: 90, alt: STALL_ALT }),
        say: { es: 'Afloja: morro abajo. Toda la potencia, alas niveladas. Con más de 60 kt sube los flaps por pasos y vuelve a subir.', en: 'Release: nose down. Full power, wings level. Above 60 kt raise the flaps in stages and climb away.' },
        until: (s, c) => c.t > 3 && !s.stalled && s.flapSel === 0 && s.ias > 60 && s.vs > -50 },
    ],
  },
  {
    id: 'takeoff', maxTime: 200, setup: { scenario: 'runway' },
    name: { es: 'Despegue y ascenso', en: 'Takeoff and climb' },
    brief: { es: `Despega de la pista 09, rota a ${V.r} kt y sube a ${V.y} kt hasta 1045 ft, mil pies sobre el campo.`, en: `Take off from runway 09, rotate at ${V.r} kt and climb at ${V.y} kt to 1,045 ft, a thousand feet above the field.` },
    why: { es: `Rotar antes de tiempo despega un avión que aún no puede subir. Después de despegar, la velocidad manda: ${V.y} kt da el mejor régimen de ascenso.`, en: `Rotating too early lifts off an aeroplane that cannot climb yet. After lift-off, speed comes first: ${V.y} kt gives the best rate of climb.` },
    rules: (s, c, phase) => (s.crashed ? s.crashed === 'off' ? 'off' : 'crash' : phase.id === 'roll' && !s.onGround && s.ias < 48 ? 'earlyLiftoff' : overspeed(s)),
    phases: [
      { id: 'roll', score: ['hdg'], scan: ['windshield', 'asi', 'windshield', 'tachometer'], target: () => ({ law: 'takeoff', ias: V.y, hdg: 90 }),
        say: { es: `Toda la potencia. Mantén el eje de la pista con toques a izquierda y derecha. A ${V.r} kt tira con suavidad.`, en: `Full power. Keep to the centre line with touches left and right. At ${V.r} kt pull gently.` },
        until: (s) => !s.onGround && s.agl > 20 },
      { id: 'accelerate', score: ['hdg'], scan: scan('asi'), target: () => ({ law: 'takeoff', ias: V.y, hdg: 90 }),
        say: { es: `Baja un poco el morro y deja que acelere hasta ${V.y} kt.`, en: `Lower the nose slightly and let it accelerate to ${V.y} kt.` },
        until: (s, c) => c.t > 25 || s.ias > V.y - 6 },
      { id: 'climb', score: ['ias', 'hdg'], scan: scan('asi', 'headingIndicator', 'altimeter'), target: () => ({ law: 'takeoff', ias: V.y, hdg: 90 }),
        say: { es: `Mantén ${V.y} kt con el cabeceo y rumbo 090 hasta 1045 ft.`, en: `Hold ${V.y} kt with pitch and heading 090 up to 1,045 ft.` },
        until: (s) => s.alt >= 1045 },
    ],
  },
  {
    id: 'landing', maxTime: 260, setup: { scenario: 'final' },
    name: { es: 'Aproximación final y aterrizaje', en: 'Final approach and landing' },
    brief: { es: 'Desde 3 NM, final a 65 kt con flaps 30°, toma en el eje de la pista y para.', en: 'From 3 NM, fly final at 65 kt with flaps 30°, touch down on the centre line and stop.' },
    why: { es: 'Un buen aterrizaje empieza en una aproximación estable: velocidad, senda y eje. Dos luces blancas y dos rojas junto a la pista indican que vas en la senda.', en: 'A good landing starts with a stable approach: speed, path and centre line. Two white and two red lights beside the runway mean that you are on the path.' },
    rules: (s) => (s.crashed ? (s.crashed === 'nose' || s.crashed === 'off' ? s.crashed : 'crash') : s.touchdown?.kind === 'hard' ? 'hard' : s.onGround && s.touchdown && Math.abs(s.touchdown.cross) > 10 ? 'offCentre' : s.stalled && s.agl > 15 ? 'stalled' : overspeed(s)),
    phases: [
      { id: 'configure', score: [], scan: ['asi', 'windshield', 'flapIndicator', 'windshield'], target: () => ({ law: 'approach', ias: 65, flaps: 30 }),
        say: { es: 'Flaps 30° y reduce a 65 kt. Apunta el morro al inicio de la pista.', en: 'Flaps 30° and slow to 65 kt. Point the nose at the start of the runway.' },
        until: (s, c) => c.t > 25 || (s.flaps > 29 && near(s.ias, 65, 4)) },
      { id: 'final', score: ['ias', 'hdg'], scan: ['windshield', 'asi'], target: () => ({ law: 'approach', ias: 65, hdg: 90, flaps: 30 }),
        say: { es: 'Pista y velocidad, pista y velocidad. Cuatro rojas: vas bajo, añade potencia. Cuatro blancas: vas alto, reduce.', en: 'Runway and speed, runway and speed. Four reds: you are low, add power. Four whites: you are high, reduce.' },
        until: (s) => s.onGround || s.agl < 22 },
      { id: 'flare', score: [], scan: ['windshield'], target: () => ({ law: 'flare' }),
        say: { es: 'Motor al ralentí. Mira al final de la pista y sube el morro poco a poco. En el suelo, mantén el eje y frena.', en: 'Throttle to idle. Look at the far end of the runway and raise the nose little by little. On the ground, keep to the centre line and brake.' },
        until: (s) => s.onGround && s.gs < 1.5 },
    ],
  },
  {
    id: 'xwindTakeoff', maxTime: 200, pedals: true, setup: { scenario: 'runway', wind: 12 },
    name: { es: 'Despegue con viento cruzado', en: 'Crosswind takeoff' },
    brief: { es: `Con 12 kt de viento por la derecha y sin timón automático, despega de la pista 09 y sube a ${V.y} kt hasta 1045 ft.`, en: `With 12 kt of wind from the right and no automatic rudder, take off from runway 09 and climb at ${V.y} kt to 1,045 ft.` },
    why: { es: 'El viento gira el morro hacia él y levanta el ala de su lado. En el suelo mandan los pedales y el alerón; en el aire, basta con apuntar un poco hacia el viento.', en: 'The wind turns the nose into it and lifts the wing on its side. On the ground, pedals and aileron do the work; in the air, pointing slightly into the wind is enough.' },
    rules: (s, c, phase) => (s.crashed ? s.crashed === 'off' ? 'off' : 'crash' : phase.id === 'roll' && !s.onGround && s.ias < 48 ? 'earlyLiftoff' : s.onGround && Math.abs(s.y) > 10 ? 'offCentreRoll' : overspeed(s)),
    phases: [
      { id: 'roll', score: ['hdg'], scan: ['windshield', 'asi', 'windshield', 'tcBall'], target: () => ({ law: 'takeoff', ias: V.y, hdg: 90 }),
        say: { es: `Cuernos a la derecha, hacia el viento, y toda la potencia. Mantén el eje con los pedales. A ${V.r} kt tira con suavidad.`, en: `Yoke to the right, into the wind, and full power. Keep to the centre line with the pedals. At ${V.r} kt pull gently.` },
        until: (s) => !s.onGround && s.agl > 20 },
      { id: 'crab', score: [], scan: scan('asi', 'tcBall'), target: () => ({ law: 'takeoff', ias: V.y, hdg: 90 }),
        say: { es: 'Nivela las alas y deja el morro unos 9° a la derecha, hacia el viento. Centra la bola.', en: 'Level the wings and let the nose sit about 9° to the right, into the wind. Centre the ball.' },
        until: (s, c) => c.t > 25 || s.ias > V.y - 6 },
      { id: 'climb', score: ['ias'], scan: scan('asi', 'tcBall', 'headingIndicator'), target: () => ({ law: 'takeoff', ias: V.y, hdg: 90 }),
        say: { es: `Mantén ${V.y} kt con el cabeceo, rumbo cercano a 099 y la bola centrada con un poco de pedal derecho.`, en: `Hold ${V.y} kt with pitch, a heading near 099 and the ball centred with a little right pedal.` },
        until: (s) => s.alt >= 1045 },
    ],
  },
  {
    id: 'xwindLanding', maxTime: 260, pedals: true, setup: { scenario: 'final', wind: 12 },
    name: { es: 'Aterrizaje con viento cruzado', en: 'Crosswind landing' },
    brief: { es: 'Desde 3 NM con 12 kt de viento por la derecha: final a 65 kt, morro alineado al tocar y toma en el eje.', en: 'From 3 NM with 12 kt of wind from the right: final at 65 kt, nose aligned at touchdown, on the centre line.' },
    why: { es: 'Se baja con el morro hacia el viento y, antes de tocar, el pedal lo alinea con la pista mientras el ala del lado del viento, un poco baja, impide la deriva.', en: 'You come down with the nose into the wind and, before touching down, the pedal lines it up with the runway while the windward wing, held slightly low, stops the drift.' },
    rules: (s) => (s.crashed ? (s.crashed === 'nose' || s.crashed === 'off' ? s.crashed : 'crash') : s.touchdown?.kind === 'hard' ? 'hard' : s.onGround && s.touchdown && Math.abs(s.touchdown.drift) > 5 ? 'sideLoad'
      : s.onGround && s.touchdown && Math.abs(s.touchdown.cross) > 10 ? 'offCentre' : s.stalled && s.agl > 15 ? 'stalled' : overspeed(s)),
    phases: [
      { id: 'configure', score: [], scan: ['asi', 'windshield', 'flapIndicator', 'tcBall'], target: () => ({ law: 'approach', ias: 65, flaps: 30 }),
        say: { es: 'Flaps 30° y reduce a 65 kt. El morro queda unos 10° a la derecha de la pista: es normal.', en: 'Flaps 30° and slow to 65 kt. The nose sits about 10° to the right of the runway: that is normal.' },
        until: (s, c) => c.t > 25 || (s.flaps > 29 && near(s.ias, 65, 4)) },
      { id: 'final', score: ['ias'], scan: ['windshield', 'asi', 'windshield', 'tcBall'], target: () => ({ law: 'approach', ias: 65, flaps: 30 }),
        say: { es: 'Mantén el rumbo que deja la pista quieta en el parabrisas, con la bola centrada.', en: 'Hold the heading that keeps the runway still in the windshield, with the ball centred.' },
        until: (s) => s.onGround || s.agl < 150 },
      { id: 'align', score: ['hdg', 'ias'], scan: ['windshield', 'asi'], target: () => ({ law: 'approach', ias: 65, hdg: 90, flaps: 30, align: true }),
        say: { es: 'Pedal izquierdo hasta que el morro mire al fondo de la pista, y ala derecha un poco baja para no derivar.', en: 'Left pedal until the nose looks at the far end of the runway, and right wing slightly low so as not to drift.' },
        until: (s) => s.onGround || s.agl < 22 },
      { id: 'flare', score: [], scan: ['windshield'], target: () => ({ law: 'flare', align: true }),
        say: { es: 'Motor al ralentí y morro arriba poco a poco, sin soltar el pedal ni nivelar el ala. En el suelo, cuernos hacia el viento y frena.', en: 'Throttle to idle and nose up little by little, without releasing the pedal or levelling the wing. On the ground, yoke into the wind and brake.' },
        until: (s) => s.onGround && s.gs < 1.5 },
    ],
  },
];

export const maneuverById = (/** @type {string|null|undefined} */ id) => MANEUVERS.find((m) => m.id === id) ?? null;

/** Puts the simulation at the start of a manoeuvre, trimmed. @param {import('./schema.js').C172State} s @param {C172Maneuver} man */
export function setupManeuver(s, man) {
  const p = man.setup;
  if (man.pedals) s.autoRudder = false;
  applyScenario(s, p.scenario);
  if (p.alt != null) s.alt = p.alt;
  if (p.flaps != null) s.flaps = s.flapSel = /** @type {0|10|20|30} */ (p.flaps);
  if (p.hdg != null) s.hdg = p.hdg;
  if (p.ias != null) trimFor(s, { ias: p.ias });
  if (p.bank != null) s.bank = p.bank;
  if (p.wind) return setCrosswind(s, p.wind);
  return refresh(s);
}

/** What usually causes each deviation, and what to do about it. @type {Record<Axis, { low: L10n, high: L10n }>} */
export const TIPS = {
  alt: {
    low: { es: 'Perdiste altitud. En los virajes y al frenar hay que tirar un poco y añadir potencia; el variómetro lo anuncia antes de que se note en el altímetro.', en: 'You lost altitude. Turning and slowing down need a little back pressure and more power; the vertical speed indicator shows it before you notice it on the altimeter.' },
    high: { es: 'Ganaste altitud. Suele pasar al salir de un viraje sin aflojar los cuernos, o al dejar demasiada potencia: fija el morro en el horizonte y compensa.', en: 'You gained altitude. It usually comes from rolling out of a turn without relaxing the yoke, or from leaving too much power: set the nose on the horizon and trim.' },
  },
  ias: {
    low: { es: 'Te quedaste sin velocidad. Baja un poco el morro o añade potencia, y no esperes a que suene el aviso de pérdida.', en: 'You ran out of speed. Lower the nose slightly or add power, and do not wait for the stall warning.' },
    high: { es: 'Fuiste demasiado rápido. En el ascenso y en final, sube un poco el morro; en crucero, reduce potencia. Compensa después de cada cambio.', en: 'You were too fast. In the climb and on final, raise the nose slightly; in cruise, reduce power. Trim after every change.' },
  },
  hdg: {
    low: { es: 'Te quedaste a la izquierda del rumbo. Unos pocos grados de alabeo bastan para desviarse: comprueba que las alas están niveladas.', en: 'You ended up left of the heading. A few degrees of bank are enough to drift: check that the wings are level.' },
    high: { es: 'Te pasaste a la derecha del rumbo. En los virajes, empieza a nivelar cuando falte la mitad del ángulo de alabeo.', en: 'You went right of the heading. In turns, start rolling out with half the bank angle to go.' },
  },
  bank: {
    low: { es: 'Menos alabeo del pedido. Mira la escala del horizonte artificial al entrar y centra los cuernos justo en la marca.', en: 'Less bank than asked. Watch the scale of the attitude indicator as you roll in and centre the yoke right on the mark.' },
    high: { es: 'Más alabeo del pedido. Con mucho alabeo el avión tiende a cerrarse y a bajar: corrige pronto, con poco mando.', en: 'More bank than asked. In a steep bank the aeroplane tends to tighten the turn and descend: correct early, with small inputs.' },
  },
  vs: {
    low: { es: 'Bajaste más deprisa de lo pedido. Añade un poco de potencia y espera: el variómetro tarda unos 4 s en decir la verdad.', en: 'You descended faster than asked. Add a little power and wait: the vertical speed indicator takes about 4 s to tell the truth.' },
    high: { es: 'Bajaste más despacio de lo pedido. Reduce un poco la potencia y espera a que el variómetro se asiente antes de volver a corregir.', en: 'You descended more slowly than asked. Reduce the power slightly and let the vertical speed indicator settle before correcting again.' },
  },
};
/** Rules broken during a run. @type {Record<string, L10n>} */
export const ERRORS = {
  stalled: { es: 'El avión entró en pérdida. Si suena el aviso, baja el morro antes de hacer nada más.', en: 'The aeroplane stalled. If the warning sounds, lower the nose before doing anything else.' },
  secondaryStall: { es: 'Volviste a entrar en pérdida al recuperar: tiraste demasiado pronto. Espera a tener velocidad antes de subir el morro.', en: 'You stalled again while recovering: you pulled too early. Wait for speed before raising the nose.' },
  flapOverspeed: { es: `Sacaste flaps por encima de su límite: ${V.fe10} kt con 10° y ${V.fe} kt con 20° o 30°.`, en: `You had flaps out above their limit: ${V.fe10} kt with 10° and ${V.fe} kt with 20° or 30°.` },
  earlyLiftoff: { es: `Despegaste demasiado lento. Espera a ${V.r} kt para tirar.`, en: `You lifted off too slowly. Wait for ${V.r} kt before pulling.` },
  hard: { es: 'La toma fue dura. Empieza la recogida un poco antes y deja que el avión se asiente.', en: 'The touchdown was hard. Start the flare slightly earlier and let the aeroplane settle.' },
  crash: { es: 'El avión tocó con demasiado descenso.', en: 'The aeroplane hit the ground descending too fast.' },
  nose: { es: 'Tocaste con la rueda de morro primero. En la recogida el morro tiene que quedar por encima del horizonte.', en: 'You touched down nose wheel first. In the flare the nose has to end up above the horizon.' },
  off: { es: 'Te saliste de la pista.', en: 'You left the runway.' },
  offCentre: { es: 'Tocaste a más de 10 m del eje. Corrige pronto y con poco alabeo: cerca del suelo ya es tarde.', en: 'You touched down more than 10 m from the centre line. Correct early and with little bank: near the ground it is too late.' },
  offCentreRoll: { es: 'Te alejaste más de 10 m del eje en la carrera. Usa los pedales antes y con toques cortos.', en: 'You went more than 10 m from the centre line during the roll. Use the pedals earlier and in short touches.' },
  sideLoad: { es: 'Tocaste cruzado: el morro no iba en la dirección de la trayectoria. Alinea con el pedal y mantén baja el ala del lado del viento hasta el suelo.', en: 'You touched down crooked: the nose was not pointing along your path. Align with the pedal and keep the windward wing low all the way to the ground.' },
};

export const best = createBestStore('qubits.c172.maneuvers.v1', (id) => !!maneuverById(id));
