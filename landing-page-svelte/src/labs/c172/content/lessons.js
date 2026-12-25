// Lessons of the C172 simulator: tasks by level, checked live against the flight state. Pure JS.
import { noteProgress } from '../../shared/pilot/note.js';
import { V } from '../lib/aircraft.js';
import { applyScenario, setCrosswind } from '../lib/scenarios.js';
import { refresh, trimFor } from '../lib/sim.js';
import { glidepathDev, RUNWAY } from '../lib/world.js';

/** @typedef {{ es: string, en: string }} L10n */
/** @typedef {{ lastPart: string|null, start: { alt: number, ias: number, hdg: number, trim: number }|null, minAlt: number, maxAlt: number, maxBank: number,
 *   touched: boolean, warned: boolean, stalled: boolean, stallAlt: number, liftoff: number|null,
 *   roll: { rpm: number, flaps: number }|null, at50: number|null, maxSlip: number, maxCross: number }} LessonCtx
 *   roll = when the wheels start to turn; at50 = speed at 50 ft; maxSlip = furthest the ball has been, 0…1; maxCross = m from the centre line while on the ground */
/**
 * @typedef {object} Lesson
 * @property {string} id
 * @property {0|1|2|3|4} level
 * @property {string} scenario
 * @property {{ alt?: number, trimFor?: { ias: number, vs?: number }, trim?: number, x?: number, wind?: number }} [setup]  wind = kt across the runway, + from the right
 * @property {boolean} [pedals]   flown without the automatic rudder
 * @property {string} [part]      part to click, or to highlight with the hint
 * @property {boolean} [explain]  turns explain mode on
 * @property {L10n} task
 * @property {L10n} hint
 * @property {L10n} why
 * @property {(s: any, ctx: LessonCtx) => boolean} [check]
 * @property {number} [hold]      seconds the check has to stay true
 * @property {{ when: (s: any, ctx: LessonCtx) => boolean, say: L10n }} [lost]  this attempt can no longer succeed: say so instead of leaving the pilot waiting
 * @property {{ choices: L10n[], answer: number }} [quiz]
 * @property {{ maxTime: number, phases: { target: (c: any) => import('../lib/instructor.js').Target, until?: (s: any, c: any) => boolean }[] }} [demo]
 */

const near = (v, t, tol) => Math.abs(v - t) <= tol;
const angleDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;

/** Short-field takeoff, kt: ranges of the lift-off speed and of the speed at 50 ft, and the speed to aim for until then. */
const SHORT = { lift: [48, 58], at50: [50, 63], climb: 56 };
const outside = (/** @type {number|null} */ v, /** @type {number[]} */ [lo, hi]) => v !== null && (v < lo || v > hi);
const shortFieldLost = (/** @type {LessonCtx} */ c) => (c.roll !== null && (c.roll.rpm < 2200 || c.roll.flaps !== 10)) || outside(c.liftoff, SHORT.lift) || outside(c.at50, SHORT.at50);
/** Furthest the ball may go in the turn lesson. */
const SLIP_TURN = 0.25;

export const LEVELS = [
  { id: 0, name: { es: 'Conoce la cabina', en: 'Know the cockpit' }, intro: { es: 'Encuentra los seis instrumentos básicos y aprende a leer sus marcas. Toca cada uno con el Modo explicar.', en: 'Find the six basic instruments and learn to read their markings. Tap each one in Explain mode.' } },
  { id: 1, name: { es: 'Efectos de los mandos', en: 'Effects of the controls' }, intro: { es: 'Actitud más potencia da un resultado. Aquí lo compruebas: nivelado, ascenso, descenso, viraje y compensador.', en: 'Attitude plus power gives a result. Here you see it: level flight, climb, descent, turn and trim.' } },
  { id: 2, name: { es: 'Vuelo lento y pérdidas', en: 'Slow flight and stalls' }, intro: { es: 'Vuela despacio con control, reconoce el aviso de pérdida y recupera.', en: 'Fly slowly under control, recognise the stall warning and recover.' } },
  { id: 3, name: { es: 'Despegue y aterrizaje', en: 'Takeoff and landing' }, intro: { es: 'Despega, vuela una final estable y aterriza.', en: 'Take off, fly a stable final and land.' } },
  { id: 4, name: { es: 'Pedales y viento cruzado', en: 'Pedals and crosswind' }, intro: { es: 'Aquí no hay timón automático: los pedales son tuyos (teclas Q y E, o el mando Pedales). Centra la bola, resbala a propósito y aterriza con el viento de lado.', en: 'There is no automatic rudder here: the pedals are yours (Q and E keys, or the Pedals control). Centre the ball, slip on purpose and land with the wind from the side.' } },
];

/** A task that is solved by tapping an instrument. @param {string} part @param {L10n} task @param {L10n} hint @param {L10n} why @returns {Lesson} */
const find = (part, task, hint, why) => ({ id: `find-${part}`, level: 0, scenario: 'cruise', part, explain: true, task, hint, why, check: (_s, c) => c.lastPart === part });

