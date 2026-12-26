// The airfield that a report describes, seen from the final approach. Distances are real (metres): hills vanish when the
// visibility says so and hide in the cloud when the ceiling is lower than they are.
import { clamp, fbm, mix, noise, rgb, rng, smooth, blend } from './noise.js';
import { drawCloud, ratio } from './clouds.js';
import { bolt, daylight, flash, FONT, paintSky, paintStars, paintSun, rain, shaft, skyColours, TONE } from './paint.js';
import { nf } from '../lib/text.js';
import { components } from '../lib/wind.js';
import { ceiling, clock, localHour, readMetar, readTaf, STATIONS, storm, tafAt, visWords, weatherWords } from '../lib/metar.js';
/** @typedef {import('../lib/metar.js').Conditions} Conditions */

/** Reports already read. @type {Map<string, any>} */ const read = new Map();
const parsed = (/** @type {string} */ text) => { let v = read.get(text); if (!v) { v = text.startsWith('TAF') ? readTaf(text) : readMetar(text); if (read.size > 60) read.clear(); read.set(text, v); } return v; };
/** What the scene shows: a METAR, an hour of a TAF, or a ceiling and a visibility set by hand. @param {any} s @returns {{ sky: Conditions, hour: number, runway: number, name: string, t?: number, td?: number, maybe?: { type: string, sky: Conditions }[] }} */
export function look(s) {
  const at = (/** @type {string} */ id) => ({ runway: s.runway ?? STATIONS[id]?.runway ?? 70, name: s.name ?? STATIONS[id]?.name ?? '07' });
  if (s.metar) { const m = parsed(s.metar); return { sky: m, hour: localHour(m.hour) + m.minute / 60, t: m.t, td: m.td, ...at(m.station) }; }
  if (s.taf) { const f = parsed(s.taf), now = tafAt(f, Math.floor(s.at + 1e-6)), pick = s.maybe !== false && now.maybe.length && s.worst ? now.maybe[0].sky : now.main; return { sky: pick, hour: localHour(s.at), maybe: now.maybe, ...at(f.station) }; }
  return { sky: { wind: { dir: (70 + 90) % 360, kt: s.cross ?? 5, gust: null }, vis: s.vis >= 10 ? 9999 : Math.round(s.vis * 1000), cavok: false, weather: s.vis < 5 ? ['BR'] : [], clouds: s.ceil >= 9900 ? [] : [{ amount: s.ceil < 1500 ? 'OVC' : 'BKN', ft: s.ceil }] }, hour: s.hour ?? 9, runway: 70, name: '07' };
}
const CAM = 58, FT = 0.3048, HILLS = [{ z: 26000, h: 2100, s: 3, c: [92, 110, 122] }, { z: 13000, h: 1000, s: 7, c: [84, 108, 98] }, { z: 6200, h: 330, s: 11, c: [82, 110, 74] }];
/** Share of the sky that each amount covers. */
const COVER = { FEW: 0.2, SCT: 0.45, BKN: 0.82, OVC: 1, VV: 1 };
/** @type {Map<string, HTMLCanvasElement>} */
const pics = new Map();
/** A range of hills as a picture, 900 wide, lit from the left. */
function range(/** @type {number} */ i, /** @type {number[]} */ fog, /** @type {number} */ haze, /** @type {number} */ light) {
  const key = `${i}.${fog.map((v) => v >> 3)}.${haze.toFixed(2)}.${light.toFixed(1)}`, had = pics.get(key); if (had) return had;
  const W = 900, H = 110, c = document.createElement('canvas'); c.width = W; c.height = H; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), img = g.createImageData(W, H), { s, c: base } = HILLS[i];
  const at = (/** @type {number} */ x, /** @type {number} */ d) => { const v = fbm(x * 0.0062 + s * 9.1 + d * 0.05, s + d * 0.62, 6), ridge = 1 - Math.abs(fbm(x * 0.013 + s * 4, s * 3 + d * 0.9, 5) * 2 - 1); return (0.35 * v + 0.65 * v * ridge * 1.35) * (0.55 + 0.45 * smooth(0, 130, Math.abs(x - 450))); };
  for (let x = 0; x < W; x++) {
    let low = H, peak = H; // walk from near to far slopes: each one shows above the one in front
    for (let k = 0; k <= 64; k++) {
      const d = k / 64, raw = at(x, d) * (0.35 + 0.65 * d ** 0.6), v = raw < 0.46 ? raw : 0.46 + 0.22 * Math.tanh((raw - 0.46) / 0.22), top = H - v * H * 1.42, y = Math.max(0, Math.round(top)); peak = Math.min(peak, top); if (y >= low) continue;
      const slope = (at(x + 3, d) - at(x - 3, d)) * 9 * (i === 2 ? 0.4 : 0.8);
      // The nearest slope is tall: its light fades into the plain, and the woods on it have their own grain.
      for (let yy = y; yy < low; yy++) { const foot = k ? 0 : (yy - y) / (low - y), tone = clamp(0.62 + slope * (1 - foot) + (fbm(x * 0.09, yy * 0.16 + s, 3) - 0.5) * 0.55 + (noise(x * 0.5, yy * 0.5 + s) - 0.5) * 0.12 + d * 0.1 + foot * 0.12, 0.24, 1.28), o = (yy * W + x) * 4; for (let q = 0; q < 3; q++) img.data[o + q] = mix(fog[q], base[q] * tone * light, haze); img.data[o + 3] = 255; }
      low = y;
    }
    const edge = Math.max(0, Math.floor(peak)); if (edge >= low) img.data[(edge * W + x) * 4 + 3] = 255 * (1 - (peak - edge)); else if (low < H) { const o = (edge * W + x) * 4, u = (low * W + x) * 4; for (let q = 0; q < 3; q++) img.data[o + q] = img.data[u + q]; img.data[o + 3] = 255 * (1 - (peak - edge)); }
  }
  g.putImageData(img, 0, 0); if (pics.size > 24) pics.clear(); pics.set(key, c); return c;
}

