// Instrument-flying manoeuvres for the PFD trainer: definitions, an instructor that flies them (the demo),
// the run that tracks phases and deviations, and the score. Pure JS on top of the simulation (Node checks:
// scripts/check-pfd-maneuvers.mjs).
//
// A manoeuvre is a list of phases. Each phase has a `target` (what to fly: any of alt, ias, hdg, bank, vs, fpa,
// lever), the axes it is scored on (`score`, empty for transitions), an `until(s, c)` that ends it, and the
// instrument scan to teach (`scan`, PFD part ids: the attitude is the hub, the others are the spokes).
// c = { t: seconds in the phase, T: seconds in the manoeuvre, start: state at the beginning, turned: degrees of
// heading change so far (signed, + = right) }.
import { noteProgress } from '../../shared/pilot/note.js';
import { applyScenario } from './scenarios.js';
import { refresh, applyStick, applyLever, phys } from './sim.js';
import { mem } from './autoflight.js';

/** @typedef {{es: string, en: string}} L10n */
/** @typedef {'alt'|'ias'|'hdg'|'bank'|'vs'} Axis */
/** @typedef {{alt?: number, ias?: number, hdg?: number, bank?: number, vs?: number, fpa?: number, lever?: number, bankMax?: number}} Target */
/**
 * @typedef {object} Phase
 * @property {string} id
 * @property {L10n} say        what to do and where to look
 * @property {string[]} scan   PFD parts, in scan order
 * @property {(c: any) => Target} target
 * @property {Axis[]} score
 * @property {(s: any, c: any) => boolean} until
 */

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
/** a − b in degrees, −180…180. */
export const angleDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
const near = (v, t, tol) => Math.abs(v - t) <= tol;

/** Default tolerances (commercial-pilot style): ±100 ft, ±10 kt, ±10° heading, ±5° bank, ±300 ft/min. */
export const TOL = { alt: 100, ias: 10, hdg: 10, bank: 5, vs: 300 };
export const AXES = /** @type {Axis[]} */ (['alt', 'ias', 'hdg', 'bank', 'vs']);
export const UNITS = { alt: 'ft', ias: 'kt', hdg: '°', bank: '°', vs: 'ft/min' };

const HUB = 'attitude';
const scan = (...spokes) => spokes.flatMap((p) => [HUB, p]);

