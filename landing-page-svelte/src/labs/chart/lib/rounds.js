// The short games that close each lesson (pure). The same seed gives the same round.
import { AIRPORTS, PLACE, PLACES, printMef } from '../content/places.js';
import { classAt, zonesOver } from './airspace.js';
import { formatLatLon, milesBetween, NM, toLatLon } from './geo.js';
/** @typedef {import('./geo.js').Metres} Metres */
/** @typedef {{ es: string, en: string }} Text */
/** A question: options to choose from (`right` is the index), or a place to tap (`near`, within `reach` metres). `look`: what is marked, `box`: corners of what must be seen.
 * @typedef {{ ask: Text, options?: Text[], right?: number, near?: Metres, reach?: number, look?: Metres, box?: [Metres, Metres], plane?: { at: Metres, alt: number }, why: Text }} Question */
/** @typedef {'coords'|'heights'|'labels'|'classes'} Kind */

/** n: questions; pass: right answers needed; seconds: of the clock, for the whole round. */
export const RULES = /** @type {Record<Kind, { n: number, pass: number, seconds: number }>} */ ({ coords: { n: 4, pass: 3, seconds: 0 }, heights: { n: 5, pass: 4, seconds: 0 }, labels: { n: 6, pass: 5, seconds: 120 }, classes: { n: 5, pass: 4, seconds: 0 } });

