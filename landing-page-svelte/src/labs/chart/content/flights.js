// The four graded flights. A flight: a plan with questions (the first option is the right one, the page shuffles), then the
// flying of lib/flight.js, stopped by its events. Every figure comes from lib/plotter.js, never typed by hand.
//   legs: places to fly over; tas: airspeed; forecast: the wind of the plan, real: the one that blows; clear: cleared into class B;
//   start, alt: altitude at the start and the one to hold; hidden: the aeroplane is not drawn; eta: minutes of the estimate; max: minutes of fuel.
import { milesBetween } from '../lib/geo.js';
import { bearing, deg3, magnetic, navlog, VAR } from '../lib/plotter.js';
import { offRoute, speedOf } from '../lib/flight.js';
import { AIRPORT, AIRPORTS, PLACE, PLACES } from './places.js';
/** @typedef {import('../lib/geo.js').Metres} Metres */
/** @typedef {import('../lib/flight.js').State} State */
/** @typedef {{ es: string, en: string }} Text */
/** @typedef {import('./lessons.js').Row} Row */
/** @typedef {{ dir: number, kt: number }} Wind */
/** log: lines of the navigation log that the answer fills in. @typedef {{ ask: Text, pick: Text[], why: Text, log?: Row[] }} Question */
/** when: it stops the flight. fix: tap where you are; divert: tap where you go (`to`); pick: a question worked out from the flight, whose first option is `min` minutes more.
 * @typedef {{ kind: 'fix'|'divert'|'pick', when: (s: State) => boolean, names?: { at: Metres, text: Text }[], say?: Text, to?: import('./places.js').Airport, why?: Text, make?: (s: State) => Question & { min: number } }} Event */
/** @typedef {{ id: string, name: Text, about: Text, brief: Text, tip: Text, legs: Metres[], names: { at: Metres, text: Text }[], tas: number, forecast: Wind, real: Wind, clear: boolean, start: number, alt: number, hidden?: true, starts?: Metres[], hdg?: number, eta: number, max: number, log: Row[], plan: Question[], events: Event[], after: Text }} Flight */

const { RNM, SEE, SDM, MYF, SAN } = AIRPORT, JEN = PLACE.jennings.at, TAS = 100, GPH = 8.5;
const same = (/** @type {string} */ s) => ({ es: s, en: s }), row = (/** @type {string} */ key, /** @type {string|Text} */ value) => ({ key, value });
const num = (/** @type {number} */ v, /** @type {string} */ u, d = 0) => ({ es: `${v.toFixed(d).replace('.', ',')} ${u}`, en: `${v.toFixed(d)} ${u}` });
const ft = (/** @type {number} */ n) => ({ es: `${n} pies`, en: `${n.toLocaleString('en-US')} feet` });
const wind = (/** @type {Wind} */ w) => row('wind', `${deg3(w.dir)}/${w.kt} kt`);
const leg = (/** @type {Metres} */ from, /** @type {Metres} */ to, /** @type {Wind} */ w) => navlog({ from, to, tas: TAS, wdir: w.dir, wspd: w.kt, gph: GPH });
const place = (/** @type {{ at: Metres, name?: string }} */ p, text = p.name ?? '') => ({ at: p.at, text: same(text) });