/** @type {Lesson[]} */
export const LESSONS = [
  // ---- level 0
  { ...find('attitude', { es: 'Toca el horizonte artificial.', en: 'Tap the attitude indicator.' }, { es: 'Arriba en el centro: azul y marrón.', en: 'Top centre: blue and brown.' }, { es: 'Es el único instrumento que enseña cabeceo y alabeo a la vez, y por eso es el centro del barrido.', en: 'It is the only instrument that shows pitch and bank at once, so it is the centre of the scan.' }), check: (_s, c) => !!c.lastPart?.startsWith('att') },
  { ...find('asi', { es: 'Toca el anemómetro, el que marca la velocidad.', en: 'Tap the airspeed indicator.' }, { es: 'Arriba a la izquierda, con arcos de colores.', en: 'Top left, with coloured arcs.' }, { es: 'La velocidad es tu margen sobre la pérdida.', en: 'Airspeed is your margin above the stall.' }), check: (_s, c) => !!c.lastPart?.startsWith('asi') },
  { ...find('altimeter', { es: 'Toca el altímetro.', en: 'Tap the altimeter.' }, { es: 'Arriba a la derecha del horizonte: tres agujas.', en: 'Top row, right of the attitude indicator: three pointers.' }, { es: 'Marca la altitud sobre el nivel del mar, no la altura sobre el suelo.', en: 'It shows altitude above sea level, not height above the ground.' }), check: (_s, c) => !!c.lastPart?.startsWith('alt') },
  { ...find('turnCoordinator', { es: 'Toca el coordinador de viraje, el que tiene una bola.', en: 'Tap the turn coordinator, the one with a ball.' }, { es: 'Abajo a la izquierda.', en: 'Bottom left.' }, { es: 'El avioncito enseña hacia dónde y a qué ritmo viras; la bola, si el viraje es coordinado.', en: 'The little aeroplane shows which way and how fast you turn; the ball, whether the turn is coordinated.' }), check: (_s, c) => ['turnCoordinator', 'tcAircraft', 'tcBall'].includes(c.lastPart ?? '') },
  { ...find('headingIndicator', { es: 'Toca el indicador de rumbo.', en: 'Tap the heading indicator.' }, { es: 'Abajo en el centro: una rosa de rumbos.', en: 'Bottom centre: a compass card.' }, { es: 'Es más estable que la brújula, que oscila en los virajes.', en: 'It is steadier than the magnetic compass, which swings in turns.' }), check: (_s, c) => ['headingIndicator', 'hiBug'].includes(c.lastPart ?? '') },
  find('vsi', { es: 'Toca el variómetro, el que marca los pies por minuto.', en: 'Tap the vertical speed indicator.' }, { es: 'Abajo, a la derecha del indicador de rumbo.', en: 'Bottom row, right of the heading indicator.' }, { es: 'Enseña enseguida si subes o bajas, pero tarda unos segundos en dar el valor correcto.', en: 'It shows at once whether you climb or descend, but takes a few seconds to give the right value.' }),
  {
    id: 'quiz-white', level: 0, scenario: 'cruise', part: 'asiWhiteArc',
    task: { es: '¿Qué indica el arco blanco del anemómetro?', en: 'What does the white arc of the airspeed indicator show?' },
    hint: { es: `Va de ${V.s0} a ${V.fe} kt.`, en: `It runs from ${V.s0} to ${V.fe} kt.` },
    why: { es: `Empieza en la velocidad de pérdida con flaps abajo (${V.s0} kt) y termina en la máxima con flaps 30° (${V.fe} kt).`, en: `It starts at the stall speed with flaps down (${V.s0} kt) and ends at the maximum with flaps 30° (${V.fe} kt).` },
    quiz: { answer: 1, choices: [{ es: 'La velocidad de crucero', en: 'The cruise speed' }, { es: 'El margen para usar todos los flaps', en: 'The range for using full flaps' }, { es: 'La zona de turbulencia', en: 'The turbulence range' }] },
  },
  {
    id: 'quiz-vne', level: 0, scenario: 'cruise', part: 'asiRedLine',
    task: { es: '¿Dónde está la velocidad que nunca se debe superar?', en: 'Where is the speed you must never exceed?' },
    hint: { es: 'Es una marca, no un arco.', en: 'It is a mark, not an arc.' },
    why: { es: `La línea roja está en ${V.ne} kt. El arco amarillo que la precede solo se usa en aire en calma.`, en: `The red line is at ${V.ne} kt. The yellow arc before it is only for smooth air.` },
    quiz: { answer: 2, choices: [{ es: 'Al final del arco verde', en: 'At the end of the green arc' }, { es: 'Al principio del arco amarillo', en: 'At the start of the yellow arc' }, { es: 'En la línea roja', en: 'On the red line' }] },
  },
  {
    id: 'quiz-altimeter', level: 0, scenario: 'cruise', part: 'altNeedles',
    task: { es: 'En el altímetro, la aguja larga marca el 5 y la corta está entre el 3 y el 4. ¿Qué altitud es?', en: 'On the altimeter, the long pointer is on 5 and the short one is between 3 and 4. What altitude is it?' },
    hint: { es: 'La larga marca cientos de pies y la corta, miles.', en: 'The long one shows hundreds of feet and the short one thousands.' },
    why: { es: 'Lee primero la aguja corta (tres mil y pico) y después la larga (quinientos). Una vuelta de la larga son 1000 ft.', en: 'Read the short pointer first (three thousand and something), then the long one (five hundred). One turn of the long pointer is 1,000 ft.' },
    quiz: { answer: 0, choices: [{ es: '3500 ft', en: '3,500 ft' }, { es: '5300 ft', en: '5,300 ft' }, { es: '35 000 ft', en: '35,000 ft' }] },
  },
  // ---- level 1
  {
    id: 'hold', level: 1, scenario: 'cruise', setup: { alt: 3180, trimFor: { ias: 86 } }, hold: 20, part: 'attitude',
    task: { es: 'Baja a 3000 ft, acelera a 100 kt y mantén rumbo 090 durante 20 s.', en: 'Descend to 3,000 ft, accelerate to 100 kt and hold heading 090 for 20 s.' },
    hint: { es: 'Primero el morro en el horizonte, después la potencia. Unas 2300 rpm dan 100 kt nivelado.', en: 'First the nose on the horizon, then the power. About 2,300 rpm gives 100 kt in level flight.' },
    why: { es: 'Actitud más potencia igual a resultado: si fijas las dos, la altitud y la velocidad se quedan quietas.', en: 'Attitude plus power equals performance: set both, and altitude and speed stay put.' },
    check: (s) => near(s.alt, 3000, 100) && near(s.ias, 100, 10) && near(angleDiff(s.hdg, 90), 0, 10),
    demo: { maxTime: 90, phases: [{ target: () => ({ alt: 3000, ias: 100, hdg: 90 }) }] },
  },
  {
    id: 'trim', level: 1, scenario: 'cruise', setup: { trim: -0.2 }, hold: 15, part: 'trimWheel',
    task: { es: 'El avión está mal compensado y sube el morro. Llévalo a 100 kt y usa el compensador hasta que vuele nivelado 15 s con los cuernos sueltos.', en: 'The aeroplane is out of trim and pitches up. Bring it to 100 kt and use the trim until it flies level for 15 s with the yoke released.' },
    hint: { es: 'Sujeta la actitud con los cuernos y gira el compensador en el mismo sentido en que empujas (tecla W) hasta que no haga falta fuerza.', en: 'Hold the attitude with the yoke and turn the trim the same way you are pushing (W key) until no force is needed.' },
    why: { es: 'El compensador fija una velocidad, no una altitud. Bien compensado, el avión se vuela con dos dedos.', en: 'Trim sets a speed, not an altitude. Well trimmed, the aeroplane flies with two fingers.' },
    check: (s) => near(s.yoke.pitch, 0, 0.05) && near(s.ias, 100, 10) && Math.abs(s.vs) < 250,
    demo: { maxTime: 120, phases: [{ target: () => ({ alt: 3000, ias: 100, hdg: 90 }) }] },
  },
  {
    id: 'power', level: 1, scenario: 'cruise', part: 'throttle',
    task: { es: 'Sin tocar los cuernos ni el compensador, añade potencia y gana 200 ft.', en: 'Without touching the yoke or the trim, add power and gain 200 ft.' },
    hint: { es: 'Mantén pulsada la tecla A unos segundos, o sube la palanca de gases, y espera.', en: 'Hold the A key for a few seconds, or push the throttle up, and wait.' },
    why: { es: 'Con el mismo compensador el avión busca la misma velocidad: la potencia de más se convierte en ascenso, no en velocidad.', en: 'With the same trim the aeroplane seeks the same speed: extra power turns into climb, not into speed.' },
    check: (s, c) => !c.touched && !!c.start && s.alt > c.start.alt + 200 && near(s.ias, c.start.ias, 7),
    lost: { when: (_s, c) => c.touched, say: { es: 'Has tocado los cuernos o el compensador. Reinicia la lección para volver a intentarlo.', en: 'You touched the yoke or the trim. Restart the lesson to try again.' } },
    demo: { maxTime: 90, phases: [{ target: () => ({ hands: true, throttle: 1 }) }] },
  },
  {
    id: 'climb', level: 1, scenario: 'cruise', hold: 20, part: 'asi',
    task: { es: `Sube con toda la potencia a ${V.y} kt durante 20 s.`, en: `Climb with full power at ${V.y} kt for 20 s.` },
    hint: { es: 'Toda la potencia y morro unos 10° arriba. Con la velocidad estable, compensa.', en: 'Full power and the nose about 10° up. Once the speed is steady, trim.' },
    why: { es: `${V.y} kt es la velocidad de mejor régimen de ascenso, unos 700 ft/min a nivel del mar.`, en: `${V.y} kt is the best rate-of-climb speed, about 700 ft/min at sea level.` },
    check: (s) => near(s.ias, V.y, 5) && s.vs > 200,
    demo: { maxTime: 90, phases: [{ target: () => ({ law: 'climb', ias: V.y, hdg: 90 }) }] },
  },
  {
    id: 'leveloff', level: 1, scenario: 'cruise', setup: { alt: 3600, trimFor: { ias: V.y, vs: 450 } }, hold: 10, part: 'altimeter',
    task: { es: 'Vienes subiendo. Nivela a 4000 ft y mantén la altitud 10 s.', en: 'You are climbing. Level off at 4,000 ft and hold the altitude for 10 s.' },
    hint: { es: 'Empieza a bajar el morro unos 50 ft antes. Deja que acelere y luego reduce la potencia.', en: 'Start lowering the nose about 50 ft early. Let it accelerate, then reduce the power.' },
    why: { es: 'La anticipación es el 10 % del régimen de ascenso: a 500 ft/min, 50 ft antes.', en: 'The lead is 10 % of the rate of climb: at 500 ft/min, 50 ft early.' },
    check: (s) => near(s.alt, 4000, 100) && Math.abs(s.vs) < 200,
    demo: { maxTime: 120, phases: [{ target: () => ({ alt: 4000, ias: 100, hdg: 90 }) }] },
  },
  {
    id: 'descend', level: 1, scenario: 'cruise', hold: 20, part: 'vsi',
    task: { es: 'Baja a unos 500 ft/min durante 20 s.', en: 'Descend at about 500 ft/min for 20 s.' },
    hint: { es: 'Reduce unas 300 rpm y no toques nada más. Ajusta con poca potencia.', en: 'Reduce about 300 rpm and touch nothing else. Adjust with small power changes.' },
    why: { es: 'Menos potencia con la misma velocidad es un descenso. El variómetro va unos segundos por detrás.', en: 'Less power at the same speed is a descent. The vertical speed indicator lags a few seconds behind.' },
    check: (s) => near(s.vsiShown, -500, 200) && near(s.vs, -500, 250),
    demo: { maxTime: 90, phases: [{ target: () => ({ vs: -500, ias: 100, hdg: 90 }) }] },
  },
  {
    id: 'turn', level: 1, scenario: 'cruise', hold: 5, part: 'headingIndicator',
    task: { es: 'Vira a la derecha con al menos 20° de alabeo hasta el rumbo 180, sin salirte de ±150 ft.', en: 'Turn right with at least 20° of bank to heading 180, staying within ±150 ft.' },
    hint: { es: 'Alabea a 30°, centra los cuernos y tira un poco. Empieza a nivelar en 165.', en: 'Roll to 30°, centre the yoke and pull a little. Start rolling out at 165.' },
    why: { es: 'El avión vira porque la sustentación se inclina. Al inclinarse sostiene menos peso: por eso hay que tirar.', en: 'An aeroplane turns because its lift is tilted. Tilted lift holds up less weight, and that is why you pull.' },
    check: (s, c) => !!c.start && near(angleDiff(s.hdg, 180), 0, 10) && Math.abs(s.bank) < 10 && c.maxBank >= 20 && c.start.alt - c.minAlt <= 150 && c.maxAlt - c.start.alt <= 150,
    demo: { maxTime: 90, phases: [{ target: () => ({ bank: 30, alt: 3000, ias: 100 }), until: (s) => angleDiff(180, s.hdg) < 15 }, { target: () => ({ hdg: 180, alt: 3000, ias: 100 }) }] },
  },
  // ---- level 2
  {
    id: 'slow', level: 2, scenario: 'cruise', setup: { trimFor: { ias: 80 } }, hold: 20, part: 'flapLever',
    task: { es: 'Vuela a 55 kt con flaps 30°, a 3000 ft, durante 20 s.', en: 'Fly at 55 kt with flaps 30°, at 3,000 ft, for 20 s.' },
    hint: { es: `Por debajo de ${V.fe} kt saca los flaps por pasos (tecla F). Sube el morro para frenar y añade potencia para no bajar.`, en: `Below ${V.fe} kt lower the flaps in stages (F key). Raise the nose to slow down and add power so as not to descend.` },
    why: { es: 'A esta velocidad el avión necesita más potencia que a 70 kt. Con poca velocidad, la potencia controla la altitud.', en: 'At this speed the aeroplane needs more power than at 70 kt. When slow, power controls altitude.' },
    check: (s) => near(s.ias, 55, 5) && s.flaps > 29 && near(s.alt, 3000, 100) && !s.stalled,
    demo: { maxTime: 120, phases: [{ target: () => ({ alt: 3000, ias: 55, hdg: 90, flaps: 30 }) }] },
  },
  {
    id: 'warning', level: 2, scenario: 'cruise', setup: { trimFor: { ias: 70 } }, hold: 3, part: 'stallWarning',
    task: { es: 'Reduce potencia y tira hasta que se encienda el aviso de pérdida. Quítalo sin llegar a la pérdida y vuelve a más de 65 kt.', en: 'Reduce power and pull until the stall warning comes on. Get rid of it without stalling and return to more than 65 kt.' },
    hint: { es: 'Con el aviso encendido, afloja los cuernos y pon toda la potencia. No esperes a que caiga el morro.', en: 'With the warning on, release the yoke and apply full power. Do not wait for the nose to drop.' },
    why: { es: 'El aviso llega de 5 a 10 kt antes de la pérdida. Reaccionar ahí es lo que evita el problema.', en: 'The warning comes 5 to 10 kt before the stall. Reacting there is what avoids the problem.' },
    check: (s, c) => c.warned && !c.stalled && !s.stallWarn && s.ias > 65,
    lost: { when: (_s, c) => c.stalled, say: { es: 'El avión ha entrado en pérdida. Reinicia la lección para volver a intentarlo.', en: 'The aeroplane has stalled. Restart the lesson to try again.' } },
    demo: { maxTime: 90, phases: [{ target: () => ({ law: 'stall', alt: 3000, hdg: 90 }), until: (s) => s.stallWarn }, { target: () => ({ law: 'recover', hdg: 90, alt: 3000 }) }] },
  },
  {
    id: 'stall', level: 2, scenario: 'cruise', setup: { trimFor: { ias: 65 } }, hold: 3, part: 'stallWarning',
    task: { es: 'Entra en pérdida sin potencia y recupera hasta volver a subir, perdiendo menos de 300 ft.', en: 'Stall with no power and recover to a climb, losing less than 300 ft.' },
    hint: { es: 'Ralentí y tira hasta que caiga el morro. Entonces: afloja, toda la potencia y, con más de 60 kt, sube con suavidad.', en: 'Idle, and pull until the nose drops. Then release, apply full power and, above 60 kt, climb gently.' },
    why: { es: 'Lo primero es siempre bajar el ángulo de ataque. Tirar para no perder altura mantiene la pérdida.', en: 'Reducing the angle of attack always comes first. Pulling to save height keeps the stall going.' },
    check: (s, c) => c.stalled && !s.stalled && s.vs > 100 && s.ias > 60 && c.stallAlt - c.minAlt < 300,
    lost: { when: (_s, c) => c.stalled && c.stallAlt - c.minAlt >= 300, say: { es: 'Has perdido más de 300 ft. Reinicia la lección para volver a intentarlo.', en: 'You have lost more than 300 ft. Restart the lesson to try again.' } },
    demo: { maxTime: 120, phases: [{ target: () => ({ law: 'stall', alt: 3000, hdg: 90 }), until: (s) => s.stalled }, { target: () => ({ law: 'recover', hdg: 90 }) }] },
  },
  // ---- level 3
  {
    id: 'takeoff', level: 3, scenario: 'runway', hold: 3, part: 'asi',
    task: { es: `Despega entre 50 y 65 kt y sube hasta 500 ft sobre el campo con ${V.y} kt.`, en: `Lift off between 50 and 65 kt and climb to 500 ft above the field at ${V.y} kt.` },
    hint: { es: `Toda la potencia, mantén el eje con ← y →, y a ${V.r} kt tira con suavidad. Después deja que acelere.`, en: `Full power, keep to the centre line with ← and →, and at ${V.r} kt pull gently. Then let it accelerate.` },
    why: { es: 'Despegar demasiado pronto deja al avión volando justo por encima de la pérdida, sin fuerza para subir.', en: 'Lifting off too early leaves the aeroplane flying just above the stall, with nothing left to climb.' },
    check: (s, c) => c.liftoff !== null && c.liftoff >= 50 && c.liftoff <= 65 && s.agl > 500 && near(s.ias, V.y, 7),
    lost: { when: (_s, c) => c.liftoff !== null && (c.liftoff < 50 || c.liftoff > 65), say: { es: 'Has despegado fuera del margen de 50 a 65 kt. Reinicia la lección para volver a intentarlo.', en: 'You lifted off outside the 50 to 65 kt range. Restart the lesson to try again.' } },
    demo: { maxTime: 150, phases: [{ target: () => ({ law: 'takeoff', ias: V.y, hdg: 90 }) }] },
  },
  {
    id: 'shortField', level: 3, scenario: 'runway', hold: 3, part: 'brakes',
    task: { es: `Despega en campo corto: flaps 10°, frenos hasta tener toda la potencia, despegue entre ${SHORT.lift[0]} y ${SHORT.lift[1]} kt y unos ${SHORT.climb} kt hasta 50 ft. Después, ${V.y} kt hasta 300 ft.`, en: `Short-field takeoff: flaps 10°, brakes until full power, lift-off between ${SHORT.lift[0]} and ${SHORT.lift[1]} kt and about ${SHORT.climb} kt up to 50 ft. Then ${V.y} kt up to 300 ft.` },
    hint: { es: 'Con los frenos puestos (B), sube la potencia al máximo (A) y espera a unas 2300 rpm. Suelta los frenos y empieza a tirar hacia 45 kt. Pasados 50 ft, baja un poco el morro para acelerar.', en: 'With the brakes on (B), go to full power (A) and wait for about 2,300 rpm. Release the brakes and start pulling at about 45 kt. Past 50 ft, lower the nose a little to accelerate.' },
    why: { es: 'Los flaps y la potencia desde el primer metro acortan la carrera, y la velocidad baja da más altura por metro recorrido para librar un obstáculo. A cambio, queda poco margen sobre la pérdida: por eso se acelera en cuanto se puede.', en: 'Flaps and full power from the first metre shorten the roll, and the low speed gives more height per metre flown to clear an obstacle. The price is a small margin above the stall, so you accelerate as soon as you can.' },
    check: (s, c) => !shortFieldLost(c) && c.at50 !== null && s.agl > 300 && near(s.ias, V.y, 7),
    lost: { when: (_s, c) => shortFieldLost(c), say: { es: `Este intento ya no vale: hacen falta flaps 10° y toda la potencia antes de soltar los frenos, despegar entre ${SHORT.lift[0]} y ${SHORT.lift[1]} kt y pasar 50 ft entre ${SHORT.at50[0]} y ${SHORT.at50[1]} kt. Reinicia la lección.`, en: `This attempt no longer counts: it takes flaps 10° and full power before releasing the brakes, lift-off between ${SHORT.lift[0]} and ${SHORT.lift[1]} kt, and ${SHORT.at50[0]} to ${SHORT.at50[1]} kt at 50 ft. Restart the lesson.` } },
    demo: { maxTime: 150, phases: [{ target: () => ({ law: 'takeoff', hdg: 90, flaps: 10, brake: 1 }), until: (_s, c) => c.t > 5 }, { target: () => ({ law: 'takeoff', vr: 45, ias: SHORT.climb, hdg: 90, flaps: 10 }), until: (s) => s.agl > 50 }, { target: () => ({ law: 'takeoff', ias: V.y, hdg: 90, flaps: 10 }) }] },
  },
  {
    id: 'final', level: 3, scenario: 'final', part: 'windshield', hold: 1,
    task: { es: 'Baja por la senda hasta 200 ft sobre el campo, terminando a 65 kt.', en: 'Follow the glidepath down to 200 ft above the field, arriving at 65 kt.' },
    hint: { es: 'Dos luces blancas y dos rojas: vas bien. Más rojas, vas bajo; más blancas, vas alto. Flaps 30° para frenar.', en: 'Two white and two red lights: you are fine. More red, you are low; more white, you are high. Flaps 30° to slow down.' },
    why: { es: 'Una final estable deja el aterrizaje medio hecho. Si a 200 ft no lo está, lo correcto es irse al aire y repetir.', en: 'A stable final is half the landing. If it is not stable at 200 ft, the right thing is to go around and try again.' },
    check: (s) => s.agl < 260 && s.agl > 120 && near(s.ias, 65, 5) && Math.abs(glidepathDev(s) ?? 9) <= 0.7 && Math.abs(s.y) < 40,
    demo: { maxTime: 200, phases: [{ target: () => ({ law: 'approach', ias: 65, flaps: 30 }) }] },
  },
  {
    id: 'land', level: 3, scenario: 'final', part: 'windshield',
    task: { es: 'Aterriza en la pista con una toma suave o firme y para.', en: 'Land on the runway with a smooth or firm touchdown and stop.' },
    hint: { es: 'Final a 65 kt con flaps 30°. A unos 20 ft corta la potencia y sube el morro poco a poco. Después, frenos.', en: 'Final at 65 kt with flaps 30°. At about 20 ft close the throttle and raise the nose little by little. Then brakes.' },
    why: { es: 'La recogida cambia velocidad por menos descenso: el avión toca cuando ya no quiere volar.', en: 'The flare trades speed for less sink: the aeroplane touches down when it no longer wants to fly.' },
    check: (s) => s.onGround && !!s.touchdown && (s.touchdown.kind === 'smooth' || s.touchdown.kind === 'firm') && s.gs < 1.5,
    demo: { maxTime: 240, phases: [{ target: () => ({ law: 'approach', ias: 65, flaps: 30 }), until: (s) => s.agl < 22 }, { target: () => ({ law: 'flare' }) }] },
  },
  // ---- level 4
  {
    id: 'rudderBall', level: 4, pedals: true, scenario: 'cruise', setup: { trimFor: { ias: V.x } }, hold: 15, part: 'tcBall',
    task: { es: `Sube con toda la potencia a ${V.x} kt y mantén la bola centrada con los pedales durante 15 s.`, en: `Climb with full power at ${V.x} kt and keep the ball centred with the pedals for 15 s.` },
    hint: { es: 'La bola se va a la derecha: pisa el pedal derecho (E) con toques cortos hasta que quede entre las dos rayas.', en: 'The ball goes right: press the right pedal (E) with short touches until it sits between the two lines.' },
    why: { es: 'Con mucha potencia y poca velocidad, la hélice lleva el morro a la izquierda. «Pisa la bola»: el pedal va del lado al que se fue.', en: 'With high power and low speed, the propeller takes the nose to the left. “Step on the ball”: press the pedal on the side it went to.' },
    check: (s) => Math.abs(s.slip) < 0.14 && s.throttle > 0.9 && near(s.ias, V.x, 7) && s.vs > 200,
    demo: { maxTime: 90, phases: [{ target: () => ({ law: 'climb', ias: V.x, hdg: 90 }) }] },
  },
  {
    id: 'rudderTurn', level: 4, pedals: true, scenario: 'cruise', hold: 3, part: 'tcBall',
    task: { es: 'Vira a la derecha con al menos 20° de alabeo hasta el rumbo 150, sin que la bola se salga de las rayas más de la mitad de su ancho.', en: 'Turn right with at least 20° of bank to heading 150, without the ball leaving the lines by more than half its width.' },
    hint: { es: 'Cuernos y pedal juntos y del mismo lado: → con E al entrar, ← con Q al salir. Con el alabeo quieto, suelta el pedal.', en: 'Yoke and pedal together, on the same side: → with E going in, ← with Q coming out. Once the bank is steady, release the pedal.' },
    why: { es: 'Al alabear, el alerón que baja frena su ala y el morro se va hacia el lado contrario. El pedal lo compensa mientras mueves los cuernos.', en: 'As you roll, the aileron that goes down drags its wing back and the nose swings the other way. The pedal makes up for it while the yoke is deflected.' },
    check: (s, c) => near(angleDiff(s.hdg, 150), 0, 10) && Math.abs(s.bank) < 10 && c.maxBank >= 20 && c.maxSlip <= SLIP_TURN,
    lost: { when: (_s, c) => c.maxSlip > SLIP_TURN, say: { es: 'La bola se ha ido demasiado. Reinicia la lección: mueve los cuernos con suavidad y pisa el pedal del mismo lado.', en: 'The ball went too far. Restart the lesson: move the yoke gently and press the pedal on the same side.' } },
    demo: { maxTime: 90, phases: [{ target: () => ({ bank: 25, alt: 3000, ias: 100 }), until: (s) => angleDiff(150, s.hdg) < 13 }, { target: () => ({ hdg: 150, alt: 3000, ias: 100 }) }] },
  },
  {
    id: 'slipForward', level: 4, pedals: true, scenario: 'final', setup: { alt: 2500, trimFor: { ias: 70, vs: -500 } }, hold: 10, part: 'rudderPedals',
    task: { es: 'Vas alto. Sin potencia, resbala: un pedal casi a fondo y alabeo al lado contrario. Baja a más de 800 ft/min sin pasar de 80 kt durante 10 s.', en: 'You are high. With no power, slip: one pedal nearly to the floor and bank to the other side. Descend at more than 800 ft/min without exceeding 80 kt for 10 s.' },
    hint: { es: 'Ralentí. Mantén E y alabea unos 8° a la izquierda (←) para que el morro deje de girar. Si acelera, tira un poco.', en: 'Idle. Hold E and bank about 8° to the left (←) so that the nose stops turning. If it speeds up, pull a little.' },
    why: { es: 'El avión vuela de lado y ofrece más resistencia: pierde altura sin ganar velocidad. Sirve para bajar cuando vas alto. No tires demasiado: una pérdida con la bola fuera hace caer un ala.', en: 'The aeroplane flies sideways and has more drag: it loses height without gaining speed. It is a way down when you are high. Do not pull too much: a stall with the ball out drops a wing.' },
    check: (s, c) => Math.abs(s.slip) > 0.6 && s.vs < -800 && s.ias < 80 && !s.stalled && !!c.start && near(angleDiff(s.hdg, c.start.hdg), 0, 30),
    demo: { maxTime: 90, phases: [{ target: () => ({ law: 'climb', throttle: 0, ias: 68, hdg: 90, slip: -0.85 }) }] },
  },
  {
    id: 'rudderTakeoff', level: 4, pedals: true, scenario: 'runway', hold: 2, part: 'rudderPedals',
    task: { es: 'Despega guiando el avión solo con los pedales, sin alejarte más de 8 m del eje, y sube hasta 200 ft sobre el campo.', en: 'Take off steering with the pedals only, staying within 8 m of the centre line, and climb to 200 ft above the field.' },
    hint: { es: `Al poner potencia el morro se va a la izquierda: pedal derecho (E) desde el principio, con toques. A ${V.r} kt tira con suavidad.`, en: `As you add power the nose goes left: right pedal (E) from the start, in touches. At ${V.r} kt pull gently.` },
    why: { es: 'En el suelo se dirige con los pies, no con los cuernos. Mira al fondo de la pista: el desvío se ve antes allí.', en: 'On the ground you steer with your feet, not with the yoke. Look at the far end of the runway: drift shows there first.' },
    check: (s, c) => c.liftoff !== null && c.maxCross <= 8 && s.agl > 200,
    lost: { when: (_s, c) => c.maxCross > 8, say: { es: 'Te has alejado más de 8 m del eje. Reinicia la lección para volver a intentarlo.', en: 'You are more than 8 m from the centre line. Restart the lesson to try again.' } },
    demo: { maxTime: 120, phases: [{ target: () => ({ law: 'takeoff', ias: V.y, hdg: 90 }) }] },
  },
  {
    id: 'xwindCrab', level: 4, pedals: true, scenario: 'final', setup: { x: -3000, wind: -8 }, hold: 8, part: 'windshield',
    task: { es: 'Viento de 8 kt por la izquierda. Baja por la prolongación del eje con el morro hacia el viento y la bola centrada, durante 8 s por debajo de 400 ft sobre el campo.', en: 'Wind of 8 kt from the left. Come down the extended centre line with the nose into the wind and the ball centred, for 8 s below 400 ft above the field.' },
    hint: { es: 'El morro queda unos 7° a la izquierda de la pista. Elige un rumbo y espera: si la pista se va a un lado, cambia 2° o 3° y vuelve a esperar.', en: 'The nose sits about 7° left of the runway. Choose a heading and wait: if the runway moves to one side, change 2° or 3° and wait again.' },
    why: { es: 'El viento se lleva el avión entero. Apuntando un poco hacia él, la trayectoria queda recta aunque el morro no mire a la pista.', en: 'The wind carries the whole aeroplane. By pointing slightly into it, the path stays straight even though the nose does not look at the runway.' },
    check: (s) => s.agl < 400 && s.agl > 60 && Math.abs(s.y) < 30 && near(angleDiff(s.track, RUNWAY.hdg), 0, 4) && Math.abs(s.slip) < 0.2,
    lost: { when: (s) => s.agl <= 60, say: { es: 'Ya estás demasiado bajo. Reinicia la lección para volver a intentarlo.', en: 'You are too low now. Restart the lesson to try again.' } },
    demo: { maxTime: 90, phases: [{ target: () => ({ law: 'approach', ias: 65, flaps: 30 }) }] },
  },
  {
    id: 'xwindSlip', level: 4, pedals: true, scenario: 'final', setup: { x: -3000, wind: -8 }, hold: 8, part: 'rudderPedals',
    task: { es: 'Con el mismo viento, pon el morro paralelo a la pista con el pedal y baja el ala izquierda para no derivar. Mantenlo 8 s.', en: 'With the same wind, bring the nose parallel to the runway with the pedal and lower the left wing so as not to drift. Hold it for 8 s.' },
    hint: { es: 'Pedal derecho (E) hasta que el rumbo sea 090, y unos 5° de alabeo a la izquierda. El pedal apunta el morro; el alabeo corrige la deriva.', en: 'Right pedal (E) until the heading is 090, and about 5° of bank to the left. The pedal points the nose; the bank stops the drift.' },
    why: { es: 'Así hay que llegar al suelo: ruedas y trayectoria en la misma dirección. Tocarás primero con la rueda del lado del viento, y es lo correcto.', en: 'This is how to arrive at the ground: wheels and path in the same direction. The wheel on the windward side touches first, and that is right.' },
    check: (s) => !s.onGround && near(angleDiff(s.hdg, RUNWAY.hdg), 0, 4) && near(angleDiff(s.track, RUNWAY.hdg), 0, 4) && Math.abs(s.y) < 40,
    lost: { when: (s) => s.onGround || s.x > 0, say: { es: 'Ya has llegado a la pista. Reinicia la lección para volver a intentarlo.', en: 'You have reached the runway. Restart the lesson to try again.' } },
    demo: { maxTime: 90, phases: [{ target: () => ({ law: 'approach', ias: 65, flaps: 30, align: true }) }] },
  },
  {
    id: 'xwindTakeoff', level: 4, pedals: true, scenario: 'runway', setup: { wind: -8 }, hold: 3, part: 'yoke',
    task: { es: 'Despega con 8 kt de viento por la izquierda sin alejarte más de 10 m del eje, y sube a 300 ft con la trayectoria sobre la pista.', en: 'Take off with 8 kt of wind from the left staying within 10 m of the centre line, and climb to 300 ft with your path along the runway.' },
    hint: { es: 'Cuernos hacia el viento (←) y pedales para el eje. Al despegar, nivela las alas y deja el morro unos 6° hacia el viento.', en: 'Yoke into the wind (←) and pedals for the centre line. Once airborne, level the wings and let the nose sit about 6° into the wind.' },
    why: { es: 'El viento quiere levantar el ala de su lado y girar el morro hacia él. El alerón sujeta el ala; el pedal, el morro.', en: 'The wind tries to lift the wing on its side and to turn the nose towards it. The aileron holds the wing down; the pedal holds the nose.' },
    check: (s, c) => c.liftoff !== null && c.maxCross <= 10 && s.agl > 300 && near(angleDiff(s.track, RUNWAY.hdg), 0, 6),
    lost: { when: (_s, c) => c.maxCross > 10, say: { es: 'Te has alejado más de 10 m del eje. Reinicia la lección para volver a intentarlo.', en: 'You are more than 10 m from the centre line. Restart the lesson to try again.' } },
    demo: { maxTime: 150, phases: [{ target: () => ({ law: 'takeoff', ias: V.y, hdg: 90 }) }] },
  },
  {
    id: 'xwindLand', level: 4, pedals: true, scenario: 'final', setup: { x: -3000, wind: -8 }, part: 'windshield',
    task: { es: 'Aterriza con 8 kt de viento por la izquierda: el morro alineado al tocar (menos de 5° de diferencia con la trayectoria), a menos de 10 m del eje, y para.', en: 'Land with 8 kt of wind from the left: nose aligned at touchdown (less than 5° off your path), within 10 m of the centre line, and stop.' },
    hint: { es: 'Baja con el morro hacia el viento. A unos 100 ft, pedal derecho para alinear y ala izquierda un poco baja. En el suelo, cuernos hacia el viento.', en: 'Come down with the nose into the wind. At about 100 ft, right pedal to align and left wing slightly low. On the ground, yoke into the wind.' },
    why: { es: 'Tocar cruzado carga el tren de lado y lanza el avión hacia el borde. El avión no se deja de volar hasta que está parado.', en: 'Touching down crooked loads the landing gear sideways and throws the aeroplane towards the edge. Keep flying it until it has stopped.' },
    check: (s) => s.onGround && !!s.touchdown && (s.touchdown.kind === 'smooth' || s.touchdown.kind === 'firm') && Math.abs(s.touchdown.drift) < 5 && Math.abs(s.touchdown.cross) < 10 && s.gs < 1.5,
    lost: { when: (s) => !!s.touchdown && (Math.abs(s.touchdown.drift) >= 5 || Math.abs(s.touchdown.cross) >= 10), say: { es: 'Has tocado cruzado o lejos del eje. Reinicia la lección para volver a intentarlo.', en: 'You touched down crooked or far from the centre line. Restart the lesson to try again.' } },
    demo: { maxTime: 200, phases: [{ target: () => ({ law: 'approach', ias: 65, flaps: 30 }), until: (s) => s.agl < 150 }, { target: () => ({ law: 'approach', ias: 65, flaps: 30, align: true }), until: (s) => s.agl < 22 }, { target: () => ({ law: 'flare', align: true }) }] },
  },
];