function rng(/** @type {number} */ seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** @template T @param {() => number} r @param {T[]} list */
function shuffle(r, list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const same = (/** @type {string} */ s) => ({ es: s, en: s });
/** 1395 and 10 000 in Spanish, 1,395 and 10,000 in English. */
export const feet = (/** @type {number} */ n) => ({ es: `${n < 10000 ? n : String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f')} ft`, en: `${n.toLocaleString('en-US')} ft` });
const line = (/** @type {(l: 'es'|'en') => string} */ f) => ({ es: f('es'), en: f('en') });

/** One right option and up to three different wrong ones, mixed. @param {() => number} r @param {Text} right @param {Text[]} wrong */
function choices(r, right, wrong) {
  const seen = new Set([right.es]), rest = shuffle(r, wrong).filter((w) => !seen.has(w.es) && seen.add(w.es)).slice(0, 3), options = shuffle(r, [right, ...rest]);
  return { options, right: options.indexOf(right) };
}

const COORDS = [...AIRPORTS, PLACE.vicente, PLACE.jennings, PLACE.elcajon, PLACE.lyons, PLACE.sweetwater, PLACE.iron];
export const REACH_NM = 1.5;
const coords = (/** @type {() => number} */ r) => shuffle(r, COORDS).map((p) => {
  const where = formatLatLon(toLatLon(p.at));
  return { near: p.at, reach: REACH_NM * NM, ask: { es: `¿Qué hay en ${where}? Tócalo en la carta.`, en: `What is at ${where}? Tap it on the chart.` }, why: same(`${where}: ${p.name}.`) };
});

/** @param {() => number} r @returns {Question[]} */
function heights(r) {
  const peaks = PLACES.filter((p) => p.kind === 'peak'), towers = PLACES.filter((p) => p.kind === 'obstacle'), mefs = PLACES.filter((p) => p.kind === 'mef'), q = /** @type {Question[]} */ ([]);
  for (const p of peaks) q.push({ look: p.at, ask: { es: `¿Qué elevación tiene ${p.name}?`, en: `What is the elevation of ${p.name}?` }, ...choices(r, feet(p.ft ?? 0), peaks.filter((x) => x !== p).map((x) => feet(x.ft ?? 0))), why: line((l) => (l === 'es' ? `Junto al punto pone ${p.ft}: pies sobre el nivel del mar.` : `Next to the dot it says ${p.ft}: feet above sea level.`)) });
  for (const p of towers) {
    const top = p.ft ?? 0, agl = p.agl ?? 0, wrong = [feet(top + agl), feet(top - agl)], why = line((l) => (l === 'es' ? `Arriba, ${top}: la punta sobre el nivel del mar. Entre paréntesis, ${agl}: lo que mide desde el suelo.` : `On top, ${top}: the tip above sea level. In brackets, ${agl}: its height from the ground.`));
    q.push({ look: p.at, ask: { es: `Este obstáculo dice ${top} (${agl}). ¿Cuánto mide desde el suelo?`, en: `This obstacle reads ${top} (${agl}). How tall is it from the ground?` }, ...choices(r, feet(agl), [feet(top), ...wrong]), why });
    q.push({ look: p.at, ask: { es: `Este obstáculo dice ${top} (${agl}). ¿A qué altitud llega su punta?`, en: `This obstacle reads ${top} (${agl}). What altitude does its tip reach?` }, ...choices(r, feet(top), [feet(agl), ...wrong]), why });
  }
  for (const p of mefs) { const ft = p.ft ?? 0; q.push({ look: p.at, ask: { es: `¿Qué quiere decir el número grande ${printMef(ft)}?`, en: `What does the large number ${printMef(ft)} mean?` }, ...choices(r, feet(ft), [feet(ft * 10), feet(ft / 100), feet(ft + 1000)]), why: line((l) => (l === 'es' ? `El número grande son miles de pies y el pequeño, cientos: ${feet(ft).es}.` : `The large figure is thousands of feet and the small one hundreds: ${feet(ft).en}.`)) }); }
  // Not two questions about the same thing in a row of five.
  const used = new Set(); return shuffle(r, q).filter((x) => { const k = String(x.look); return !used.has(k) && used.add(k); });
}

/** @param {() => number} r @returns {Question[]} */
function labels(r) {
  const civil = AIRPORTS.filter((a) => !a.military), q = /** @type {Question[][]} */ ([]);
  for (const a of civil) {
    const others = AIRPORTS.filter((x) => x !== a), own = [], add = (/** @type {Text} */ ask, /** @type {Text} */ right, /** @type {Text[]} */ wrong, /** @type {Text} */ why) => own.push({ look: a.at, box: a.box, ask, ...choices(r, right, wrong), why });
    add({ es: `${a.name}: ¿en qué frecuencia responde la torre?`, en: `${a.name}: on which frequency does the tower answer?` }, same(a.tower), [same(a.atis), ...others.slice(0, 3).map((x) => same(x.tower))], { es: `Tras las letras CT va la torre: ${a.tower}.`, en: `The tower follows the letters CT: ${a.tower}.` });
    add({ es: `${a.name}: ¿dónde escuchas la información grabada del aeropuerto?`, en: `${a.name}: where do you listen to the recorded airport information?` }, same(a.atis), [same(a.tower), ...others.slice(0, 3).map((x) => same(x.atis))], { es: `Es el ATIS: ${a.atis}.`, en: `It is the ATIS: ${a.atis}.` });
    add({ es: `${a.name}: ¿qué elevación tiene?`, en: `${a.name}: what is its elevation?` }, feet(a.elev), [feet(a.runway * 100), feet(a.runway), ...others.map((x) => feet(x.elev))], { es: `Es el primer número de la última línea, inclinado: ${a.elev}.`, en: `It is the first number of the last line, in italics: ${a.elev}.` });
    add({ es: `${a.name}: ¿cuánto mide su pista más larga?`, en: `${a.name}: how long is its longest runway?` }, feet(a.runway * 100), [feet(a.runway * 10), feet(a.elev), ...others.map((x) => feet(x.runway * 100))], { es: `Tras la L pone ${a.runway}: son cientos de pies.`, en: `After the L it says ${a.runway}: hundreds of feet.` });
    q.push(shuffle(r, own));
  }
  // Every airport before any of them comes again.
  const turn = shuffle(r, q); return [0, 1].flatMap((n) => turn.map((own) => own[n]));
}

/** Class B, from 4800 ft to 10 000 ft. @param {import('./airspace.js').Zone} z @param {'es'|'en'} l */
export const describe = (z, l) => (l === 'es' ? `clase ${z.cls} ${z.floor ? `de ${feet(z.floor).es}` : 'del suelo'} a ${feet(z.top).es}` : `class ${z.cls} from ${z.floor ? feet(z.floor).en : 'the ground'} to ${feet(z.top).en}`);
export const CLASS_OPTIONS = [{ es: 'Clase B', en: 'Class B' }, { es: 'Clase D', en: 'Class D' }, { es: 'Fuera de las dos', en: 'Outside both' }];
const CLASSES = /** @type {const} */ (['B', 'D', 'none']);
/** Places of the aeroplane: on land or near the coast, north of the border, and never close to an edge where the eye could doubt. @param {() => number} r @returns {Question[]} */
function classes(r) {
  const out = /** @type {Question[]} */ ([]), want = shuffle(r, ['B', 'D', 'none', 'B', 'D', 'none']).slice(0, 5);
  for (const cls of want) for (let tries = 0; tries < 4000; tries++) {
    const at = /** @type {Metres} */ ([Math.round(-8000 + r() * 43000), Math.round(-13000 + r() * 49000)]), alt = 1500 + 100 * Math.floor(r() * 60);
    if (classAt(at, alt) !== cls || out.some((q) => milesBetween(/** @type {any} */ (q.plane).at, at) < 3)) continue;
    let clear = true; for (let k = 0; k < 8 && clear; k++) for (const h of [-300, 0, 300]) if (classAt([at[0] + 1300 * Math.sin(k * 0.7854), at[1] + 1300 * Math.cos(k * 0.7854)], alt + h) !== cls) clear = false;
    if (!clear) continue;
    const here = zonesOver(at), say = (/** @type {'es'|'en'} */ l) => here.map((z) => describe(z, l)).join('; ');
    out.push({ plane: { at, alt }, ask: { es: `El avión vuela a ${feet(alt).es}. ¿Dónde está?`, en: `The aeroplane is flying at ${feet(alt).en}. Where is it?` }, options: CLASS_OPTIONS, right: CLASSES.indexOf(cls),
      why: here.length ? { es: `Aquí hay ${say('es')}.`, en: `Here there is ${say('en')}.` } : { es: 'Aquí no hay clase B ni D a ninguna altitud.', en: 'There is no class B or D here at any altitude.' } });
    break;
  }
  return out;
}
const MAKERS = { coords, heights, labels, classes };
/** @param {Kind} kind @param {number} seed @returns {Question[]} */
export const makeRound = (kind, seed) => MAKERS[kind](rng(seed)).slice(0, RULES[kind].n);
/** @param {Question} q @param {number|Metres} answer index of the option, or the place tapped */
export const isRight = (q, answer) => (Array.isArray(answer) ? !!q.near && milesBetween(q.near, answer) * NM <= (q.reach ?? 0) : answer === q.right);