/** The magnetic heading of a leg, among the usual slips: wind to the wrong side, variation forgotten or added. @param {ReturnType<typeof navlog>} p @param {Text} ask @param {string} key @returns {Question} */
function heading(p, ask, key = 'mh') {
  const tc = Math.round(p.tc), wca = Math.round(p.wca), mh = tc + wca - VAR, right = wca > 0, n = Math.abs(wca);
  return { ask, pick: [same(deg3(mh)), same(deg3(tc - wca - VAR)), same(deg3(tc + wca + VAR)), same(deg3(tc - VAR))], log: [row(key, deg3(mh))],
    why: { es: `${tc} ${right ? 'más' : 'menos'} ${n}, porque el viento viene de la ${right ? 'derecha' : 'izquierda'}, y menos ${VAR} de variación: ${deg3(mh)}.`, en: `${tc} ${right ? 'plus' : 'minus'} ${n}, because the wind comes from the ${right ? 'right' : 'left'}, and minus ${VAR} for variation: ${deg3(mh)}.` } };
}
/** @param {ReturnType<typeof navlog>} p */
const wca = (p) => row('wca', { es: `${Math.abs(Math.round(p.wca))}° ${p.wca > 0 ? 'der.' : 'izq.'}`, en: `${Math.abs(Math.round(p.wca))}° ${p.wca > 0 ? 'right' : 'left'}` });
const mins = (/** @type {number} */ n) => ({ es: `${n} minutos`, en: `${n} minutes` });

// ---- 1: Ramona to Gillespie, with the wind of the forecast ----
const EAST = { dir: 120, kt: 15 }, one = leg(RNM.at, SEE.at, EAST), ONE_MIN = Math.round(one.min);
// ---- 2: around the class B, with more wind than expected ----
const SOFT = { dir: 260, kt: 10 }, HARD = { dir: 280, kt: 25 }, twoA = leg(SEE.at, JEN, SOFT), twoB = leg(JEN, RNM.at, SOFT), TWO_MIN = Math.round(twoA.min + twoB.min);
/** NM after Lake Jennings at which San Vicente is abeam. */
export const VICENTE_NM = 4;
// ---- 4: a long leg north that ends somewhere else ----
const NORTHWEST = { dir: 300, kt: 15 }, four = leg(SDM.at, RNM.at, NORTHWEST), FOUR_MIN = Math.round(four.min), FUEL = ((FOUR_MIN + 30) / 60) * GPH;
export const CLOSED_NM = 22;
const flown = (/** @type {State} */ s) => milesBetween(s.legs[s.leg], s.at);