/** @type {{id: string, name: L10n, brief: L10n, why: L10n, setup: object, blind?: number, timed?: number[], rules?: (s: any, c: any, phase: Phase) => string|null, maxTime: number, phases: Phase[]}[]} */
export const MANEUVERS = [
  {
    id: 'level',
    name: { es: 'Recto y nivelado', en: 'Straight and level' },
    brief: { es: 'El avión empieza subiendo, algo alabeado y lento. Llévalo a 10 000 ft, rumbo 090 y 250 kt, y mantenlo 30 s.', en: 'The aircraft starts climbing, slightly banked and slow. Bring it to 10,000 ft, heading 090 and 250 kt, and hold it for 30 s.' },
    why: { es: 'Es la base de todo: fijas una actitud y un empuje, y compruebas el resultado en altitud, rumbo y velocidad. Si algo se mueve, corriges la actitud, no persigues la aguja.', en: 'It is the base of everything: you set an attitude and a thrust, then check the result on altitude, heading and speed. If something moves, you correct the attitude instead of chasing the needle.' },
    setup: { alt: 10080, fpa: 1.2, bank: 7, ias: 243, hdg: 86, lever: 0.42 },
    maxTime: 90,
    phases: [
      { id: 'capture', score: [], scan: scan('altReadout', 'headingTape', 'speedTrend'),
        say: { es: 'Nivela las alas y baja el morro hasta que el V/S sea cero. Ajusta el empuje para 250 kt.', en: 'Level the wings and lower the nose until V/S is zero. Set thrust for 250 kt.' },
        target: () => ({ alt: 10000, hdg: 90, ias: 250 }),
        until: (s, c) => c.t > 25 || (c.t > 4 && near(s.alt, 10000, 60) && Math.abs(angleDiff(s.hdg, 90)) < 4 && near(s.ias, 250, 6) && Math.abs(s.vs) < 200) },
      { id: 'hold', score: ['alt', 'hdg', 'ias'], scan: scan('altReadout', 'vsi', 'headingTape', 'speedReadout'),
        say: { es: 'Mantén: horizonte → altitud → horizonte → rumbo → horizonte → velocidad. Correcciones pequeñas.', en: 'Hold: horizon → altitude → horizon → heading → horizon → speed. Small corrections.' },
        target: () => ({ alt: 10000, hdg: 90, ias: 250 }),
        until: (s, c) => c.t >= 30 },
    ],
  },
  {
    id: 'speed',
    name: { es: 'Cambio de velocidad nivelado', en: 'Level speed change' },
    brief: { es: 'Reduce de 250 a 210 kt sin perder altitud ni rumbo, y estabiliza.', en: 'Slow down from 250 to 210 kt without losing altitude or heading, then stabilise.' },
    why: { es: 'Al reducir empuje el avión quiere bajar el morro; al frenar necesita más ángulo de ataque. El cabeceo manda la altitud y el empuje la velocidad: se coordinan.', en: 'With less thrust the nose wants to drop; as it slows it needs more angle of attack. Pitch controls altitude and thrust controls speed: you coordinate both.' },
    setup: { alt: 10000, ias: 250, hdg: 90 },
    maxTime: 120,
    phases: [
      { id: 'decel', score: ['alt', 'hdg'], scan: scan('speedTrend', 'altReadout', 'vsi'),
        say: { es: 'Reduce empuje. La flecha de tendencia te dice a dónde va la velocidad en 10 s: vuelve a meter empuje antes de llegar a 210.', en: 'Reduce thrust. The trend arrow shows where speed will be in 10 s: add thrust back before you reach 210.' },
        target: () => ({ alt: 10000, hdg: 90, ias: 210 }),
        until: (s, c) => c.t > 70 || (c.t > 5 && near(s.ias, 210, 5) && Math.abs(s.iasTrend) < 4) },
      { id: 'hold', score: ['alt', 'hdg', 'ias'], scan: scan('speedReadout', 'altReadout', 'headingTape'),
        say: { es: 'Mantén 210 kt, 10 000 ft y rumbo 090 durante 15 s.', en: 'Hold 210 kt, 10,000 ft and heading 090 for 15 s.' },
        target: () => ({ alt: 10000, hdg: 90, ias: 210 }),
        until: (s, c) => c.t >= 15 },
    ],
  },
  {
    id: 'climb',
    name: { es: 'Ascenso a régimen constante', en: 'Constant-rate climb' },
    brief: { es: 'Sube de 10 000 a 11 000 ft a +1500 ft/min manteniendo 250 kt, y nivela sin pasarte.', en: 'Climb from 10,000 to 11,000 ft at +1500 ft/min holding 250 kt, and level off without overshooting.' },
    why: { es: 'Subir cuesta energía: si no añades empuje, la velocidad cae. Para nivelar se anticipa: empieza a bajar el morro cuando falte un 10 % del régimen (150 ft a 1500 ft/min).', en: 'Climbing costs energy: without more thrust, speed decays. Level-off needs a lead: start lowering the nose with 10 % of the rate to go (150 ft at 1500 ft/min).' },
    setup: { alt: 10000, ias: 250, hdg: 90 },
    maxTime: 120,
    phases: [
      { id: 'entry', score: [], scan: scan('vsi', 'speedTrend'),
        say: { es: 'Sube el morro unos 3° y añade empuje. Busca +1500 en el V/S.', en: 'Raise the nose about 3° and add thrust. Look for +1500 on the V/S.' },
        target: () => ({ vs: 1500, hdg: 90, ias: 250 }),
        until: (s, c) => c.t > 12 || s.vs > 1250 },
      { id: 'climb', score: ['vs', 'ias', 'hdg'], scan: scan('vsi', 'speedReadout', 'altReadout', 'headingTape'),
        say: { es: 'Mantén +1500 ft/min y 250 kt. Vigila la altitud: nivelas a 11 000.', en: 'Hold +1500 ft/min and 250 kt. Watch the altitude: you level at 11,000.' },
        target: () => ({ vs: 1500, hdg: 90, ias: 250 }),
        until: (s, c) => c.t > 70 || s.alt >= 10850 },
      { id: 'leveloff', score: [], scan: scan('altReadout', 'vsi', 'speedTrend'),
        say: { es: 'Baja el morro suavemente hacia el horizonte y reduce empuje al nivelar.', en: 'Lower the nose smoothly to the horizon and reduce thrust as you level.' },
        target: () => ({ alt: 11000, hdg: 90, ias: 250 }),
        until: (s, c) => c.t > 25 || (c.t > 2 && near(s.alt, 11000, 70) && Math.abs(s.vs) < 250) },
      { id: 'hold', score: ['alt', 'ias', 'hdg'], scan: scan('altReadout', 'speedReadout', 'headingTape'),
        say: { es: 'Mantén 11 000 ft y 250 kt durante 12 s.', en: 'Hold 11,000 ft and 250 kt for 12 s.' },
        target: () => ({ alt: 11000, hdg: 90, ias: 250 }),
        until: (s, c) => c.t >= 12 },
    ],
  },
  {
    id: 'descent',
    name: { es: 'Descenso a régimen constante', en: 'Constant-rate descent' },
    brief: { es: 'Baja de 10 000 a 9000 ft a −1000 ft/min manteniendo 250 kt, y nivela.', en: 'Descend from 10,000 to 9000 ft at −1000 ft/min holding 250 kt, and level off.' },
    why: { es: 'Al bajar, la gravedad acelera el avión: hay que quitar empuje para no pasarse de velocidad. La anticipación al nivelar es la misma: 10 % del régimen (100 ft).', en: 'Going down, gravity speeds the aircraft up: thrust must come off or the speed runs away. The level-off lead is the same: 10 % of the rate (100 ft).' },
    setup: { alt: 10000, ias: 250, hdg: 90 },
    maxTime: 130,
    phases: [
      { id: 'entry', score: [], scan: scan('vsi', 'speedTrend'),
        say: { es: 'Reduce empuje y baja el morro unos 2°. Busca −1000 en el V/S.', en: 'Reduce thrust and lower the nose about 2°. Look for −1000 on the V/S.' },
        target: () => ({ vs: -1000, hdg: 90, ias: 250 }),
        until: (s, c) => c.t > 12 || s.vs < -800 },
      { id: 'descent', score: ['vs', 'ias', 'hdg'], scan: scan('vsi', 'speedReadout', 'altReadout', 'headingTape'),
        say: { es: 'Mantén −1000 ft/min y 250 kt. Nivelas a 9000.', en: 'Hold −1000 ft/min and 250 kt. You level at 9000.' },
        target: () => ({ vs: -1000, hdg: 90, ias: 250 }),
        until: (s, c) => c.t > 90 || s.alt <= 9100 },
      { id: 'leveloff', score: [], scan: scan('altReadout', 'vsi', 'speedTrend'),
        say: { es: 'Sube el morro al horizonte y añade empuje para mantener 250 kt.', en: 'Raise the nose to the horizon and add thrust to hold 250 kt.' },
        target: () => ({ alt: 9000, hdg: 90, ias: 250 }),
        until: (s, c) => c.t > 25 || (c.t > 2 && near(s.alt, 9000, 70) && Math.abs(s.vs) < 250) },
      { id: 'hold', score: ['alt', 'ias', 'hdg'], scan: scan('altReadout', 'speedReadout', 'headingTape'),
        say: { es: 'Mantén 9000 ft y 250 kt durante 12 s.', en: 'Hold 9000 ft and 250 kt for 12 s.' },
        target: () => ({ alt: 9000, hdg: 90, ias: 250 }),
        until: (s, c) => c.t >= 12 },
    ],
  },
  {
    id: 'turn',
    name: { es: 'Viraje nivelado a un rumbo', en: 'Level turn to a heading' },
    brief: { es: 'Vira a la derecha con 25° de alabeo del rumbo 090 al 180, manteniendo 10 000 ft y 250 kt.', en: 'Turn right with 25° of bank from heading 090 to 180, holding 10,000 ft and 250 kt.' },
    why: { es: 'En avión ligero el viraje estándar es 3°/s; un reactor a 250 kt necesitaría unos 35° de alabeo, así que se limita a 25°. Para salir en el rumbo, empieza a nivelar con una anticipación de un tercio del alabeo (unos 8°).', en: 'In a light aircraft the standard turn is 3°/s; a jet at 250 kt would need about 35° of bank, so it is limited to 25°. To roll out on the heading, lead by a third of the bank angle (about 8°).' },
    setup: { alt: 10000, ias: 250, hdg: 90 },
    maxTime: 120,
    phases: [
      { id: 'rollin', score: [], scan: scan('bankScale', 'altReadout'),
        say: { es: 'Alabea a la derecha hasta 25° en la escala de alabeo y suelta el mando: el avión lo mantiene.', en: 'Roll right to 25° on the bank scale and release the stick: the aircraft holds it.' },
        target: () => ({ bank: 25, alt: 10000, ias: 250 }),
        until: (s, c) => c.t > 9 || s.bank > 22 },
      { id: 'turn', score: ['bank', 'alt', 'ias'], scan: scan('bankScale', 'altReadout', 'vsi', 'speedTrend', 'headingTape'),
        say: { es: 'Mantén 25°. El viraje añade resistencia: vigila la tendencia de velocidad y el rumbo que se acerca a 180.', en: 'Hold 25°. The turn adds drag: watch the speed trend and the heading coming up to 180.' },
        target: () => ({ bank: 25, alt: 10000, ias: 250 }),
        until: (s, c) => c.t > 60 || angleDiff(180, s.hdg) < 9 },
      { id: 'rollout', score: [], scan: scan('headingTape', 'bankScale', 'altReadout'),
        say: { es: 'Nivela las alas para salir en 180.', en: 'Level the wings to roll out on 180.' },
        target: () => ({ hdg: 180, alt: 10000, ias: 250 }),
        until: (s, c) => c.t > 20 || (c.t > 1 && Math.abs(angleDiff(s.hdg, 180)) < 4 && Math.abs(s.bank) < 3) },
      { id: 'hold', score: ['hdg', 'alt', 'ias'], scan: scan('headingTape', 'altReadout', 'speedReadout'),
        say: { es: 'Mantén rumbo 180, 10 000 ft y 250 kt durante 10 s.', en: 'Hold heading 180, 10,000 ft and 250 kt for 10 s.' },
        target: () => ({ hdg: 180, alt: 10000, ias: 250 }),
        until: (s, c) => c.t >= 10 },
    ],
  },
  {
    id: 'steep',
    name: { es: 'Viraje pronunciado de 45°', en: '45° steep turn' },
    brief: { es: 'Un viraje completo de 360° a la derecha con 45° de alabeo, sin perder altitud ni velocidad, y salida en el rumbo inicial.', en: 'A full 360° turn to the right at 45° of bank, without losing altitude or speed, rolling out on the initial heading.' },
    why: { es: 'Por encima de 33° el A320 deja de compensar el viraje: hay que mantener el mando alabeado y tirar para sostener la altitud, y añadir empuje porque la resistencia sube mucho. Es la maniobra que más exige al barrido.', en: 'Above 33° the A320 stops compensating the turn: you must hold the stick into the turn and pull to keep altitude, and add thrust because drag rises sharply. It is the manoeuvre that taxes the scan the most.' },
    setup: { alt: 10000, ias: 250, hdg: 90 },
    maxTime: 150,
    phases: [
      { id: 'rollin', score: [], scan: scan('bankScale', 'vsi'),
        say: { es: 'Alabea a 45°. Al pasar de 33° empieza a tirar y añade empuje.', en: 'Roll to 45°. Passing 33°, start pulling and add thrust.' },
        target: () => ({ bank: 45, alt: 10000, ias: 250 }),
        until: (s, c) => c.t > 12 || s.bank > 41 },
      { id: 'turn', score: ['bank', 'alt', 'ias'], scan: scan('bankScale', 'vsi', 'altReadout', 'speedTrend', 'headingTape'),
        say: { es: 'Mantén 45° con el mando y la altitud con cabeceo. El V/S te avisa antes que el altímetro.', en: 'Hold 45° with the stick and altitude with pitch. The V/S warns you before the altimeter does.' },
        target: () => ({ bank: 45, alt: 10000, ias: 250 }),
        until: (s, c) => c.t > 110 || c.turned >= 340 },
      { id: 'rollout', score: [], scan: scan('headingTape', 'bankScale', 'vsi'),
        say: { es: 'Nivela las alas y afloja el mando: si sigues tirando, el avión sube.', en: 'Level the wings and relax the pull: keep pulling and the aircraft climbs.' },
        target: (c) => ({ hdg: c.start.hdg, alt: 10000, ias: 250, bankMax: 30 }),
        until: (s, c) => c.t > 20 || (c.t > 1 && Math.abs(angleDiff(s.hdg, c.start.hdg)) < 5 && Math.abs(s.bank) < 3) },
      { id: 'hold', score: ['hdg', 'alt', 'ias'], scan: scan('headingTape', 'altReadout', 'speedReadout'),
        say: { es: 'Mantén el rumbo inicial, 10 000 ft y 250 kt durante 8 s.', en: 'Hold the initial heading, 10,000 ft and 250 kt for 8 s.' },
        target: (c) => ({ hdg: c.start.hdg, alt: 10000, ias: 250 }),
        until: (s, c) => c.t >= 8 },
    ],
  },
  {
    id: 'upsetLow',
    name: { es: 'Actitud inusual: morro abajo', en: 'Unusual attitude: nose low' },
    brief: { es: 'La pantalla se oculta un instante. Al volver, el avión está picando y alabeado, acelerando. Recupéralo.', en: 'The display goes blank for a moment. When it returns the aircraft is diving and banked, accelerating. Recover it.' },
    why: { es: 'Con el morro abajo el orden importa: primero reduce empuje y nivela las alas, y solo después sube el morro. Tirar con el avión alabeado aprieta la espiral y aumenta la carga.', en: 'Nose low, the order matters: reduce thrust and level the wings first, and only then raise the nose. Pulling while banked tightens the spiral and raises the load.' },
    setup: { alt: 10000, fpa: -9, bank: 50, ias: 285, hdg: 90, lever: 0.7 },
    blind: 1.5,
    timed: [16, 24, 34],
    maxTime: 60,
    rules: (s, c, phase) => (phase.id === 'roll' && Math.abs(s.bank) > 30 && s.stick.pitch > 0.25 ? 'pullBanked' : null),
    phases: [
      { id: 'roll', score: [], scan: ['attitude', 'bankScale', 'speedTrend'],
        say: { es: 'Empuje a ralentí. Nivela las alas hacia el triángulo del cielo. No tires todavía.', en: 'Thrust to idle. Roll wings level towards the sky pointer. Do not pull yet.' },
        target: () => ({ bank: 0, lever: 0 }),
        until: (s, c) => Math.abs(s.bank) < 8 },
      { id: 'pull', score: [], scan: ['attitude', 'vsi', 'speedTrend'],
        say: { es: 'Alas niveladas: ahora sube el morro al horizonte con suavidad.', en: 'Wings level: now raise the nose smoothly to the horizon.' },
        target: () => ({ bank: 0, vs: 0, lever: 0.1 }),
        until: (s, c) => s.fpa > -1 && Math.abs(s.bank) < 8 },
      { id: 'stable', score: [], scan: scan('vsi', 'speedReadout', 'altReadout'),
        say: { es: 'Estabiliza: alas niveladas, V/S cero, empuje para 250 kt. Mantén 5 s.', en: 'Stabilise: wings level, zero V/S, thrust for 250 kt. Hold for 5 s.' },
        target: () => ({ bank: 0, vs: 0, ias: 250 }),
        until: (s, c) => c.steady >= 5 },
    ],
  },
  {
    id: 'upsetHigh',
    name: { es: 'Actitud inusual: morro arriba', en: 'Unusual attitude: nose high' },
    brief: { es: 'La pantalla se oculta un instante. Al volver, el avión sube con el morro muy alto, alabeado y perdiendo velocidad. Recupéralo.', en: 'The display goes blank for a moment. When it returns the aircraft is climbing steeply, banked and losing speed. Recover it.' },
    why: { es: 'Con el morro arriba lo urgente es la velocidad: empuje máximo y morro al horizonte, y a la vez alas niveladas. Si esperas, el avión llega a la protección de ángulo de ataque.', en: 'Nose high, speed is the urgent problem: full thrust and nose to the horizon, wings level at the same time. Wait, and the aircraft reaches angle-of-attack protection.' },
    setup: { alt: 10000, fpa: 15, bank: 32, ias: 215, hdg: 90, lever: 0.35 },
    blind: 1.5,
    timed: [18, 26, 36],
    maxTime: 60,
    phases: [
      { id: 'nose', score: [], scan: ['attitude', 'speedTrend', 'bankScale'],
        say: { es: 'Empuje máximo. Baja el morro al horizonte y nivela las alas.', en: 'Full thrust. Lower the nose to the horizon and level the wings.' },
        target: () => ({ bank: 0, vs: 0, lever: 1 }),
        until: (s, c) => s.fpa < 2 && Math.abs(s.bank) < 8 },
      { id: 'stable', score: [], scan: scan('vsi', 'speedReadout', 'altReadout'),
        say: { es: 'Estabiliza: alas niveladas, V/S cero, empuje para 250 kt. Mantén 5 s.', en: 'Stabilise: wings level, zero V/S, thrust for 250 kt. Hold for 5 s.' },
        target: () => ({ bank: 0, vs: 0, ias: 250 }),
        until: (s, c) => c.steady >= 5 },
    ],
  },
];

