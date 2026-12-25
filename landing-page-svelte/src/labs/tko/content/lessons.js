// Guided lessons of the takeoff simulator: one skill at a time, judged live against the flight state (pure JS).
// lib/lesson-run.js runs them; scripts/check-tko-content.mjs proves that each one can be passed and does not pass itself.
import { V } from '../lib/aircraft-737.js';
import { ACCEL_FT, CLIMB_KT, FLAP_KT } from '../lib/director.js';
import { BANDS } from '../lib/scoring.js';
import { RUNWAY } from '../lib/sim.js';

/** @typedef {{ es: string, en: string }} L10n */
/** @typedef {import('../lib/schema.js').TkoState} TkoState */
/** @typedef {import('../lib/lesson-run.js').LessonCtx} Ctx */
/** @typedef {{ when: (s: TkoState, c: Ctx) => boolean, say: L10n, use?: keyof typeof USES }} Cue */
/**
 * @typedef {object} Lesson
 * @property {string} id
 * @property {0|1|2} level
 * @property {string} scenario                situation it starts from
 * @property {import('../lib/scenarios.js').Start} [start]  a run that begins later, or beside the centre line
 * @property {number} [endFt]                 height that ends the run, default 3,000
 * @property {boolean} [rudderAssist]         default true
 * @property {number} [warnKt]                speed at which the order to reject comes
 * @property {string[]} uses                  actions to remember (ids of content/controls.js)
 * @property {L10n} name
 * @property {L10n} task
 * @property {L10n} why
 * @property {Cue[]} cues                     what to do now: the first one whose condition is true
 * @property {boolean} [exam]                 judged with the full marking scheme, and without cues for the visitor
 * @property {(s: TkoState, c: Ctx) => string|null} [judge]  'ok', the id of a failure, or null while it is open
 * @property {Record<string, L10n>} [fails]
 * @property {(s: TkoState, c: Ctx) => L10n|null} [result]  the number behind the verdict
 * @property {'takeoff'|'reject'} pilot       who flies the demonstration
 */

/** The control that a prompt asks for: a key and a controller button of content/controls.js. */
export const USES = {
  pull: { key: 'ArrowDown', pad: 'axis1' }, push: { key: 'ArrowUp', pad: 'axis1' }, toga: { key: 'Shift+KeyA', pad: 3 }, idle: { key: 'Shift+KeyZ', pad: 'twice4' },
  pedalLeft: { key: 'KeyQ', pad: 6 }, pedalRight: { key: 'KeyE', pad: 7 }, gear: { key: 'KeyG', pad: 14 }, flapsUp: { key: 'KeyR', pad: 12 }, brake: { key: 'KeyB', pad: 0 }, reverse: { key: 'KeyX', pad: 4 },
};

const always = () => true;
const num = (/** @type {number} */ v, /** @type {'es'|'en'} */ lang, digits = 0) => v.toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
/** Seconds since a moment, or a long time when it has not come. */
const since = (/** @type {TkoState} */ s, /** @type {number|null} */ t) => (t === null ? -1 : s.t - t);
/** Reaction to the order to reject, s. */
const REACT_S = 2;
/** Farthest from the centre line while stopping, m. */
const STOP_CROSS = 7;
/** A nose raised beyond this speed is a rotation that never came, kt. */
const NO_ROTATION_KT = V.vr + 25;

export const LEVELS = [
  { id: 0, name: { es: 'El despegue', en: 'The takeoff' } },
  { id: 1, name: { es: 'Abortar', en: 'Rejecting' } },
  { id: 2, name: { es: 'Viento y examen', en: 'Wind and test' } },
];

