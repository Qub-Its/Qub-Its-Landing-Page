// The landing guide (pure): what each lesson takes for granted, in order. Loaded when it is first opened.
// In the texts, [[id|words]] is a term of glossary.js that the page explains in place. The figures are drawn by
// components/GuideFigure.svelte. scripts/check-ldg-content.mjs compares GUIDE_FACTS with a landing of the reference pilot.
import { BANDS } from '../lib/scoring.js';

/** Figures of a calm landing on the practice runway with full flaps. */
export const GUIDE_FACTS = {
  vapp: 139, sink: 740, // kt, ft/min
  wheelsOverThresholdFt: 51, eyesOverThresholdFt: 66, eyesAtTouchdownM: 5.7,
  touchdownM: 367, pitchAtTouchdown: [4, 8],
  /** Wheels: metres past the threshold, height in feet. */
  flarePath: [[8, 50], [66, 40], [125, 30], [184, 20], [240, 11], [300, 4], [367, 0]],
};
const F = GUIDE_FACTS, G = BANDS.gate;

/** @typedef {{ es: string, en: string }} L10n */
/** @typedef {{ p?: L10n, list?: L10n[], steps?: boolean, fig?: 'picture'|'papi'|'flare'|'crab', caption?: L10n }} Block  steps: a numbered list */
/** @typedef {{ id: string, title: L10n, lesson?: string, blocks: Block[] }} Section  lesson: where to practise it */
const t = (/** @type {string} */ es, /** @type {string} */ en) => ({ es, en });

