// METAR and TAF: read, write, explain. Pure. Rules: ICAO Annex 3 as used in Costa Rica (RAC 03): knots, metres, hundreds of
// feet, degrees Celsius; pressure in hPa (Q) or inches (A).
import { nf } from './text.js';
import { inHg } from './air.js';
/** @typedef {{ es: string, en: string }} Text */
/** @typedef {{ dir: number|null, kt: number, gust: number|null, from?: number, to?: number }} Wind dir null: variable */
/** @typedef {{ amount: 'FEW'|'SCT'|'BKN'|'OVC'|'VV', ft: number, type?: 'CB'|'TCU' }} Cloud */
/** @typedef {{ wind: Wind|null, vis: number|null, cavok: boolean, weather: string[], clouds: Cloud[]|null }} Conditions clouds [] when the report says there are none that matter */
/** @typedef {{ kind: string, text: string }} Group */
/** @typedef {Conditions & { station: string, day: number, hour: number, minute: number, auto: boolean, t: number, td: number, qnh: number, unit: 'Q'|'A', groups: Group[] }} Metar */
/** @typedef {{ type: string, from: number, to: number, set: Partial<Conditions>, groups: Group[] }} Change hours counted from 00:00 UTC of the day of issue */
/** @typedef {{ station: string, day: number, hour: number, minute: number, from: number, to: number, base: Conditions, changes: Change[], groups: Group[] }} Taf */

const WIND = /^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT$/, SWING = /^(\d{3})V(\d{3})$/, CLOUD = /^(FEW|SCT|BKN|OVC|VV)(\d{3})(CB|TCU)?$/, PART = 'DZ|RA|SN|SG|PL|GR|GS|BR|FG|FU|VA|DU|SA|HZ|SQ|FC|TS', WX = new RegExp(`^(\\+|-|VC)?(MI|BC|PR|DR|BL|SH|TS|FZ)?((?:${PART})*)$`);
const isWeather = (/** @type {string} */ s) => s.length > 1 && WX.test(s);
const empty = () => /** @type {Conditions} */ ({ wind: null, vis: null, cavok: false, weather: [], clouds: null });

