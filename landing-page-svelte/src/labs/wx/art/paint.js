// Shared strokes of the scenes: sky, moving air, rain, aeroplane, arrows. They draw on a 2D canvas and keep no state, so a
// frame depends only on what it is asked to show and on the time.
import { blend, clamp, fbm, mix, noise, rgb, rng, smooth } from './noise.js';
/** @typedef {CanvasRenderingContext2D} G */
export const TONE = { cyan: '#5fd3ea', green: '#58dd8d', amber: '#f3b04a', red: '#ff7d6e', white: '#eef3f6', blue: '#7db8ff' };

/** Colours of the sky by hour: [zenith, middle, horizon]. */
const HOURS = [
  [0, [7, 13, 30], [12, 24, 46], [24, 40, 62]], [4.6, [10, 18, 40], [26, 38, 66], [62, 62, 84]], [5.6, [38, 66, 112], [122, 122, 150], [246, 176, 122]],
  [7, [52, 110, 168], [122, 172, 208], [232, 222, 200]], [10, [38, 104, 172], [104, 164, 210], [196, 222, 234]], [15, [38, 104, 172], [104, 164, 210], [200, 222, 230]],
  [17, [48, 96, 154], [138, 158, 184], [250, 206, 144]], [18, [30, 46, 88], [108, 82, 110], [244, 138, 88]], [19, [10, 17, 40], [24, 34, 60], [58, 56, 78]], [24, [7, 13, 30], [12, 24, 46], [24, 40, 62]],
];
/** @param {number} hour @param {number} grey 0 clear, 1 overcast @returns {number[][]} */
export function skyColours(hour, grey = 0) {
  let i = 0; while (i < HOURS.length - 2 && hour >= HOURS[i + 1][0]) i++;
  const a = HOURS[i], b = HOURS[i + 1], t = clamp((hour - +a[0]) / (+b[0] - +a[0])), cols = [1, 2, 3].map((k) => blend(/** @type {number[]} */ (a[k]), /** @type {number[]} */ (b[k]), t)), day = daylight(hour);
  return cols.map((c, k) => blend(c, [[118, 130, 142], [150, 161, 170], [184, 193, 198]][k].map((v) => v * (0.16 + 0.84 * day)), grey * 0.86));
}
export const daylight = (/** @type {number} */ hour) => smooth(4.8, 6.8, hour) * (1 - smooth(16.9, 18.7, hour));
/** @param {G} g @param {number} w @param {number} h down to where @param {number[][]} c */
export function paintSky(g, w, h, c, top = 0) { const s = g.createLinearGradient(0, top, 0, h); s.addColorStop(0, rgb(c[0])); s.addColorStop(0.55, rgb(c[1])); s.addColorStop(1, rgb(c[2])); g.fillStyle = s; g.fillRect(0, top, w, h - top); }
/** @param {G} g @param {number} x @param {number} y @param {number} r */
export function paintSun(g, x, y, r, low = 0, alpha = 1) { const s = g.createRadialGradient(x, y, 0, x, y, r * 9); s.addColorStop(0, `rgba(255,${250 - 50 * low},${230 - 110 * low},${0.95 * alpha})`); s.addColorStop(0.1, `rgba(255,${244 - 60 * low},${214 - 120 * low},${0.9 * alpha})`); s.addColorStop(0.13, `rgba(255,${236 - 60 * low},${190 - 100 * low},${0.34 * alpha})`); s.addColorStop(1, 'rgba(255,220,170,0)'); g.fillStyle = s; g.fillRect(x - r * 9, y - r * 9, r * 18, r * 18); }
/** @param {G} g @param {number} w @param {number} h @param {number} alpha */
export function paintStars(g, w, h, alpha, t = 0) { if (alpha < 0.02) return; const r = rng(77); for (let i = 0; i < 90; i++) { const x = r() * w, y = r() ** 1.5 * h, q = 0.5 + r() * 0.9; g.fillStyle = `rgba(232,240,255,${alpha * (0.35 + 0.5 * r()) * (0.8 + 0.2 * Math.sin(t * 1.6 + i * 2.1))})`; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); } }