/** @param {CanvasRenderingContext2D} g @param {number} W @param {number} H @param {any} state see `look` @param {number} t @param {{ still: boolean }} env */
function draw(g, W, H, state, t, env) {
  const s = { ...look(state), focus: state.focus };
  /** @type {Conditions} */ const c = s.sky; const hour = s.hour ?? 10, V = Math.max(60, (c.vis ?? 9999) >= 9999 ? 48000 : /** @type {number} */ (c.vis)), hor = H * (W < H ? 0.6 : 0.585), f = Math.max(W * 0.86, H * 0.95), clouds = c.clouds ?? [], top = ceiling(c), ts = storm(c), wet = c.weather.find((w) => /RA|DZ|TS/.test(w)), heavy = !wet ? 0 : wet[0] === '+' ? 1 : wet[0] === '-' ? 0.3 : 0.6;
  const cover = clouds.reduce((m, x) => Math.max(m, COVER[x.amount]), 0), grey = clamp(smooth(0.5, 1, cover) * (cover > 0.9 ? 0.95 : 0.45) + (ts ? 0.35 : 0) + smooth(6000, 800, V) * 0.7), day = daylight(hour), dim = (V < 1500 ? 0.14 : 0) + (1 - (ts ? 0.42 : 0) - heavy * 0.14 - smooth(0.7, 1, cover) * 0.1) * (0.2 + 0.8 * day), bright = env.still ? 0 : ts ? flash(t) : 0;
  const cols = skyColours(hour, grey).map((k) => k.map((v) => Math.min(255, v * (1 - (ts ? 0.36 : 0) - heavy * 0.1) + bright * 70))), fog = blend(cols[2], [206, 212, 214].map((v) => v * (0.34 + 0.66 * day) * (ts ? 0.72 : 1)), smooth(9000, 1500, V)), clear = (/** @type {number} */ z) => Math.exp((-2.6 * z) / V);
  const X = (/** @type {number} */ x, /** @type {number} */ z) => W / 2 + (f * x) / z, Y = (/** @type {number} */ y, /** @type {number} */ z) => hor - (f * (y - CAM)) / z;
  paintSky(g, W, hor + 2, cols); paintStars(g, W, hor, (1 - day) * (1 - grey), t); if (day > 0.05 && grey < 0.75) paintSun(g, W * 0.16, H * (hour < 9 || hour > 16 ? 0.4 : 0.1), Math.max(9, W * 0.012), hour > 16 || hour < 7 ? 1 : 0, 1 - grey);
  { const s2 = g.createLinearGradient(0, 0, 0, hor); const a = 1 - clear(24000); s2.addColorStop(0, rgb(fog, a * 0.75 * smooth(6000, 700, V))); s2.addColorStop(1, rgb(fog, a)); g.fillStyle = s2; g.fillRect(0, 0, W, hor + 2); }

  // Clouds and hills, from far to near.
  /** @type {{ z: number, paint: () => void }[]} */ const things = HILLS.map((h, i) => ({ z: h.z, paint: () => { const T = Math.round(clear(h.z) * 25) / 25; if (T < 0.01) return; const pic = range(i, fog, T, dim), w = Math.max(W * 1.04, 900), high = (f * h.h) / h.z * 1.15; g.drawImage(pic, W / 2 - w / 2, hor - high + 1, w, high + 1); } }));
  const wind = c.wind ? components(s.runway ?? 70, c.wind.dir ?? 70, c.wind.kt) : { head: 0, cross: 0 };
  clouds.forEach((cl, n) => { if (cl.amount === 'VV') return;
    const h = Math.max(75, cl.ft * FT), part = COVER[cl.amount], full = part > 0.6, kind = full ? (cl.amount === 'BKN' ? 'sc' : 'st') : cl.type === 'TCU' ? 'tcu' : 'cu', dark = clamp((full ? 0.28 : 0.08) + (ts ? 0.55 : 0) + heavy * 0.3 + (cl.ft < 1500 && full ? 0.12 : 0));
    const far = 42000, near = Math.max(260, h * 1.25), rows = full ? 11 : 8, r = rng(41 + n * 17 + cl.ft);
    for (let k = 0; k < rows; k++) {
      const z = far * (near / far) ** (k / (rows - 1)), size = (full ? 5200 : kind === 'tcu' ? 2600 : 2000) * (0.55 + 0.45 * smooth(100, 1200, h)), step = size * (full ? 0.46 : 0.95 / part ** 0.75 / 1.5), half = ((W / 2) * z) / f + size, drift = env.still ? 0 : (-wind.cross * 2.2 * t) % step, seeds = Array.from({ length: Math.min(60, Math.ceil((half * 2) / step) + 2) }, () => [r(), r(), r()]);
      things.push({ z: z + 1, paint: () => { const T = clear(z * 0.8), y = Y(h, z); if (y < -H * 0.6 || T < 0.02) return; const cut = Math.max(0.06, 1 - part);
        seeds.forEach(([a, b, q], i) => { if (!full && (q < 0.25 || (z < 2.4 * h && part < 0.3))) return; if (cl.amount === 'BKN' && q < 0.5) return; const x = X(-half + i * step + drift + (a - 0.5) * step * 0.7, z), w = (f * size * (0.75 + 0.5 * b)) / z; if (x < -w || x > W + w || w < 5) return; drawCloud(g, kind, x, y + (b - 0.5) * w * 0.02, Math.min(w, W * 1.6), { seed: 1 + Math.floor(q * 3), dark, alpha: T * (0.35 + 0.65 * Math.max(0.25, day)), flip: a > 0.5, h: Math.min(w, W * 1.6) * (full ? 0.3 * (1 + 0.5 * smooth(9000, 1500, z)) : ratio(kind)) }); }); } });
    }
    // Overhead, a covered sky is only cloud.
    if (full && cl.amount !== 'VV') things.push({ z: near, paint: () => { const y = Y(h, near * 1.1); if (y < 2) return; const tone = [mix(176, 82, dark), mix(188, 94, dark), mix(202, 108, dark)].map((v) => v * (0.2 + 0.8 * day) + bright * 60), s3 = g.createLinearGradient(0, 0, 0, y); s3.addColorStop(0, rgb(tone, cl.amount === 'BKN' ? 0.1 : 0.96)); s3.addColorStop(0.7, rgb(tone, cl.amount === 'BKN' ? 0.05 : 0.7)); s3.addColorStop(1, rgb(tone, 0)); g.fillStyle = s3; g.fillRect(0, 0, W, y); if (cl.amount !== 'BKN') for (let i = 0; i < 5; i++) drawCloud(g, 'st', W * (0.05 + 0.24 * i), y * 0.5, W * 0.6, { seed: 1 + (i % 3), dark, alpha: 0.4, h: y * 0.7, flip: i % 2 > 0 }); } });
  });
  if (ts) things.push({ z: 5200, paint: () => { const T = Math.max(0.35, clear(2600)), x = W * 0.27, w = f * 0.6, base = hor - H * 0.2; drawCloud(g, 'st', x, base + H * 0.02, w * 0.9, { dark: 1, alpha: 0.8 * T, h: H * 0.13 }); shaft(g, x + w * 0.03, base - 3, hor + 1, w * 0.4, 0.75 * T, 0.12, '62,74,90'); if (bright) { g.save(); g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(x, base - w * 0.2, 0, x, base - w * 0.2, w * 0.5); q.addColorStop(0, `rgba(170,190,255,${0.5 * bright})`); q.addColorStop(1, 'rgba(170,190,255,0)'); g.fillStyle = q; g.fillRect(x - w, base - w, w * 2, w * 2); g.restore(); bolt(g, x + w * 0.05, base - 4, hor, bright, Math.floor(t / 7)); } } });
  things.sort((a, b) => b.z - a.z).forEach((x) => x.paint());

  land(); runway(); lamps();
  sock();
  if (heavy) { rain(g, { x: 0, y: 0, w: W, h: H, t, n: Math.round((60 + 260 * heavy) * clamp(W / 420, 0.8, 2.4)), slant: clamp(-wind.cross * 0.02, -0.5, 0.5), len: 13 + 16 * heavy, alpha: 0.16 + 0.24 * heavy, speed: 700 + 260 * heavy }); g.fillStyle = `rgba(150,164,174,${0.07 * heavy})`; g.fillRect(0, 0, W, H); }
  // Fog reaches the eye.
  if (V < 5200) { const a = smooth(5200, 200, V); for (let i = 0; i < 5; i++) { const w = W * 1.15, x = ((i * 0.37 + (env.still ? 0 : t * 0.006 * (1 + i * 0.3))) % 1.5 - 0.25) * W; drawCloud(g, 'fog', x, hor + H * (0.06 + 0.085 * i), w, { alpha: a * 0.6 * (0.25 + 0.75 * day), seed: 1 + (i % 3), h: H * 0.3 }); } g.fillStyle = rgb(fog, smooth(1600, 100, V) * 0.62); g.fillRect(0, 0, W, H); }
  if (s.focus === 'wind') arrows(); if (s.focus === 'vis') posts();

  function land() {
    const sg = g.createLinearGradient(0, hor, 0, H), grass = [84, 116, 66].map((v) => v * dim * 1.12); for (let i = 0; i <= 10; i++) { const u = (i / 10) ** 1.6, z = (f * CAM) / Math.max(1, u * (H - hor)); sg.addColorStop(u, rgb(blend(fog, grass.map((v) => v * (1 - u * 0.22)), clear(Math.min(z, 6200))))); } g.fillStyle = sg; g.fillRect(0, hor, W, H - hor);
    // Fields and mown strips.
    const r = rng(12); for (let i = 0; i < 34; i++) { const z = 900 * 14 ** r(), side = r() < 0.5 ? -1 : 1, x = side * (150 + r() * z * 0.75), w = 160 + r() * 620, d = z * (0.12 + r() * 0.2), tone = [[118, 132, 70], [66, 100, 58], [134, 126, 82], [82, 118, 72], [96, 112, 62]][Math.floor(r() * 5)], T = clear(z); g.fillStyle = rgb(blend(fog, tone.map((v) => v * dim), T), 0.62); g.beginPath(); g.moveTo(X(x, z), Y(0, z)); g.lineTo(X(x + side * w, z), Y(0, z)); g.lineTo(X(x + side * w * 1.05, z + d), Y(0, z + d)); g.lineTo(X(x, z + d), Y(0, z + d)); g.fill(); }
    for (let i = 0; i < 26; i++) { const z = 260 * 1.13 ** i; if (i % 2) continue; g.fillStyle = `rgba(255,255,220,${0.05 * dim})`; g.beginPath(); g.moveTo(0, Y(0, z)); g.lineTo(W, Y(0, z)); g.lineTo(W, Y(0, z * 1.13)); g.lineTo(0, Y(0, z * 1.13)); g.fill(); }
    { const r2 = rng(5); g.lineWidth = 1; for (let i = 0; i < 420; i++) { const u = r2() ** 0.7, y = hor + 14 + u * (H - hor), x = r2() * W, q = 1.5 + u * 6; g.strokeStyle = r2() < 0.5 ? `rgba(20,44,20,${0.16 * u})` : `rgba(210,226,140,${0.13 * u * dim})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r2() - 0.5) * 3, y - q); g.stroke(); } }
    // Trees in belts, taxiway, hangars and tower.
    for (const [z0, x0, x1, n, h] of [[7200, -5200, 5200, 150, 17], [4300, -3000, -260, 80, 16], [4000, 420, 3000, 70, 16], [2100, -1500, -330, 46, 13]]) { const T = clear(z0), rr = rng(z0); for (let i = 0; i < n; i++) { const x = X(mix(x0, x1, rr()), z0), q = (f * h * (0.6 + rr() * 0.7)) / z0, y = Y(0, z0) + rr() * 2, a = 0.75 + rr() * 0.5; if (x < -20 || x > W + 20) continue; g.fillStyle = rgb(blend(fog, [40 * a, 66 * a, 40 * a].map((v) => v * dim), T)); g.beginPath(); g.arc(x, y - q * 0.45, q * 0.62, 0, 7); g.fill(); g.fillStyle = rgb(blend(fog, [66 * a, 96 * a, 54 * a].map((v) => v * dim), T), 0.8); g.beginPath(); g.arc(x - q * 0.16, y - q * 0.62, q * 0.36, 0, 7); g.fill(); } }
    const q = (/** @type {number[][]} */ p, /** @type {number[]} */ col, /** @type {number} */ z) => { g.fillStyle = rgb(blend(fog, col.map((v) => v * dim), clear(z))); g.beginPath(); p.forEach(([x, y, zz], i) => (i ? g.lineTo(X(x, zz), Y(y, zz)) : g.moveTo(X(x, zz), Y(y, zz)))); g.closePath(); g.fill(); };
    q([[95, 0, 520], [112, 0, 520], [112, 0, 3000], [95, 0, 3000]], [96, 100, 102], 1200); q([[112, 0, 1500], [330, 0, 1500], [360, 0, 2350], [112, 0, 2350]], [112, 116, 116], 1900);
    for (const [x, z, w] of [[250, 2250, 70], [340, 2250, 70], [430, 2250, 60]]) { q([[x, 0, z], [x + w, 0, z], [x + w, 13, z], [x + w / 2, 19, z], [x, 13, z]], [198, 206, 210], z); q([[x + 8, 0, z], [x + w - 8, 0, z], [x + w - 8, 10, z], [x + 8, 10, z]], [92, 106, 118], z); }
    q([[196, 0, 2200], [208, 0, 2200], [207, 36, 2200], [197, 36, 2200]], [212, 216, 214], 2200); q([[191, 36, 2200], [213, 36, 2200], [216, 46, 2200], [188, 46, 2200]], [64, 96, 112], 2200); q([[187, 46, 2200], [217, 46, 2200], [212, 50, 2200], [192, 50, 2200]], [226, 228, 226], 2200);
  }
  function runway() {
    const z0 = 330, z1 = 2900, hw = 23, p = (/** @type {number} */ x, /** @type {number} */ z) => [X(x, z), Y(0, z)], T = clear(900);
    const s4 = g.createLinearGradient(0, Y(0, z1), 0, Y(0, z0)); s4.addColorStop(0, rgb(blend(fog, [98, 102, 106].map((v) => v * dim), clear(z1)))); s4.addColorStop(1, rgb(blend(fog, [58, 62, 67].map((v) => v * dim), clear(z0)))); g.fillStyle = s4; g.beginPath(); [p(-hw - 6, z0), p(hw + 6, z0), p(hw + 6, z1), p(-hw - 6, z1)].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill();
    if (heavy > 0.2) { const s5 = g.createLinearGradient(0, Y(0, z1), 0, Y(0, z0)); s5.addColorStop(0, `rgba(210,222,230,${0.3 * heavy})`); s5.addColorStop(1, 'rgba(210,222,230,0)'); g.fillStyle = s5; g.fill(); }
    const mark = (/** @type {number} */ x0, /** @type {number} */ x1, /** @type {number} */ a, /** @type {number} */ b, k = 1) => { g.fillStyle = rgb(blend(fog, [236, 238, 236].map((v) => v * Math.min(1, dim * 1.15)), clear(a) * k)); g.beginPath(); [p(x0, a), p(x1, a), p(x1, b), p(x0, b)].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
    // Rubber left by the wheels.
    for (const x of [-5, 5]) { const s6 = g.createLinearGradient(0, Y(0, 1100), 0, Y(0, 520)); s6.addColorStop(0, 'rgba(18,20,22,0)'); s6.addColorStop(0.5, `rgba(18,20,22,${0.4 * T})`); s6.addColorStop(1, 'rgba(18,20,22,0)'); g.fillStyle = s6; g.beginPath(); [p(x - 2.5, 520), p(x + 2.5, 520), p(x + 2.5, 1100), p(x - 2.5, 1100)].forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.fill(); }
    mark(-hw, -hw + 0.9, z0, z1); mark(hw - 0.9, hw, z0, z1); for (let i = 0; i < 8; i++) { const x = (i < 4 ? -20.5 : 4) + (i % 4) * 4.4; mark(x, x + 2, 340, 372); }
    for (let z = 455; z < 2700; z += 60) mark(-0.55, 0.55, z, z + 34); mark(-11.5, -5.5, 690, 750); mark(5.5, 11.5, 690, 750); for (const z of [545, 850]) for (const x of [7, 10, 13]) { mark(-x - 1.6, -x, z, z + 24); mark(x, x + 1.6, z, z + 24); }
    g.save(); const y0 = Y(0, 390), y1 = Y(0, 432), size = (f * 21) / 405; g.translate(W / 2, (y0 + y1) / 2); g.scale(1, (y0 - y1) / (size * 0.72)); g.font = `700 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = rgb(blend(fog, [236, 238, 236].map((v) => v * Math.min(1, dim * 1.15)), T)); g.fillText(s.name ?? '07', 0, size * 0.04); g.restore();
  }
  function lamps() {
    const on = Math.max(1 - day, smooth(6000, 1200, V), ts ? 0.7 : 0, heavy * 0.6); if (on < 0.05) return; g.save(); g.globalCompositeOperation = 'lighter';
    for (let z = 2880; z >= 330; z -= 60) for (const x of [-26, 26]) { const T = Math.min(1, Math.exp((-1.5 * z) / V)) * on; if (T < 0.03) continue; const a = X(x, z), b = Y(1, z), q = clamp((f * 1.4) / z, 1, 4.5), s7 = g.createRadialGradient(a, b, 0, a, b, q * 4); s7.addColorStop(0, `rgba(255,244,214,${T})`); s7.addColorStop(0.25, `rgba(255,232,180,${0.55 * T})`); s7.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = s7; g.fillRect(a - q * 4, b - q * 4, q * 8, q * 8); }
    for (let i = 0; i < 4; i++) { const gap = Math.max(8, (f * 6) / 560), a = X(-44, 560) - i * gap, b = Y(1, 560), red = i < 2, s8 = g.createRadialGradient(a, b, 0, a, b, gap * 0.48); const c8 = red ? '255,64,44' : '255,255,245'; s8.addColorStop(0, `rgba(${c8},${on})`); s8.addColorStop(0.5, `rgba(${c8},${on})`); s8.addColorStop(1, `rgba(${c8},0)`); g.fillStyle = s8; g.fillRect(a - gap, b - gap, gap * 2, gap * 2); }
    g.restore();
  }
  /** The windsock is drawn larger than it is, so that it can be read on a phone. */
  function sock() {
    if (!c.wind) return; const k = Math.max(0.62, Math.min(1.25, Math.min(W, H * 1.3) / 700)), x = W * (W < H ? 0.84 : 0.8), y = hor + (H - hor) * 0.52, high = 104 * k, kt = c.wind.kt, gust = c.wind.gust ? (env.still ? 0 : Math.max(0, Math.sin(t * 0.9)) ** 3 * (c.wind.gust - kt)) : 0, v = kt + gust, vary = c.wind.dir === null ? 1.1 : 0.05 + (c.wind.gust ? 0.1 : 0);
    const rel = (((c.wind.dir ?? 40) + 180 - (s.runway ?? 70)) * Math.PI) / 180 + (env.still ? 0 : Math.sin(t * 0.7) * vary + Math.sin(t * 2.3) * vary * 0.3), lift = smooth(0, 15, v), droop = (1 - lift) * 1.35, L = 88 * k, n = 34;
    g.strokeStyle = '#0005'; g.lineWidth = 5 * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 34 * k, y + 9 * k); g.stroke();
    const pole = g.createLinearGradient(x - 2.4 * k, 0, x + 2.4 * k, 0); pole.addColorStop(0, rgb([246, 248, 248].map((q) => q * (0.4 + 0.6 * dim)))); pole.addColorStop(1, rgb([140, 150, 156].map((q) => q * (0.4 + 0.6 * dim)))); g.fillStyle = pole; g.fillRect(x - 2.2 * k, y - high, 4.4 * k, high); g.fillStyle = rgb([210, 84, 50].map((q) => q * (0.4 + 0.6 * dim))); for (const q of [0.2, 0.6]) g.fillRect(x - 2.2 * k, y - high * (q + 0.2), 4.4 * k, high * 0.2);
    /** Points along the cloth: it hangs more towards its tip, and flutters. */ const pts = []; let a = 0, b = 0, d = 0; for (let i = 0; i <= n; i++) { const u = i / n, bend = Math.min(1.5, droop * (0.55 + 0.6 * u)) + (env.still ? 0 : Math.sin(t * (4 + v * 0.35) - u * 6) * 0.1 * u * lift), side = rel + (env.still ? 0 : Math.sin(t * (3.4 + v * 0.3) - u * 5) * 0.07 * u); pts.push([a, b, d, Math.sin(side) * Math.cos(bend), Math.sin(bend), Math.cos(side) * Math.cos(bend), (13.5 - 7.5 * u) * k, u]); a += (Math.sin(side) * Math.cos(bend) * L) / n; b += (Math.sin(bend) * L) / n; d += (Math.cos(side) * Math.cos(bend) * L) / n; }
    const rings = pts.map((p) => ({ x: x + p[0], y: y - high + p[1] + p[2] * -0.1, along: Math.atan2(p[4] - p[5] * 0.1, p[3]), thin: Math.min(1, Math.abs(p[5]) + 0.06), r: p[6], u: p[7], z: p[2] })); if (rings[n].z > rings[0].z) rings.sort((p, q) => q.z - p.z);
    for (const p of rings) { const red = Math.floor(p.u * 5 - 1e-6) % 2 === 0, col = (red ? [240, 98, 44] : [246, 244, 238]).map((q) => q * (0.36 + 0.64 * dim)), s9 = g.createLinearGradient(-p.r, -p.r, p.r, p.r); s9.addColorStop(0, rgb(col.map((q) => Math.min(255, q * 1.12)))); s9.addColorStop(1, rgb(col.map((q) => q * 0.58))); g.save(); g.translate(p.x, p.y); g.rotate(p.along); g.beginPath(); g.ellipse(0, 0, Math.max(1.6, p.r * p.thin), p.r, 0, 0, 7); g.rotate(-p.along); g.fillStyle = s9; g.fill(); g.restore(); }
    const mouth = rings.find((p) => p.u === 0); if (mouth && Math.cos(rel) > 0) { /* its mouth faces us */ g.save(); g.translate(mouth.x, mouth.y); g.rotate(mouth.along); g.beginPath(); g.ellipse(0, 0, mouth.r * mouth.thin * 0.86, mouth.r * 0.86, 0, 0, 7); g.fillStyle = 'rgba(60,20,8,.72)'; g.fill(); g.restore(); }
  }
  /** Arrows laid on the ground: from where the wind comes, and longer the harder it blows. */
  function arrows() {
    if (!c.wind || !c.wind.kt) return; const dir = ((c.wind.dir ?? 70) + 180 - (s.runway ?? 70)) * (Math.PI / 180), ux = Math.sin(dir), uz = Math.cos(dir), len = Math.min(82, 48 + c.wind.kt * 0.9); g.save(); g.fillStyle = 'rgba(243,176,74,.92)'; g.strokeStyle = 'rgba(32,19,0,.55)'; g.lineWidth = 1;
    { // One big arrow on the axis, in front of the threshold.
      const fits = (f * CAM) / Math.max(20, H - 12 - hor) + 52, z0 = Math.max(232, fits), x0 = z0 > 290 ? -0.27 * z0 : 0, slide = env.still ? 0 : Math.sin(t * 1.6) * 3, fade = 1, at = (/** @type {number} */ along, /** @type {number} */ across) => { const x = x0 + ux * (along + slide) + uz * across, z = z0 + (uz * along - ux * across + uz * slide) * 1.5; return [X(x, z), Y(1.5, z)]; }; g.globalAlpha = clamp(fade); g.beginPath(); [[-len / 2, -4], [len / 2 - 22, -5], [len / 2 - 22, -14], [len / 2, 0], [len / 2 - 22, 14], [len / 2 - 22, 5], [-len / 2, 4]].forEach(([p, q], i) => { const [a, b] = at(p, q); if (i) g.lineTo(a, b); else g.moveTo(a, b); }); g.closePath(); g.fill(); g.stroke(); }
    g.restore();
  }
  /** Lines on the ground at known distances; the ones with no room for their number are left out. */
  function posts() {
    g.save(); g.font = `600 ${W < 520 ? 12 : 13}px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; const x = W * 0.045, used = /** @type {number[]} */ ([]);
    // First the one nearest to what the report says.
    for (const km of [1, 2, 5, 10].sort((a, b) => Math.abs(Math.log((a * 1000) / V)) - Math.abs(Math.log((b * 1000) / V)))) {
      const z = km * 1000, y = Y(0, z), yy = km === 1 ? y + 10 : km === 10 ? y - 10 : y; if (used.some((u) => Math.abs(u - yy) < 20)) continue; used.push(yy); const seen = z <= V, w = g.measureText(`${km} km`).width + 12;
      g.strokeStyle = seen ? 'rgba(88,221,141,.95)' : 'rgba(255,125,110,.8)'; g.setLineDash(seen ? [] : [4, 5]); g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, y); g.lineTo(W * 0.4, y); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(11,15,18,.86)'; g.beginPath(); g.roundRect(x, yy - 9, w, 18, 5); g.fill(); g.fillStyle = seen ? TONE.green : TONE.red; g.fillText(`${km} km`, x + 6, yy + 0.5);
    }
    g.restore();
  }
}

const L = (/** @type {string} */ es, /** @type {string} */ en) => ({ es, en });
export const airfield = {
  id: 'airfield', draw,
  /** @param {any} s @param {'es'|'en'} lang */
  labels(state, lang, W = 800, H = 600) {
    const s = { ...look(state), focus: state.focus };
    /** @type {Conditions} */ const c = s.sky, es = lang === 'es', out = [], top = ceiling(c), focus = s.focus;
    if (focus === 'wind' && c.wind) { const w = c.wind, /* the arrow lies below */ k = components(s.runway ?? 70, w.dir ?? 70, w.kt), side = Math.abs(k.cross) > Math.abs(k.head); out.push({ x: 0.5, y: 0.07, tone: 'amber', text: w.dir === null ? (es ? `Variable, ${w.kt} kt` : `Variable, ${w.kt} kt`) : !w.kt ? (es ? 'En calma' : 'Calm') : `${String(w.dir).padStart(3, '0')}°, ${w.kt} kt: ${side ? (k.cross > 0 ? (es ? 'llega por la derecha' : 'from the right') : es ? 'llega por la izquierda' : 'from the left') : k.head > 0 ? (es ? 'viene de frente' : 'headwind') : es ? 'viene de cola' : 'tailwind'}` }); }
    void W; if (focus === 'vis') out.push({ x: 0.5, y: H < 260 ? 0.07 : 0.93, tone: (c.vis ?? 9999) < 1500 ? 'red' : (c.vis ?? 9999) < 5000 ? 'amber' : 'green', text: `${es ? 'Se ve hasta' : 'You can see up to'} ${visWords(c.vis ?? 9999, lang)}` });
    if (focus === 'cloud') { const list = c.clouds ?? []; list.forEach((x, i) => out.push({ x: 0.03, y: 0.3 + 0.1 * (list.length - 1 - i) - 0.05 * (list.length - 1), side: 'left', tone: x.ft === top ? 'amber' : 'white', text: `${x.amount} · ${nf(x.ft, lang)} ft${x.ft === top ? (es ? ': es el techo' : ': the ceiling') : ''}` })); if (list.length && !Number.isFinite(top)) out.push({ x: 0.5, y: 0.93, tone: 'green', text: es ? 'No hay techo: queda más de medio cielo libre' : 'No ceiling: more than half of the sky is open' }); }
    if (focus === 'weather') c.weather.forEach((w, i) => out.push({ x: 0.5, y: 0.93 - i * 0.09, tone: 'amber', text: weatherWords(w, lang).replace(/^./, (x) => x.toUpperCase()) }));
    if (state.maybe !== false && s.maybe?.length && !state.worst) out.push({ x: 0.5, y: 0.93, tone: 'amber', text: es ? 'A ratos puede estar peor: míralo con «lo peor»' : 'At times it may be worse: see it with “the worst”' });
    if (focus === 'temp' && s.t !== undefined) out.push({ x: 0.5, y: 0.93, tone: 'amber', text: es ? `Diferencia de ${s.t - s.td} °C: ${s.t - s.td <= 2 ? 'aire casi saturado' : 'aire sin saturar'}` : `${s.t - s.td} °C apart: ${s.t - s.td <= 2 ? 'the air is almost saturated' : 'the air is not saturated'}` });
    return out;
  },
  /** The report under the picture: its groups, and which ones count at the hour shown. @param {any} s */
  report(s) {
    const text = s.metar ?? s.taf; if (!text || s.hide) return null; const p = parsed(text); if (s.metar) return p.groups.map((/** @type {any} */ g) => ({ ...g, on: true }));
    const at = Math.floor(s.at + 1e-6), out = []; const head = p.groups.length - p.changes.reduce((/** @type {number} */ n, /** @type {any} */ c) => n + 1 + (c.type.includes(' ') ? 1 : 0) + c.groups.length, 0);
    let on = true, k = -1; for (let i = 0; i < p.groups.length; i++) { const g = p.groups[i]; if (i >= head && g.kind === 'change' && !(g.text === 'TEMPO' && p.groups[i - 1].text.startsWith('PROB'))) { k++; const c = p.changes[k]; on = c.type === 'BECMG' ? at >= c.from : at >= c.from && at < c.to; } out.push({ ...g, on, start: i >= head && g.kind === 'change' && !(g.text === 'TEMPO' && p.groups[i - 1].text.startsWith('PROB')) }); }
    return out;
  },
  controls(/** @type {any} */ s) {
    if (s.taf) { const f = parsed(s.taf); return [{ key: 'at', min: f.from, max: f.to - 1, step: 1, label: L('Hora del pronóstico', 'Hour of the forecast'), format: (/** @type {number} */ v) => `${clock(v)} UTC · ${clock(localHour(v))} local` }, { key: 'worst', type: 'seg', label: L('Se muestra', 'Shown'), options: [{ value: false, label: L('Lo que domina', 'What prevails') }, { value: true, label: L('Lo peor posible', 'The worst that may come') }] }]; }
    if (s.metar) return [];
    return [{ key: 'ceil', min: 300, max: 10000, step: 100, label: L('Techo', 'Ceiling'), format: (/** @type {number} */ v, /** @type {string} */ l) => (v >= 9900 ? (l === 'es' ? 'sin techo' : 'no ceiling') : `${nf(Math.round(v / 100) * 100, l)} ft`) }, { key: 'vis', min: 1, max: 10, step: 0.5, label: L('Visibilidad', 'Visibility'), format: (/** @type {number} */ v, /** @type {string} */ l) => (v >= 10 ? (l === 'es' ? '10 km o más' : '10 km or more') : `${String(Math.round(v * 2) / 2).replace('.', l === 'es' ? ',' : '.')} km`) }, { key: 'cross', min: 0, max: 25, step: 1, label: L('Viento cruzado', 'Crosswind'), format: (/** @type {number} */ v) => `${v} kt` }];
  },
};
