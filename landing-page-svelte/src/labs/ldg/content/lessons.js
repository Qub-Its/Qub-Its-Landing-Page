// Guided lessons of the landing simulator: one skill at a time, judged live against the flight state (pure JS).
// lib/lesson-run.js runs them; scripts/check-ldg-content.mjs proves that each one can be passed and does not pass itself.
import { RUNWAY } from '../lib/sim.js';

/** @typedef {{ es: string, en: string }} L10n */
/** @typedef {import('../lib/schema.js').LdgState} LdgState */
/** @typedef {import('../lib/lesson-run.js').LessonCtx} Ctx */
/** @typedef {{ when: (s: LdgState, c: Ctx) => boolean, say: L10n, use?: keyof typeof USES }} Cue */
/**
 * @typedef {object} Lesson
 * @property {string} id
 * @property {0|1|2} level
 * @property {string} scenario                situation it starts from
 * @property {Partial<import('../lib/scenarios.js').Start>} [start]  what is different from that situation
 * @property {boolean} [rudderAssist]         default true
 * @property {boolean} [autoIdle]             the lesson takes the thrust off at 20 ft
 * @property {number} [goAroundFt]            height at which a go-around ends the run
 * @property {string[]} uses                  actions to remember (ids of content/controls.js)
 * @property {boolean} [keys]                 needs controls that the touch screen does not have yet
 * @property {L10n} name
 * @property {L10n} task
 * @property {L10n} why
 * @property {Cue[]} cues                     what to do now: the first one whose condition is true
 * @property {boolean} [exam]                 judged with the full marking scheme, and without cues for the visitor
 * @property {{ s: number, ok: (s: LdgState, c: Ctx) => boolean }} [hold]  passed after this many seconds in a row
 * @property {(s: LdgState, c: Ctx) => string|null} [judge]  'ok', the id of a failure, or null while it is open
 * @property {Record<string, L10n>} [fails]
 * @property {(s: LdgState, c: Ctx) => L10n} [result]  the number behind the verdict
 * @property {'land'|'manual'|'goAround'} pilot  who flies the demonstration
 */

/** The control that a prompt asks for: a key and a controller button of content/controls.js. */
export const USES = {
  pull: { key: 'ArrowDown', pad: 'axis1' }, push: { key: 'ArrowUp', pad: 'axis1' }, left: { key: 'ArrowLeft', pad: 'axis0' }, right: { key: 'ArrowRight', pad: 'axis0' },
  more: { key: 'KeyA', pad: 5 }, less: { key: 'KeyZ', pad: 4 }, idle: { key: 'Shift+KeyZ', pad: 'twice4' }, toga: { key: 'Shift+KeyA', pad: 3 }, athr: { key: 'KeyT', pad: 15 },
  pedalLeft: { key: 'KeyQ', pad: 6 }, flapsUp: { key: 'KeyR', pad: 12 }, gear: { key: 'KeyG', pad: 14 }, reverse: { key: 'KeyX', pad: 4 },
};

const always = () => true;
const num = (/** @type {number} */ v) => Math.round(v);
/** Same text with numbers in both languages. @param {(lang: 'es'|'en') => string} f @returns {L10n} */
const both = (f) => ({ es: f('es'), en: f('en') });
const track = (/** @type {LdgState} */ s) => ((s.track - RUNWAY.hdg + 540) % 360) - 180;
/** Seconds since the first contact, −1 in the air. */
const since = (/** @type {LdgState} */ s) => (s.touchdown ? s.t - s.touchdown.t : -1);
const sinkText = (/** @type {LdgState} */ s) => { const v = num(s.touchdown?.hardestVs ?? 0); return { es: `Tocaste bajando a ${v} ft/min.`, en: `You touched down at ${v} ft/min.` }; };