/** Reads one group into the conditions. @param {Conditions} c @param {string} s @returns {string|null} the kind of group */
function take(c, s) {
  let m;
  if ((m = WIND.exec(s))) { c.wind = { dir: m[1] === 'VRB' ? null : +m[1], kt: +m[2], gust: m[3] ? +m[3] : null }; return 'wind'; }
  if ((m = SWING.exec(s)) && c.wind) { c.wind.from = +m[1]; c.wind.to = +m[2]; return 'wind'; }
  if (s === 'CAVOK') { c.cavok = true; c.vis = 9999; c.clouds = []; c.weather = []; return 'vis'; }
  if (/^\d{4}$/.test(s)) { c.vis = +s; return 'vis'; }
  if (s === 'NSW') { c.weather = []; return 'weather'; }
  if (s === 'NSC') { c.clouds = []; return 'cloud'; }
  if ((m = CLOUD.exec(s))) { (c.clouds ??= []).push({ amount: /** @type {any} */ (m[1]), ft: +m[2] * 100, ...(m[3] ? { type: /** @type {any} */ (m[3]) } : {}) }); return 'cloud'; }
  if (isWeather(s)) { c.weather.push(s); return 'weather'; }
  return null;
}
const degrees = (/** @type {string} */ s) => (s[0] === 'M' ? -+s.slice(1) : +s);
/** @param {string} text @returns {Metar} */
export function readMetar(text) {
  const parts = text.trim().replace(/=$/, '').split(/\s+/), c = empty(), out = /** @type {any} */ ({ auto: false, groups: [] }); let m;
  for (const s of parts) {
    let kind = null;
    if (s === 'METAR' || s === 'SPECI') kind = 'type';
    else if (!out.station && /^[A-Z]{4}$/.test(s)) { out.station = s; kind = 'station'; }
    else if ((m = /^(\d{2})(\d{2})(\d{2})Z$/.exec(s))) { out.day = +m[1]; out.hour = +m[2]; out.minute = +m[3]; kind = 'time'; }
    else if (s === 'AUTO') { out.auto = true; kind = 'type'; }
    else if ((m = /^(M?\d{2})\/(M?\d{2})$/.exec(s))) { out.t = degrees(m[1]); out.td = degrees(m[2]); kind = 'temp'; }
    else if ((m = /^([QA])(\d{4})$/.exec(s))) { out.unit = m[1]; out.qnh = m[1] === 'Q' ? +m[2] : Math.round((+m[2] / 100) * 33.8639); kind = 'qnh'; }
    else if (s === 'NOSIG') kind = 'trend';
    else kind = take(c, s);
    if (!kind) throw new Error(`METAR: ${s}`); out.groups.push({ kind, text: s });
  }
  return { ...c, ...out };
}
const two = (/** @type {number} */ n) => String(n).padStart(2, '0'), three = (/** @type {number} */ n) => String(n).padStart(3, '0');
const windText = (/** @type {Wind} */ w) => `${w.dir === null ? 'VRB' : three(w.dir)}${two(w.kt)}${w.gust ? `G${two(w.gust)}` : ''}KT${w.from !== undefined ? ` ${three(w.from)}V${three(/** @type {number} */ (w.to))}` : ''}`;
export const cloudText = (/** @type {Cloud} */ c) => `${c.amount}${three(c.ft / 100)}${c.type ?? ''}`;
const conditionsText = (/** @type {Partial<Conditions>} */ c) => [c.wind ? windText(c.wind) : '', c.cavok ? 'CAVOK' : [c.vis == null ? '' : String(c.vis).padStart(4, '0'), ...(c.weather ?? []), ...(c.clouds ? (c.clouds.length ? c.clouds.map(cloudText) : ['NSC']) : [])].filter(Boolean).join(' ')].filter(Boolean).join(' ');
const tempText = (/** @type {number} */ t) => (t < 0 ? `M${two(-t)}` : two(t));
/** @param {Metar} m */
export const writeMetar = (m) => `METAR ${m.station} ${two(m.day)}${two(m.hour)}${two(m.minute)}Z ${conditionsText(m)} ${tempText(m.t)}/${tempText(m.td)} ${m.unit === 'A' ? `A${Math.round(inHg(m.qnh) * 100)}` : `Q${String(m.qnh).padStart(4, '0')}`}`;

/** @param {string} text @returns {Taf} */
export function readTaf(text) {
  const parts = text.trim().replace(/=$/, '').split(/\s+/), base = empty(), out = /** @type {any} */ ({ base, changes: [], groups: [] }); /** @type {any} */ let into = null, m;
  const span = (/** @type {RegExpExecArray} */ x) => { const at = (/** @type {number} */ d, /** @type {number} */ h) => ((d - out.day + (d < out.day ? 31 : 0)) * 24 + h); return [at(+x[1], +x[2]), at(+x[3], +x[4])]; };
  for (let i = 0; i < parts.length; i++) {
    const s = parts[i]; let kind = null;
    if (s === 'TAF' || s === 'AMD') kind = 'type';
    else if (!out.station && /^[A-Z]{4}$/.test(s)) { out.station = s; kind = 'station'; }
    else if ((m = /^(\d{2})(\d{2})(\d{2})Z$/.exec(s))) { out.day = +m[1]; out.hour = +m[2]; out.minute = +m[3]; kind = 'time'; }
    else if ((m = /^(\d{2})(\d{2})\/(\d{2})(\d{2})$/.exec(s))) { const [a, b] = span(m); if (into) { into.from = a; into.to = b; } else { out.from = a; out.to = b; } kind = 'span'; }
    else if (/^T[XN]M?\d{2}\/\d{4}Z$/.test(s)) kind = 'temp';
    else if (/^(BECMG|TEMPO|PROB[34]0)$/.test(s)) { if (s === 'TEMPO' && into?.type.startsWith('PROB') && into.from === undefined) into.type += ' TEMPO'; else { into = { type: s, set: { ...empty() }, groups: [] }; out.changes.push(into); } kind = 'change'; }
    else kind = take(into ? into.set : base, s);
    if (!kind) throw new Error(`TAF: ${s}`); const g = { kind, text: s }; out.groups.push(g); into?.groups.push(g);
  }
  for (const c of out.changes) { const s = c.set, told = c.groups.map((/** @type {Group} */ g) => g.kind); if (!told.includes('weather') && !s.cavok) delete s.weather; for (const k of ['wind', 'vis', 'clouds']) if (s[k] === null) delete s[k]; if (!s.cavok) { delete s.cavok; if (s.vis !== undefined || s.clouds !== undefined) s.cavok = false; } }
  return out;
}
/** What the TAF says for an hour (counted from 00:00 UTC of the day of issue): what prevails, and what may come for a while. @param {Taf} f @param {number} at @returns {{ main: Conditions, maybe: { type: string, sky: Conditions }[], changing: boolean }} */
export function tafAt(f, at) {
  /** @type {Conditions} */ let main = f.base; const maybe = []; let changing = false;
  for (const c of f.changes) if (c.type === 'BECMG' && at >= c.from) { if (at < c.to) changing = true; main = { ...main, ...c.set }; }
  for (const c of f.changes) if (c.type !== 'BECMG' && at >= c.from && at < c.to) maybe.push({ type: c.type, sky: { ...main, ...c.set } });
  return { main, maybe, changing };
}
/** The ceiling in feet: the lowest layer that covers more than half of the sky. Infinity when there is none. @param {Conditions} c */
export const ceiling = (c) => (c.clouds ?? []).filter((x) => x.amount === 'BKN' || x.amount === 'OVC' || x.amount === 'VV').reduce((m, x) => Math.min(m, x.ft), Infinity);
export const storm = (/** @type {Conditions} */ c) => c.weather.some((w) => w.includes('TS')) || (c.clouds ?? []).some((x) => x.type === 'CB');

