// The short games that close each lesson (pure). The same seed gives the same round.
import { AIRPORTS, PLACE, PLACES, printMef } from '../content/places.js';
import { classAt, zonesOver } from './airspace.js';
import { ahead, bearing, beside, deg3, magnetic, navlog, norm, turnTo, VAR } from './plotter.js';
import { formatLatLon, milesBetween, NM, toLatLon, toMetres } from './geo.js';
/** @typedef {import('./geo.js').Metres} Metres */
/** @typedef {{ es: string, en: string }} Text */
/** A question: options to choose from (`right` is the index), or a place to tap (`near`, within `reach` metres). `look`: what is marked, `box`: corners of what must be seen.
 * @typedef {{ ask: Text, options?: Text[], right?: number, near?: Metres, reach?: number, look?: Metres, box?: Metres[], plane?: { at: Metres, alt: number }, show?: import('../content/lessons.js').Show, log?: import('../content/lessons.js').Row[], then?: import('../content/lessons.js').Show, seen?: Metres[], why: Text }} Question */
/** @typedef {'coords'|'heights'|'labels'|'classes'|'courses'|'navlog'|'pilotage'|'lost'} Kind */

/** n: questions; pass: right answers needed; seconds: of the clock, for the whole round. */
export const RULES = /** @type {Record<Kind, { n: number, pass: number, seconds: number }>} */ ({ coords: { n: 4, pass: 3, seconds: 0 }, heights: { n: 5, pass: 4, seconds: 0 }, labels: { n: 6, pass: 5, seconds: 120 }, classes: { n: 5, pass: 4, seconds: 0 }, courses: { n: 5, pass: 4, seconds: 0 }, navlog: { n: 5, pass: 4, seconds: 0 }, pilotage: { n: 4, pass: 3, seconds: 0 }, lost: { n: 4, pass: 3, seconds: 0 } });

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

// ---- Lessons 5 to 8 ----
/** 10:07 for minute 7 of a flight that left at ten. */
export const hhmm = (/** @type {number} */ min) => `${10 + Math.floor(Math.round(min) / 60)}:${String(Math.round(min) % 60).padStart(2, '0')}`;
const unit = (/** @type {number} */ v, /** @type {string} */ u, d = 0) => ({ es: `${v.toFixed(d).replace('.', ',')} ${u}`, en: `${v.toFixed(d)} ${u}` });
/** @typedef {{ a: import('../content/places.js').Airport, b: import('../content/places.js').Airport, ends: [Metres, Metres], tc: number, nm: number }} Leg */
/** Straight lines between airports with a runway for light aircraft, long enough to be measured. @param {() => number} r @returns {Leg[]} */
const legs = (r) => { const list = AIRPORTS.filter((a) => !a.military); return shuffle(r, list.flatMap((a) => list.filter((b) => b !== a && milesBetween(a.at, b.at) >= 9).map((b) => ({ a, b, ends: /** @type {[Metres, Metres]} */ ([a.at, b.at]), tc: bearing(a.at, b.at), nm: milesBetween(a.at, b.at) })))); };
/** Both marked parallels, 32° 45′ and 33° 00′, are the scale of the questions about distance. */
const PARALLELS = [32.75, 33].map((lat) => toMetres({ lat, lon: -117 })[1]);
/** Different routes, and not one after its own way back. @param {Leg[]} list */
const apart = (list) => { const seen = new Set(); return list.filter((l) => { const k = [l.a.code, l.b.code].sort().join(); return !seen.has(k) && seen.add(k); }); };
const names = (/** @type {Leg} */ l, /** @type {'es'|'en'} */ lang) => (lang === 'es' ? `De ${l.a.name} a ${l.b.name}` : `From ${l.a.name} to ${l.b.name}`);

