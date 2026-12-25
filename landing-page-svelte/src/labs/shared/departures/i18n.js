// Words of the published departures: map, next instruction and result.
import { magnetic } from '../world/runway.js';
import { ROUTE_NM } from '../flight/route.js';

const NM = 1852;

export const TEXT = {
  es: {
    choose: 'Qué volar tras el despegue', straight: 'Ascenso recto', practice: 'Pista de práctica', runway: 'pista', map: 'Carta', mapLabel: 'Mapa simplificado de la salida', close: 'Cerrar la carta',
    note: 'Simplificada, ciclo FAA {cycle}. No sirve para navegar.', source: 'Cartas oficiales de la FAA', demo: 'Ver cómo se vuela', demoOn: 'Demostración', top: 'Altitud máxima', length: 'unos {min} minutos de vuelo',
    course: 'Rumbo', altitude: 'Altitud', speed: 'Velocidad', max: 'máx.', offRoute: 'Desvío', onRoute: 'En la ruta', left: 'a la izquierda', right: 'a la derecha',
    takeoff: 'Despega y sigue recto', ahead: 'Sigue recto hasta {ft} ft', turnR: 'Gira a la derecha a {fix}', turnL: 'Gira a la izquierda a {fix}', to: 'Sigue a {fix}', slow: 'Reduce: máximo {kt} nudos', level: 'Nivela a {ft} ft', back: 'Vuelve a la ruta: está {nm} NM {side}',
    done: 'Salida completada', lost: 'Te has alejado demasiado de la ruta', terrain: 'Has chocado con el terreno', stopped: 'No llegaste al final de la salida', grade: 'Nota', worst: 'Mayor desvío', firstTurn: 'Primer giro a', bank: 'Inclinación máxima', cross: 'Cruce de {fix}', target: 'objetivo', noTurn: 'sin girar',
    faults: { earlyTurn: 'Giraste antes de la altitud publicada.', fast: 'Superaste el límite de velocidad.', top: 'Pasaste la altitud máxima.', bank: 'Inclinaste el avión más de 35°.', route: 'Te separaste más de 1 NM de la ruta.', low: 'Cruzaste un punto demasiado bajo.', high: 'Cruzaste un punto demasiado alto.' },
    legal: 'Rutas de la FAA (ciclo {cycle}) y relieve de USGS, simplificados. No sirven para navegar.',
  },
  en: {
    choose: 'What to fly after takeoff', straight: 'Straight climb', practice: 'Practice runway', runway: 'runway', map: 'Chart', mapLabel: 'Simplified map of the departure', close: 'Close the chart',
    note: 'Simplified, FAA cycle {cycle}. Not for navigation.', source: 'Official FAA charts', demo: 'Watch it flown', demoOn: 'Demonstration', top: 'Top altitude', length: 'about {min} minutes of flight',
    course: 'Heading', altitude: 'Altitude', speed: 'Speed', max: 'max.', offRoute: 'Off route', onRoute: 'On the route', left: 'to the left', right: 'to the right',
    takeoff: 'Take off and keep straight', ahead: 'Straight ahead to {ft} ft', turnR: 'Turn right to {fix}', turnL: 'Turn left to {fix}', to: 'Continue to {fix}', slow: 'Slow down: maximum {kt} knots', level: 'Level off at {ft} ft', back: 'Return to the route: it is {nm} NM {side}',
    done: 'Departure complete', lost: 'You went too far from the route', terrain: 'You flew into the ground', stopped: 'You did not reach the end of the departure', grade: 'Grade', worst: 'Largest deviation', firstTurn: 'First turn at', bank: 'Largest bank', cross: 'Crossing {fix}', target: 'target', noTurn: 'no turn',
    faults: { earlyTurn: 'You turned before the published altitude.', fast: 'You went over the speed limit.', top: 'You went above the top altitude.', bank: 'You banked more than 35°.', route: 'You were more than 1 NM off the route.', low: 'You crossed a fix too low.', high: 'You crossed a fix too high.' },
    legal: 'FAA routes (cycle {cycle}) and USGS relief, simplified. Not for navigation.',
  },
};
/** @typedef {'es'|'en'} Lang */
/** Fills {name} in a text. @param {string} text @param {Record<string, string|number>} values */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''));
/** A number as written in that language, always with the thousands mark. @param {number} v @param {Lang} lang */
export const num = (v, lang, digits = 0) => (Number(v.toFixed(digits)) || 0).toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: /** @type {any} */ ('always') });
/** Feet, or a flight level from 18,000 ft. @param {number} ft @param {Lang} lang */
export const height = (ft, lang) => (ft >= 18000 ? `FL${ft / 100}` : `${num(ft, lang)} ft`);
/** Three-figure magnetic course. @param {number} course true @param {import('../world/runway.js').Runway} rw */
export const course3 = (course, rw) => String(Math.round(magnetic(course, rw)) % 360 || 360).padStart(3, '0');

/** Limits of a fix as a chart writes them, one per line. @param {{ minFt?: number|null, maxFt?: number|null, maxKt?: number|null }} l @param {Lang} lang */
export function limitsText(l, lang) {
  const out = [];
  if (l.minFt && l.maxFt) out.push(`${height(l.minFt, lang)} – ${height(l.maxFt, lang)}`);
  else if (l.minFt) out.push(`≥ ${height(l.minFt, lang)}`);
  else if (l.maxFt) out.push(`≤ ${height(l.maxFt, lang)}`);
  if (l.maxKt) out.push(`≤ ${l.maxKt} kt`);
  return out;
}

/** What to do now, in one sentence. @param {{ dep: import('../world/departures.js').Departure, guide: import('../flight/route.js').Guide }} run @param {{ onGround: boolean, ias: number, alt: number, vs: number }} s @param {Lang} lang */
export function instruction({ dep, guide: g }, s, lang) {
  const t = TEXT[lang], leg = dep.legs[g.leg], fix = leg.fix ?? '', off = Math.abs(g.crossM) / NM;
  if (g.leg === 0) return s.onGround ? t.takeoff : fill(t.ahead, { ft: num(leg.untilFt ?? 0, lang) });
  if (off > ROUTE_NM) return fill(t.back, { nm: num(off, lang, 1), side: g.crossM > 0 ? t.left : t.right });
  if (s.ias > g.maxKt + 5) return fill(t.slow, { kt: g.maxKt });
  if (s.vs > 500 && s.alt > dep.topFt - 700) return fill(t.level, { ft: num(dep.topFt, lang) });
  if (g.turning) return fill(g.targetBank > 0 ? t.turnR : t.turnL, { fix });
  return fill(t.to, { fix });
}