export const tasksOf = (/** @type {number} */ level) => LESSONS.filter((l) => l.level === level);

/** Puts the simulation at the start of a lesson. @param {import('../lib/schema.js').C172State} s @param {Lesson} lesson */
export function setupLesson(s, lesson) {
  const p = lesson.setup;
  if (lesson.pedals) s.autoRudder = false;
  applyScenario(s, lesson.scenario);
  if (p?.x != null) { s.alt -= (p.x - s.x) * Math.tan((RUNWAY.gpDeg * Math.PI) / 180) / 0.3048; s.x = p.x; refresh(s); }
  if (p?.alt != null) { s.alt = p.alt; if (!p.trimFor) refresh(s); }
  if (p?.trimFor) trimFor(s, p.trimFor);
  if (p?.trim != null) s.trim = p.trim;
  if (p?.wind) setCrosswind(s, p.wind);
  return s;
}

const KEY = 'qubits.c172.progress.v1';
/** @returns {Record<string, true>} ids of the finished lessons */
export function loadProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    return Object.fromEntries(LESSONS.filter((l) => raw?.[l.id] === true).map((l) => [l.id, /** @type {true} */ (true)]));
  } catch { return {}; }
}
/** @param {Record<string, true>} done */
export function saveProgress(done) { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch { /* storage unavailable: it lasts for this visit */ } noteProgress(); }