const THRUST = { when: (/** @type {TkoState} */ s) => s.onGround && s.lever < 0.9 && s.phase !== 'reject', use: /** @type {const} */ ('toga'), say: { es: 'Pon el empuje de despegue.', en: 'Set takeoff thrust.' } };
const LEFT = { use: /** @type {const} */ ('pedalLeft'), say: { es: 'El centro queda a tu izquierda. Pedal izquierdo, con toques cortos.', en: 'The centre is to your left. Left pedal, in short taps.' } };
const RIGHT = { use: /** @type {const} */ ('pedalRight'), say: { es: 'El centro queda a tu derecha. Pedal derecho, con toques cortos.', en: 'The centre is to your right. Right pedal, in short taps.' } };
/** Where the aircraft will be in three seconds, metres right of the centre line. @param {TkoState} s */
const ahead = (s) => s.cross + s.gs * 0.5144 * Math.sin((((s.track - RUNWAY.hdg + 540) % 360) - 180) * (Math.PI / 180)) * 3;
const STEER = [{ ...LEFT, when: (/** @type {TkoState} */ s) => s.onGround && ahead(s) > 2 }, { ...RIGHT, when: (/** @type {TkoState} */ s) => s.onGround && ahead(s) < -2 }];
const CENTRED = { es: 'Bien centrado. Sigue mirando al final de la pista.', en: 'Well centred. Keep looking at the far end of the runway.' };
const WAIT_VR = { when: (/** @type {TkoState} */ s) => s.onGround && s.ias < V.vr - 1, say: { es: `Espera a ${V.vr} nudos con el morro abajo.`, en: `Wait for ${V.vr} knots with the nose down.` } };
/** Prompts of the rotation and the first climb. @type {Cue[]} */
const ROTATE = [
  { when: (s) => s.onGround && s.pitch > 9, use: 'push', say: { es: 'Cuidado con la cola. Afloja.', en: 'Watch the tail. Ease off.' } },
  { when: (s) => s.onGround, use: 'pull', say: { es: 'Rota: tira con suavidad y sigue tirando hasta dejar la pista.', en: 'Rotate: pull gently and keep pulling until you leave the runway.' } },
];
/** @type {Cue[]} */
const PITCH_15 = [
  { when: (s) => s.pitch < 12, use: 'pull', say: { es: 'Sube el morro hacia los 15°.', en: 'Raise the nose towards 15°.' } },
  { when: (s) => s.pitch > 18, use: 'push', say: { es: 'Morro demasiado alto. Bájalo hacia los 15°.', en: 'Nose too high. Lower it towards 15°.' } },
];
const LATE = { es: `Pasaste de ${NO_ROTATION_KT} nudos sin levantar el morro y la pista se acaba. A ${V.vr} hay que tirar.`, en: `You passed ${NO_ROTATION_KT} knots without raising the nose, and the runway is running out. At ${V.vr} you have to pull.` };
const STAY = { es: 'Cortaste el empuje antes de que te lo pidieran. Repite y espera la orden.', en: 'You closed the thrust before being told to. Try again and wait for the order.' };
const SLOW_CUT = { es: `Tardaste más de ${REACT_S} segundos en cortar el empuje. Cada segundo de más son unos 70 metros de pista.`, en: `You took more than ${REACT_S} seconds to close the thrust. Every extra second is about 70 metres of runway.` };
const OFF_CENTRE = { es: `Te separaste más de ${STOP_CROSS} metros del centro al frenar. Corrige con los pedales mientras paras.`, en: `You went more than ${STOP_CROSS} metres off the centre while braking. Correct with the pedals as you stop.` };
/** @param {TkoState} s @param {Ctx} c */
const judgeReject = (s, c) => {
  if (c.cutAt !== null && c.warnAt === null) return 'early';
  if (c.warnAt !== null && c.cutAt === null && since(s, c.warnAt) > REACT_S) return 'slow';
  return s.outcome === 'stopped' ? (c.maxCross > STOP_CROSS ? 'side' : 'ok') : c.cutAt !== null && s.lever > 0.05 ? 'again' : null;
};
const AGAIN = { es: 'Volviste a poner empuje después de abortar. Una vez cortado, la decisión está tomada.', en: 'You added thrust again after rejecting. Once it is closed, the decision is made.' };
/** @param {TkoState} s @param {Ctx} c @returns {L10n|null} */
const stopText = (s, c) => (s.outcome === 'stopped' && c.warnAt !== null && c.cutAt !== null ? {
  es: `Cortaste el empuje en ${num(c.cutAt - c.warnAt, 'es', 1)} s y paraste a ${num(Math.round(s.along), 'es')} m del inicio de la pista.`,
  en: `You closed the thrust in ${num(c.cutAt - c.warnAt, 'en', 1)} s and stopped ${num(Math.round(s.along), 'en')} m from the start of the runway.` } : null);