export const maneuverById = (id) => MANEUVERS.find((m) => m.id === id) ?? null;

/** Puts the simulation at the start of a manoeuvre: hand flying, no autopilot or autothrust. */
export function setupManeuver(s, man) {
  applyScenario(s, 'manual');
  const p = man.setup;
  for (const k of ['alt', 'ias', 'hdg', 'bank', 'fpa']) if (Number.isFinite(p[k])) s[k] = p[k];
  if (Number.isFinite(p.lever)) { applyLever(s, p.lever); mem(s).thrAct = p.lever; }
  s.fcu.fd = false; // raw-data flying: no flight director bars to follow
  refresh(s);
}

// ---------------------------------------------------------------------------------------------------------
// Instructor: flies a target with the same sidestick and thrust lever the trainee has.
// ---------------------------------------------------------------------------------------------------------

/**
 * @param {any} s flight state
 * @param {Target} tgt
 * @param {number} dt
 * @returns {{pitch: number, roll: number, lever: number}} stick −1…1 and lever 0…1 to apply this step
 */
export function instructor(s, tgt, dt) {
  // roll: bank for the heading error, then stick for the bank error (15°/s per unit of stick)
  let bankT = tgt.bank;
  const bankMax = tgt.bankMax ?? 25;
  if (bankT == null && tgt.hdg != null) bankT = clamp(angleDiff(tgt.hdg, s.hdg) * 1.5, -bankMax, bankMax);
  const roll = bankT == null ? 0 : clamp(((bankT - s.bank) * 1.3) / 15, -0.7, 0.7);

  // pitch: vertical speed for the altitude error, flight path for the vertical speed, stick for the path error
  const tas = phys.tas(s);
  let vsT = tgt.vs;
  if (vsT == null && tgt.alt != null) vsT = clamp((tgt.alt - s.alt) * 9, -1500, 1500);
  let pitch = 0;
  if (tgt.fpa != null || vsT != null) {
    const fpaT = tgt.fpa ?? (Math.asin(clamp(vsT / (tas * 101.27), -0.5, 0.5)) * 180) / Math.PI;
    const rate = clamp((fpaT - s.fpa) * 1.6, -3, 3.5);
    const kv = clamp(250 / Math.max(s.ias, 120), 0.7, 1.6);
    pitch = clamp(rate / ((rate > 0 ? 4.5 : 3.5) * kv), -0.7, 0.7);
  }

  // thrust: move the lever with the speed error, damped by the trend (predicted change in 10 s)
  let lever = Number.isFinite(s.lever) ? s.lever : 0.5;
  if (tgt.lever != null) lever = tgt.lever;
  else if (tgt.ias != null) lever = clamp(lever + (0.02 * (tgt.ias - s.ias) - 0.035 * s.iasTrend) * dt, 0, 1);
  return { pitch, roll, lever };
}