/**
 * Moving air: short trails that follow `field`. Each one is worked out from its number and the time.
 * @param {G} g @param {(x: number, y: number) => number[]} field speed at a point, in pixels per second
 * @param {{ x: number, y: number, w: number, h: number, t: number, n?: number, life?: number, color?: string, width?: number, alpha?: number, tail?: number, seed?: number }} o
 */
export function flow(g, field, { x, y, w, h, t, n = 90, life = 3.4, color = '255,255,255', width = 1.6, alpha = 0.75, tail = 9, seed = 5 }) {
  const r = rng(seed), dt = 0.075; g.save(); g.lineCap = 'round'; g.lineWidth = width;
  for (let i = 0; i < n; i++) {
    const a = r(), b = r(), p = r(), clock = t / life + p, turn = Math.floor(clock), age = (clock - turn) * life; let px = x + ((a + turn * 0.618) % 1) * w, py = y + ((b + turn * 0.414) % 1) * h;
    const fade = smooth(0, 0.18, age / life) * (1 - smooth(0.7, 1, age / life)); if (fade < 0.02) continue;
    const steps = Math.floor(age / dt), rest = age - steps * dt, pts = [[px, py]];
    for (let k = 0; k <= steps; k++) { const d = k === steps ? rest : dt, [u, v] = field(px, py); px += u * d; py += v * d; pts.push([px, py]); if (pts.length > tail) pts.shift(); }
    for (let k = 1; k < pts.length; k++) { g.strokeStyle = `rgba(${color},${alpha * fade * (k / pts.length) ** 1.4})`; g.beginPath(); g.moveTo(pts[k - 1][0], pts[k - 1][1]); g.lineTo(pts[k][0], pts[k][1]); g.stroke(); }
  }
  g.restore();
}
/** Rain that falls inside a box; `slant` in pixels sideways for each pixel down. @param {G} g @param {{ x: number, y: number, w: number, h: number, t: number, n: number, slant?: number, len?: number, alpha?: number, width?: number, speed?: number, seed?: number }} o */
export function rain(g, { x, y, w, h, t, n, slant = 0, len = 16, alpha = 0.4, width = 1.1, speed = 620, seed = 3 }) {
  const r = rng(seed); g.save(); g.beginPath(); g.rect(x - 60, y, w + 120, h); g.clip(); g.lineCap = 'round';
  for (const near of [0.6, 1]) { g.strokeStyle = `rgba(214,228,238,${alpha * near})`; g.lineWidth = width * near; g.beginPath(); for (let i = 0; i < n / 2; i++) { const a = r(), v = speed * near * (0.85 + 0.3 * r()), d = (r() * (h + len) + t * v) % (h + len) - len, l = len * near, px = x + a * (w + Math.abs(slant) * h) - (slant > 0 ? slant * h : 0) + slant * d; g.moveTo(px, y + d); g.lineTo(px + slant * l, y + d + l); } g.stroke(); }
  g.restore();
}
/** A curtain of rain seen from afar. @param {G} g */
export function shaft(g, /** @type {number} */ x, /** @type {number} */ y0, /** @type {number} */ y1, /** @type {number} */ w, alpha = 0.6, slant = 0, c = '92,110,130') {
  const n = 26; g.save(); for (let i = 0; i < n; i++) { const u = i / (n - 1), a = alpha * Math.sin(u * Math.PI) ** 0.7 * (0.5 + 0.7 * noise(u * 9, 2.5)), px = x + (u - 0.5) * w, s = g.createLinearGradient(0, y0, 0, y1); s.addColorStop(0, `rgba(${c},${a})`); s.addColorStop(1, `rgba(${c},${a * 0.25})`); g.fillStyle = s; g.beginPath(); g.moveTo(px - w / n, y0); g.lineTo(px + w / n, y0); g.lineTo(px + w / n + slant * (y1 - y0), y1); g.lineTo(px - w / n + slant * (y1 - y0), y1); g.fill(); } g.restore();
}
/** How bright the lightning is at a moment: one soft flash every seven seconds, never a strobe. */
export const flash = (/** @type {number} */ t, still = false) => { if (still) return 0; const p = t % 7; return p < 0.09 ? p / 0.09 : p < 0.7 ? ((0.7 - p) / 0.61) ** 2 : 0; };
/** @param {G} g @param {number} x @param {number} y0 @param {number} y1 */
export function bolt(g, x, y0, y1, alpha = 1, seed = 1) {
  if (alpha < 0.03) return; const r = rng(seed + 90), pts = [[x, y0]]; let px = x; for (let i = 1; i <= 9; i++) { px += (r() - 0.5) * (y1 - y0) * 0.16; pts.push([px, mix(y0, y1, i / 9)]); }
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round'; for (const [w, c] of /** @type {[number, string][]} */ ([[11, `rgba(150,180,255,${0.16 * alpha})`], [4.5, `rgba(190,210,255,${0.45 * alpha})`], [1.7, `rgba(255,255,255,${alpha})`]])) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.moveTo(pts[4][0], pts[4][1]); g.lineTo(pts[4][0] + (y1 - y0) * 0.09, pts[6][1]); g.stroke(); }
  g.restore();
}
/** @param {G} g @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 */
export function arrow(g, x0, y0, x1, y1, color = TONE.amber, width = 4, alpha = 1) {
  const a = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0), k = Math.min(width * 3.1, l * 0.55); if (l < 3) return;
  g.save(); g.globalAlpha *= alpha; g.translate(x0, y0); g.rotate(a); g.shadowColor = '#0009'; g.shadowBlur = 5; g.fillStyle = color; g.beginPath(); g.moveTo(0, -width * 0.28); g.lineTo(l - k, -width / 2); g.lineTo(l - k, -k * 0.62); g.lineTo(l, 0); g.lineTo(l - k, k * 0.62); g.lineTo(l - k, width / 2); g.lineTo(0, width * 0.28); g.closePath(); g.fill(); g.restore();
}
/** Ground seen from the side, from the height given by `top` down to the foot of the picture. @param {G} g @param {(x: number) => number} top */
export function ground(g, top, /** @type {number} */ w, /** @type {number} */ h, light = 1, c = [96, 124, 78]) {
  let min = h; const ys = []; for (let x = 0; x <= w + 4; x += 4) { const y = top(x); ys.push(y); min = Math.min(min, y); }
  g.save(); g.beginPath(); g.moveTo(0, h); ys.forEach((y, i) => g.lineTo(i * 4, y)); g.lineTo(w, h); g.closePath(); const s = g.createLinearGradient(0, min, 0, h); s.addColorStop(0, rgb(c.map((v) => v * light * 1.05))); s.addColorStop(0.35, rgb(c.map((v) => v * light * 0.74))); s.addColorStop(1, rgb(c.map((v, i) => [30, 36, 34][i] * (0.35 + 0.65 * light) + v * 0.06))); g.fillStyle = s; g.fill(); g.clip();
  // Folds of the land: each one starts lower and is darker, with its own light edge.
  for (let k = 1; k <= 5; k++) { const y0 = (/** @type {number} */ i) => ys[i] + (h - ys[i]) * (0.05 + 0.15 * k * (0.35 + 1.1 * fbm(i * 0.035 + k * 5.3, k * 2.7, 4))) + 3 * k; g.beginPath(); g.moveTo(0, h); for (let i = 0; i < ys.length; i++) g.lineTo(i * 4, y0(i)); g.lineTo(w + 4, h); g.closePath(); g.fillStyle = `rgba(6,20,18,${0.13 * (0.5 + 0.5 * light)})`; g.fill(); g.strokeStyle = `rgba(236,246,190,${0.1 * light * (1 - k / 7)})`; g.lineWidth = 1; g.stroke(); }
  g.strokeStyle = rgb(c.map((v) => Math.min(255, v * light * 1.5)), 0.75); g.lineWidth = 1.6; g.beginPath(); ys.forEach((y, i) => (i ? g.lineTo(i * 4, y) : g.moveTo(0, y))); g.stroke(); g.restore();
}
/** Trees along a slope. @param {G} g @param {(x: number) => number} top */
export function trees(g, top, /** @type {number} */ x0, /** @type {number} */ x1, n = 20, size = 9, light = 1, seed = 8) { const r = rng(seed), xs = Array.from({ length: n }, () => x0 + r() * (x1 - x0)).sort((a, b) => a - b); for (const x of xs) { const q = size * (0.6 + r() * 0.7), y = top(x) + 1, tone = 0.7 + r() * 0.5; for (const [dx, dy, k, b] of [[0, 0.7, 1, 0.72], [-0.25, 0.95, 0.7, 1.05], [0.35, 0.85, 0.62, 0.86]]) { g.fillStyle = rgb([44 * tone * b * light + 6, 74 * tone * b * light + 8, 46 * tone * b * light + 8]); g.beginPath(); g.arc(x + dx * q, y - dy * q, q * 0.62 * k, 0, 7); g.fill(); } } }

