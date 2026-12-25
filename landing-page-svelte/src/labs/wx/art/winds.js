// Air in motion: pressure, breezes, mountains and fronts.
import { clamp, fbm, mix, noise, smooth } from './noise.js';
import { drawCloud } from './clouds.js';
import { arrow, daylight, flow, FONT, ground, MONO, paintSky, paintStars, paintSun, plane, rain, shaft, skyColours, TONE, trees } from './paint.js';
import { nf } from '../lib/text.js';
import { clock } from '../lib/metar.js';
/** @typedef {CanvasRenderingContext2D} G */
/** @typedef {{ still: boolean, lang?: string }} Env */
const L = (/** @type {string} */ es, /** @type {string} */ en) => ({ es, en });

/** Lines of equal value of a field, as segments joined in order. @param {(x: number, y: number) => number} f @param {number} w @param {number} h @param {number} level @param {number} [cell] @returns {number[][][]} */
export function contour(f, w, h, level, cell = 12) {
  const nx = Math.ceil(w / cell) + 1, ny = Math.ceil(h / cell) + 1, v = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = f(i * cell, j * cell) - level || 1e-6;
  /** @type {Map<string, number[][]>} */ const ends = new Map(), key = (/** @type {number[]} */ p) => `${p[0]},${p[1]}`; /** @type {Set<number[][]>} */ const lines = new Set();
  const add = (/** @type {number[]} */ a, /** @type {number[]} */ b) => { const ka = key(a), kb = key(b), la = ends.get(ka), lb = ends.get(kb); if (la && la === lb) { la.push(la[0]); ends.delete(ka); ends.delete(kb); return; } if (la) { if (key(la[0]) === ka) la.reverse(); la.push(b); ends.delete(ka); if (lb) { if (key(lb[0]) !== kb) lb.reverse(); la.push(...lb.slice(1)); lines.delete(lb); ends.delete(kb); ends.set(key(la[la.length - 1]), la); } else ends.set(kb, la); } else if (lb) { if (key(lb[0]) === kb) lb.reverse(); lb.push(a); ends.delete(kb); ends.set(ka, lb); } else { const l = [a, b]; lines.add(l); ends.set(ka, l); ends.set(kb, l); } };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = v[j * nx + i], b = v[j * nx + i + 1], c = v[(j + 1) * nx + i + 1], d = v[(j + 1) * nx + i], p = []; if (a > 0 !== b > 0) p.push([(i + a / (a - b)) * cell, j * cell]); if (b > 0 !== c > 0) p.push([(i + 1) * cell, (j + b / (b - c)) * cell]); if (c > 0 !== d > 0) p.push([(i + d / (d - c)) * cell, (j + 1) * cell]); if (d > 0 !== a > 0) p.push([i * cell, (j + a / (a - d)) * cell]);
    if (p.length >= 2) add(p[0], p[1]); if (p.length === 4) add(p[2], p[3]);
  }
  return [...lines];
}
/** Draws the lines with their value on them. @param {G} g @param {(x: number, y: number) => number} f */
export function isobars(g, f, /** @type {number} */ w, /** @type {number} */ h, /** @type {number[]} */ levels, /** Circles without numbers: [x, y, radius]. @type {number[][]} */ avoid = [], color = 'rgba(238,243,246,.82)') {
  /** @type {number[][]} */ const used = [];
  g.save(); g.font = `600 12px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const v of levels) for (const l of contour(f, w, h, v)) { if (l.length < 9) continue; g.strokeStyle = color; g.lineWidth = 1.5; g.beginPath(); g.moveTo(l[0][0], l[0][1]); for (let i = 1; i < l.length - 1; i++) g.quadraticCurveTo(l[i][0], l[i][1], (l[i][0] + l[i + 1][0]) / 2, (l[i][1] + l[i + 1][1]) / 2); g.lineTo(l[l.length - 1][0], l[l.length - 1][1]); g.stroke(); const m = [0.38, 0.3, 0.46, 0.22, 0.54, 0.62, 0.14, 0.7, 0.78, 0.86, 0.06].map((q) => l[Math.floor(l.length * q)]).find(([x, y]) => x > 26 && x < w - 26 && y > 14 && y < h - 14 && !avoid.some(([a, b, r]) => Math.hypot(x - a, y - b) < r) && !used.some(([a, b]) => Math.abs(x - a) < 40 && Math.abs(y - b) < 20)); if (!m) continue; used.push(m); g.fillStyle = 'rgba(11,24,34,.88)'; g.beginPath(); g.roundRect(m[0] - 17, m[1] - 8, 34, 16, 5); g.fill(); g.fillStyle = '#eef3f6'; g.fillText(String(v), m[0], m[1] + 0.5); }
  g.restore();
}
/** Letter of a centre of pressure. @param {G} g */
export function centre(g, /** @type {number} */ x, /** @type {number} */ y, /** @type {'H'|'L'} */ kind, lang = 'es', size = 34) { g.save(); g.translate(x, y); g.fillStyle = kind === 'H' ? '#2a6fd0' : '#d2453a'; g.shadowColor = '#000a'; g.shadowBlur = 10; g.beginPath(); g.arc(0, 0, size * 0.62, 0, 7); g.fill(); g.shadowBlur = 0; g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#fff'; g.font = `700 ${size * 0.74}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lang === 'es' ? { H: 'A', L: 'B' }[kind] : kind, 0, size * 0.04); g.restore(); }

