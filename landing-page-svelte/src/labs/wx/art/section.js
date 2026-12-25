// Cuts through the atmosphere: its layers, the air that rises, the kinds of cloud. Heights in feet.
import { clamp, fbm, smooth } from './noise.js';
import { drawCloud, ratio } from './clouds.js';
import { flow, FONT, ground, MONO, paintSky, paintSun, plane, shaft, skyColours, TONE, trees } from './paint.js';
import { nf } from '../lib/text.js';
import { cloudOf, humidity, isaPressure, isaTemp, parcelTemp } from '../lib/air.js';
/** @typedef {CanvasRenderingContext2D} G */
/** @typedef {{ still: boolean }} Env */
const L = (/** @type {string} */ es, /** @type {string} */ en) => ({ es, en });
/** Height marks on the left edge. @param {G} g @param {number[]} marks @param {(ft: number) => number} Y */
export function scale(g, marks, Y, /** @type {string} */ lang) {
  g.save(); g.font = `600 12px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle';
  for (const ft of marks) { const y = Math.round(Y(ft)) + 0.5; g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y); g.lineTo(10, y); g.stroke(); const s = nf(ft, lang), w = g.measureText(s).width; g.fillStyle = 'rgba(11,15,18,.62)'; g.beginPath(); g.roundRect(5, y - 9, w + 10, 18, 5); g.fill(); g.fillStyle = '#e3ebf0'; g.fillText(s, 10, y + 0.5); }
  g.restore();
}
const hills = (/** @type {number} */ H, amp = 0.05, seed = 1) => (/** @type {number} */ x) => H * (0.9 - amp * fbm(x * 0.006 + seed * 7, seed, 5) * 1.6 + amp * 0.6);

export const atmos = {
  id: 'atmos',
  controls: [{ key: 'alt', min: 0, max: 50000, step: 1000, label: L('Altura del avión', 'Aeroplane height'), format: (/** @type {number} */ v, /** @type {string} */ l) => `${nf(v, l)} ft` }],
  y: (/** @type {number} */ ft, /** @type {number} */ H) => H * (0.93 - 0.88 * (ft / 60000)),
  /** @param {G} g @param {number} W @param {number} H @param {any} s @param {number} t @param {Env} env */
  draw(g, W, H, s, t, env) {
    const Y = (/** @type {number} */ ft) => atmos.y(ft, H), sky = g.createLinearGradient(0, 0, 0, H); for (const [p, c] of /** @type {[number, string][]} */ ([[0, '#04101f'], [0.2, '#0c2c50'], [0.42, '#1f5f97'], [0.72, '#62a3cf'], [0.93, '#cfe4ec']])) sky.addColorStop(p, c); g.fillStyle = sky; g.fillRect(0, 0, W, H); paintSun(g, W * 0.9, H * 0.07, W * 0.012);
    // The tropopause, where cooling stops and clouds spread out.
    const tp = Y(36089); g.save(); const band = g.createLinearGradient(0, tp - 26, 0, tp + 26); band.addColorStop(0, 'rgba(95,211,234,0)'); band.addColorStop(0.5, 'rgba(95,211,234,.26)'); band.addColorStop(1, 'rgba(95,211,234,0)'); g.fillStyle = band; g.fillRect(0, tp - 26, W, 52); g.strokeStyle = 'rgba(150,232,248,.8)'; g.setLineDash([7, 6]); g.beginPath(); g.moveTo(0, tp); g.lineTo(W, tp); g.stroke(); g.restore();
    const cw = Math.min(W * 0.4, H * 0.62), cx = W * 0.72, drift = env.still ? 0 : Math.sin(t * 0.1) * 6; shaft(g, cx, Y(3500), Y(600), cw * 0.42, 0.55, 0.05); drawCloud(g, 'cb', cx, Y(3600), cw, { h: (Y(3600) - tp) * 1.13, dark: 0.12 });
    for (const [x, ft, w, k, a] of /** @type {[number, number, number, string, number][]} */ ([[0.3, 27000, 0.34, 'ci', 0.9], [0.18, 14000, 0.26, 'ac', 0.85], [0.16, 4200, 0.12, 'cu', 1], [0.36, 4200, 0.09, 'cu', 1], [0.94, 4200, 0.1, 'cu', 1]])) drawCloud(g, /** @type {any} */ (k), W * x + drift * (ft / 9000), Y(ft), W * w, { alpha: a, seed: 1 + (Math.round(x * 100) % 3) });
    const top = (/** @type {number} */ x) => Y(0) - 3 - H * 0.17 * Math.max(0, fbm(x * 0.009, 3, 6) - 0.34) * 1.7 * smooth(0, 0.14, x / W) * smooth(0.05, 0.17, Math.abs(x / W - 0.46)); ground(g, top, W, H, 1); trees(g, top, 0, W, 46, 4);
    scale(g, [0, 10000, 20000, 30000, 40000, 50000], Y, env.lang);
    // Pressure as a column that empties with height.
    const px = W - 26; g.fillStyle = 'rgba(11,15,18,.5)'; g.beginPath(); g.roundRect(px - 4, Y(58000), 14, Y(0) - Y(58000), 7); g.fill(); for (let ft = 0; ft < 57000; ft += 500) { const p = isaPressure(ft) / 1013; g.fillStyle = `rgba(95,211,234,${p ** 1.6})`; g.fillRect(px - 2, Y(ft + 500), 10, Y(0) - Y(500) + 0.6); }
    const y = Y(s.alt); g.strokeStyle = 'rgba(243,176,74,.75)'; g.lineWidth = 1.2; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(58, y); g.lineTo(px - 6, y); g.stroke(); g.setLineDash([]); g.fillStyle = TONE.amber; g.beginPath(); g.moveTo(px - 5, y); g.lineTo(px - 13, y - 5); g.lineTo(px - 13, y + 5); g.fill();
    plane(g, W * 0.46, Math.min(y, Y(0) - 9), clamp(W * 0.085, 44, 78), { t });
  },
  labels(/** @type {any} */ s, /** @type {string} */ l, /** @type {number} */ W, /** @type {number} */ H) { const es = l === 'es', slim = W < 700, p = isaPressure(s.alt), y = atmos.y(s.alt, H) / H, T = s.alt > 36089 ? -56.5 : isaTemp(s.alt), below = y < 0.16; return [{ x: 0.46, y: y + (below ? 1 : -1) * Math.max(0.085, 42 / H), tone: 'amber', text: `${nf(T, l)} °C · ${nf(p, l)} hPa (${nf((p / 1013.25) * 100, l)} %)` }, { x: slim ? 1 - 44 / W : 0.26, ...(slim ? { side: 'right' } : {}), y: atmos.y(36089, H) / H - Math.max(0.035, 16 / H), tone: 'cyan', text: (es ? 'Tropopausa' : 'Tropopause') + (slim ? '' : es ? ': el aire deja de enfriarse' : ': the air stops cooling') }]; },
};

const PTOP = 15000;
export const parcel = {
  id: 'parcel',
  controls: [
    { key: 't', min: 18, max: 36, step: 1, label: L('Temperatura del suelo', 'Temperature at the ground'), format: (/** @type {number} */ v) => `${v} °C` },
    { key: 'td', min: 6, max: 26, step: 1, label: L('Punto de rocío', 'Dew point'), format: (/** @type {number} */ v) => `${v} °C` },
    { key: 'rate', min: 0.5, max: 3.5, step: 0.1, label: L('El aire de alrededor se enfría', 'The surrounding air cools'), format: (/** @type {number} */ v, /** @type {string} */ l) => `${nf(v, l, 1)} °C / ${nf(1000, l)} ft` },
  ],
  y: (/** @type {number} */ ft, /** @type {number} */ H) => H * (0.88 - 0.84 * (ft / PTOP)),
  /** @param {G} g @param {number} W @param {number} H @param {any} s @param {number} t @param {Env} env */
  draw(g, W, H, s, t, env) {
    const td = Math.min(s.td, s.t), c = cloudOf(s.t, td, s.rate), Y = (/** @type {number} */ ft) => parcel.y(ft, H), graph = s.graph !== false, gw = graph ? Math.min(W * 0.36, 230) : 0, w = W - gw, x = w * (w < 260 ? 0.36 : 0.52), hum = humidity(s.t, td) / 100;
    paintSky(g, W, H, skyColours(11, c.kind === 'st' ? 0.6 : 0.05)); paintSun(g, w * 0.14, H * 0.1, W * 0.011, 0, c.kind === 'st' ? 0.4 : 1);
    { const q = g.createLinearGradient(0, Y(c.base), 0, Y(0)); q.addColorStop(0, 'rgba(230,240,244,0)'); q.addColorStop(1, `rgba(226,236,238,${0.55 * smooth(0.45, 0.95, hum)})`); g.fillStyle = q; g.fillRect(0, Y(c.base), W, Y(0) - Y(c.base)); }
    const top = hills(H, 0.05, 2), life = env.still ? 0.9 : (t % 11) / 11, max = c.kind === 'none' ? Math.min(9000, PTOP) : c.kind === 'tcu' ? c.top : c.top, sinks = s.rate < 1.8 || (c.kind === 'none' && s.rate < 3), /* cooler than the air around it, it soon stops */ reach = !sinks ? max * (c.kind === 'none' ? 1 : 0.88) : c.kind === 'none' ? clamp(1200 / Math.max(0.1, 3 - s.rate), 900, 9000) : Math.min(c.base + 500, 3200 * s.rate);
    ground(g, top, W, H, 1, [112, 128, 74]); trees(g, top, w * 0.62, w, 14, 9); trees(g, top, 0, w * 0.3, 10, 9, 1, 4);
    // Warm patch of ground.
    { const q = g.createRadialGradient(x, top(x) + 6, 0, x, top(x) + 6, w * 0.2); q.addColorStop(0, 'rgba(255,196,96,.6)'); q.addColorStop(1, 'rgba(255,196,96,0)'); g.save(); g.scale(1, 1); g.fillStyle = q; g.beginPath(); g.ellipse(x, top(x) + 6, w * 0.2, 9, 0, 0, 7); g.fill(); g.restore(); }
    // Dew point line.
    if (c.kind !== 'none') { g.save(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(60, Y(c.base)); g.lineTo(w - 6, Y(c.base)); g.stroke(); g.restore(); }
    flow(g, (px, py) => { const h = clamp((Y(0) - py) / (Y(0) - Y(reach))), k = Math.exp(-(((px - x) / (w * 0.09)) ** 2)), out = Math.exp(-(((Math.abs(px - x) - w * 0.24) / (w * 0.08)) ** 2)), v = H * 0.13 * (0.4 + s.rate * 0.4) * Math.sin(Math.PI * Math.min(1, h * 0.96 + 0.04)); return [(px - x) * 0.5 * (h - 0.45) * (h > 0 ? 1 : 0), h >= 1 ? 0 : -v * k + v * 0.4 * out]; }, { x: x - w * 0.34, y: Y(reach), w: w * 0.68, h: Y(0) - Y(reach), t: env.still ? 3 : t, n: Math.round(w / 6), color: '255,236,190', alpha: 0.6 });
    // The cloud, which grows as air keeps arriving.
    if (c.kind === 'st') { for (let i = 0; i < 4; i++) drawCloud(g, 'st', w * (0.02 + 0.33 * i), Y(c.base), w * 0.5, { h: Y(c.base) - Y(c.top) + 26, dark: 0.1, seed: 1 + (i % 3), flip: i % 2 > 0 }); }
    else if (c.kind !== 'none') { const grow = env.still ? 1 : 0.9 + 0.1 * Math.sin(t * 0.5), high = (Y(c.base) - Y(c.top)) * grow, cw = Math.min(w * 0.62, high / ratio(c.kind)); drawCloud(g, c.kind, x, Y(c.base) + 2, Math.max(cw, w * 0.26), { h: high, dark: c.kind === 'tcu' ? 0.18 : 0.02 }); }
    // The bubble: it swells as it rises.
    const h = reach * (sinks && !env.still ? Math.sin(life * Math.PI) * 0.8  : life ** 1.25), r = Math.max(15, (15 + 13 * (h / PTOP)) * clamp(W / 600, 0.75, 1.25)), by = Math.min(Y(h), top(x) - r), wet = h >= c.base, T = parcelTemp(s.t, td, h), a = smooth(0, 0.05, life) * (1 - smooth(0.93, 1, env.still ? 0 : life));
    g.save(); g.globalAlpha = a; const q = g.createRadialGradient(x - r * 0.35, by - r * 0.4, r * 0.1, x, by, r); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.35, wet ? 'rgba(214,236,248,.72)' : 'rgba(255,220,150,.62)'); q.addColorStop(1, wet ? 'rgba(130,196,232,.72)' : 'rgba(246,168,70,.72)'); g.fillStyle = q; g.beginPath(); g.arc(x, by, r, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#10202a'; g.font = `700 ${Math.round(Math.max(12, r * 0.74))}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${Math.round(T)}°`, x, by + 0.5); g.restore();
    { // Who does the work: until it is warmer than the air around it, something has to push it.
      const alone = T > s.t - (s.rate * h) / 1000 + 0.05, say = env.lang === 'es' ? (alone ? 'sube sola' : 'empujada') : alone ? 'rises alone' : 'pushed up'; g.save(); g.globalAlpha = a; g.font = `600 12px ${FONT}`; g.textBaseline = 'middle'; g.textAlign = 'left'; const wide = g.measureText(say).width + 12; const [tx, ty] = w < 400 ? [Math.max(62, x - wide / 2), Math.max(12, by - r - 15)] : [x + r + 5, by]; g.fillStyle = 'rgba(11,15,18,.8)'; g.beginPath(); g.roundRect(tx, ty - 10, wide, 20, 6); g.fill(); g.fillStyle = alone ? TONE.amber : '#9cc8ff'; g.fillText(say, tx + 6, ty + 0.5); g.restore(); }
    scale(g, [0, 5000, 10000], Y, env.lang);
    if (!graph) return;
    // Temperature against height.
    g.fillStyle = '#0d1418'; g.fillRect(w, 0, gw, H); const X = (/** @type {number} */ v) => w + 16 + ((v + 22) / 62) * (gw - 28); g.strokeStyle = 'rgba(255,255,255,.1)'; g.lineWidth = 1; g.font = `500 12px ${MONO}`; g.textAlign = 'center'; g.fillStyle = '#8fa1ad'; for (const v of [-20, 0, 20]) { g.beginPath(); g.moveTo(X(v), Y(PTOP)); g.lineTo(X(v), Y(0)); g.stroke(); g.fillText(`${v}°`, X(v), Y(0) + 15); }
    const line = (/** @type {(h: number) => number} */ f, /** @type {string} */ col, wide = 2.6, dash = /** @type {number[]} */ ([]), to = PTOP) => { g.strokeStyle = col; g.lineWidth = wide; g.setLineDash(dash); g.beginPath(); for (let k = 0; k <= to; k += 250) { const a2 = X(f(k)), b2 = Y(k); if (k) g.lineTo(a2, b2); else g.moveTo(a2, b2); } g.stroke(); g.setLineDash([]); };
    const env2 = (/** @type {number} */ k) => s.t - (s.rate * k) / 1000, up = (/** @type {number} */ k) => parcelTemp(s.t, td, k);
    for (let k = 0; k < PTOP; k += 125) { const a2 = X(env2(k)), b2 = X(up(k)); g.fillStyle = b2 > a2 ? 'rgba(243,176,74,.3)' : 'rgba(125,184,255,.24)'; g.fillRect(Math.min(a2, b2), Y(k + 125), Math.abs(a2 - b2), Y(0) - Y(125) + 0.6); }
    line(env2, TONE.blue); line(up, TONE.amber); if (c.free > 300 && c.free < PTOP - 2500) { g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.beginPath(); g.arc(X(up(c.free)), Y(c.free), 9, 0, 7); g.stroke(); } line((k) => td - 0.56 * (k / 1000), 'rgba(255,255,255,.55)', 1.4, [4, 4], Math.min(c.base, PTOP)); g.fillStyle = TONE.amber; g.beginPath(); g.arc(X(T), Y(h), 5, 0, 7); g.fill(); g.strokeStyle = '#201300'; g.stroke();
  },
  labels(/** @type {any} */ s, /** @type {string} */ l, /** @type {number} */ W, /** @type {number} */ H) {
    const es = l === 'es', td = Math.min(s.td, s.t), c = cloudOf(s.t, td, s.rate), gw = s.graph !== false ? Math.min(W * 0.36, 230) : 0, y = parcel.y(c.base, H) / H, out = [];
    if (c.kind !== 'none') out.push({ x: ((W - gw) * 0.98) / W, y: clamp(y + 0.045, 0.06, 0.8), side: 'right', tone: 'white', text: `${es ? 'Base' : 'Base'}: ${nf(Math.round(c.base / 100) * 100, l)} ft` }); else out.push({ x: (W - gw) * 0.5 / W, y: 0.06, tone: 'white', text: W < 700 ? `${es ? 'Aire seco: base a' : 'Dry air: base at'} ${nf(Math.round(c.base / 100) * 100, l)} ft` : es ? `Aire seco: tendría que subir a ${nf(Math.round(c.base / 100) * 100, l)} ft para formar nube` : `Dry air: it would have to rise to ${nf(Math.round(c.base / 100) * 100, l)} ft to make a cloud` });
    if (gw) out.push({ x: 1 - gw / 2 / W, y: 0.05, tone: 'amber', text: es ? 'Aire que sube' : 'Rising air' }, { x: 1 - gw / 2 / W, y: 0.115, tone: 'blue', text: es ? 'Aire de alrededor' : 'Air around it' });
    return out;
  },
};

/** The ten kinds of cloud: place in the picture, drawing and what each one means. */
export const KINDS = /** @type {{ id: string, x: number, ft: number, w: number, k: string, h?: number, dark?: number, name: { es: string, en: string }, say: { es: string, en: string } }[]} */ ([
  { id: 'Ci', x: 0.17, ft: 33000, w: 0.3, k: 'ci', name: L('Cirros', 'Cirrus'), say: L('de hielo, sin lluvia', 'ice, no rain') },
  { id: 'Cc', x: 0.62, ft: 28500, w: 0.17, k: 'ac', h: 0.04, name: L('Cirrocúmulos', 'Cirrocumulus'), say: L('granos muy pequeños, altos', 'tiny grains, high') },
  { id: 'Cs', x: 0.4, ft: 24500, w: 0.32, k: 'st', h: 0.05, name: L('Cirrostratos', 'Cirrostratus'), say: L('velo que deja ver el sol', 'a veil that lets the sun through') },
  { id: 'Ac', x: 0.2, ft: 16500, w: 0.3, k: 'ac', name: L('Altocúmulos', 'Altocumulus'), say: L('bancos en copos a media altura', 'patches of tufts at mid height') },
  { id: 'As', x: 0.47, ft: 14500, w: 0.26, k: 'st', h: 0.07, dark: 0.18, name: L('Altostratos', 'Altostratus'), say: L('capa gris; el sol, borroso', 'grey sheet; the sun looks blurred') },
  { id: 'Ns', x: 0.62, ft: 9000, w: 0.25, k: 'st', h: 0.12, dark: 0.55, name: L('Nimbostratos', 'Nimbostratus'), say: L('lluvia continua; puede bajar más', 'steady rain; may sink lower') },
  { id: 'Sc', x: 0.26, ft: 3900, w: 0.22, k: 'sc', h: 0.075, dark: 0.05, name: L('Estratocúmulos', 'Stratocumulus'), say: L('rollos bajos, turbulencia ligera', 'low rolls, light turbulence') },
  { id: 'St', x: 0.12, ft: 1100, w: 0.22, k: 'st', h: 0.055, dark: 0.12, name: L('Estratos', 'Stratus'), say: L('capa muy baja, llovizna', 'very low sheet, drizzle') },
  { id: 'Cu', x: 0.46, ft: 3000, w: 0.11, k: 'cu', name: L('Cúmulos', 'Cumulus'), say: L('aire que sube; saltos debajo', 'rising air; bumps below') },
  { id: 'Cb', x: 0.85, ft: 3000, w: 0.3, k: 'cb', dark: 0.2, name: L('Cumulonimbos', 'Cumulonimbus'), say: L('tormenta: se rodea de lejos', 'storm: stay well away') },
]);
export const gallery = {
  id: 'gallery',
  controls: [{ key: 'kind', type: 'seg', label: L('Nube', 'Cloud'), options: KINDS.map((k) => ({ value: k.id, label: L(k.id, k.id), title: k.name })) }],
  y: (/** @type {number} */ ft, /** @type {number} */ H) => H * (0.9 - 0.86 * (ft / 40000) ** 0.72),
  /** @param {G} g @param {number} W @param {number} H @param {any} s @param {number} t @param {Env} env */
  draw(g, W, H, s, t, env) {
    const Y = (/** @type {number} */ ft) => gallery.y(ft, H), top = hills(H, 0.05, 5); paintSky(g, W, H, [[24, 74, 134], [92, 152, 200], [206, 224, 230]]); paintSun(g, W * 0.24, H * 0.05, W * 0.011);
    for (const ft of [6500, 20000]) { g.strokeStyle = 'rgba(255,255,255,.28)'; g.setLineDash([5, 7]); g.beginPath(); g.moveTo(0, Y(ft)); g.lineTo(W, Y(ft)); g.stroke(); g.setLineDash([]); }
    for (const k of KINDS) {
      const on = !s.kind || s.kind === k.id, x = W * k.x + (env.still ? 0 : Math.sin(t * 0.12 + k.x * 9) * 4), w = W * k.w * (k.id === 'Cb' ? clamp((H * 0.9) / W, 0.7, 1.3) : 1), y = Y(k.ft), alpha = on ? 1 : 0.8;
      g.save(); if (k.id === 'Ns') shaft(g, x, y - 4, top(x) + 3, w * 0.8, 0.6 * alpha, 0.03); if (k.id === 'Cb') shaft(g, x, y - 3, top(x) + 3, w * 0.46, 0.8 * alpha, 0.05, '70,84,104');
      drawCloud(g, /** @type {any} */ (k.k), x, y, w, { alpha: alpha * (k.id === 'Cs' ? 0.6 : 1), dark: k.dark ?? 0, seed: 1 + (k.id.charCodeAt(1) % 3), h: k.id === 'Cb' ? y - Y(38500) : k.h ? H * k.h : undefined });
      g.restore();
    }
    ground(g, top, W, H); trees(g, top, 0, W, 40, 6);
    // The three floors: low, middle and high clouds.
    scale(g, [6500, 20000], Y, env.lang); { const es = env.lang === 'es'; g.save(); g.font = `600 12px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.shadowColor = '#06202f'; g.shadowBlur = 4; for (const [ft, dy, a] of /** @type {[number, number, string][]} */ ([[20000, -20, es ? 'Altas' : 'High'], [20000, 20, es ? 'Medias' : 'Middle'], [6500, 20, es ? 'Bajas' : 'Low']])) g.fillText(a, 9, Y(ft) + dy); g.restore(); }
    const hit = KINDS.find((k) => k.id === s.kind); if (hit) { const y = Y(hit.ft), w = W * hit.w * 0.5, h = hit.id === 'Cb' ? y - Y(38500) : hit.h ? H * hit.h : W * hit.w * ratio(/** @type {any} */ (hit.k)); g.strokeStyle = TONE.amber; g.lineWidth = 2; const up = hit.k === 'st' ? h * 0.72 : hit.k === 'cu' ? h * 0.75 : h * 0.9; g.beginPath(); g.roundRect(clamp(W * hit.x - w - 5, 2, W), y - up - 6, Math.min(w * 2 + 10, W - 4 - clamp(W * hit.x - w - 5, 2, W)), up + 13, 10); g.stroke(); }
  },
  labels(/** @type {any} */ s, /** @type {string} */ l, /** @type {number} */ W, /** @type {number} */ H) { const k = KINDS.find((x) => x.id === s.kind), small = W < 520 || H < 260; const say = k ? [{ x: 0.5, y: H < 260 ? 0.06 : 0.955, tone: 'amber', text: `${k.name[/** @type {'es'} */ (l)]}: ${k.say[/** @type {'es'} */ (l)]}` }] : []; return [...say, ...KINDS.filter((x) => x.id !== s.kind).map((x) => ({ x: x.id === 'As' ? 0.41 : x.x, y: Math.min(0.9, gallery.y(x.ft, H) / H + 17 / H), tone: 'dim', text: small ? x.id : x.name[/** @type {'es'} */ (l)], pick: { kind: x.id } }))]; },
};