/** @type {Flight[]} */
export const FLIGHTS = [
  {
    id: 'first', name: { es: 'Primera travesía', en: 'First cross-country' }, about: { es: 'De Ramona a Gillespie. Prepara el plan y síguelo.', en: 'From Ramona to Gillespie. Prepare the plan and follow it.' },
    brief: { es: 'Vas de Ramona a Gillespie. El control te ha autorizado a cruzar la clase B y las torres ya saben de ti. Hoy el viento sopla del desierto.', en: 'You are going from Ramona to Gillespie. Control has cleared you through class B and the towers know about you. Today the wind blows from the desert.' },
    tip: { es: 'Pon el rumbo y la altitud del plan antes de empezar. Luego compara el avión con la línea magenta.', en: 'Set the heading and the altitude of the plan before you start. Then compare the aeroplane with the magenta line.' },
    legs: [RNM.at, SEE.at], names: [place(RNM), place(SEE, 'Gillespie')], tas: TAS, forecast: EAST, real: EAST, clear: true, start: 2400, alt: 4500, eta: ONE_MIN, max: 30,
    log: [row('tc', deg3(one.tc)), row('nm', num(one.nm, 'NM')), wind(EAST), row('tas', '100 kt'), wca(one), row('var', `${VAR}° E`), row('gs', num(one.gs, 'kt'))],
    plan: [
      heading(one, { es: '¿Qué rumbo magnético vas a volar?', en: 'Which magnetic heading will you fly?' }),
      { ask: { es: `Tu derrota magnética es ${deg3(magnetic(one.tc))} y en parte de la ruta irás a más de 3000 pies sobre el suelo. ¿Qué altitud eliges?`, en: `Your magnetic course is ${deg3(magnetic(one.tc))} and on part of the route you will be more than 3,000 feet above the ground. Which altitude do you choose?` }, pick: [ft(4500), ft(5500), ft(5000)], why: { es: 'De 180 a 359, millares pares más 500: 4500.', en: 'From 180 to 359, even thousands plus 500: 4,500.' }, log: [row('alt', '4500 ft')] },
      { ask: { es: `Son ${one.nm.toFixed(0)} NM a ${one.gs.toFixed(0)} nudos. ¿Cuánto tardarás?`, en: `It is ${one.nm.toFixed(0)} NM at ${one.gs.toFixed(0)} knots. How long will it take?` }, pick: [mins(ONE_MIN), mins(ONE_MIN - 5), mins(ONE_MIN + 6)], why: { es: 'Distancia entre velocidad, por 60.', en: 'Distance divided by speed, times 60.' }, log: [row('min', `${ONE_MIN} min`)] },
    ],
    events: [], after: { es: 'El viento sopló como decía el pronóstico: con el rumbo bien calculado, el avión avanza solo por la línea.', en: 'The wind blew as forecast: with the heading well worked out, the aeroplane follows the line by itself.' },
  },
  {
    id: 'gust', name: { es: 'El viento no leyó el pronóstico', en: 'The wind did not read the forecast' }, about: { es: 'De Gillespie a Ramona sin entrar en la clase B. Corrige sobre la marcha.', en: 'From Gillespie to Ramona without entering class B. Correct as you go.' },
    brief: { es: 'Vas de Gillespie a Ramona. Las torres ya saben de ti, pero no tienes autorización para la clase B.', en: 'You are going from Gillespie to Ramona. The towers know about you, but you are not cleared into class B.' },
    tip: { es: 'El pronóstico puede fallar. Si el avión se aparta de la línea, gira unos grados hacia el viento.', en: 'The forecast may be wrong. If the aeroplane leaves the line, turn a few degrees into the wind.' },
    legs: [SEE.at, JEN, RNM.at], names: [place(SEE, 'Gillespie'), place(PLACE.jennings), place(RNM)], tas: TAS, forecast: SOFT, real: HARD, clear: false, start: 1400, alt: 3000, hdg: bearing(SEE.at, JEN), eta: TWO_MIN, max: 35,
    log: [wind(SOFT), row('tas', '100 kt'), row('var', `${VAR}° E`)],
    plan: [
      { ask: { es: 'La clase B baja hasta 1800 pies justo al norte de Gillespie. ¿Por dónde vas?', en: 'Class B comes down to 1,800 feet just north of Gillespie. Which way do you go?' }, pick: [{ es: 'Por el lago Jennings, al este', en: 'Over Lake Jennings, to the east' }, { es: 'En línea recta a 3000 pies', en: 'Straight at 3,000 feet' }, { es: 'En línea recta a 4500 pies', en: 'Straight at 4,500 feet' }], why: { es: 'Rodear cuesta unas tres millas y no necesita autorización. Además, el lago se ve desde lejos.', en: 'Going around costs about three miles and needs no clearance. And the lake can be seen from far away.' }, log: [row('route', 'SEE–Jennings–RNM')] },
      { ask: { es: 'En esta ruta la clase B empieza en 3800 pies y el terreno llega a unos 2100. ¿A qué altitud vas?', en: 'Along this route class B starts at 3,800 feet and the ground reaches about 2,100. Which altitude do you fly?' }, pick: [ft(3000), ft(4500), ft(2000)], why: { es: 'A 3000 pies quedas por encima del terreno y por debajo de la clase B. A menos de 3000 pies sobre el suelo no se aplica la regla de pares e impares.', en: 'At 3,000 feet you are above the ground and below class B. Less than 3,000 feet above the ground, the odd and even rule does not apply.' }, log: [row('alt', '3000 ft')] },
      { ...heading(twoB, { es: `El primer tramo se vuela con ${deg3(twoA.mh)}. En el segundo la derrota verdadera es ${deg3(twoB.tc)} y la corrección, ${Math.abs(Math.round(twoB.wca))} grados. ¿Qué rumbo magnético?`, en: `The first leg is flown on ${deg3(twoA.mh)}. On the second the true course is ${deg3(twoB.tc)} and the correction ${Math.abs(Math.round(twoB.wca))} degrees. Which magnetic heading?` }, 'mh2'), log: [row('mh', deg3(twoA.mh)), row('mh2', deg3(Math.round(twoB.tc) + Math.round(twoB.wca) - VAR)), row('min', `${TWO_MIN} min`)] },
    ],
    events: [{ kind: 'pick', when: (s) => s.leg === 1 && flown(s) >= VICENTE_NM, make: (s) => {
      const off = offRoute(s.at, s.legs[1], s.legs[2]), near = off < 1.5, gs = speedOf(s), left = milesBetween(s.at, RNM.at), min = Math.max(1, Math.round((left / gs) * 60));
      return { min, ask: { es: `${near ? 'Pasas junto al embalse San Vicente.' : `Mira la carta: estás a ${off.toFixed(0)} NM de la línea.`} Desde el lago Jennings has hecho ${flown(s).toFixed(0)} NM en ${num(s.t - s.legT, 'minutos', 1).es}: ${gs.toFixed(0)} nudos. Faltan ${left.toFixed(0)} NM. ¿Cuánto te queda?`, en: `${near ? 'You pass San Vicente reservoir.' : `Look at the chart: you are ${off.toFixed(0)} NM from the line.`} Since Lake Jennings you have covered ${flown(s).toFixed(0)} NM in ${num(s.t - s.legT, 'minutes', 1).en}: ${gs.toFixed(0)} knots. There are ${left.toFixed(0)} NM to go. How long is left?` }, pick: [mins(min), mins(min + 4), mins(Math.max(1, min - 3))], why: { es: 'Distancia entre velocidad, por 60. La hora de llegada queda corregida con lo que de verdad avanzas.', en: 'Distance divided by speed, times 60. The arrival time is now based on how fast you really move.' } };
    } }],
    after: { es: `El pronóstico decía ${deg3(SOFT.dir)} a ${SOFT.kt} nudos. El viento real era de ${deg3(HARD.dir)} a ${HARD.kt}: por eso te empujaba hacia El Cajon Mountain.`, en: `The forecast said ${deg3(SOFT.dir)} at ${SOFT.kt} knots. The real wind was ${deg3(HARD.dir)} at ${HARD.kt}: that is why it pushed you towards El Cajon Mountain.` },
  },
  {
    id: 'where', name: { es: '¿Dónde estoy?', en: 'Where am I?' }, about: { es: 'El avión no sale en la carta. Encuéntralo con lo que ves alrededor y llega a Gillespie.', en: 'The aeroplane is not on the chart. Find it from what you see around you and reach Gillespie.' },
    brief: { es: 'Te has perdido. Vuelas nivelado a 4500 pies, con permiso para la clase B y gasolina de sobra. Aquí el avión no sale en la carta, como en la vida real. El círculo enseña lo que ves alrededor.', en: 'You are lost. You are flying level at 4,500 feet, cleared through class B and with plenty of fuel. The aeroplane is not on the chart here, as in real life. The circle shows what you see around you.' },
    tip: { es: 'Busca en la carta un grupo de cosas con la misma forma. Ten en cuenta tu rumbo: arriba en el círculo es hacia donde vuelas, no el norte.', en: 'Look on the chart for a group of things with the same pattern. Mind your heading: up in the circle is where you are flying, not north.' },
    legs: [RNM.at, SEE.at], names: [place(SEE, 'Gillespie')], tas: TAS, forecast: { dir: 270, kt: 15 }, real: { dir: 270, kt: 15 }, clear: true, hidden: true, start: 4500, alt: 4500,
    starts: [[31500, 26500], [12500, 29000], [31000, 2000], [9500, -3500]], hdg: 90 + VAR, eta: 0, max: 35, log: [wind({ dir: 270, kt: 15 }), row('tas', '100 kt'), row('var', `${VAR}° E`)], plan: [],
    events: [
      { kind: 'fix', when: (s) => s.t >= 0.5, say: { es: '¿Dónde estás? Compara el círculo con la carta y toca tu posición.', en: 'Where are you? Compare the circle with the chart and tap your position.' } },
      { kind: 'fix', when: (s) => s.t >= s.legT + 3.5, say: { es: 'Han pasado unos minutos. ¿Dónde estás ahora? Tócalo.', en: 'A few minutes have gone by. Where are you now? Tap it.' } },
    ],
    after: { es: 'La línea verde es tu camino de verdad y los círculos, donde creías estar.', en: 'The green line is your real path and the circles are where you thought you were.' },
  },
  {
    id: 'plans', name: { es: 'Cambio de planes', en: 'Change of plan' }, about: { es: 'De Brown Field a Ramona, el vuelo más largo. Algo pasa por el camino.', en: 'From Brown Field to Ramona, the longest flight. Something happens on the way.' },
    brief: { es: 'Vas de Brown Field, junto a la frontera, a Ramona. Tienes autorización para la clase B y las torres ya saben de ti.', en: 'You are going from Brown Field, by the border, to Ramona. You are cleared through class B and the towers know about you.' },
    tip: { es: 'Mira qué aeropuertos vas dejando a los lados: son tu plan B.', en: 'Watch which airports you pass on either side: they are your plan B.' },
    legs: [SDM.at, RNM.at], names: [place(SDM), place(RNM)], tas: TAS, forecast: NORTHWEST, real: NORTHWEST, clear: true, start: 1600, alt: 4500, eta: FOUR_MIN, max: 50,
    log: [row('tc', deg3(four.tc)), row('nm', num(four.nm, 'NM')), wind(NORTHWEST), row('tas', '100 kt'), wca(four), row('var', `${VAR}° E`), row('gs', num(four.gs, 'kt')), row('min', `${FOUR_MIN} min`), row('gph', num(GPH, 'gal/h', 1))],
    plan: [
      heading(four, { es: '¿Qué rumbo magnético vas a volar?', en: 'Which magnetic heading will you fly?' }),
      { ask: { es: `Tu derrota magnética es ${deg3(magnetic(four.tc))}. ¿Qué altitud eliges?`, en: `Your magnetic course is ${deg3(magnetic(four.tc))}. Which altitude do you choose?` }, pick: [ft(4500), ft(3500), ft(4000)], why: { es: 'De 180 a 359, millares pares más 500.', en: 'From 180 to 359, even thousands plus 500.' }, log: [row('alt', '4500 ft')] },
      { ask: { es: 'De día, con 30 minutos de reserva, ¿cuánta gasolina necesitas como mínimo?', en: 'By day, with a reserve of 30 minutes, how much fuel do you need at the very least?' }, pick: [num(FUEL, 'gal', 1), num((FOUR_MIN / 60) * GPH, 'gal', 1), num(((FOUR_MIN + 90) / 60) * GPH, 'gal', 1)], why: { es: `${FOUR_MIN} más 30 minutos, a 8,5 galones por hora.`, en: `${FOUR_MIN} plus 30 minutes, at 8.5 gallons per hour.` }, log: [row('reserve', num(FUEL, 'gal', 1))] },
    ],
    events: [
      { kind: 'divert', to: SEE, names: [place(SDM), { at: RNM.at, text: { es: 'Ramona, cerrado', en: 'Ramona, closed' } }, place(SEE, 'Gillespie')], when: (s) => flown(s) >= CLOSED_NM, say: { es: 'Llama la torre de Ramona: un avión averiado bloquea su pista y tardarán más de una hora. Toca en la carta el aeropuerto civil más cercano al que ir.', en: 'Ramona tower calls: a disabled aeroplane blocks its runway and it will take more than an hour. Tap on the chart the nearest civil airport to go to.' }, why: { es: 'Gillespie es el más cercano que está abierto: acabas de pasarlo y queda al sur.', en: 'Gillespie is the nearest one open: you have just passed it and it lies to the south.' } },
      { kind: 'pick', when: (s) => s.fired === 1, make: (s) => {
        const p = leg(s.at, SEE.at, NORTHWEST), min = Math.round(p.min) + 1;
        return { min, ask: { es: `Gillespie está a ${p.nm.toFixed(0)} NM y hacia allí avanzas a ${p.gs.toFixed(0)} nudos. Cuenta un minuto más para dar la vuelta. ¿Cuándo dices que llegas?`, en: `Gillespie is ${p.nm.toFixed(0)} NM away and you move towards it at ${p.gs.toFixed(0)} knots. Allow one more minute to turn around. When do you say you will arrive?` }, pick: [{ es: `En ${min} minutos`, en: `In ${min} minutes` }, { es: `En ${min + 5} minutos`, en: `In ${min + 5} minutes` }, { es: 'En 1 minuto', en: 'In 1 minute' }], why: { es: `${p.nm.toFixed(0)} NM a ${p.gs.toFixed(0)} nudos son ${min - 1} minutos, más uno para dar la vuelta: ${min}. Ahora pon el rumbo: la derrota verdadera a Gillespie es ${deg3(p.tc)}. El viento y la variación los corriges tú.`, en: `${p.nm.toFixed(0)} NM at ${p.gs.toFixed(0)} knots is ${min - 1} minutes, plus one to turn around: ${min}. Now set the heading: the true course to Gillespie is ${deg3(p.tc)}. Wind and variation are up to you.` } };
      } },
    ],
    after: { es: 'Desviarse es una decisión normal y se toma pronto: elegir, poner rumbo, calcular el tiempo y avisar.', en: 'Diverting is a normal decision, and it is made early: choose, turn, work out the time and tell someone.' },
  },
];
/** What can be seen from the aeroplane in the flight where you are lost. */
export const SIGHTS = [...AIRPORTS.map((a) => ({ id: a.code, at: a.at, name: a.name, kind: /** @type {'airport'|'peak'|'lake'} */ ('airport') })), ...PLACES.filter((p) => p.kind === 'peak' || p.kind === 'lake' || p.id === 'miguel').map((p) => ({ id: p.id, at: p.at, name: p.name ?? '', kind: /** @type {'peak'|'lake'} */ (p.kind === 'lake' ? 'lake' : 'peak') })),
  // The rest of the reservoirs and summits with a name on the chart, read from it: the circle must not leave out what the chart shows.
  ...(/** @type {[string, number, number, 'lake'|'peak', string][]} */ ([['capitan', 38200, 18500, 'lake', 'El Capitan Reservoir'], ['hodges', 7200, 36500, 'lake', 'Lake Hodges'], ['poway', 16700, 30600, 'lake', 'Lake Poway'], ['ramona', 18200, 32800, 'lake', 'Lake Ramona'], ['miramar', 8500, 20200, 'lake', 'Miramar Reservoir'], ['murray', 13600, 5700, 'lake', 'Lake Murray'], ['loveland', 39200, 5700, 'lake', 'Loveland Reservoir'], ['otay', 25000, -12600, 'lake', 'Lower Otay Lake'], ['otay2', 23900, -8600, 'lake', 'Upper Otay Reservoir'],
    ['black', 6950, 27400, 'peak', 'Black Mountain'], ['helix', 19350, 3600, 'peak', 'Mt Helix'], ['fortuna', 12500, 11500, 'peak', 'Fortuna Mountain']])).map(([id, e, n, kind, name]) => ({ id, at: /** @type {Metres} */ ([e, n]), name, kind }))];
export const SIGHT_NM = 8;
/** Airports to which a flight can divert. */
export const CIVIL = [RNM, SEE, SDM, MYF, SAN];