/** Light aeroplane with a high wing, seen from its left side and flying to the right; `size` is its length. @param {G} g @param {number} x @param {number} y @param {number} size @param {{ pitch?: number, t?: number, ice?: number, flip?: boolean, gear?: boolean, stopped?: boolean, light?: number }} [o] pitch in degrees, nose up */
export function plane(g, x, y, size, { pitch = 0, t = 0, ice = 0, flip = false, stopped = false, light = 1 } = {}) {
  const k = size / 100, L = (/** @type {number[]} */ c, a = 1) => rgb(c.map((v) => v * (0.3 + 0.7 * light)), a);
  g.save(); g.translate(x, y); if (flip) g.scale(-1, 1); g.rotate((-pitch * Math.PI) / 180); g.scale(k, k); g.lineJoin = 'round'; g.lineCap = 'round';
  // Far wheel, tailplane behind, fin.
  g.strokeStyle = L([120, 128, 134]); g.lineWidth = 1.6; g.beginPath(); g.moveTo(3, 9); g.lineTo(8, 17); g.stroke(); wheel(9, 18, 3);
  const fin = g.createLinearGradient(-50, -24, -34, 0); fin.addColorStop(0, L([30, 120, 158])); fin.addColorStop(1, L([18, 74, 104])); g.fillStyle = fin; g.beginPath(); g.moveTo(-30, -3); g.lineTo(-38, -7); g.lineTo(-47.5, -21); g.quadraticCurveTo(-49, -23, -52, -22.6); g.lineTo(-54, -21.6); g.lineTo(-50.5, 1); g.closePath(); g.fill(); g.strokeStyle = L([10, 44, 62], 0.7); g.lineWidth = 0.6; g.beginPath(); g.moveTo(-49.5, -21); g.lineTo(-47, -0.5); g.stroke();
  // Fuselage.
  const body = g.createLinearGradient(0, -12, 0, 12); body.addColorStop(0, L([255, 255, 255])); body.addColorStop(0.45, L([232, 238, 242])); body.addColorStop(0.78, L([168, 182, 192])); body.addColorStop(1, L([104, 118, 130]));
  g.beginPath(); g.moveTo(-52, -3.2); g.bezierCurveTo(-36, -4.6, -24, -5.4, -15, -9.6); g.bezierCurveTo(-10, -12.4, 6, -12.8, 10, -11.4); g.lineTo(18.5, -3.6); g.bezierCurveTo(27, -3.4, 36, -2.4, 40.6, 0.2); g.bezierCurveTo(42.4, 1.8, 42, 5.4, 39.5, 6.8); g.bezierCurveTo(32, 9.8, 18, 11.2, 4, 10.8); g.bezierCurveTo(-14, 10, -36, 4.4, -52, 0.6); g.closePath(); g.fillStyle = body; g.fill(); g.save(); g.clip();
  g.fillStyle = L([26, 112, 150]); g.beginPath(); g.moveTo(-54, -1.2); g.bezierCurveTo(-30, 0.6, 0, 3.6, 44, 1.8); g.lineTo(44, 5.4); g.bezierCurveTo(4, 7.6, -28, 3, -54, 0.4); g.fill(); g.fillStyle = L([243, 176, 74]); g.beginPath(); g.moveTo(-54, 0.6); g.bezierCurveTo(-28, 3.8, 4, 8.4, 44, 6.2); g.lineTo(44, 7.2); g.bezierCurveTo(4, 9.6, -28, 4.8, -54, 1); g.fill(); g.restore();
  // Glass.
  const glass = g.createLinearGradient(0, -11, 0, -2); glass.addColorStop(0, L([42, 66, 84])); glass.addColorStop(0.5, L([112, 158, 182])); glass.addColorStop(1, L([56, 88, 108])); g.fillStyle = glass; g.strokeStyle = L([70, 84, 94]); g.lineWidth = 0.7;
  for (const p of [[[10.6, -10.4], [17.6, -3.6], [10.4, -3.2], [8.6, -10.2]], [[7.2, -10], [8.8, -3.2], [-2, -2.8], [-2.4, -10.2]], [[-4, -10.1], [-3.6, -2.9], [-12.6, -4], [-10.4, -9.4]]]) { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fill(); g.stroke(); }
  g.strokeStyle = L([120, 134, 144], 0.8); g.lineWidth = 0.5; g.beginPath(); g.moveTo(9.4, -2.4); g.lineTo(9.6, 7.6); g.lineTo(-1.4, 7.8); g.lineTo(-2.2, -2.4); g.moveTo(20, -3); g.lineTo(20, 9.6); g.stroke();
  // Tailplane, strut and wing.
  g.fillStyle = L([206, 216, 222]); g.beginPath(); g.ellipse(-46, -3.4, 7, 1.15, -0.02, 0, 7); g.fill(); g.strokeStyle = L([190, 202, 210]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(3, 7); g.lineTo(-1, -11); g.stroke();
  const wing = g.createLinearGradient(0, -16, 0, -10); wing.addColorStop(0, L([255, 255, 255])); wing.addColorStop(1, L([138, 152, 164])); g.fillStyle = wing; g.beginPath(); g.moveTo(11.6, -13); g.bezierCurveTo(12, -15.8, 4, -16.6, -4, -14.8); g.lineTo(-13.5, -12); g.lineTo(-13.2, -11.4); g.lineTo(8, -11.4); g.quadraticCurveTo(11.4, -11.6, 11.6, -13); g.fill();
  // Near wheel, nose wheel, propeller.
  g.strokeStyle = L([150, 160, 168]); g.lineWidth = 1.9; g.beginPath(); g.moveTo(-2, 9.6); g.lineTo(-4, 17.5); g.moveTo(27, 8.6); g.lineTo(28, 16.5); g.stroke(); wheel(-4, 18.6, 3.5); wheel(28.4, 17.8, 3.1);
  if (stopped) { g.fillStyle = L([40, 46, 52]); g.beginPath(); g.ellipse(43.4, 3.4, 1, 13.5, 0.12, 0, 7); g.fill(); } else { const v = Math.sin(t * 43) * 0.5 + 0.5; g.fillStyle = `rgba(210,222,230,${0.24 + 0.1 * v})`; g.beginPath(); g.ellipse(43.4, 3.4, 1.7, 14, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,38,44,.4)'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(43.4, 3.4 - 13.6 * v); g.lineTo(43.4, 3.4 + 13.6 * v); g.stroke(); }
  g.fillStyle = L([224, 230, 234]); g.beginPath(); g.moveTo(41, 0.6); g.quadraticCurveTo(46.4, 1.6, 46.6, 3.4); g.quadraticCurveTo(46.4, 5.4, 41, 6.2); g.fill();
  if (ice > 0.02) { g.lineWidth = 0.8 + 2.6 * ice; g.strokeStyle = `rgba(226,246,255,${0.55 + 0.45 * ice})`; g.shadowColor = '#bfeaff'; g.shadowBlur = 6; g.beginPath(); g.moveTo(8, -11.4); g.quadraticCurveTo(12.4, -11.8, 12, -13.6); g.quadraticCurveTo(10, -16, 4, -16); g.moveTo(-38, -7); g.lineTo(-47.5, -21.4); g.moveTo(10.8, -11); g.lineTo(18.4, -3.8); g.moveTo(38, -1); g.quadraticCurveTo(43, 1, 42, 5); g.stroke(); }
  g.restore();
  function wheel(/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ r) { g.fillStyle = L([26, 30, 34]); g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); g.fillStyle = L([176, 186, 194]); g.beginPath(); g.arc(a, b, r * 0.42, 0, 7); g.fill(); }
}
/** Rounded box. @param {G} g */
export const box = (g, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, r = 8) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
export const FONT = "'IBM Plex Sans', system-ui, sans-serif", MONO = "'B612 Mono', ui-monospace, monospace";