/** @param {() => number} r @returns {Question[]} */
function courses(r) {
  const kinds = shuffle(r, ['way', 'way', 'far', 'far', 'mag']);
  return apart(legs(r)).slice(0, 5).map((l, i) => {
    const tc = Math.round(l.tc), show = { route: l.ends }, box = l.ends;
    if (kinds[i] === 'far') return { box: [...box, [l.ends[0][0], PARALLELS[0]], [l.ends[0][0], PARALLELS[1]]], show: { ...show, rings: l.ends, grid: /** @type {const} */ ('lat'), lines: PARALLELS.map((n) => ({ a: /** @type {Metres} */ ([Math.min(l.ends[0][0], l.ends[1][0]) - 9000, n]), b: /** @type {Metres} */ ([Math.max(l.ends[0][0], l.ends[1][0]) + 9000, n]), kind: /** @type {const} */ ('sight') })) }, ask: line((x) => `${names(l, x)}: ${x === 'es' ? '¿qué distancia hay? Entre los dos paralelos marcados hay 15 NM.' : 'how far is it? There are 15 NM between the two marked parallels.'}`), ...choices(r, unit(l.nm, 'NM'), [unit(l.nm * 0.55, 'NM'), unit(l.nm * 1.6, 'NM'), unit(l.nm * 2.3, 'NM')]), why: line((x) => (x === 'es' ? `La regla da ${unit(l.nm, 'NM', 1).es}.` : `The ruler gives ${unit(l.nm, 'NM', 1).en}.`)) };
    if (kinds[i] === 'mag') return { box, show: { ...show, rose: l.a.at, mag: /** @type {const} */ (true) }, ask: line((x) => `${names(l, x)} ${x === 'es' ? `la derrota verdadera es ${deg3(tc)} y la variación, ${VAR}° E. ¿Cuál es la magnética?` : `the true course is ${deg3(tc)} and the variation ${VAR}° E. What is the magnetic one?`}`), ...choices(r, same(deg3(magnetic(tc))), [same(deg3(tc + VAR)), same(deg3(tc)), same(deg3(tc + 180))]), why: line((x) => (x === 'es' ? `Variación este, se resta: ${tc} menos ${VAR}.` : `East variation, subtract it: ${tc} minus ${VAR}.`)) };
    return { box, show: { ...show, rose: l.a.at }, ask: line((x) => `${names(l, x)}: ${x === 'es' ? '¿qué derrota verdadera llevas?' : 'what is the true course?'}`), ...choices(r, same(deg3(tc)), [same(deg3(tc + 180)), same(deg3(tc + 90)), same(deg3(tc - 40)), same(deg3(tc + 40))]), why: line((x) => (x === 'es' ? `La línea corta el círculo en ${deg3(tc)}.` : `The line crosses the circle at ${deg3(tc)}.`)) };
  });
}