const LOW = { es: 'Llegaste demasiado bajo sin completar el ejercicio.', en: 'You got too low without completing the exercise.' };
const HARD = { es: 'La toma fue demasiado dura. Empieza a tirar entre 40 y 30 ft y sigue tirando con suavidad hasta tocar.', en: 'The touchdown was too hard. Start pulling between 40 and 30 ft and keep pulling gently until you touch.' };

export const LEVELS = [
  { id: 0, name: { es: 'La aproximación', en: 'The approach' } },
  { id: 1, name: { es: 'La toma', en: 'The touchdown' } },
  { id: 2, name: { es: 'Decisión y viento', en: 'Decisions and wind' } },
];

/** What happens in a complete landing, for the demonstrations. @type {Cue[]} */
export const LANDING_CUES = [
  { when: (s) => !!s.touchdown && s.gs < 70, say: { es: 'Por debajo de 70 kt se quita la reversa. El freno automático termina de parar el avión.', en: 'Below 70 kt the reverse comes off. The autobrake brings the aircraft to a stop.' } },
  { when: (s) => !!s.touchdown && s.wow.n, say: { es: 'Las tres ruedas en tierra: reversa y a mantener el centro de la pista.', en: 'All the wheels are down: reverse, and keep to the centre of the runway.' } },
  { when: (s) => !!s.touchdown, say: { es: 'Toma. Ahora se baja el morro con suavidad.', en: 'Touchdown. Now the nose is lowered gently.' } },
  { when: (s) => s.radioAlt < 20, say: { es: '20 ft: empuje a ralentí, sin dejar de tirar.', en: '20 ft: thrust to idle, still pulling.' } },
  { when: (s) => s.radioAlt < 35, say: { es: '30 ft: tirar con suavidad para frenar el descenso.', en: '30 ft: pull gently to slow the descent.' } },
  { when: (s) => s.radioAlt < 100, say: { es: 'La mirada va al final de la pista. La recogida empieza enseguida.', en: 'Eyes move to the far end of the runway. The flare is about to start.' } },
  { when: (s) => s.radioAlt < 500, say: { es: '500 ft: velocidad, senda y centro en su sitio. Se sigue.', en: '500 ft: speed, glide path and centre line are right. Carry on.' } },
  { when: always, say: { es: 'Aproximación: dos luces blancas y dos rojas, y correcciones pequeñas.', en: 'Approach: two white and two red lights, and small corrections.' } },
];