/** @returns {LessonCtx} */
export const newCtx = () => ({ lastPart: null, start: null, minAlt: Infinity, maxAlt: -Infinity, maxBank: 0, touched: false, warned: false, stalled: false, stallAlt: 0, liftoff: null, roll: null, at50: null, maxSlip: 0, maxCross: 0 });

export function createRunner() {
  let held = 0, onGround = false;
  return {
    reset() { held = 0; onGround = false; },
    /** Call it after every simulation step. @param {Lesson} lesson @param {any} s @param {number} dt @param {LessonCtx} c */
    tick(lesson, s, dt, c) {
      if (!c.start) { c.start = { alt: s.alt, ias: s.ias, hdg: s.hdg, trim: s.trim }; onGround = s.onGround; }
      c.minAlt = Math.min(c.minAlt, s.alt); c.maxAlt = Math.max(c.maxAlt, s.alt); c.maxBank = Math.max(c.maxBank, Math.abs(s.bank));
      if (Math.abs(s.yoke.pitch) > 0.05 || Math.abs(s.trim - c.start.trim) > 0.01) c.touched = true;
      if (s.stallWarn) c.warned = true;
      c.maxSlip = Math.max(c.maxSlip, Math.abs(s.slip));
      if (s.onGround) c.maxCross = Math.max(c.maxCross, Math.abs(s.y));
      // Height is counted from the first stall on.
      if (s.stalled && !c.stalled) { c.stalled = true; c.stallAlt = c.minAlt = s.alt; }
      // The first one counts: settling back for a moment and leaving the ground again is not a second takeoff.
      if (onGround && !s.onGround) c.liftoff ??= s.ias;
      if (s.onGround && s.gs > 2) c.roll ??= { rpm: s.rpm, flaps: s.flapSel };
      if (c.liftoff !== null && s.agl >= 50) c.at50 ??= s.ias;
      onGround = s.onGround;
      const need = lesson.hold ?? 0, ok = !(lesson.pedals && s.autoRudder) && !!lesson.check?.(s, c);
      held = ok ? held + dt : 0;
      return { done: ok && held >= need, held, need };
    },
  };
}