/** @param {Cue} brakes what stops the aircraft @returns {Cue[]} */
const rejectCues = (brakes) => [
  THRUST, { when: (s, c) => c.warnAt !== null && c.cutAt === null, use: 'idle', say: { es: '¡Aborta! Empuje a ralentí ahora.', en: 'Reject! Thrust to idle now.' } },
  { when: (_, c) => c.warnAt === null, say: { es: 'Sigue rodando por el centro y espera la orden de abortar.', en: 'Keep rolling along the centre and wait for the order to reject.' } }, brakes,
];

/** What happens in a complete takeoff, for the demonstrations. @type {Cue[]} */
export const TAKEOFF_CUES = [
  { when: (s) => s.onGround && s.ias < 20, say: { es: 'Empuje de despegue. El avión empieza a rodar.', en: 'Takeoff thrust. The aircraft starts to roll.' } },
  { when: (s) => s.onGround && s.ias < V.v1, say: { es: `Rodando por el centro. Hasta ${V.v1} nudos todavía se puede abortar.`, en: `Rolling along the centre. Up to ${V.v1} knots it can still be rejected.` } },
  { when: (s) => s.onGround, say: { es: 'Rota: el morro sube a unos 2,5° por segundo.', en: 'Rotate: the nose comes up at about 2.5° per second.' } },
  { when: (s) => s.gearSel, say: { es: 'En el aire. Con ascenso positivo se sube el tren.', en: 'Airborne. With a positive rate the gear comes up.' } },
  { when: (s) => s.radioAlt < ACCEL_FT, say: { es: `Subida a ${CLIMB_KT} nudos, con unos 15° de morro.`, en: `Climbing at ${CLIMB_KT} knots, with the nose at about 15°.` } },
  { when: (s) => s.flapSel > 0, say: { es: `Desde ${ACCEL_FT.toLocaleString('es')} ft se baja el morro, el avión acelera y se suben los flaps.`, en: `From ${ACCEL_FT.toLocaleString('en')} ft the nose comes down, the aircraft accelerates and the flaps come up.` } },
  { when: always, say: { es: 'Avión limpio: tren y flaps arriba.', en: 'Clean aircraft: gear and flaps up.' } },
];