/** @type {Lesson[]} */
export const LESSONS = [
  // ---- level 1: the approach
  {
    id: 'path', level: 0, scenario: 'final3', start: { wind: [0, 0, 0], up: 200 }, uses: ['pitch'], pilot: 'land',
    name: { es: 'Seguir la senda', en: 'Follow the glide path' },
    task: { es: 'Empiezas demasiado alto. Vuelve a la senda y mantente en ella 8 segundos.', en: 'You start too high. Return to the glide path and stay on it for 8 seconds.' },
    why: { es: 'Las cuatro luces junto a la pista te dicen si vas bien: dos blancas y dos rojas. Más blancas, estás alto; más rojas, estás bajo. De lejos se ven juntas, por eso el instructor te las repite en su recuadro. Al soltar la palanca el avión mantiene la bajada que lleva, así que basta con correcciones cortas.', en: 'The four lights beside the runway tell you how you are doing: two white and two red. More white means high, more red means low. From far away they blur together, so the instructor repeats them in the panel. When you let go of the stick the aircraft keeps its descent, so short corrections are enough.' },
    hold: { s: 8, ok: (s) => Math.abs(s.gsDev) <= 0.5 && Math.abs(s.fpa + 3) <= 1.5 },
    judge: (s) => (s.radioAlt < 200 ? 'low' : null), fails: { low: LOW },
    cues: [
      { when: (s) => s.gsDev < -0.5 && s.fpa > -4, use: 'push', say: { es: 'Más blancas que rojas: estás alto. Empuja un poco y suelta.', en: 'More white than red: you are high. Push a little and let go.' } },
      { when: (s) => s.gsDev < -0.5, say: { es: 'Bien, ya bajas más deprisa. Espera a ver dos blancas y dos rojas.', en: 'Good, you are descending faster. Wait for two white and two red.' } },
      { when: (s) => s.gsDev > 0.5, use: 'pull', say: { es: 'Más rojas que blancas: estás bajo. Tira un poco y suelta.', en: 'More red than white: you are low. Pull a little and let go.' } },
      { when: (s) => s.fpa > -2.2, use: 'push', say: { es: 'Estás en la senda, pero apenas bajas. Empuja un poco para seguir en ella.', en: 'You are on the path but hardly descending. Push a little to stay on it.' } },
      { when: (s) => s.fpa < -4.2, use: 'pull', say: { es: 'Estás en la senda, pero bajas deprisa. Tira un poco para quedarte en ella.', en: 'You are on the path but descending fast. Pull a little to stay on it.' } },
      { when: always, say: { es: 'Dos blancas y dos rojas. Mantén así.', en: 'Two white and two red. Hold it there.' } },
    ],
  },
  {
    id: 'centre', level: 0, scenario: 'final3', start: { wind: [0, 0, 0], cross: 120 }, uses: ['roll'], pilot: 'land',
    name: { es: 'Alinearse con la pista', en: 'Line up with the runway' },
    task: { es: 'Estás a la derecha de la pista. Ponte en la prolongación de su línea central y mantente ahí 5 segundos.', en: 'You are to the right of the runway. Get onto its extended centre line and stay there for 5 seconds.' },
    why: { es: 'Inclinas hacia la pista, sueltas y el avión vira solo. Lo importante es deshacer el viraje antes de llegar al centro; si esperas a estar encima, te pasas al otro lado.', en: 'You bank towards the runway, let go and the aircraft turns by itself. What matters is undoing the turn before you reach the centre; if you wait until you are over it, you go through to the other side.' },
    hold: { s: 5, ok: (s) => Math.abs(s.cross) <= 12 && Math.abs(track(s)) <= 1.5 },
    judge: (s) => (s.radioAlt < 200 ? 'low' : null), fails: { low: LOW },
    cues: [
      { when: (s) => Math.abs(s.bank) > 20, say: { es: 'Demasiada inclinación. Con 10 o 15 grados sobra.', en: 'Too much bank. Ten or fifteen degrees is plenty.' } },
      { when: (s) => Math.abs(s.cross) <= 12 && Math.abs(track(s)) <= 1.5, say: { es: 'Estás en el centro. Alas niveladas y mantén.', en: 'You are on the centre line. Wings level and hold.' } },
      { when: (s) => Math.abs(s.cross) <= 45 && s.cross * track(s) < 0, say: { es: 'Ya casi. Inclina hacia el otro lado para enderezar el rumbo.', en: 'Almost there. Bank the other way to straighten up.' } },
      { when: (s) => Math.abs(track(s)) >= 4 && s.cross * track(s) < 0, say: { es: 'Buen rumbo hacia el centro. Nivela las alas y espera.', en: 'Good heading towards the centre. Level the wings and wait.' } },
      { when: (s) => s.cross > 0, use: 'left', say: { es: 'La pista queda a tu izquierda. Inclina un poco a la izquierda.', en: 'The runway is to your left. Bank a little to the left.' } },
      { when: always, use: 'right', say: { es: 'La pista queda a tu derecha. Inclina un poco a la derecha.', en: 'The runway is to your right. Bank a little to the right.' } },
    ],
  },
  {
    id: 'speed', level: 0, scenario: 'final3', start: { wind: [0, 0, 0], nm: 3.5, ias: 155, athr: false }, uses: ['throttleUp', 'pitch'], pilot: 'manual',
    name: { es: 'Controlar la velocidad', en: 'Control the speed' },
    task: { es: 'Llevas tú el empuje y vas rápido. Baja a 139 kt y mantén entre 134 y 144 kt durante 10 segundos.', en: 'You handle the thrust and you are fast. Slow to 139 kt and stay between 134 and 144 kt for 10 seconds.' },
    why: { es: 'Los motores tardan unos segundos en responder. Reduce, espera y vuelve a poner empuje un poco antes de llegar a la velocidad que buscas. La palanca de mando es para la senda y el empuje, para la velocidad.', en: 'The engines take a few seconds to respond. Reduce, wait, and add thrust again a little before you reach the speed you want. The stick is for the glide path and the thrust is for the speed.' },
    hold: { s: 10, ok: (s) => Math.abs(s.ias - 139) <= 5 && !s.athr.on },
    judge: (s) => (s.radioAlt < 200 ? 'low' : null), fails: { low: LOW },
    cues: [
      { when: (s) => s.athr.on, use: 'athr', say: { es: 'El empuje automático está puesto. Quítalo para practicar.', en: 'The autothrust is on. Turn it off to practise.' } },
      { when: (s) => s.ias > 144 && s.iasTrend < -3, say: { es: 'Va frenando. Prepárate para volver a poner empuje.', en: 'It is slowing down. Get ready to add thrust again.' } },
      { when: (s) => s.ias > 144, use: 'less', say: { es: 'Vas rápido. Quita empuje.', en: 'You are fast. Take some thrust off.' } },
      { when: (s) => s.ias < 134, use: 'more', say: { es: 'Vas lento. Pon más empuje ya.', en: 'You are slow. Add thrust now.' } },
      { when: (s) => s.iasTrend < -4, use: 'more', say: { es: 'Estás en el margen, pero sigues frenando. Pon algo de empuje.', en: 'You are in range but still slowing. Add some thrust.' } },
      { when: (s) => s.iasTrend > 4, use: 'less', say: { es: 'Estás en el margen, pero aceleras. Quita un poco de empuje.', en: 'You are in range but accelerating. Take a little thrust off.' } },
      { when: always, say: { es: 'Velocidad correcta. Mantén.', en: 'Speed is right. Hold it.' } },
    ],
  },
  // ---- level 2: the touchdown
  {
    id: 'flare', level: 1, scenario: 'final15', start: { nm: 1 }, autoIdle: true, uses: ['pitch'], pilot: 'land',
    name: { es: 'La recogida', en: 'The flare' },
    task: { es: 'Toca la pista a 480 ft/min o menos y sin botar. Del empuje nos encargamos nosotros.', en: 'Touch down at 480 ft/min or less without bouncing. We take care of the thrust.' },
    why: { es: 'En la aproximación bajas a unos 740 ft/min. La recogida consiste en levantar el morro un par de grados en los últimos metros para llegar al suelo mucho más despacio.', en: 'On the approach you descend at about 740 ft/min. The flare means raising the nose a couple of degrees over the last few metres so that you reach the ground much more slowly.' },
    judge: (s) => (since(s) < 1.5 ? null : s.bounces ? 'bounce' : (s.touchdown?.hardestVs ?? 0) > 480 ? 'hard' : 'ok'),
    fails: { hard: HARD, bounce: { es: 'El avión botó. Después de tocar no tires más: mantén el morro donde está.', en: 'The aircraft bounced. Do not pull any more after touching: hold the nose where it is.' } },
    result: sinkText,
    cues: [
      { when: (s) => !!s.touchdown, say: { es: 'Toma. Mantén el morro donde está.', en: 'Touchdown. Hold the nose where it is.' } },
      { when: (s) => s.radioAlt < 40 && s.vs > 60, say: { es: 'Estás subiendo. Afloja un poco.', en: 'You are climbing. Relax the pull a little.' } },
      { when: (s) => s.radioAlt < 25 && s.vs < -500, use: 'pull', say: { es: 'Todavía bajas deprisa. Tira más.', en: 'You are still sinking fast. Pull more.' } },
      { when: (s) => s.radioAlt < 40, use: 'pull', say: { es: 'Tira con suavidad y sigue tirando.', en: 'Pull gently and keep pulling.' } },
      { when: (s) => s.radioAlt < 100, say: { es: 'Prepárate: a 40 ft empiezas a tirar.', en: 'Get ready: at 40 ft you start pulling.' } },
      { when: always, say: { es: 'No toques nada todavía. Mira la altura, en verde.', en: 'Do not touch anything yet. Watch the height, in green.' } },
    ],
  },
  {
    id: 'idle', level: 1, scenario: 'final15', start: { nm: 1 }, uses: ['throttleIdle', 'pitch'], pilot: 'land',
    name: { es: 'Quitar el empuje', en: 'Take the thrust off' },
    task: { es: 'Haz la recogida y pon el empuje a ralentí entre 30 y 10 ft. Toca a 600 ft/min o menos.', en: 'Flare and set the thrust to idle between 30 and 10 ft. Touch down at 600 ft/min or less.' },
    why: { es: 'Si lo quitas pronto, el avión se hunde. Si lo quitas tarde, flota y gastas pista. La voz dice RETARD a 20 ft para recordártelo. Sin ralentí tampoco salen los aerofrenos de tierra.', en: 'Too early and the aircraft sinks. Too late and it floats and uses up runway. The voice says RETARD at 20 ft to remind you. Without idle the ground spoilers do not come out either.' },
    judge: (s, c) => {
      if (c.idleFt !== null && c.idleFt > 30) return 'early';
      if (!s.touchdown || since(s) < 1) return null;
      return c.idleFt === null || c.idleFt < 10 ? 'late' : s.touchdown.hardestVs > 600 ? 'hard' : 'ok';
    },
    fails: { hard: HARD, early: { es: 'Quitaste el empuje antes de 30 ft. Espera al aviso de RETARD, a 20 ft.', en: 'You took the thrust off before 30 ft. Wait for the RETARD callout at 20 ft.' }, late: { es: 'El empuje seguía puesto por debajo de 10 ft. Quítalo con el primer RETARD, a 20 ft.', en: 'The thrust was still on below 10 ft. Take it off at the first RETARD, at 20 ft.' } },
    result: (s, c) => (c.idleFt === null ? { es: 'No llegaste a poner ralentí.', en: 'You never set idle.' } : both((l) => (l === 'es' ? `Pusiste ralentí a ${num(/** @type {number} */ (c.idleFt))} ft.` : `You set idle at ${num(/** @type {number} */ (c.idleFt))} ft.`))),
    cues: [
      { when: (s) => !!s.touchdown, say: { es: 'Toma. Mantén el morro donde está.', en: 'Touchdown. Hold the nose where it is.' } },
      { when: (s) => s.radioAlt < 23 && s.lever >= 0.05, use: 'idle', say: { es: '¡Ralentí ahora! Y sigue tirando.', en: 'Idle now! And keep pulling.' } },
      { when: (s) => s.radioAlt < 40, use: 'pull', say: { es: 'Tira con suavidad.', en: 'Pull gently.' } },
      { when: (s) => s.radioAlt < 100, say: { es: 'Prepárate: tirar a 40 ft, ralentí a 20 ft.', en: 'Get ready: pull at 40 ft, idle at 20 ft.' } },
      { when: always, say: { es: 'Todavía no. Ten a mano el control de ralentí.', en: 'Not yet. Have the idle control at hand.' } },
    ],
  },
  {
    id: 'rollout', level: 1, scenario: 'final15', start: { nm: 1 }, uses: ['reverse', 'throttleIdle', 'pitch'], keys: true, pilot: 'land',
    name: { es: 'Frenar en la pista', en: 'Stop on the runway' },
    task: { es: 'Aterriza, usa la reversa, quítala antes de bajar de 50 kt y deja el avión parado en la pista.', en: 'Land, use reverse, take it off before you slow below 50 kt and stop the aircraft on the runway.' },
    why: { es: 'La reversa ayuda más cuanto más rápido vas, por eso se pone nada más tocar. A baja velocidad apenas frena y puede levantar suciedad hacia los motores. Solo funciona en tierra y con el empuje a ralentí.', en: 'Reverse helps most at high speed, so it goes on right after touchdown. At low speed it hardly brakes and can throw dirt into the engines. It only works on the ground with the thrust at idle.' },
    judge: (s, c) => (c.reversed && s.reverseSel && s.gs < 50 ? 'slowReverse' : s.outcome === 'landed' ? (c.reversed ? 'ok' : 'noReverse') : null),
    fails: { slowReverse: { es: 'Seguías con la reversa por debajo de 50 kt. Suéltala hacia los 70 kt.', en: 'You still had reverse below 50 kt. Let go of it at about 70 kt.' }, noReverse: { es: 'Has parado, pero sin usar la reversa. Con las ruedas en tierra y a ralentí, mantén pulsada la reversa.', en: 'You stopped, but without using reverse. With the wheels on the ground and idle set, hold reverse.' } },
    result: (s) => both((l) => (l === 'es' ? `Te paraste con ${num(RUNWAY.lengthM - s.along)} m de pista por delante.` : `You stopped with ${num(RUNWAY.lengthM - s.along)} m of runway left.`)),
    cues: [
      { when: (s) => !!s.touchdown && s.gs < 80 && s.reverseSel, say: { es: 'Suelta la reversa.', en: 'Let go of reverse.' } },
      { when: (s) => !!s.touchdown && s.gs < 80, say: { es: 'El freno automático hace el resto. Espera a que el avión pare.', en: 'The autobrake does the rest. Wait for the aircraft to stop.' } },
      { when: (s) => !!s.touchdown && s.lever >= 0.05, use: 'idle', say: { es: 'Empuje a ralentí. Sin eso no entra la reversa.', en: 'Thrust to idle. Reverse will not engage without it.' } },
      { when: (s) => !!s.touchdown && s.reverseSel, say: { es: 'Reversa puesta. Mantenla hasta unos 70 kt.', en: 'Reverse is on. Hold it until about 70 kt.' } },
      { when: (s) => !!s.touchdown, use: 'reverse', say: { es: 'Baja el morro con suavidad y mantén pulsada la reversa.', en: 'Lower the nose gently and hold reverse.' } },
      { when: (s) => s.radioAlt < 23 && s.lever >= 0.05, use: 'idle', say: { es: 'Ralentí, y sigue tirando.', en: 'Idle, and keep pulling.' } },
      { when: (s) => s.radioAlt < 40, use: 'pull', say: { es: 'Tira con suavidad.', en: 'Pull gently.' } },
      { when: always, say: { es: 'Aterriza como en las lecciones anteriores.', en: 'Land as in the previous lessons.' } },
    ],
  },
  // ---- level 3: decisions and wind
  {
    id: 'goAround', level: 2, scenario: 'unstable', goAroundFt: 3000, uses: ['toga', 'pitch', 'flapsUp', 'gearToggle'], keys: true, pilot: 'goAround',
    name: { es: 'Irse al aire', en: 'Go around' },
    task: { es: 'Llegas alto y rápido. Cuando el aviso lo diga, empuje máximo, morro arriba, un punto menos de flaps y tren arriba.', en: 'You arrive high and fast. When the prompt says so: full thrust, nose up, one step less flap and gear up.' },
    why: { es: 'Si a 500 ft la velocidad, la senda o el centro no están en su sitio, no se intenta arreglar: se vuelve a subir y se repite. Es una maniobra normal, no un fracaso. Primero se sube y después se recoge el tren.', en: 'If the speed, the glide path or the centre line is not right at 500 ft, you do not try to save it: you climb away and try again. It is a normal manoeuvre, not a failure. You climb first and raise the gear after that.' },
    hold: { s: 2, ok: (s, c) => c.toga && s.vs > 500 && s.flapSel === 3 && !s.gearSel },
    judge: (s, c) => (s.touchdown ? 'touched' : c.toga && s.flapSel < 3 ? 'flaps' : !c.toga && s.radioAlt < 200 ? 'late' : !s.gearSel && !c.climbed ? 'gear' : null),
    fails: {
      late: { es: 'Seguiste bajando sin estar estabilizado. La decisión se toma a 500 ft.', en: 'You kept descending without being stable. The decision is made at 500 ft.' },
      touched: { es: 'Tocaste la pista. Pon el empuje máximo antes y levanta el morro enseguida.', en: 'You touched the runway. Apply full thrust sooner and raise the nose straight away.' },
      flaps: { es: 'Quitaste demasiados flaps y perdiste sustentación. Es solo un punto.', en: 'You took off too much flap and lost lift. It is only one step.' },
      gear: { es: 'Subiste el tren antes de estar subiendo. Primero comprueba que el avión asciende.', en: 'You raised the gear before climbing. First check that the aircraft is going up.' },
    },
    cues: [
      { when: (s, c) => c.toga && s.vs < 300, use: 'pull', say: { es: 'Tira: levanta el morro hasta que el avión suba.', en: 'Pull: raise the nose until the aircraft climbs.' } },
      { when: (s, c) => c.toga && s.flapSel > 3, use: 'flapsUp', say: { es: 'Ya subes. Quita un punto de flaps.', en: 'You are climbing. Take off one step of flap.' } },
      { when: (s, c) => c.toga && s.gearSel, use: 'gear', say: { es: 'Tren arriba.', en: 'Gear up.' } },
      { when: (s, c) => c.toga, say: { es: 'Sigue subiendo.', en: 'Keep climbing.' } },
      { when: (s) => s.radioAlt < 520, use: 'toga', say: { es: 'No estás estabilizado. ¡Empuje máximo!', en: 'You are not stable. Full thrust!' } },
      { when: always, say: { es: 'Vas alto y rápido. Sigue bajando y espera al aviso.', en: 'You are high and fast. Keep descending and wait for the prompt.' } },
    ],
  },
  {
    id: 'crosswind', level: 2, scenario: 'xwind10', start: { nm: 1.5, wind: [160, 15, 0] }, rudderAssist: false, uses: ['yaw', 'roll', 'throttleIdle', 'pitch'], keys: true, pilot: 'land',
    name: { es: 'Viento cruzado', en: 'Crosswind' },
    task: { es: 'Con 15 kt desde la derecha y sin ayuda de timón, toca con el morro a menos de 3° de tu trayectoria.', en: 'With 15 kt from the right and no rudder assist, touch down with the nose within 3° of your track.' },
    why: { es: 'Durante la bajada el morro apunta hacia el viento para no salirse del centro. Justo antes de tocar se alinea con los pedales, y se inclina un poco el ala hacia el viento para que no te empuje.', en: 'On the way down the nose points into the wind so that you stay on the centre line. Just before touchdown you line it up with the pedals, and lower the wing a little into the wind so that it does not push you.' },
    judge: (s) => { const td = s.touchdown; return !td || since(s) < 1 ? null : Math.abs(td.crab) > 3 ? 'crab' : td.hardestVs > 600 ? 'hard' : Math.abs(td.cross) > 15 ? 'side' : 'ok'; },
    fails: { hard: HARD, crab: { es: 'El morro seguía cruzado al tocar. Pisa el pedal izquierdo desde los 30 ft y mantén.', en: 'The nose was still at an angle at touchdown. Press the left pedal from 30 ft and hold it.' }, side: { es: 'El viento te sacó del centro. Inclina un par de grados hacia el viento mientras alineas el morro.', en: 'The wind pushed you off the centre. Bank a couple of degrees into the wind while you line up the nose.' } },
    result: (s) => both((l) => { const v = Math.abs(s.touchdown?.crab ?? 0).toLocaleString(l, { maximumFractionDigits: 1 }); return l === 'es' ? `Al tocar, el morro estaba a ${v}° de tu trayectoria.` : `At touchdown the nose was ${v}° off your track.`; }),
    cues: [
      { when: (s) => !!s.touchdown, say: { es: 'Toma. Mantén el centro con los pedales.', en: 'Touchdown. Keep to the centre with the pedals.' } },
      { when: (s) => s.radioAlt < 20 && s.lever >= 0.05, use: 'idle', say: { es: 'Ralentí. Tira y sigue con el pedal izquierdo.', en: 'Idle. Pull, and keep the left pedal in.' } },
      { when: (s) => s.radioAlt < 35, use: 'pedalLeft', say: { es: 'Tira con suavidad y pisa el pedal izquierdo hasta ver el morro recto.', en: 'Pull gently and press the left pedal until the nose is straight.' } },
      { when: (s) => s.radioAlt < 100, say: { es: 'Prepárate: a 30 ft, pedal izquierdo y recogida a la vez.', en: 'Get ready: at 30 ft, left pedal and flare together.' } },
      { when: always, say: { es: 'El morro apunta a la derecha y es lo correcto. Mantén el centro.', en: 'The nose points to the right, and that is correct. Stay on the centre line.' } },
    ],
  },
  {
    id: 'exam', level: 2, scenario: 'final3', exam: true, uses: ['pitch', 'roll', 'throttleIdle', 'reverse'], pilot: 'land',
    name: { es: 'Examen', en: 'Final test' },
    task: { es: 'Un aterrizaje completo desde 3 millas, sin avisos del instructor. Se aprueba con una A o una B.', en: 'A complete landing from 3 miles with no prompts from the instructor. An A or a B is a pass.' },
    why: { es: 'Todo junto: senda, centro, recogida, ralentí y frenada. Se califica igual que un vuelo libre y cuenta como intento en la final de 3 millas.', en: 'Everything together: glide path, centre line, flare, idle and braking. It is graded like a free flight and counts as an attempt at the 3-mile final.' },
    fails: { grade: { es: 'Has aterrizado, pero la nota no llega a B. En el resultado completo verás qué mejorar.', en: 'You landed, but the grade is below B. The full result shows what to improve.' } },
    cues: LANDING_CUES,
  },
];