/** @param {() => number} r @returns {Question[]} */
function navlogs(r) {
  const kinds = shuffle(r, ['side', 'heading', 'speed', 'time', 'fuel']), pick = (/** @type {number[]} */ list) => list[Math.floor(r() * list.length)];
  return apart(legs(r)).slice(0, 5).map((l, i) => {
    // The wind comes clearly from one side, and for the speed clearly from ahead or behind.
    const kind = kinds[i], off = (r() < 0.5 ? 1 : -1) * (kind === 'speed' ? pick([20, 30, 150, 160]) : pick([50, 60, 70, 110, 120])), wdir = (Math.round(norm(l.tc + off) / 10) * 10) % 360 || 360, wspd = pick([15, 20, 25]), tas = pick([95, 100, 105, 110]), p = navlog({ from: l.ends[0], to: l.ends[1], tas, wdir, wspd, gph: 8.5 });
    const tc = Math.round(p.tc), wca = Math.round(p.wca), th = tc + wca, gs = Math.round(p.gs), route = { key: 'route', value: `${l.a.code}–${l.b.code}` }, wind = { key: 'wind', value: `${deg3(wdir)}/${wspd}` }, show = { route: l.ends, rings: l.ends }, box = l.ends, rowTc = { key: 'tc', value: deg3(tc) }, rowTas = { key: 'tas', value: `${tas} kt` };
    if (kind === 'side') { const right = turnTo(l.tc, wdir) > 0, R = { es: 'A la derecha', en: 'To the right' }, L = { es: 'A la izquierda', en: 'To the left' }; return { box, show, log: [route, rowTc, wind], ask: { es: '¿Hacia qué lado giras la nariz para no salirte de la ruta?', en: 'Which way do you turn the nose to stay on the route?' }, options: [L, R, { es: 'A ninguno', en: 'Neither' }], right: right ? 1 : 0, why: line((x) => (x === 'es' ? `Vas hacia ${deg3(tc)} y el viento viene de ${deg3(wdir)}, tu ${right ? 'derecha' : 'izquierda'}. Se gira siempre hacia el viento.` : `You are going towards ${deg3(tc)} and the wind comes from ${deg3(wdir)}, your ${right ? 'right' : 'left'}. Always turn into the wind.`)) }; }
    if (kind === 'heading') return { box, show, log: [route, rowTc, wind, { key: 'wca', value: { es: `${Math.abs(wca)}° ${wca > 0 ? 'der.' : 'izq.'}`, en: `${Math.abs(wca)}° ${wca > 0 ? 'right' : 'left'}` } }, { key: 'var', value: `${VAR}° E` }], ask: { es: '¿Qué rumbo magnético vuelas?', en: 'Which magnetic heading do you fly?' }, ...choices(r, same(deg3(th - VAR)), [same(deg3(tc - wca - VAR)), same(deg3(th + VAR)), same(deg3(th))]), why: line((x) => (x === 'es' ? `${tc} ${wca > 0 ? 'más' : 'menos'} ${Math.abs(wca)} de viento y menos ${VAR} de variación.` : `${tc} ${wca > 0 ? 'plus' : 'minus'} ${Math.abs(wca)} for the wind, and minus ${VAR} for the variation.`)) };
    if (kind === 'speed') { const slow = p.gs < tas; return { box, show, log: [route, rowTc, wind, rowTas], ask: { es: '¿Qué velocidad llevas sobre el suelo?', en: 'What is your groundspeed?' }, ...choices(r, unit(gs, 'kt'), [unit(tas, 'kt'), unit(2 * tas - gs, 'kt')]), why: line((x) => (x === 'es' ? `El viento viene de ${deg3(wdir)}: te da ${slow ? 'de frente y te frena' : 'por detrás y te empuja'}.` : `The wind comes from ${deg3(wdir)}: it is ${slow ? 'ahead of you and slows you down' : 'behind you and pushes you'}.`)) }; }
    if (kind === 'time') return { box, show, log: [route, { key: 'nm', value: unit(p.nm, 'NM') }, { key: 'gs', value: `${gs} kt` }], ask: { es: '¿Cuánto tardas?', en: 'How long does it take?' }, ...choices(r, unit((Math.round(p.nm) / gs) * 60, 'min'), [unit((Math.round(p.nm) / gs) * 30, 'min'), unit((Math.round(p.nm) / gs) * 100, 'min'), unit((Math.round(p.nm) / gs) * 150, 'min')]), why: line((x) => (x === 'es' ? `${Math.round(p.nm)} entre ${gs}, por 60.` : `${Math.round(p.nm)} divided by ${gs}, times 60.`)) };
    const min = pick([20, 30, 45, 60]), all = ((min + 30) / 60) * 8.5; return { box, show, log: [{ key: 'min', value: `${min} min` }, { key: 'gph', value: unit(8.5, 'gal/h', 1) }], ask: { es: 'De día, con 30 minutos de reserva, ¿cuánta gasolina necesitas como mínimo?', en: 'By day, with a reserve of 30 minutes, how much fuel do you need at the very least?' }, ...choices(r, unit(all, 'gal', 1), [unit((min / 60) * 8.5, 'gal', 1), unit(((min + 90) / 60) * 8.5, 'gal', 1), unit(all / 3, 'gal', 1)]), why: line((x) => (x === 'es' ? `${min} más 30 son ${min + 30} minutos, a 8,5 galones por hora.` : `${min} plus 30 is ${min + 30} minutes, at 8.5 gallons per hour.`)) };
  });
}

/** Margin of the taps, NM. */
export const REACH_DEAD = 1.5, REACH_LOST = 2;
/** @param {() => number} r @returns {Question[]} */
function pilotage(r) {
  const all = legs(r), marks = [...PLACES.filter((p) => p.kind === 'peak' || p.kind === 'lake')], out = /** @type {Question[]} */ ([]), pick = (/** @type {number[]} */ list) => list[Math.floor(r() * list.length)], used = new Set();
  const seen = all.flatMap((l) => shuffle(r, marks).map((p) => ({ l, p, b: beside(p.at, ...l.ends) })).filter(({ l: q, b }) => Math.abs(b.side) > 0.8 && Math.abs(b.side) < 4 && b.along > 2 && b.along < q.nm - 2).slice(0, 1));
  for (const { l, p, b } of seen) {
    if (used.has(p.id) || used.has(l)) continue; used.add(p.id); used.add(l); const right = b.side > 0;
    out.push({ box: l.ends, show: { route: l.ends, rings: [p.at] }, ask: line((x) => `${names(l, x)}: ${x === 'es' ? `¿por qué lado te queda ${p.name}, el punto marcado?` : `on which side do you see ${p.name}, the marked point?`}`), options: [{ es: 'A la izquierda', en: 'On the left' }, { es: 'A la derecha', en: 'On the right' }], right: right ? 1 : 0, why: line((x) => (x === 'es' ? `Vuelas hacia ${deg3(l.tc)}. Gira la carta en tu cabeza hasta que la ruta apunte hacia arriba.` : `You are flying towards ${deg3(l.tc)}. Turn the chart in your head until the route points up.`)) });
    if (out.length === 2) break;
  }
  for (const l of [...all, ...all, ...all].filter((q) => !used.has(q))) {
    if (used.has(l)) continue;
    const gs = pick([80, 90, 100, 110, 120]), min = pick([5, 6, 8, 9, 10, 12]), nm = (gs * min) / 60; if (nm < l.nm * 0.3 || nm > l.nm * 0.8) continue;
    out.push({ box: l.ends, show: { route: l.ends, rings: [l.a.at] }, near: ahead(l.a.at, l.tc, nm), reach: REACH_DEAD * NM, ask: line((x) => (x === 'es' ? `Pasaste sobre ${l.a.name} a las 10:00, hacia ${l.b.name} (${unit(l.nm, 'NM').es}), a ${gs} nudos sobre el suelo. ¿Dónde estás a las ${hhmm(min)}? Tócalo.` : `You passed over ${l.a.name} at 10:00, towards ${l.b.name} (${unit(l.nm, 'NM').en}), at a groundspeed of ${gs} knots. Where are you at ${hhmm(min)}? Tap it.`)), why: line((x) => (x === 'es' ? `${min} minutos a ${gs} nudos son ${unit(nm, 'NM', 1).es}.` : `${min} minutes at ${gs} knots is ${unit(nm, 'NM', 1).en}.`)) });
    used.add(l); if (out.length === 4) break;
  }
  return shuffle(r, out);
}