/** @type {Section[]} */
export const GUIDE = [
  { id: 'summary', title: t('El aterrizaje en un minuto', 'The landing in one minute'), blocks: [
    { steps: true, list: [
      t('Baja por la [[glide|senda]] con dos luces blancas y dos rojas, a la velocidad de aproximación ([[vapp|VAPP]]).', 'Come down the [[glide|glide path]] with two white and two red lights, at the approach speed ([[vapp|VAPP]]).'),
      t('A 500 ft decide: si todo está en su sitio, sigues; si no, [[goAround|te vas al aire]].', 'At 500 ft, decide: if everything is in place, carry on; if not, [[goAround|go around]].'),
      t('Entre 40 y 30 ft empieza la [[flare|recogida]]: tira con suavidad y sigue tirando.', 'Between 40 and 30 ft, start the [[flare|flare]]: pull gently and keep pulling.'),
      t('A 20 ft pon el empuje a [[idle|ralentí]].', 'At 20 ft, set the thrust to [[idle|idle]].'),
      t('Toca con las ruedas principales, baja el morro despacio y usa la [[reverse|reversa]] hasta unos 70 kt.', 'Touch down on the main wheels, lower the nose slowly and use [[reverse|reverse]] until about 70 kt.'),
    ] },
  ] },
  { id: 'picture', title: t('Lo que debes ver al bajar', 'What you should see on the way down'), lesson: 'path', blocks: [
    { p: t('Busca el [[aim|punto de mira]]: los dos bloques blancos grandes de la pista. Si bajas bien, ese punto se queda quieto en el parabrisas y solo se hace más grande.', 'Look for the [[aim|aiming point]]: the two large white blocks on the runway. If your descent is right, that point stays still in the windshield and only gets bigger.') },
    { list: [
      t('Si el punto sube en el parabrisas, te vas a quedar corto.', 'If the point moves up in the windshield, you are going to land short.'),
      t('Si el punto baja en el parabrisas, te vas a pasar.', 'If the point moves down in the windshield, you are going to land long.'),
    ] },
    { fig: 'picture', caption: t('La misma pista vista desde el mismo sitio, a distinta altura. Las diferencias están exageradas.', 'The same runway from the same distance, at different heights. The differences are exaggerated.') },
    { p: t('Las luces [[papi|PAPI]] te lo confirman:', 'The [[papi|PAPI]] lights confirm it:') },
    { fig: 'papi', caption: t('Lo que dicen las cuatro luces.', 'What the four lights tell you.') },
    { p: t('Corrige poco y pronto. Mueve la [[sidestick|palanca]], suelta y espera: el avión [[fbw|mantiene la trayectoria]] que le dejas.', 'Correct early and by small amounts. Move the [[sidestick|stick]], let go and wait: the aircraft [[fbw|keeps the path]] you leave it on.') },
  ] },
  { id: 'speed', title: t('Velocidad y empuje', 'Speed and thrust'), lesson: 'speed', blocks: [
    { p: t(`La velocidad de aproximación, [[vapp|VAPP]], es la mínima ([[vls|VLS]]) más un margen. Aquí son ${F.vapp} kt sin viento, y algo más con [[headwind|viento de cara]].`, `The approach speed, [[vapp|VAPP]], is the lowest one ([[vls|VLS]]) plus a margin. Here it is ${F.vapp} kt in calm air, and a little more in a [[headwind|headwind]].`) },
    { p: t(`A esa velocidad, una senda de 3 grados significa bajar a unos ${F.sink} [[vs|ft/min]]. Si ves mucho más o mucho menos, algo no va bien.`, `At that speed, a 3-degree path means descending at about ${F.sink} [[vs|ft/min]]. If you see much more or much less, something is off.`) },
    { list: [
      t('La palanca de mando es para la senda. El empuje es para la velocidad.', 'The stick is for the glide path. The thrust is for the speed.'),
      t('El [[athr|empuje automático]] lleva la velocidad por ti. Quítalo cuando quieras practicar.', 'The [[athr|autothrust]] handles the speed for you. Turn it off when you want to practise.'),
      t('Los motores tardan unos segundos en responder, sobre todo desde [[idle|ralentí]]. Mueve la [[lever|palanca de empuje]] antes de necesitarlo.', 'The engines take a few seconds to respond, above all from [[idle|idle]]. Move the [[lever|thrust lever]] before you need it.'),
      t('Llegar rápido no da seguridad: el avión [[float|flota]] y se come la pista.', 'Arriving fast does not make you safer: the aircraft [[float|floats]] and eats up runway.'),
    ] },
  ] },
  { id: 'eyes', title: t('Tus ojos van más altos que las ruedas', 'Your eyes are higher than the wheels'), blocks: [
    { p: t(`Vas sentado muy por delante y por encima de las ruedas principales. Al cruzar el [[threshold|umbral]], tus ojos están a unos ${F.eyesOverThresholdFt} ft, pero las ruedas solo a unos ${F.wheelsOverThresholdFt}.`, `You sit well ahead of the main wheels and well above them. As you cross the [[threshold|threshold]], your eyes are at about ${F.eyesOverThresholdFt} ft but the wheels are only at about ${F.wheelsOverThresholdFt}.`) },
    { p: t(`Cuando tocas, tus ojos todavía están a casi 6 metros del suelo. Si esperas a «ver» que llegas, empiezas a tirar tarde. Es la causa más común de las primeras tomas duras.`, `At touchdown your eyes are still almost 6 metres above the ground. If you wait until it “looks” close, you start pulling late. It is the most common reason for hard first landings.`) },
    { p: t('Por eso conviene fiarse de la voz: los números que canta son la [[ra|altura de las ruedas]], no la de tus ojos.', 'That is why you should trust the voice: the numbers it calls are the [[ra|height of the wheels]], not of your eyes.') },
  ] },
  { id: 'flare', title: t('La recogida, en cuatro pasos', 'The flare in four steps'), lesson: 'flare', blocks: [
    { steps: true, list: [
      t('A 100 ft, levanta la vista hacia el final de la pista. Así notas mejor cuánto bajas.', 'At 100 ft, look up towards the far end of the runway. It helps you feel how fast you are sinking.'),
      t('Entre 40 y 30 ft, tira con suavidad. El morro solo tiene que subir unos pocos grados.', 'Between 40 and 30 ft, pull gently. The nose only needs to rise a few degrees.'),
      t(`A 20 ft, ralentí. La voz te lo recuerda con [[retard|RETARD]].`, `At 20 ft, idle. The voice reminds you with [[retard|RETARD]].`),
      t('Sigue tirando un poco hasta tocar. Desde 30 ft [[flareLaw|el avión baja el morro]] por su cuenta y, si dejas de tirar, se hunde.', 'Keep pulling a little until you touch. From 30 ft [[flareLaw|the aircraft lowers its nose]] by itself, and if you stop pulling it sinks.'),
    ] },
    { fig: 'flare', caption: t('Los últimos metros sin viento en la pista de práctica. La altura está muy ampliada respecto a la distancia.', 'The last few metres with no wind on the practice runway. Height is greatly enlarged compared with distance.') },
    { p: t(`Busca tocar a menos de ${BANDS.sink.A} ft/min para una A; hasta ${BANDS.sink.B} es una toma firme y normal. No intentes que sea perfecta a costa de [[float|flotar]]: es mejor tocar en la [[tdz|zona de toma]].`, `Aim to touch down at less than ${BANDS.sink.A} ft/min for an A; up to ${BANDS.sink.B} is a firm, normal landing. Do not chase a perfect one by [[float|floating]]: touching in the [[tdz|touchdown zone]] matters more.`) },
    { list: [
      t('Si el avión [[balloon|vuelve a subir]], afloja un poco. No empujes.', 'If the aircraft [[balloon|climbs again]], relax the pull a little. Do not push.'),
      t(`No pases de unos ${BANDS.pitch.A[1]} grados de [[pitch|cabeceo]]: la [[tailStrike|cola]] queda cerca del suelo.`, `Stay below about ${BANDS.pitch.A[1]} degrees of [[pitch|pitch]]: the [[tailStrike|tail]] is close to the ground.`),
    ] },
  ] },
  { id: 'idle', title: t('Cuándo quitar el empuje', 'When to take the thrust off'), lesson: 'idle', blocks: [
    { p: t('RETARD es un recordatorio, no una orden. A 20 ft es buen momento si vas a la velocidad correcta.', 'RETARD is a reminder, not an order. At 20 ft is a good moment if your speed is right.') },
    { list: [
      t('Demasiado pronto: pierdes velocidad y el avión se hunde.', 'Too early: you lose speed and the aircraft sinks.'),
      t('Demasiado tarde: el avión flota y toca lejos.', 'Too late: the aircraft floats and touches down long.'),
      t('Nunca: sin ralentí no salen los [[spoilers|spoilers]] y el avión no se asienta sobre las ruedas.', 'Never: without idle the [[spoilers|spoilers]] stay in and the aircraft does not settle on its wheels.'),
    ] },
  ] },
  { id: 'crab', title: t('Viento de lado: alinear el morro', 'Crosswind: lining up the nose'), lesson: 'crosswind', blocks: [
    { p: t('Con [[crosswind|viento cruzado]] se baja [[crab|en cangrejo]]: el morro apunta hacia el viento y el avión avanza recto hacia la pista. Verás la pista a un lado, y es lo correcto.', 'In a [[crosswind|crosswind]] you come down in a [[crab|crab]]: the nose points into the wind and the aircraft moves straight towards the runway. You see the runway off to one side, and that is correct.') },
    { fig: 'crab', caption: t('Visto desde arriba, con viento de la derecha. El ángulo está exagerado.', 'Seen from above, with wind from the right. The angle is exaggerated.') },
    { steps: true, list: [
      t('Mantén el cangrejo hasta la recogida.', 'Hold the crab until the flare.'),
      t('Desde 30 ft, [[decrab|alinea el morro]] con el [[pedals|pedal]] contrario al viento: si viene de la derecha, el izquierdo.', 'From 30 ft, [[decrab|line up the nose]] with the [[pedals|pedal]] opposite to the wind: if it comes from the right, the left one.'),
      t('A la vez, baja un par de grados el ala del lado del viento, para que no te [[drift|empuje]].', 'At the same time, lower the wing on the windward side a couple of degrees so that the wind does not make you [[drift|drift]].'),
    ] },
    { p: t('Con la ayuda del timón activada, el simulador mueve los pedales por ti. En el vuelo libre puedes quitarla.', 'With the rudder assist on, the simulator works the pedals for you. In free flight you can turn it off.') },
  ] },
  { id: 'ground', title: t('Después de tocar', 'After touchdown'), lesson: 'rollout', blocks: [
    { p: t('El aterrizaje no termina al tocar. Sigue volando el avión hasta que se pare.', 'The landing is not over at touchdown. Keep flying the aircraft until it stops.') },
    { steps: true, list: [
      t('No sueltes la palanca de golpe: baja el morro poco a poco.', 'Do not let go of the stick suddenly: lower the nose little by little.'),
      t('Los spoilers salen solos si estaban armados y tienes ralentí.', 'The spoilers come out by themselves if they were armed and you have idle set.'),
      t('Pon la reversa y mantenla hasta unos 70 kt. Cuanto más rápido vas, más ayuda.', 'Select reverse and hold it until about 70 kt. The faster you go, the more it helps.'),
      t('El [[autobrake|freno automático]] empieza unos segundos después y sigue hasta parar.', 'The [[autobrake|autobrake]] starts a couple of seconds later and works until you stop.'),
      t('Mantén la [[centreline|línea central]] con los pedales, con movimientos pequeños.', 'Stay on the [[centreline|centre line]] with small movements of the pedals.'),
    ] },
    { p: t('Si [[bounce|botas]] poco, mantén el morro donde está y deja que vuelva a tocar. Si el bote es alto, vete al aire. Una vez puesta la reversa, ya no se vuelve a subir: hay que parar.', 'If you [[bounce|bounce]] a little, hold the nose where it is and let the aircraft touch again. If the bounce is high, go around. Once reverse is selected there is no climbing away: you must stop.') },
  ] },
  { id: 'goAround', title: t('Cuándo irse al aire', 'When to go around'), lesson: 'goAround', blocks: [
    { p: t('A 500 ft la aproximación tiene que estar [[stable|estabilizada]]. Este simulador comprueba lo siguiente:', 'At 500 ft the approach must be [[stable|stabilised]]. This simulator checks the following:') },
    { list: [
      t(`Velocidad: como mucho ${-G.ias[0]} kt por debajo o ${G.ias[1]} por encima de VAPP.`, `Speed: no more than ${-G.ias[0]} kt below or ${G.ias[1]} above VAPP.`),
      t(`Descenso: menos de ${G.sink.toLocaleString('es', { useGrouping: 'always' })} ft/min.`, `Descent: less than ${G.sink.toLocaleString('en')} ft/min.`),
      t('Senda y centro: los rombos del [[ils|ILS]] a menos de un punto.', 'Glide path and centre line: the [[ils|ILS]] diamonds within one dot.'),
      t(`Alas: menos de ${G.bank} grados de [[bank|alabeo]].`, `Wings: less than ${G.bank} degrees of [[bank|bank]].`),
      t('[[gear|Tren]] abajo y [[flaps|flaps]] en 3 o FULL.', '[[gear|Gear]] down and [[flaps|flaps]] at 3 or FULL.'),
    ] },
    { p: t('Si algo falla, no lo arregles a última hora. También debes irte si flotas y no vas a tocar en la zona de toma, o si a 30 ft bajas deprisa o muy inclinado.', 'If something is wrong, do not try to fix it at the last moment. You should also go around if you float past the touchdown zone, or if you are sinking fast or steeply banked at 30 ft.') },
    { steps: true, list: [
      t('Empuje máximo ([[toga|TOGA]]).', 'Full thrust ([[toga|TOGA]]).'),
      t('Levanta el morro hasta que el avión suba.', 'Raise the nose until the aircraft climbs.'),
      t('Quita un solo punto de flaps.', 'Take off just one step of flap.'),
      t('Cuando ya estés subiendo, tren arriba.', 'Once you are climbing, gear up.'),
    ] },
    { p: t(`El avión todavía baja un poco antes de responder, así que decide pronto.`, `The aircraft still sinks a little before it responds, so decide early.`) },
  ] },
];