// ---- in words ----
const AMOUNT = { FEW: { es: 'pocas nubes (1 o 2 octavos del cielo)', en: 'few clouds (1 or 2 eighths of the sky)' }, SCT: { es: 'nubes dispersas (3 o 4 octavos)', en: 'scattered clouds (3 or 4 eighths)' }, BKN: { es: 'cielo nuboso (5 a 7 octavos)', en: 'broken clouds (5 to 7 eighths)' }, OVC: { es: 'cielo cubierto (8 octavos)', en: 'overcast (8 eighths)' }, VV: { es: 'cielo oculto: visibilidad vertical', en: 'sky obscured: vertical visibility' } };
const PHEN = { DZ: ['llovizna', 'drizzle'], RA: ['lluvia', 'rain'], SN: ['nieve', 'snow'], SG: ['cinarra', 'snow grains'], PL: ['hielo granulado', 'ice pellets'], GR: ['granizo', 'hail'], GS: ['granizo pequeño', 'small hail'], BR: ['neblina', 'mist'], FG: ['niebla', 'fog'], FU: ['humo', 'smoke'], VA: ['ceniza volcánica', 'volcanic ash'], DU: ['polvo', 'dust'], SA: ['arena', 'sand'], HZ: ['calima', 'haze'], SQ: ['turbonada', 'squall'], FC: ['tornado o tromba', 'funnel cloud'], TS: ['tormenta', 'thunderstorm'] };
/** @param {string} code @param {'es'|'en'} lang */
export function weatherWords(code, lang) {
  const m = /** @type {RegExpExecArray} */ (WX.exec(code)), k = lang === 'es' ? 0 : 1, list = (m[3].match(/../g) ?? []).map((p) => PHEN[/** @type {keyof typeof PHEN} */ (p)][k]).join(lang === 'es' ? ' y ' : ' and ');
  const near = m[1] === 'VC' ? (lang === 'es' ? ' en las cercanías' : ' in the vicinity') : '', hard = m[1] === '+' ? (lang === 'es' ? 'fuerte' : 'heavy') : m[1] === '-' ? (lang === 'es' ? 'débil' : 'light') : '';
  if (lang === 'es') { const s = { TS: `tormenta${list ? ` con ${list}` : ''}`, SH: `chubascos${list ? ` de ${list}` : ''}`, FZ: `${list} que se congela`, MI: `${list} baja`, BC: `bancos de ${list}`, PR: `${list} en parte del aeropuerto`, DR: `${list} a ras de suelo`, BL: `${list} levantada por el viento` }[m[2]] ?? list; return `${s}${hard ? ` ${m[2] === 'SH' ? { fuerte: 'fuertes', débil: 'débiles' }[hard] : hard}` : ''}${near}`; }
  const s = { TS: `thunderstorm${list ? ` with ${list}` : ''}`, SH: `${list ? `${list} ` : ''}showers`, FZ: `freezing ${list}`, MI: `shallow ${list}`, BC: `patches of ${list}`, PR: `${list} over part of the airport`, DR: `low drifting ${list}`, BL: `blowing ${list}` }[m[2]] ?? list; return `${hard ? `${hard} ` : ''}${s}${near}`;
}
/** Costa Rica is six hours behind UTC all year. */
export const localHour = (/** @type {number} */ utc) => ((utc - 6) % 24 + 24) % 24;
export const clock = (/** @type {number} */ h, m = 0) => `${two(Math.floor(((h % 24) + 24) % 24))}:${two(m)}`;
export const visWords = (/** @type {number} */ v, /** @type {'es'|'en'} */ lang) => (v >= 9999 ? (lang === 'es' ? '10 km o más' : '10 km or more') : v >= 5000 ? `${String(v / 1000).replace('.', lang === 'es' ? ',' : '.')} km` : `${v < 1000 ? v : String(v).replace(/(\d)(\d{3})$/, lang === 'es' ? '$1.$2' : '$1,$2')} m`);
/** One group in words. @param {Group} g @param {'es'|'en'} lang @returns {string} */
export function explain(g, lang) {
  const es = lang === 'es', s = g.text, c = empty(); let m;
  switch (g.kind) {
    case 'type': return { METAR: es ? 'Informe de rutina de un aeropuerto' : 'Routine report of an airport', SPECI: es ? 'Informe especial: algo cambió de forma importante' : 'Special report: something changed in an important way', TAF: es ? 'Pronóstico de un aeropuerto' : 'Forecast for an airport', AUTO: es ? 'Hecho por una estación, sin observador' : 'Made by a station, without an observer', AMD: es ? 'Pronóstico corregido' : 'Amended forecast' }[s] ?? s;
    case 'station': return `${es ? 'Aeropuerto' : 'Airport'}: ${STATIONS[s]?.[lang] ?? s}`;
    case 'time': return es ? `Día ${+s.slice(0, 2)}, ${s.slice(2, 4)}:${s.slice(4, 6)} UTC: ${clock(localHour(+s.slice(2, 4)), +s.slice(4, 6))} en Costa Rica` : `Day ${+s.slice(0, 2)}, ${s.slice(2, 4)}:${s.slice(4, 6)} UTC: ${clock(localHour(+s.slice(2, 4)), +s.slice(4, 6))} in Costa Rica`;
    case 'wind': { if ((m = SWING.exec(s))) return es ? `La dirección cambia entre ${m[1]}° y ${m[2]}°` : `The direction swings between ${m[1]}° and ${m[2]}°`; take(c, s); const w = /** @type {Wind} */ (c.wind); if (!w.kt && !w.dir) return es ? 'Viento en calma' : 'Calm wind'; return (w.dir === null ? (es ? `Viento variable de ${w.kt} kt` : `Variable wind at ${w.kt} kt`) : es ? `Viento desde ${three(w.dir)}° a ${w.kt} kt` : `Wind from ${three(w.dir)}° at ${w.kt} kt`) + (w.gust ? (es ? `, con rachas de ${w.gust} kt` : `, gusting to ${w.gust} kt`) : ''); }
    case 'vis': return s === 'CAVOK' ? (es ? '10 km o más de visibilidad, sin nubes bajas ni tiempo que importe' : 'Visibility of 10 km or more, no low cloud and no weather that matters') : `${es ? 'Visibilidad de' : 'Visibility of'} ${visWords(+s, lang)}`;
    case 'weather': { if (s === 'NSW') return es ? 'Termina el tiempo significativo' : 'No significant weather any more'; const w = weatherWords(s, lang); return w[0].toUpperCase() + w.slice(1); }
    case 'cloud': { if (s === 'NSC') return es ? 'Sin nubes que importen' : 'No significant cloud'; m = /** @type {RegExpExecArray} */ (CLOUD.exec(s)); const w = AMOUNT[/** @type {keyof typeof AMOUNT} */ (m[1])][lang]; return `${w[0].toUpperCase()}${w.slice(1)}${m[1] === 'VV' ? (es ? ' de' : ' of') : es ? ' a' : ' at'} ${nf(+m[2] * 100, lang)} ft${es ? ' sobre el aeropuerto' : ' above the airport'}${m[3] === 'CB' ? (es ? ', de tormenta (cumulonimbo)' : ', storm cloud (cumulonimbus)') : m[3] === 'TCU' ? (es ? ', torreones que crecen' : ', towering cumulus') : ''}`; }
    case 'temp': { if (s[0] === 'T') { const x = /** @type {RegExpExecArray} */ (/^T([XN])(M?\d{2})\/(\d{2})(\d{2})Z$/.exec(s)); return es ? `Temperatura ${x[1] === 'X' ? 'máxima' : 'mínima'} de ${degrees(x[2])} °C, el día ${+x[3]} a las ${x[4]}:00 UTC` : `${x[1] === 'X' ? 'Highest' : 'Lowest'} temperature ${degrees(x[2])} °C, on day ${+x[3]} at ${x[4]}:00 UTC`; } const [a, b] = s.split('/').map(degrees); return es ? `Temperatura ${a} °C y punto de rocío ${b} °C` : `Temperature ${a} °C and dew point ${b} °C`; }
    case 'qnh': return s[0] === 'Q' ? (es ? `Presión para el altímetro (QNH): ${+s.slice(1)} hPa` : `Altimeter setting (QNH): ${+s.slice(1)} hPa`) : es ? `Presión para el altímetro: ${s.slice(1, 3)},${s.slice(3)} pulgadas` : `Altimeter setting: ${s.slice(1, 3)}.${s.slice(3)} inches`;
    case 'trend': return es ? 'Sin cambios importantes en las próximas dos horas' : 'No important change in the next two hours';
    case 'span': { const [a, b] = s.split('/'); return es ? `Del día ${+a.slice(0, 2)} a las ${a.slice(2)}:00 al día ${+b.slice(0, 2)} a las ${b.slice(2)}:00 UTC` : `From day ${+a.slice(0, 2)} at ${a.slice(2)}:00 to day ${+b.slice(0, 2)} at ${b.slice(2)}:00 UTC`; }
    case 'change': return { BECMG: es ? 'Cambia poco a poco durante esas horas, y se queda así' : 'Changes gradually during those hours, and stays that way', TEMPO: es ? 'A ratos: menos de una hora cada vez y menos de la mitad del tiempo' : 'At times: under one hour each time and less than half of the period', PROB30: es ? 'Probabilidad del 30 %' : '30% probability', PROB40: es ? 'Probabilidad del 40 %' : '40% probability' }[s] ?? s;
    default: return s;
  }
}
/** Airports of the course. `runway`: true course of the runway in use. @type {Record<string, { es: string, en: string, short: string, lat: number, lon: number, elev: number, runway?: number, name?: string }>} */
export const STATIONS = {
  MROC: { es: 'Juan Santamaría (San José)', en: 'Juan Santamaría (San José)', short: 'San José', lat: 9.994, lon: -84.209, elev: 3021, runway: 70, name: '07' },
  MRPV: { es: 'Tobías Bolaños (Pavas)', en: 'Tobías Bolaños (Pavas)', short: 'Pavas', lat: 9.957, lon: -84.139, elev: 3287, runway: 100, name: '10' },
  MRLB: { es: 'Daniel Oduber (Liberia)', en: 'Daniel Oduber (Liberia)', short: 'Liberia', lat: 10.593, lon: -85.544, elev: 270, runway: 70, name: '07' },
  MRLM: { es: 'Limón', en: 'Limón', short: 'Limón', lat: 9.958, lon: -83.022, elev: 7 },
  MRQP: { es: 'Quepos', en: 'Quepos', short: 'Quepos', lat: 9.443, lon: -84.13, elev: 85 },
};