/** Reasons that end any lesson: the outcome of the flight, or leaving the runway behind. @type {Record<string, L10n>} */
export const OUTCOMES = {
  crash: { es: 'El contacto fue demasiado fuerte y terminó el vuelo.', en: 'The contact was too hard and ended the flight.' },
  tailStrike: { es: 'La cola tocó la pista. No subas tanto el morro cerca del suelo.', en: 'The tail hit the runway. Do not raise the nose so much near the ground.' },
  offRunway: { es: 'Las ruedas tocaron fuera de la pista.', en: 'The wheels touched outside the runway.' },
  overrun: { es: 'Te quedaste sin pista antes de parar.', en: 'You ran out of runway before stopping.' },
  gearUp: { es: 'Tocaste con el tren arriba.', en: 'You touched down with the gear up.' },
  goAround: { es: 'Te fuiste al aire. En esta lección hay que llegar a la pista.', en: 'You went around. In this lesson you need to reach the runway.' },
  balloon: { es: 'Tiraste demasiado y el avión volvió a subir. Tira menos: el morro solo sube un par de grados.', en: 'You pulled too much and the aircraft climbed again. Pull less: the nose only rises a couple of degrees.' },
  past: { es: 'Pasaste la pista de largo, demasiado alto para aterrizar.', en: 'You flew past the start of the runway, too high to land.' },
  landed: { es: 'El vuelo terminó sin completar el ejercicio.', en: 'The flight ended without completing the exercise.' },
};

export const lessonById = (/** @type {string|null} */ id) => LESSONS.find((l) => l.id === id) ?? null;
/** The lesson after this one, or null. @param {string|null} id */
export const lessonAfter = (id) => LESSONS[LESSONS.findIndex((l) => l.id === id) + 1] ?? null;