/** Text cut into plain pieces and terms, for the page. @param {string} text @returns {{ text: string, term?: string }[]} */
export function pieces(text) {
  return text.split(/(\[\[\w+\|[^\]]+\]\])/).filter(Boolean).map((x) => { const m = /^\[\[(\w+)\|([^\]]+)\]\]$/.exec(x); return m ? { term: m[1], text: m[2] } : { text: x }; });
}
/** Ids of the terms of a text. @param {string} text */
export const refsOf = (text) => pieces(text).flatMap((x) => (x.term ? [x.term] : []));

export const TEXT = {
  es: { title: 'Guía y glosario', close: 'Cerrar', tabs: 'Contenido', guide: 'Guía', glossary: 'Glosario', practise: 'Practicar:', hint: 'Toca una palabra subrayada para ver qué significa.', search: 'Buscar un término', count: (/** @type {number} */ n, /** @type {number} */ of) => (n === of ? `${of} términos` : `${n} de ${of} términos`), empty: 'Ningún término coincide con la búsqueda.',
    note: 'Esta guía explica el simulador y no sustituye a los manuales ni a un instructor.',
    papi: ['Muy alto', 'Algo alto', 'En la senda', 'Algo bajo', 'Muy bajo'], picture: ['Alto', 'En la senda', 'Bajo'], aim: 'punto de mira',
    flare: { eyes: 'tus ojos', wheels: 'las ruedas', pull: 'tira', idle: 'ralentí', touch: 'toma', aim: 'punto de mira', threshold: 'umbral' }, crab: ['Bajando', 'Al tocar'], crabKey: ['hacia dónde avanza', 'hacia dónde apunta el morro', 'viento', 'el pedal izquierdo alinea el morro'] },
  en: { title: 'Guide and glossary', close: 'Close', tabs: 'Contents', guide: 'Guide', glossary: 'Glossary', practise: 'Practise:', hint: 'Tap an underlined word to see what it means.', search: 'Search for a term', count: (/** @type {number} */ n, /** @type {number} */ of) => (n === of ? `${of} terms` : `${n} of ${of} terms`), empty: 'No term matches your search.',
    note: 'This guide explains the simulator and does not replace the manuals or an instructor.',
    papi: ['Very high', 'A bit high', 'On the path', 'A bit low', 'Very low'], picture: ['High', 'On the path', 'Low'], aim: 'aiming point',
    flare: { eyes: 'your eyes', wheels: 'the wheels', pull: 'pull', idle: 'idle', touch: 'touchdown', aim: 'aiming point', threshold: 'threshold' }, crab: ['Coming down', 'At touchdown'], crabKey: ['where it is going', 'where the nose points', 'wind', 'the left pedal lines up the nose'] },
};
/** Search without accents or capitals. @param {string} s */
export const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