/** @type {Lesson[]} */
export const LESSONS = [
  // ---- level 1: the takeoff
  {
    id: 'roll', level: 0, scenario: 'calm', start: { cross: 8 }, rudderAssist: false, uses: ['toga', 'yaw'], pilot: 'takeoff',
    name: { es: 'Rodar por el centro', en: 'Roll along the centre' },
    task: { es: 'Empiezas 8 metros a la derecha. Pon empuje, vuelve al centro con los pedales y pasa los 100 nudos a menos de 4 metros de la línea.', en: 'You start 8 metres to the right. Set thrust, return to the centre with the pedals and pass 100 knots within 4 metres of the line.' },
    why: { es: 'En la pista el avión se dirige con los pedales, no con el volante. A poca velocidad giran la rueda delantera; a más velocidad manda el timón. Los toques cortos bastan: si mantienes el pedal, te pasas al otro lado.', en: 'On the runway the aircraft is steered with the pedals, not with the yoke. At low speed they turn the nose wheel; as you go faster the rudder takes over. Short taps are enough: hold the pedal and you go through to the other side.' },
    judge: (s) => (s.phase === 'reject' ? 'cut' : s.ias < 100 ? null : Math.abs(s.cross) <= 4 ? 'ok' : 'side'),
    fails: { side: { es: 'A 100 nudos seguías a más de 4 metros del centro. Corrige antes, con toques cortos.', en: 'At 100 knots you were still more than 4 metres from the centre. Correct earlier, in short taps.' }, cut: { es: 'Cortaste el empuje antes de llegar a 100 nudos.', en: 'You closed the thrust before reaching 100 knots.' } },
    result: (s) => ({ es: `Terminaste a ${num(Math.abs(s.cross), 'es', 1)} m del centro.`, en: `You finished ${num(Math.abs(s.cross), 'en', 1)} m from the centre.` }),
    cues: [THRUST, ...STEER, { when: always, say: CENTRED }],
  },
  {
    id: 'rotate', level: 0, scenario: 'calm', start: { kt: 95 }, uses: ['pitch'], pilot: 'takeoff',
    name: { es: 'Levantar el morro', en: 'Raise the nose' },
    task: { es: `Ya ruedas a 95 nudos. A ${V.vr} levanta el morro a unos 2 o 3 grados por segundo, sin que la cola toque la pista.`, en: `You are already rolling at 95 knots. At ${V.vr} raise the nose at about 2 or 3 degrees per second, without the tail touching the runway.` },
    why: { es: 'El avión deja la pista con unos 8° de morro y la cola toca a unos 11°, así que hay poco margen. Si tiras antes de tiempo o de golpe, la cola llega antes de que las alas levanten el avión. Con el teclado, mantén la flecha abajo unos cuatro segundos.', en: 'The aircraft leaves the runway with the nose at about 8°, and the tail touches at about 11°, so there is little margin. Pull too early or too hard and the tail gets there before the wings lift the aircraft. On the keyboard, hold the down arrow for about four seconds.' },
    judge(s) {
      if (s.phase === 'reject') return 'cut';
      if (s.onGround && !s.rotation && s.ias > NO_ROTATION_KT) return 'late';
      if (!s.at35 || !s.liftoff) return null;
      const from = (s.rotation?.ias ?? s.liftoff.ias) - V.vr, r = s.liftoff.rate;
      return from < BANDS.start.B[0] ? 'early' : from > BANDS.start.B[1] ? 'lateStart' : r < BANDS.rate.B[0] ? 'slow' : r > BANDS.rate.B[1] ? 'fast' : 'ok';
    },
    fails: {
      late: LATE, cut: { es: 'Cortaste el empuje. Esta vez hay que despegar.', en: 'You closed the thrust. This time you have to take off.' },
      early: { es: `Empezaste a levantar el morro antes de ${V.vr} nudos. Espera al aviso «Rota».`, en: `You began to raise the nose before ${V.vr} knots. Wait for the “Rotate” call.` },
      lateStart: { es: `Empezaste tarde. Tira en cuanto oigas «Rota», a ${V.vr} nudos.`, en: `You started late. Pull as soon as you hear “Rotate”, at ${V.vr} knots.` },
      slow: { es: 'El morro subió demasiado despacio y gastaste mucha pista. Mantén el tirón.', en: 'The nose came up too slowly and used a lot of runway. Keep pulling.' },
      fast: { es: 'El morro subió demasiado deprisa. Tira menos: la cola pasa muy cerca de la pista.', en: 'The nose came up too fast. Pull less: the tail passes very close to the runway.' },
    },
    result: (s) => (s.liftoff && s.rotation ? { es: `Empezaste a ${num(Math.round(s.rotation.ias), 'es')} nudos y el morro subió a ${num(s.liftoff.rate, 'es', 1)}° por segundo.`, en: `You started at ${num(Math.round(s.rotation.ias), 'en')} knots and the nose came up at ${num(s.liftoff.rate, 'en', 1)}° per second.` } : null),
    cues: [THRUST, WAIT_VR, ...ROTATE, { when: always, say: { es: 'En el aire. Sigue hacia los 15°.', en: 'Airborne. Carry on towards 15°.' } }],
  },
  {
    id: 'gear', level: 0, scenario: 'calm', start: { kt: 110 }, uses: ['pitch', 'gearToggle'], pilot: 'takeoff',
    name: { es: 'Subir el tren', en: 'Gear up' },
    task: { es: 'Despega, sube el tren cuando veas ascenso positivo y sigue con unos 15° de morro hasta 600 pies.', en: 'Take off, raise the gear when you see a positive rate and keep the nose at about 15° up to 600 feet.' },
    why: { es: 'El tren abajo frena mucho. Se sube cuando el avión ya gana altura de verdad, no antes: si algo sale mal y vuelve a tocar, hacen falta las ruedas.', en: 'The gear causes a lot of drag. It comes up once the aircraft is really gaining height, not before: if something goes wrong and it touches again, you need the wheels.' },
    judge(s, c) {
      if (s.phase === 'reject') return 'cut';
      if (s.onGround && !s.rotation && s.ias > NO_ROTATION_KT) return 'late';
      if (c.gearAt === null) return since(s, c.positiveAt) > 10 ? 'forgot' : null;
      if (c.sank) return 'sank';
      return s.radioAlt < 600 ? null : s.ias < V.v2 - 3 ? 'slow' : s.ias > V.v2 + 40 ? 'fast' : 'ok';
    },
    fails: {
      late: LATE, cut: { es: 'Cortaste el empuje. Esta vez hay que despegar.', en: 'You closed the thrust. This time you have to take off.' },
      forgot: { es: 'Pasaron más de 10 segundos de ascenso con el tren abajo.', en: 'You climbed for more than 10 seconds with the gear down.' },
      sank: { es: 'El avión volvió a bajar. Mantén el morro cerca de los 15°.', en: 'The aircraft went down again. Keep the nose near 15°.' },
      slow: { es: `Ibas por debajo de ${V.v2 - 3} nudos: el morro está demasiado alto.`, en: `You were below ${V.v2 - 3} knots: the nose is too high.` },
      fast: { es: 'Ibas demasiado rápido: el morro está demasiado bajo.', en: 'You were too fast: the nose is too low.' },
    },
    result: (s, c) => (c.gearAt !== null && c.positiveAt !== null ? { es: `Subiste el tren ${num(Math.max(0, c.gearAt - c.positiveAt), 'es', 1)} s después del ascenso positivo.`, en: `You raised the gear ${num(Math.max(0, c.gearAt - c.positiveAt), 'en', 1)} s after the positive rate.` } : null),
    cues: [THRUST, WAIT_VR, ...ROTATE, { when: (_, c) => c.positiveAt !== null && c.gearAt === null, use: 'gear', say: { es: 'Ascenso positivo: sube el tren.', en: 'Positive rate: gear up.' } }, ...PITCH_15, { when: always, say: { es: 'Así. Unos 15° de morro y a subir.', en: 'That is it. The nose at about 15° and climbing.' } }],
  },
  {
    id: 'clean', level: 0, scenario: 'calm', start: { ft: 800 }, endFt: 5000, uses: ['pitch', 'flapsUp'], pilot: 'takeoff',
    name: { es: 'Acelerar y subir los flaps', en: 'Accelerate and raise the flaps' },
    task: { es: `Pasas 800 pies. Desde ${ACCEL_FT.toLocaleString('es')} baja un poco el morro para acelerar; flaps 1 a ${FLAP_KT['1']} nudos y arriba del todo a ${FLAP_KT.UP}.`, en: `You are passing 800 feet. From ${ACCEL_FT.toLocaleString('en')} lower the nose a little to accelerate; flaps 1 at ${FLAP_KT['1']} knots and all the way up at ${FLAP_KT.UP}.` },
    why: { es: 'Los flaps dan sustentación a poca velocidad. Si los subes antes de tiempo, el avión se queda sin ella y se hunde. Por eso primero se gana velocidad, con el morro unos 10°, y después se suben de uno en uno.', en: 'Flaps give lift at low speed. Raise them too early and the aircraft loses it and sinks. So first you gain speed, with the nose at about 10°, and then they come up one step at a time.' },
    judge(s, c) {
      const last = c.flaps.at(-1);
      if (last && last.ft < ACCEL_FT - 50) return 'low';
      if (last && last.kt < (last.to === 0 ? FLAP_KT.UP : FLAP_KT['1']) - 7) return 'tooSlow';
      if (c.sank) return 'sank';
      if (s.warn.flapOverspeed) return 'overspeed';
      return s.flaps === 0 && s.ias >= FLAP_KT.UP ? 'ok' : s.radioAlt > 4500 ? 'high' : null;
    },
    fails: {
      low: { es: `Subiste los flaps por debajo de ${ACCEL_FT.toLocaleString('es')} pies. Primero altura, después velocidad.`, en: `You raised the flaps below ${ACCEL_FT.toLocaleString('en')} feet. Height first, then speed.` },
      tooSlow: { es: 'Subiste los flaps con poca velocidad. Baja el morro y espera a que acelere.', en: 'You raised the flaps too slow. Lower the nose and wait for it to accelerate.' },
      sank: { es: 'El avión empezó a bajar. Con unos 10° de morro acelera sin dejar de subir.', en: 'The aircraft began to descend. With the nose at about 10° it accelerates and still climbs.' },
      overspeed: { es: 'Pasaste el límite de velocidad de los flaps. Súbelos antes.', en: 'You exceeded the speed limit of the flaps. Raise them sooner.' },
      high: { es: 'Llegaste a 4500 pies sin terminar de subir los flaps. Baja más el morro para acelerar.', en: 'You reached 4,500 feet without finishing the flaps. Lower the nose more to accelerate.' },
    },
    result: (s, c) => (c.flaps.length ? { es: `Flaps: ${c.flaps.map((f) => `${f.to || 'arriba'} a ${Math.round(f.kt)} nudos`).join(', ')}.`, en: `Flaps: ${c.flaps.map((f) => `${f.to || 'up'} at ${Math.round(f.kt)} knots`).join(', ')}.` } : null),
    cues: [
      { when: (s) => s.radioAlt < ACCEL_FT, say: { es: `Mantén los 15° hasta ${ACCEL_FT.toLocaleString('es')} pies.`, en: `Hold 15° up to ${ACCEL_FT.toLocaleString('en')} feet.` } },
      { when: (s) => s.flapSel > 1 && s.ias >= FLAP_KT['1'], use: 'flapsUp', say: { es: `${FLAP_KT['1']} nudos: flaps a 1.`, en: `${FLAP_KT['1']} knots: flaps 1.` } },
      { when: (s) => s.flapSel === 1 && s.ias >= FLAP_KT.UP, use: 'flapsUp', say: { es: `${FLAP_KT.UP} nudos: flaps arriba.`, en: `${FLAP_KT.UP} knots: flaps up.` } },
      { when: (s) => s.vs < 300, use: 'pull', say: { es: 'Estás dejando de subir. Levanta un poco el morro.', en: 'You are no longer climbing. Raise the nose a little.' } },
      { when: (s) => s.pitch > 11.5, use: 'push', say: { es: 'Baja el morro hacia los 10° para acelerar.', en: 'Lower the nose towards 10° to accelerate.' } },
      { when: always, say: { es: 'Acelerando. Espera la velocidad de los flaps.', en: 'Accelerating. Wait for the flap speed.' } },
    ],
  },
  // ---- level 2: rejecting
  {
    id: 'rejectLow', level: 1, scenario: 'calm', warnKt: 65, uses: ['throttleIdle', 'brake', 'reverse'], pilot: 'reject',
    name: { es: 'Abortar a poca velocidad', en: 'Reject at low speed' },
    task: { es: 'Empieza a rodar. Cuando veas «¡Aborta!», corta el empuje en menos de 2 segundos, frena y para el avión cerca del centro.', en: 'Start rolling. When you see “Reject!”, close the thrust within 2 seconds, brake and stop the aircraft near the centre.' },
    why: { es: 'Por debajo de 90 nudos el freno automático no actúa: tienes que frenar tú. A esta velocidad sobra pista, y se aborta por casi cualquier aviso.', en: 'Below 90 knots the automatic brake does not work: you have to brake yourself. At this speed there is plenty of runway, and almost any warning is a reason to stop.' },
    judge: judgeReject, fails: { early: STAY, slow: SLOW_CUT, side: OFF_CENTRE, again: AGAIN }, result: stopText,
    cues: rejectCues({ when: always, use: 'brake', say: { es: 'Empuje cortado. Mantén los frenos hasta parar.', en: 'Thrust closed. Hold the brakes until you stop.' } }),
  },
  {
    id: 'rejectV1', level: 1, scenario: 'calm', start: { kt: 60 }, warnKt: 118, uses: ['throttleIdle', 'reverse'], pilot: 'reject',
    name: { es: 'Abortar justo antes de V1', en: 'Reject just before V1' },
    task: { es: `La orden llega cerca de ${V.v1} nudos, el último momento para abortar. Corta el empuje en menos de 2 segundos y deja que el avión frene.`, en: `The order comes near ${V.v1} knots, the last moment to reject. Close the thrust within 2 seconds and let the aircraft brake.` },
    why: { es: `V1, aquí ${V.v1} nudos, es la última velocidad a la que aún cabe parar en la pista. Antes de V1 se aborta; después, se despega aunque algo falle. Por encima de 90 nudos, al cortar el empuje el freno automático actúa con toda su fuerza y salen los aerofrenos. La reversa ayuda.`, en: `V1, here ${V.v1} knots, is the last speed from which you can still stop on the runway. Before V1 you reject; after it, you take off even if something fails. Above 90 knots, closing the thrust makes the automatic brake act with full force and the speed brakes come out. Reverse helps.` },
    judge: judgeReject, fails: { early: STAY, slow: SLOW_CUT, side: OFF_CENTRE, again: AGAIN }, result: stopText,
    cues: rejectCues({ when: always, use: 'reverse', say: { es: 'El avión frena solo. Mantén la reversa y el centro.', en: 'The aircraft brakes by itself. Hold reverse and stay on the centre.' } }),
  },
  // ---- level 3: wind and test
  {
    id: 'crosswind', level: 2, scenario: 'xwind10', rudderAssist: false, uses: ['yaw', 'pitch'], pilot: 'takeoff',
    name: { es: 'Despegue con viento cruzado', en: 'Crosswind takeoff' },
    task: { es: 'Con 10 nudos de viento por la derecha, no te separes más de 10 metros del centro hasta dejar la pista.', en: 'With 10 knots of wind from the right, stay within 10 metres of the centre until you leave the runway.' },
    why: { es: 'El viento empuja la cola y el morro tiende a girar hacia él. Mantén un poco de pedal izquierdo durante todo el rodaje y ve quitándolo según ganas velocidad. En el aire deja que el morro apunte algo hacia el viento.', en: 'The wind pushes the tail and the nose tends to turn into it. Keep a little left pedal through the roll and take it off as you gain speed. Once airborne, let the nose point a little into the wind.' },
    judge: (s, c) => (s.phase === 'reject' ? 'cut' : c.maxCross > 10 ? 'side' : s.onGround && !s.rotation && s.ias > NO_ROTATION_KT ? 'late' : s.at35 ? 'ok' : null),
    fails: { side: { es: 'Te separaste más de 10 metros del centro. Pon pedal antes de que el morro empiece a girar.', en: 'You went more than 10 metres off the centre. Use the pedal before the nose starts to turn.' }, late: LATE, cut: { es: 'Cortaste el empuje. Esta vez hay que despegar.', en: 'You closed the thrust. This time you have to take off.' } },
    result: (_, c) => ({ es: `Como mucho te separaste ${num(c.maxCross, 'es', 1)} m del centro.`, en: `You were at most ${num(c.maxCross, 'en', 1)} m from the centre.` }),
    cues: [THRUST, ...ROTATE.map((x) => ({ ...x, when: (/** @type {TkoState} */ s, /** @type {Ctx} */ c) => s.ias >= V.vr - 1 && x.when(s, c) })), ...STEER, { when: (s) => s.onGround, say: { es: 'Bien centrado. Mantén algo de pedal izquierdo.', en: 'Well centred. Keep some left pedal.' } }, { when: always, say: { es: 'En el aire. Alas niveladas.', en: 'Airborne. Wings level.' } }],
  },
  {
    id: 'exam', level: 2, scenario: 'calm', exam: true, uses: ['toga', 'pitch', 'gearToggle', 'flapsUp'], pilot: 'takeoff',
    name: { es: 'Examen', en: 'Test' },
    task: { es: 'Un despegue completo hasta 3000 pies, sin instructor. Necesitas una A o una B.', en: 'A complete takeoff up to 3,000 feet, without the instructor. You need an A or a B.' },
    why: { es: `Todo junto: centro, rotación a ${V.vr} nudos, tren arriba, ${CLIMB_KT} nudos hasta ${ACCEL_FT.toLocaleString('es')} pies y flaps arriba al acelerar.`, en: `Everything together: the centre, rotation at ${V.vr} knots, gear up, ${CLIMB_KT} knots up to ${ACCEL_FT.toLocaleString('en')} feet and flaps up as you accelerate.` },
    fails: { grade: { es: 'Completaste el despegue, pero la nota no llega a B. Mira el resultado para ver qué mejorar.', en: 'You completed the takeoff, but the grade is below B. Look at the result to see what to improve.' } },
    cues: TAKEOFF_CUES,
  },
];