/** Applies an instructor command to the simulation. */
export function applyCommand(s, cmd) {
  applyStick(s, cmd.pitch, cmd.roll);
  applyLever(s, cmd.lever);
}

// ---------------------------------------------------------------------------------------------------------
// Run and score
// ---------------------------------------------------------------------------------------------------------

/** Deviation of the state from a target on one axis (state − target), or null when the target has no such axis. */
export function deviation(s, tgt, axis) {
  if (tgt[axis] == null) return null;
  return axis === 'hdg' ? angleDiff(s.hdg, tgt.hdg) : s[axis] - tgt[axis];
}

const SAMPLE_S = 0.2;

/**
 * Tracks a manoeuvre while the simulation runs: call tick(s, dt) after every sim step.
 * @param {typeof MANEUVERS[number]} man
 */
export function createRun(man) {
  let i = 0, t = 0, T = 0, turned = 0, lastHdg = /** @type {number|null} */ (null), steady = 0, acc = 0, ended = false, complete = false;
  /** @type {any} */ let start = null;
  /** @type {{T: number, phase: number, dev: Partial<Record<Axis, number>>, scored: Axis[]}[]} */
  const samples = [];
  /** @type {Set<string>} */
  const errors = new Set();
  const ctx = () => ({ t, T, start, turned, steady });
  const view = (s) => {
    const phase = man.phases[i], target = phase.target(ctx());
    /** @type {Partial<Record<Axis, number>>} */ const dev = {};
    for (const a of AXES) { const d = deviation(s, target, a); if (d != null) dev[a] = d; }
    return { phase, index: i, target, dev, t, T, ended, complete };
  };
  return {
    man, samples, errors,
    get index() { return i; },
    get ended() { return ended; },
    get complete() { return complete; },
    get time() { return T; },
    /** @param {any} s @param {number} dt */
    tick(s, dt) {
      if (ended) return view(s);
      start ??= { alt: s.alt, ias: s.ias, hdg: s.hdg, bank: s.bank };
      if (lastHdg != null) turned += angleDiff(s.hdg, lastHdg);
      lastHdg = s.hdg;
      t += dt; T += dt; acc += dt;
      // "steady" = wings level, no vertical speed to speak of, inside the speed envelope
      steady = Math.abs(s.bank) < 6 && Math.abs(s.vs) < 400 && s.ias > s.speeds.vls && s.ias < s.speeds.vmax ? steady + dt : 0;
      const phase = man.phases[i], target = phase.target(ctx());
      const rule = man.rules?.(s, ctx(), phase);
      if (rule) errors.add(rule);
      if (acc >= SAMPLE_S) {
        acc -= SAMPLE_S;
        /** @type {Partial<Record<Axis, number>>} */ const dev = {};
        for (const a of AXES) { const d = deviation(s, target, a); if (d != null) dev[a] = d; }
        samples.push({ T, phase: i, dev, scored: phase.score });
      }
      if (phase.until(s, ctx())) {
        if (i + 1 < man.phases.length) { i++; t = 0; }
        else { ended = true; complete = true; }
      } else if (T >= man.maxTime) ended = true;
      return view(s);
    },
    view,
  };
}