const POINTS = [{ es: 'al norte', en: 'to the north' }, { es: 'al nordeste', en: 'to the north-east' }, { es: 'al este', en: 'to the east' }, { es: 'al sudeste', en: 'to the south-east' }, { es: 'al sur', en: 'to the south' }, { es: 'al sudoeste', en: 'to the south-west' }, { es: 'al oeste', en: 'to the west' }, { es: 'al noroeste', en: 'to the north-west' }];
/** Two things seen in directions that cross well, both almost exactly on one of the eight points. @param {() => number} r @returns {Question[]} */
function lost(r) {
  const known = [...AIRPORTS.filter((a) => !a.military), ...PLACES.filter((p) => (p.kind === 'peak' || p.kind === 'lake') && p.name)], out = /** @type {(Question & { near: Metres })[]} */ ([]);
  for (let tries = 0; tries < 60000 && out.length < 4; tries++) {
    const at = /** @type {Metres} */ ([Math.round(1000 + r() * 34000), Math.round(-13000 + r() * 45000)]); if (out.some((q) => milesBetween(q.near, at) < 5)) continue;
    const seen = shuffle(r, known.map((p) => { const b = bearing(at, p.at), k = Math.round(b / 45); return { p, b, k: k % 8, off: Math.abs(b - k * 45), nm: milesBetween(at, p.at) }; }).filter((s) => s.off < 5 && s.nm > 3 && s.nm < 11)); if (seen.length < 2) continue;
    const one = seen[0], two = seen.find((s) => { const d = Math.abs(turnTo(one.b, s.b)); return d > 55 && d < 125; }); if (!two) continue;
    out.push({ near: at, reach: REACH_LOST * NM, seen: [one.p.at, two.p.at], then: { rings: [one.p.at, two.p.at], lines: [one, two].map((s) => ({ a: s.p.at, b: at, kind: /** @type {const} */ ('sight') })), labels: [one, two].map((s) => ({ at: s.p.at, text: same(s.p.name ?? '') })) }, ask: line((x) => (x === 'es' ? `Ves ${one.p.name} ${POINTS[one.k].es}, a unas ${Math.round(one.nm)} NM, y ${two.p.name} ${POINTS[two.k].es}, a unas ${Math.round(two.nm)} NM. ¿Dónde estás?` : `You see ${one.p.name} ${POINTS[one.k].en}, about ${Math.round(one.nm)} NM away, and ${two.p.name} ${POINTS[two.k].en}, about ${Math.round(two.nm)} NM away. Where are you?`)), why: line((x) => (x === 'es' ? `Si algo queda ${POINTS[one.k].es}, tú estás ${POINTS[(one.k + 4) % 8].es} de ello. Dos líneas así se cruzan en tu posición.` : `If something lies ${POINTS[one.k].en}, you are ${POINTS[(one.k + 4) % 8].en} of it. Two such lines cross at your position.`)) });
  }
  return out;
}
const MAKERS = { coords, heights, labels, classes, courses, navlog: navlogs, pilotage, lost };
/** @param {Kind} kind @param {number} seed @returns {Question[]} */
export const makeRound = (kind, seed) => MAKERS[kind](rng(seed)).slice(0, RULES[kind].n);
/** @param {Question} q @param {number|Metres} answer index of the option, or the place tapped */
export const isRight = (q, answer) => (Array.isArray(answer) ? !!q.near && milesBetween(q.near, answer) * NM <= (q.reach ?? 0) : answer === q.right);