export const pressure = {
  id: 'pressure',
  controls: [
    { key: 'grad', min: 1, max: 3, step: 0.1, label: L('Diferencia de presión', 'Pressure difference'), format: (/** @type {number} */ v, /** @type {string} */ l) => (l === 'es' ? ['poca', 'media', 'mucha'] : ['small', 'medium', 'large'])[Math.round(v) - 1] },
    { key: 'level', type: 'seg', label: L('Altura', 'Height'), options: [{ value: 'low', label: L('Cerca del suelo', 'Near the ground') }, { value: 'high', label: L('A 3.000 ft', 'At 3,000 ft') }] },
  ],
  field(/** @type {number} */ W, /** @type {number} */ H, /** @type {number} */ grad) { const S = Math.min(W * 0.62, H), hi = [W * 0.27, H * 0.4], lo = [W * 0.74, H * 0.6]; return { hi, lo, S, p: (/** @type {number} */ x, /** @type {number} */ y) => 1013 + 8.2 * grad * Math.exp(-((x - hi[0]) ** 2 + (y - hi[1]) ** 2) / (S * 0.42) ** 2) - 8.2 * grad * Math.exp(-((x - lo[0]) ** 2 + (y - lo[1]) ** 2) / (S * 0.38) ** 2) }; },
  /** Wind of a pressure field, px/s. @param {(x: number, y: number) => number} p @param {number} S @param {number} turn towards the low, radians @returns {(x: number, y: number) => number[]} */
  wind(p, S, turn) { const k = 34 * (S / 500); return (x, y) => { const e = 3, gx = (p(x + e, y) - p(x - e, y)) / (2 * e), gy = (p(x, y + e) - p(x, y - e)) / (2 * e), m = Math.hypot(gx, gy) || 1, v = Math.min(150, m * S * k * 0.13 * (turn ? 0.75 : 1)), ax = gy / m, ay = -gx / m, ux = ax * Math.cos(turn) - (gx / m) * Math.sin(turn), uy = ay * Math.cos(turn) - (gy / m) * Math.sin(turn); return [ux * v, uy * v]; }; },
  /** @param {G} g @param {number} W @param {number} H @param {any} s @param {number} t @param {Env} env */
  draw(g, W, H, s, t, env) {
    const { hi, lo, S, p } = pressure.field(W, H, s.grad), sea = g.createLinearGradient(0, 0, W, H); sea.addColorStop(0, '#0f3144'); sea.addColorStop(1, '#0a2130'); g.fillStyle = sea; g.fillRect(0, 0, W, H);
    for (const [c, col] of /** @type {[number[], string][]} */ ([[hi, '64,132,230'], [lo, '224,92,70']])) { const q = g.createRadialGradient(c[0], c[1], 0, c[0], c[1], S * 0.62); q.addColorStop(0, `rgba(${col},.42)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    for (let i = 0; i < 9; i++) { const a = i * 0.72, d = S * (0.05 + 0.035 * i), x = lo[0] + Math.cos(-a - (env.still ? 0 : t * 0.02)) * d, y = lo[1] + Math.sin(-a - (env.still ? 0 : t * 0.02)) * d; drawCloud(g, 'st', x, y + S * 0.05, S * (0.2 + 0.03 * i), { h: S * 0.13, alpha: 0.3, seed: 1 + (i % 3) }); }
    // Northern hemisphere: clockwise around the high, the other way around the low. Near the ground, friction turns it towards the low.
    const wind = pressure.wind(p, S, s.level === 'high' ? 0 : 0.52);
    isobars(g, p, W, H, Array.from({ length: 16 }, (_, i) => 980 + i * 4), [[hi[0], hi[1] - 22, 52], [lo[0], lo[1] + 22, 52], [W / 2, H / 2, S * 0.12]]);
    flow(g, wind, { x: -20, y: -20, w: W + 40, h: H + 40, t: env.still ? 4 : t, n: Math.round((W * H) / 2600), color: '190,240,252', alpha: 0.9, width: 1.8, tail: 11 });
    centre(g, hi[0], hi[1], 'H', env.lang, clamp(S * 0.1, 30, 48)); centre(g, lo[0], lo[1], 'L', env.lang, clamp(S * 0.1, 30, 48));
    if (s.arrows !== false) { const x = W * 0.5, y = H * 0.5, d = Math.hypot(lo[0] - hi[0], lo[1] - hi[1]), ux = (lo[0] - hi[0]) / d, uy = (lo[1] - hi[1]) / d, r = S * 0.13 * (0.7 + 0.3 * s.grad); arrow(g, x - ux * 4, y - uy * 4, x + ux * r, y + uy * r, TONE.amber, 5); const [a, b] = wind(x, y), m = Math.hypot(a, b) || 1; arrow(g, x, y, x + (a / m) * r, y + (b / m) * r, TONE.cyan, 6); }
  },
  labels(/** @type {any} */ s, /** @type {string} */ l, /** @type {number} */ W, /** @type {number} */ H) { const es = l === 'es', { hi, lo, S } = pressure.field(W, H, s.grad), up = clamp(S * 0.1, 30, 48) * 0.62 + 16; return [{ x: hi[0] / W, y: (hi[1] - up) / H, tone: 'blue', text: es ? 'Alta presión' : 'High pressure' }, { x: lo[0] / W, y: (lo[1] + up) / H, tone: 'red', text: es ? 'Baja presión' : 'Low pressure' }, ...(s.arrows !== false ? [{ x: 0.5, y: 0.94, tone: 'cyan', text: es ? 'Celeste: viento. Ámbar: empuje hacia la baja' : 'Light blue: wind. Amber: push towards the low' }] : [])]; },
};

/** How strong the breeze is at an hour: + from the sea, − from the land. */
export const breezeAt = (/** @type {number} */ h) => { const a = smooth(9, 14, h) * (1 - smooth(16.5, 19.5, h)), b = Math.max(1 - smooth(6, 8.5, h), smooth(20, 23.5, h)); return a - b * 0.42; };
export const breeze = {
  id: 'breeze',
  controls: [{ key: 'hour', min: 0, max: 23.5, step: 0.5, label: L('Hora del día', 'Time of day'), format: (/** @type {number} */ v) => clock(v, (v % 1) * 60) }],
  land: (/** @type {number} */ h) => 23 + 9 * smooth(6, 13.5, h) * (1 - smooth(15, 24, h) * 0.95),
  /** @param {G} g @param {number} W @param {number} H @param {any} s @param {number} t @param {Env} env */
  draw(g, W, H, s, t, env) {
    const h = s.hour, S = breezeAt(h), day = daylight(h), light = 0.24 + 0.76 * day, sea = H * 0.82, coast = W * 0.43, top = (/** @type {number} */ x) => (x < coast - 30 ? H + 20 : sea + 9 - smooth(coast - 30, coast + 50, x) * 15 - smooth(W * 0.6, W * 1.02, x) * H * (0.3 + 0.16 * (fbm(x * 0.011, 9, 5) - 0.5)));
    paintSky(g, W, sea, skyColours(h, 0.1 * Math.max(0, S))); paintStars(g, W, sea * 0.8, 1 - day, env.still ? 0 : t); if (day > 0.03) { const a = ((h - 5.6) / 12.4) * Math.PI; paintSun(g, W * (0.93 - 0.86 * ((h - 5.6) / 12.4)), sea - Math.sin(a) * sea * 0.86, W * 0.013, 1 - Math.sin(a)); }
    const water = g.createLinearGradient(0, sea, 0, H); water.addColorStop(0, `rgb(${[70, 142, 164].map((v) => v * light).join()})`); water.addColorStop(1, `rgb(${[14, 52, 78].map((v) => v * (0.4 + 0.6 * light)).join()})`); g.fillStyle = water; g.fillRect(0, sea, coast + 60, H - sea); for (let i = 0; i < 46; i++) { const y = sea + 3 + ((i * 7.3) % (H - sea)), x = ((i * 97.3 + (env.still ? 0 : S * t * 9)) % (coast + 90)) - 30; g.strokeStyle = `rgba(230,246,250,${(0.1 + 0.2 * noise(i, t * 0.6)) * light})`; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 + (y - sea) * 0.3, y); g.stroke(); }
    const puff = smooth(0.35, 0.95, S) + (h > 16 ? smooth(16, 17, h) * (1 - smooth(17.5, 20, h)) * 0.6 : 0); if (puff > 0.03) { const cw = W * (0.14 + 0.16 * puff), hot = puff > 0.85; if (hot) shaft(g, W * 0.79, H * 0.4, top(W * 0.79) + 4, cw * 0.5, 0.5 * light, 0.06); drawCloud(g, hot ? 'tcu' : 'cu', W * 0.79, H * 0.42, cw, { alpha: clamp(puff * 1.6) * (0.4 + 0.6 * light), h: cw * (0.42 + 0.72 * puff), dark: 0.2 * puff }); drawCloud(g, 'cu', W * 0.62, H * 0.45, cw * 0.55, { alpha: clamp(puff * 1.3) * (0.4 + 0.6 * light), seed: 2 }); }
    ground(g, top, W, H, light, [104, 126, 76]); trees(g, top, coast + 60, W, 40, 7, light); // palm-lined shore
    for (const x of [coast + 26, coast + 40, coast + 58]) { g.strokeStyle = `rgb(${[92, 74, 52].map((v) => v * light)})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x, top(x) + 1); g.quadraticCurveTo(x + 2, top(x) - 10, x - 3 + S * 3, top(x) - 19); g.stroke(); g.strokeStyle = `rgb(${[58, 104, 58].map((v) => v * light)})`; for (let k = 0; k < 6; k++) { const a = k * 1.05; g.beginPath(); g.moveTo(x - 3 + S * 3, top(x) - 19); g.quadraticCurveTo(x - 3 + S * 3 + Math.cos(a) * 6, top(x) - 25 + Math.sin(a) * 3, x - 3 + S * 5 + Math.cos(a) * 11, top(x) - 17 + Math.sin(a) * 4); g.stroke(); } }
    // The cell turns between sea and land.
    const cx = W * 0.47, cy = H * 0.52, rx = W * 0.4, ry = H * 0.3; flow(g, (x, y) => { const a = (x - cx) / rx, b = (y - cy) / ry, q = Math.exp(-((Math.hypot(a, b) - 0.78) ** 2) / 0.1), v = S * W * 0.13, slope = x > W * 0.6 ? -0.36 * smooth(W * 0.6, W * 0.75, x) : 0, low = smooth(0.35, 0.8, b); return [v * b * q * 1.2, -v * a * q * 0.85 * (ry / rx) * 1.5 + v * low * slope * 0.9]; }, { x: W * 0.03, y: H * 0.16, w: W * 0.94, h: H * 0.68, t: env.still ? 4 : t, n: Math.round(W / 5), color: day > 0.4 ? '255,255,255' : '190,220,240', alpha: 0.85 * smooth(0.04, 0.3, Math.abs(S)), tail: 12, width: 1.8 });
    if (Math.abs(S) > 0.12) { const y = sea - 20, d = Math.sign(S), len = W * 0.17 * (0.45 + 0.65 * Math.abs(S)); arrow(g, coast + 10 - (d * len) / 2, y, coast + 10 + (d * len) / 2, y, TONE.amber, 7); }
  },
  labels(/** @type {any} */ s, /** @type {string} */ l) { const es = l === 'es', S = breezeAt(s.hour), T = breeze.land(s.hour); return [{ x: 0.17, y: 0.92, tone: 'blue', text: `${es ? 'Mar' : 'Sea'}: 27 °C` }, { x: 0.8, y: 0.92, tone: T > 28 ? 'amber' : 'blue', text: `${es ? 'Tierra' : 'Land'}: ${nf(T, l)} °C` }, { x: 0.45, y: 0.69, tone: 'amber', text: S > 0.12 ? (es ? 'Brisa del mar' : 'Sea breeze') : S < -0.12 ? (es ? 'Brisa de tierra' : 'Land breeze') : es ? 'Casi en calma' : 'Almost calm' }]; },
};