const GRADES = ['A', 'B', 'C', 'D'];

/**
 * @param {ReturnType<typeof createRun>} run
 * @returns {{ grade: 'A'|'B'|'C'|'D', complete: boolean, time: number, pct: number|null,
 *   axes: Partial<Record<Axis, {pct: number, mean: number, worst: number, phase: number}>>, errors: string[],
 *   tips: {axis: Axis, dir: 'low'|'high', phase: string}[] }}
 */
export function scoreRun(run) {
  const man = run.man;
  /** @type {any} */ const axes = {};
  for (const a of AXES) {
    const rows = run.samples.filter((r) => r.scored.includes(a) && r.dev[a] != null);
    if (!rows.length) continue;
    const errs = rows.map((r) => /** @type {number} */ (r.dev[a]));
    const worstRow = rows.reduce((w, r) => (Math.abs(/** @type {number} */ (r.dev[a])) > Math.abs(/** @type {number} */ (w.dev[a])) ? r : w));
    axes[a] = {
      pct: Math.round((errs.filter((e) => Math.abs(e) <= TOL[a]).length / errs.length) * 100),
      mean: errs.reduce((x, y) => x + y, 0) / errs.length,
      worst: /** @type {number} */ (worstRow.dev[a]),
      phase: worstRow.phase,
    };
  }
  const list = Object.values(axes);
  const pct = list.length ? Math.min(...list.map((x) => x.pct)) : null;
  let g;
  if (!run.complete) g = 3;
  else if (man.timed) g = man.timed.findIndex((lim) => run.time <= lim);
  else g = pct == null ? 3 : pct >= 90 ? 0 : pct >= 75 ? 1 : pct >= 55 ? 2 : 3;
  if (g < 0) g = 3;
  g = Math.min(3, g + run.errors.size);
  // One tip per axis that left its tolerance, worst first.
  const tips = Object.entries(axes)
    .filter(([a, x]) => Math.abs(x.worst) > TOL[a])
    .sort(([a, x], [b, y]) => Math.abs(y.worst) / TOL[b] - Math.abs(x.worst) / TOL[a])
    .map(([a, x]) => ({ axis: /** @type {Axis} */ (a), dir: /** @type {'low'|'high'} */ (x.worst < 0 ? 'low' : 'high'), phase: man.phases[x.phase].id }));
  return { grade: /** @type {any} */ (GRADES[g]), complete: run.complete, time: run.time, pct, axes, errors: [...run.errors], tips };
}