/** Why a run ended by itself. @type {Record<string, L10n>} */
export const OUTCOMES = {
  still: { es: 'El avión no se movió. Pon el empuje de despegue para empezar.', en: 'The aircraft did not move. Set takeoff thrust to begin.' },
  complete: { es: 'El vuelo terminó sin completar el ejercicio.', en: 'The flight ended without completing the exercise.' },
  stopped: { es: 'El avión se detuvo antes de completar el ejercicio.', en: 'The aircraft stopped before completing the exercise.' },
  tailStrike: { es: 'La cola tocó la pista: tiraste demasiado o demasiado pronto.', en: 'The tail touched the runway: you pulled too much or too early.' },
  offRunway: { es: 'Te saliste por un lado de la pista.', en: 'You left the side of the runway.' },
  overrun: { es: 'Se acabó la pista.', en: 'You ran out of runway.' },
  crash: { es: 'El avión golpeó el suelo.', en: 'The aircraft hit the ground.' },
  gearUp: { es: 'El avión volvió a tocar la pista con el tren arriba.', en: 'The aircraft touched the runway again with the gear up.' },
};

export const lessonById = (/** @type {string|null} */ id) => LESSONS.find((l) => l.id === id) ?? null;
/** The lesson after this one, or null. @param {string|null} id */
export const lessonAfter = (id) => LESSONS[LESSONS.findIndex((l) => l.id === id) + 1] ?? null;