export const mountain = {
  id: 'mountain',
  controls: [{ key: 'wind', min: 0, max: 45, step: 1, label: L('Viento en la cumbre', 'Wind at the summit'), format: (/** @type {number} */ v) => `${v} kt` }, { key: 'pos', min: 0.06, max: 0.94, step: 0.02, label: L('Posición del avión', 'Aeroplane position'), format: (/** @type {number} */ v, /** @type {string} */ l) => (v < 0.44 ? (l === 'es' ? 'barlovento' : 'windward') : v < 0.52 ? (l === 'es' ? 'cumbre' : 'summit') : l === 'es' ? 'sotavento' : 'leeward') }],
  ridge: (/** @type {number} */ x, /** @type {number} */ W) => { const u = x / W; return 0.5 * Math.exp(-(((u - 0.47) / (u < 0.47 ? 0.2 : 0.115)) ** 2)) + 0.05 * (fbm(u * 9, 4, 5) - 0.4); },
  /** Vertical move of the air that starts at height z (fractions of H). */
  wave: (/** @type {number} */ u, /** @type {number} */ z, /** @type {number} */ wind) => { const up = 0.5 * Math.exp(-(((u - 0.47) / (u < 0.47 ? 0.2 : 0.13)) ** 2)) * Math.exp(-z * 1.7), lee = u > 0.5 ? 0.15 * smooth(14, 40, wind) * Math.sin((u - 0.5) * 21 - 0.4) * Math.exp(-(u - 0.5) * 2.4) * Math.sin(Math.min(1, z * 1.6 + 0.2) * Math.PI) : 0; return up - lee; },
  /** @param {G} g @param {number} W @param {number} H @param {any} s @param {number} t @param {Env} env */
  draw(g, W, H, s, t, env) {
    const base = H * 0.9, top = (/** @type {number} */ x) => base - H * mountain.ridge(x, W), v = s.wind, k = smooth(4, 28, v); paintSky(g, W, H, skyColours(9.5, 0.1)); paintSun(g, W * 0.9, H * 0.1, W * 0.011);
    { const far = (/** @type {number} */ x) => base - H * (0.08 + 0.28 * fbm(x * 0.005 + 20, 6, 5)); g.fillStyle = 'rgba(112,146,170,.55)'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 5) g.lineTo(x, far(x)); g.lineTo(W, H); g.fill(); }
    const rainy = k; if (rainy > 0.1) { shaft(g, W * 0.27, H * 0.44, H * 0.86, W * 0.24, 0.6 * rainy, 0.12); }
    if (rainy > 0.3) rain(g, { x: W * 0.14, y: H * 0.46, w: W * 0.24, h: H * 0.4, t, n: 70 * rainy, slant: 0.2, alpha: 0.34, speed: 330 });
    if (v > 24) for (const [u, z, a] of [[0.655, 0.27, 1], [0.93, 0.29, 0.7]]) drawCloud(g, 'st', W * u, H * z, W * 0.16, { h: H * 0.055, alpha: a * smooth(24, 36, v) });
    ground(g, top, W, H, 1, [92, 122, 74]); { /* the lee side is drier */ g.save(); g.beginPath(); g.moveTo(W * 0.47, H); for (let x = W * 0.47; x <= W; x += 4) g.lineTo(x, top(x)); g.lineTo(W, H); g.clip(); const q = g.createLinearGradient(W * 0.47, 0, W * 0.62, 0); q.addColorStop(0, 'rgba(176,146,84,0)'); q.addColorStop(1, 'rgba(176,146,84,.38)'); g.fillStyle = q; g.fillRect(W * 0.47, 0, W, H); g.restore(); } trees(g, top, 0, W * 0.44, 60, 8); trees(g, top, W * 0.68, W, 10, 6, 1, 3);
    if (k > 0.05) { drawCloud(g, 'cu', W * 0.24, H * 0.46, W * 0.26, { alpha: k, dark: 0.32 }); drawCloud(g, 'sc', W * 0.38, H * 0.425, W * 0.26, { alpha: k, dark: 0.2, h: H * 0.13 }); }
    const speed = v * W * 0.0052, seen = smooth(1, 8, v), field = (/** @type {number} */ x, /** @type {number} */ y) => { const u = x / W, z = clamp((base - y) / H - mountain.ridge(x, W), 0, 1), e = 0.012, w = ((mountain.wave(u + e, z, v) - mountain.wave(u - e, z, v)) / (2 * e)) * (H / W); return [speed, -speed * w * 0.85]; };
    g.save(); g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W + 5; x += 5) g.lineTo(x, top(x) - 1); g.lineTo(W, 0); g.closePath(); g.clip(); flow(g, field, { x: -W * 0.12, y: H * 0.04, w: W * 1.05, h: H * 0.8, t: env.still ? 4 : t, n: Math.round(W / 4), color: '255,255,255', alpha: 0.75 * seen, tail: 15, width: 1.7, life: 4.4 }); g.restore();
    // Rotor under the first wave.
    const rot = smooth(20, 34, v); if (rot > 0.02) { const rx = W * 0.665, ry = base - H * 0.15, R = Math.min(W * 0.075, H * 0.1); g.save(); const q = g.createRadialGradient(rx, ry, 0, rx, ry, R * 1.6); q.addColorStop(0, `rgba(255,110,90,${0.36 * rot})`); q.addColorStop(1, 'rgba(255,110,90,0)'); g.fillStyle = q; g.fillRect(rx - R * 2, ry - R * 2, R * 4, R * 4); g.restore(); flow(g, (x, y) => { const a = x - rx, b = y - ry, m = Math.hypot(a, b) || 1, w = 90 * rot * Math.exp(-(((m - R * 0.6) / (R * 0.5)) ** 2)); return [(b / m) * -w * -1, (-a / m) * w]; }, { x: rx - R * 1.2, y: ry - R * 1.2, w: R * 2.4, h: R * 2.4, t: env.still ? 4 : t, n: 38, color: '255,170,150', alpha: rot, life: 2, seed: 9 }); }
    const u = s.pos, px = u * W, rough = env.still ? 0 : k * (u > 0.52 ? smooth(0.5, 0.6, u) * (1 - smooth(0.85, 1, u)) : 0.12), py = Math.min(H * 0.33, top(px) - 40) + rough * (Math.sin(t * 9) * 3 + Math.sin(t * 14.3) * 3), w = ((mountain.wave(u + 0.012, 0.2, v) - mountain.wave(u - 0.012, 0.2, v)) / 0.024) * k; plane(g, px, py, clamp(W * 0.085, 46, 74), { t, pitch: rough * Math.sin(t * 7) * 5, flip: s.flip }); if (Math.abs(w) > 0.16) { const len = clamp(Math.abs(w) * 34, 16, 58); arrow(g, px, py + (w > 0 ? 22 + len : 24), px, py + (w > 0 ? 22 : 24 + len), w > 0 ? TONE.green : TONE.red, 7); }
  },
  labels(/** @type {any} */ s, /** @type {string} */ l) { const es = l === 'es', out = [{ x: 0.17, y: 0.955, tone: 'cyan', text: es ? 'Barlovento: nubes y lluvia' : 'Windward: cloud and rain' }, { x: 0.8, y: 0.955, tone: 'amber', text: es ? 'Sotavento: seco y turbulento' : 'Lee: dry and turbulent' }]; if (s.wind > 24) out.push({ x: 0.68, y: 0.63, tone: 'red', text: es ? 'Rotor' : 'Rotor' }); return out; },
};