/** What usually causes each deviation, and what to do about it. */
export const TIPS = {
  alt: {
    low: { es: 'Perdiste altitud. El V/S lo anuncia antes que el altímetro: inclúyelo en el barrido y corrige con un poco de cabeceo en cuanto se mueva.', en: 'You lost altitude. The V/S shows it before the altimeter: include it in your scan and correct with a little pitch as soon as it moves.' },
    high: { es: 'Ganaste altitud. Suele pasar al nivelar o al salir de un viraje sin aflojar el mando: afloja a la vez que nivelas.', en: 'You gained altitude. It usually happens when levelling off or rolling out without relaxing the pull: relax as you level.' },
  },
  ias: {
    low: { es: 'La velocidad cayó. Subir y virar cuestan energía: añade empuje al entrar, y mira la flecha de tendencia en vez de esperar al número.', en: 'Speed decayed. Climbing and turning cost energy: add thrust on entry, and watch the trend arrow instead of waiting for the number.' },
    high: { es: 'Te pasaste de velocidad. Al bajar o al salir del viraje sobra empuje: redúcelo antes, guiándote por la flecha de tendencia.', en: 'You went fast. Descending or rolling out leaves excess thrust: reduce it earlier, guided by the trend arrow.' },
  },
  hdg: {
    low: { es: 'Te quedaste corto de rumbo (a la izquierda del objetivo). Comprueba que las alas están niveladas: unos pocos grados de alabeo mueven el rumbo sin que se note.', en: 'You ended short of the heading (left of the target). Check the wings are level: a few degrees of bank move the heading unnoticed.' },
    high: { es: 'Te pasaste de rumbo (a la derecha del objetivo). Empieza a nivelar antes: anticipa un tercio del ángulo de alabeo.', en: 'You overshot the heading (right of the target). Start rolling out earlier: lead by a third of the bank angle.' },
  },
  bank: {
    low: { es: 'Menos alabeo del pedido. Por encima de 33° el avión vuelve solo hacia 33° si sueltas el mando: hay que mantenerlo.', en: 'Less bank than asked. Above 33° the aircraft returns to 33° by itself if you release the stick: you have to hold it.' },
    high: { es: 'Más alabeo del pedido. Fíjate en la escala de alabeo al entrar y suelta el mando un poco antes de la marca.', en: 'More bank than asked. Watch the bank scale on entry and release the stick slightly before the mark.' },
  },
  vs: {
    low: { es: 'Régimen por debajo del pedido. Fija el cabeceo en el horizonte y deja que el V/S se estabilice antes de corregir otra vez.', en: 'Rate below the target. Set the pitch on the horizon and let the V/S settle before correcting again.' },
    high: { es: 'Régimen por encima del pedido. Las correcciones de cabeceo son de uno o dos grados: más que eso y persigues la aguja.', en: 'Rate above the target. Pitch corrections are one or two degrees: more than that and you are chasing the needle.' },
  },
};
export const ERRORS = {
  pullBanked: { es: 'Tiraste del mando con el avión todavía alabeado. Primero alas niveladas, después morro arriba.', en: 'You pulled with the aircraft still banked. Wings level first, then nose up.' },
};

// ---------------------------------------------------------------------------------------------------------
// Best results (localStorage)
// ---------------------------------------------------------------------------------------------------------
const KEY = 'qubits.pfd.maneuvers.v1';
/** @returns {Record<string, 'A'|'B'|'C'|'D'>} */
export function loadBest(storage = globalThis.localStorage) {
  try {
    const v = JSON.parse(storage?.getItem(KEY) || '{}');
    return Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([k, g]) => maneuverById(k) && GRADES.includes(/** @type {string} */ (g))));
  } catch { return {}; }
}
/** Keeps the better of the stored and the new grade; returns the updated map. */
export function saveBest(best, id, grade, storage = globalThis.localStorage) {
  const next = { ...best };
  if (!next[id] || GRADES.indexOf(grade) < GRADES.indexOf(next[id])) next[id] = grade;
  try { storage?.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  noteProgress();
  return next;
}