export const front = {
  id: 'front',
  controls: [{ key: 'kind', type: 'seg', label: L('Frente', 'Front'), options: [{ value: 'cold', label: L('Frío', 'Cold') }, { value: 'warm', label: L('Cálido', 'Warm') }] }, { key: 'pos', min: 0.05, max: 0.95, step: 0.01, label: L('Avance del frente', 'Movement of the front'), format: (/** @type {number} */ v, /** @type {string} */ l) => (v < 0.4 ? (l === 'es' ? 'antes de llegar' : 'before it arrives') : v < 0.62 ? (l === 'es' ? 'pasando' : 'passing') : l === 'es' ? 'ya pasó' : 'has passed') }],
  at: 0.56,
  /** @param {G} g @param {number} W @param {number} H @param {any} s @param {number} t @param {Env} env */
  draw(g, W, H, s, t, env) {
    const cold = s.kind !== 'warm', base = H * 0.88, x0 = W * (s.pos * 1.05 - 0.02), top = (/** @type {number} */ x) => base - H * 0.018 * fbm(x * 0.012, 2, 4) * 2, hi = H * 0.16, reach = cold ? W * 0.42 : W * 0.78;
    paintSky(g, W, H, skyColours(10, 0.35));
    /** Edge of the cold air: steep and blunt behind a cold front, a long gentle slope ahead of a warm one. */
    const edge = (/** @type {number} */ x) => { const d = cold ? (x0 - x) / reach : (x - x0) / reach; return d <= 0 ? base : base - (base - hi) * (cold ? Math.min(1, d) ** 0.48 : Math.min(1, d) ** 0.85); };
    const mass = (/** @type {boolean} */ inside) => { g.beginPath(); if (inside) { g.moveTo(cold ? 0 : W, base + 20); for (let i = 0; i <= 120; i++) { const x = cold ? (Math.min(x0, W) * i) / 120 : W - ((W - Math.max(0, x0)) * i) / 120; g.lineTo(x, edge(x)); } g.lineTo(clamp(x0, 0, W), base + 20); } else g.rect(0, 0, W, H); g.closePath(); };
    mass(false); let q = g.createLinearGradient(0, H * 0.1, 0, base); q.addColorStop(0, 'rgba(240,150,80,.05)'); q.addColorStop(1, 'rgba(244,146,80,.36)'); g.fillStyle = q; g.fill(); mass(true); q = g.createLinearGradient(0, hi, 0, base); q.addColorStop(0, 'rgba(60,120,210,.42)'); q.addColorStop(1, 'rgba(40,96,190,.74)'); g.fillStyle = q; g.fill(); g.strokeStyle = 'rgba(190,220,255,.8)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 120; i++) { const x = cold ? x0 - (reach * i) / 120 : x0 + (reach * i) / 120; if (i) g.lineTo(x, edge(x)); else g.moveTo(x, edge(x)); } g.stroke();
    const v = env.still ? 0 : 1; flow(g, (x, y) => { const inCold = y > edge(x), near = Math.exp(-(((x - x0) / (W * 0.13)) ** 2)); if (cold) return inCold ? [W * 0.075, 0] : [W * 0.03 - near * W * 0.03, -near * H * 0.26]; const over = x > x0 && !inCold; return inCold ? [W * 0.02, 0] : [W * 0.075, over ? -((base - hi) / reach) * W * 0.075 * 0.9 : 0]; }, { x: -20, y: H * 0.08, w: W + 20, h: base - H * 0.1, t: v ? t : 4, n: Math.round(W / 6), alpha: 0.7, tail: 11 });
    if (cold) { const w = Math.min(W * 0.34, H * 0.62), cx = x0 + W * 0.035; shaft(g, cx - w * 0.06, base - H * 0.2, base, w * 0.5, 0.85, -0.05, '66,80,102'); drawCloud(g, 'cb', cx, base - H * 0.17, w, { dark: 0.38, h: H * 0.62 }); drawCloud(g, 'tcu', cx + w * 0.44, base - H * 0.17, w * 0.32, { dark: 0.12, h: H * 0.28 }); drawCloud(g, 'cu', cx + w * 0.8, base - H * 0.16, w * 0.24, { seed: 2 }); drawCloud(g, 'cu', cx - w * 0.95, base - H * 0.2, w * 0.2, { seed: 3, alpha: 0.8 }); rain(g, { x: cx - w * 0.26, y: base - H * 0.18, w: w * 0.44, h: H * 0.18, t, n: 90, alpha: 0.4, speed: 380 }); }
    else { const on = (/** @type {number} */ d) => edge(x0 + reach * d); shaft(g, x0 + reach * 0.16, on(0.18) + 6, base, reach * 0.34, 0.72, 0, '78,92,110'); for (const [d, k, w, h, dark, a] of /** @type {[number, string, number, number, number, number][]} */ ([[0.86, 'ci', 0.36, 0, 0, 1], [0.64, 'st', 0.4, 0.05, 0, 0.75], [0.44, 'st', 0.42, 0.09, 0.2, 1], [0.2, 'st', 0.44, 0.17, 0.5, 1], [0.02, 'st', 0.24, 0.07, 0.42, 1]])) drawCloud(g, /** @type {any} */ (k), x0 + reach * d, on(Math.max(0.08, d)) + 5, reach * w, { alpha: a, dark, ...(h ? { h: H * h } : {}) }); rain(g, { x: x0 + reach * 0.02, y: on(0.12), w: reach * 0.3, h: base - on(0.12), t, n: 80, alpha: 0.32, speed: 330 }); }
    ground(g, top, W, H, 0.92); trees(g, top, 0, W, 30, 6);
    // The airport that waits for it.
    const ax = W * front.at, ay = top(ax); g.fillStyle = '#e6ebed'; g.fillRect(ax - 4, ay - 25, 8, 26); g.fillStyle = '#35566a'; g.fillRect(ax - 8, ay - 34, 16, 9); g.fillStyle = '#f3f5f5'; g.fillRect(ax - 9, ay - 36, 18, 3); g.fillStyle = '#b9c4ca'; g.fillRect(ax + 12, ay - 11, 30, 12); g.fillStyle = '#6d7d88'; g.fillRect(ax + 16, ay - 8, 22, 9);
    // Symbol of the chart on the ground.
    g.fillStyle = cold ? '#4b8cf0' : '#ec5b50'; for (let i = 0; i < 3; i++) { const x = x0 - 28 + i * 28, y = base + H * 0.055; g.beginPath(); if (cold) { g.moveTo(x - 9, y); g.lineTo(x + 9, y); g.lineTo(x, y - 13); } else g.arc(x, y, 9, Math.PI, 0); g.fill(); } g.fillRect(x0 - 48, base + H * 0.055, 96, 3);
  },
  labels(/** @type {any} */ s, /** @type {string} */ l) { const es = l === 'es', cold = s.kind !== 'warm', d = s.pos * 1.05 - 0.02 - front.at, T = cold ? mix(27, 19, smooth(-0.05, 0.12, d)) : mix(17, 24, smooth(-0.04, 0.1, d)), p = 1006 + (cold ? 9 : 5) * Math.abs(d) * 1.8; const x = s.pos * 1.05; return [{ x: clamp(cold ? x - 0.26 : x + 0.36, 0.09, 0.9), y: 0.79, tone: 'blue', text: es ? 'Aire frío' : 'Cold air' }, { x: clamp(cold ? x + 0.3 : x - 0.2, 0.1, 0.9), y: 0.72, tone: 'amber', text: es ? 'Aire cálido' : 'Warm air' }, { x: front.at, y: 0.965, tone: 'white', text: `${es ? 'Aeropuerto' : 'Airport'}: ${Math.round(T)} °C · ${Math.round(p)} hPa ${d < 0 ? (es ? 'y bajando' : 'and falling') : es ? 'y subiendo' : 'and rising'}` }]; },
};
