// Clouds painted once, pixel by pixel, and then drawn as pictures: a field of puffs roughened with noise and lit from the
// upper left. Each kind and seed is kept, so moving them costs nothing.
import { clamp, fbm, noise, rng, smooth } from './noise.js';
/** @typedef {'cu'|'tcu'|'cb'|'st'|'sc'|'ci'|'ac'|'fog'} Kind */

/** Size in pixels, noise scale, how deep the light goes and the shape. @type {Record<Kind, { w: number, h: number, scale: number, rough: number, deep: number, soft: number }>} */
const KINDS = {
  cu: { w: 300, h: 180, scale: 0.02, rough: 0.8, deep: 0.075, soft: 0.34 },
  tcu: { w: 280, h: 360, scale: 0.02, rough: 0.85, deep: 0.07, soft: 0.32 },
  cb: { w: 460, h: 460, scale: 0.017, rough: 0.8, deep: 0.065, soft: 0.34 },
  sc: { w: 420, h: 130, scale: 0.018, rough: 1, deep: 0.08, soft: 0.5 },
  st: { w: 480, h: 110, scale: 0.012, rough: 0.8, deep: 0.05, soft: 0.8 },
  ac: { w: 420, h: 120, scale: 0.045, rough: 1.5, deep: 0.05, soft: 0.6 },
  ci: { w: 480, h: 130, scale: 0.012, rough: 1.4, deep: 0, soft: 1 },
  fog: { w: 480, h: 120, scale: 0.009, rough: 0.9, deep: 0.01, soft: 1.2 },
};
/** Outline of a heap of cloud: for a height `v` (0 at the base, 1 at the top), its centre and half width, in parts of the picture. */
const HEAPS = {
  cu: { top: 0.62, seeds: 30, r: [0.09, 0.17], at: (/** @type {number} */ v, /** @type {number} */ k) => [0.5 + 0.05 * Math.sin(k), 0.43 * Math.sqrt(Math.max(0, 1 - v * v * 0.95))] },
  tcu: { top: 0.84, seeds: 44, r: [0.09, 0.17], at: (/** @type {number} */ v, /** @type {number} */ k) => [0.5 + 0.045 * Math.sin(v * 5 + k), 0.3 - 0.17 * v + 0.035 * Math.sin(v * 11 + k)] },
  cb: { top: 0.74, seeds: 62, r: [0.07, 0.13], at: (/** @type {number} */ v, /** @type {number} */ k) => [0.46 + 0.03 * Math.sin(v * 5 + k), 0.25 - 0.1 * v + 0.025 * Math.sin(v * 12 + k)] },
};
const FOOT = { cu: 0.84, tcu: 0.95, cb: 0.95 };
/** Balls of cloud [x, y, z, radius] in pixels: big ones first, then smaller ones on their skin, which make the cauliflower. @param {'cu'|'tcu'|'cb'} kind @param {number} w @param {number} h @param {() => number} r */
function balls(kind, w, h, r) {
  const { top, seeds, r: [small, big], at } = HEAPS[kind], foot = FOOT[kind] * h, k = r() * 6, unit = Math.min(w, h * 1.3);
  /** @type {number[][]} */ const out = [];
  if (kind === 'cu') for (let i = 0; i < 15; i++) { const u = i / 14 - 0.5; out.push([(0.5 + u * 0.72) * w, foot - 2, 6, unit * 0.105 * (1 - Math.abs(u) * 0.5)]); } // a flat base
  for (let i = 0; i < seeds; i++) {
    const v = (i / (seeds - 1)) ** 0.9, [c, half] = at(v, k), q = (small + (big - small) * (1 - v * 0.55) * (0.6 + 0.4 * r())) * unit, side = (r() * 2 - 1);
    out.push([(c + side * Math.max(0, half - (q / w) * 0.75)) * w, foot - q * 0.35 - v * Math.max(0, top * h - q * 1.2), (1 - side * side) * q * 0.7, q]);
  }
  for (const [n, scale] of [[seeds * 5, 0.45], [seeds * 11, 0.22]]) {
    const from = out.length; for (let i = 0; i < n; i++) { const [x, y, z, q] = out[Math.floor(r() * from)], a = r() * Math.PI * 2, b = r() ** 0.7; out.push([x + Math.cos(a) * q * 0.86 * b, y + Math.sin(a) * q * 0.86 * b, z + q * Math.sqrt(1 - 0.74 * b * b) * 0.86, q * scale * (0.7 + r() * 0.6)]); }
  }
  return out;
}
/** @type {Map<string, HTMLCanvasElement>} */
const kept = new Map();
/** A cloud as a picture. `dark` from 0 (fair) to 1 (storm). @param {Kind} kind @param {number} seed @param {number} dark */
export function cloud(kind, seed = 1, dark = 0) {
  const shade = Math.round(clamp(dark) * 4) / 4, key = `${kind}.${seed}.${shade}`, had = kept.get(key); if (had) return had;
  const { w, h, scale, rough, deep, soft } = KINDS[kind], c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), img = g.createImageData(w, h), r = rng(seed * 7919 + kind.charCodeAt(0) * 31 + kind.charCodeAt(1));
  const lit = [255, 253, 249], mid = [206 - 62 * shade, 217 - 60 * shade, 230 - 60 * shade], low = [128 - 72 * shade, 148 - 78 * shade, 178 - 88 * shade], top = 1 - 0.3 * shade, put = (/** @type {number} */ o, /** @type {number} */ m, /** @type {number} */ a) => { for (let k = 0; k < 3; k++) img.data[o + k] = (m > 0.5 ? mid[k] + (lit[k] - mid[k]) * (m * 2 - 1) : low[k] + (mid[k] - low[k]) * m * 2) * top; img.data[o + 3] = 255 * a; };
  const ox = r() * 200, oy = r() * 200;
  if (kind === 'cu' || kind === 'tcu' || kind === 'cb') {
    const H = new Float32Array(w * h).fill(-1e3), bs = balls(kind, w, h, r), foot = FOOT[kind] * h;
    if (kind === 'cb') for (let i = 0; i < 300; i++) { const x = r(), e = Math.abs(x - 0.45) / 0.5, q = (0.045 * (1 - e * 0.72) + 0.012 * r()) * w; bs.push([(0.03 + 0.94 * x) * w, (0.165 + (r() - 0.5) * 0.09 * (1 - e * 0.8) + 0.018 * e) * h, 30 * r() * (1 - e), q]); }
    for (const [cx, cy, cz, q] of bs) for (let y = Math.max(0, Math.ceil(cy - q)); y < Math.min(h, cy + q); y++) for (let x = Math.max(0, Math.ceil(cx - q)); x < Math.min(w, cx + q); x++) { const t = q * q - (x - cx) ** 2 - (y - cy) ** 2; if (t > 0) { const z = cz + Math.sqrt(t), i = y * w + x; if (z > H[i]) H[i] = z; } }
    // Noise bends the balls out of round, and a blur joins them.
    { const from = H.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const wx = (fbm(x * 0.035 + ox, y * 0.035 + oy, 4) - 0.5) * 34 + (noise(x * 0.17 + ox, y * 0.17) - 0.5) * 4, wy = (fbm(x * 0.035 + oy, y * 0.035 + ox + 40, 4) - 0.5) * 34 + (noise(x * 0.17, y * 0.17 + oy) - 0.5) * 4; H[y * w + x] = from[clamp(Math.round(y + wy), 0, h - 1) * w + clamp(Math.round(x + wx), 0, w - 1)]; } }
    // Cover: how much cloud there is around each pixel; noise eats its edge.
    const cover = new Float32Array(w * h); for (let i = 0; i < H.length; i++) cover[i] = H[i] > -900 ? 1 : 0; for (const step of [1, w, 1, w]) { const from = cover.slice(); for (let i = 3 * step; i < cover.length - 3 * step; i++) { let s = 0; for (let k = -3; k <= 3; k++) s += from[i + k * step]; cover[i] = s / 7; } }
    // Light that reaches each point through the cloud above it, on the side of the sun.
    const sun = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = x - 2, b = y - 3; sun[y * w + x] = (a >= 0 && b >= 0 ? sun[b * w + a] : 0) * 0.965 + cover[y * w + x]; }
    const Z = H.map((v) => (v > -900 ? v : 0)); for (const step of [1, w, 1, w]) { const from = Z.slice(); for (let i = 2 * step; i < Z.length - 2 * step; i++) Z[i] = (from[i - 2 * step] + from[i - step] + from[i] + from[i + step] + from[i + 2 * step]) / 5; }
    // The same shape without its detail: it gives the cloud its big lit side and its big shaded side.
    const B = Z.slice(); for (const step of [1, w, 1, w]) { const from = B.slice(), R = 11; for (let i = R * step; i < B.length - R * step; i++) { let t = 0; for (let k = -R; k <= R; k += 2) t += from[i + k * step]; B[i] = t / 12; } }
    const z = (/** @type {number} */ x, /** @type {number} */ y) => Z[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (cover[i] <= 0.02) continue; const n = fbm(x * scale * 3 + ox, y * scale * 3 + oy, 4), fine = fbm(x * scale * 9 + oy, y * scale * 9 + ox, 3);
      const a = smooth(0.2, 1, cover[i] * 1.28 + (n - 0.5) * 1 + (fine - 0.5) * 0.45) * (1 - smooth(foot - 3, foot + 3 + 9 * (n - 0.5), y)); if (a <= 0.004) continue;
      const nx = (z(x - 2, y) - z(x + 2, y)) / 4, ny = (z(x, y - 2) - z(x, y + 2)) / 4, k = 1 / Math.sqrt(nx * nx + ny * ny + 1), l = (-nx * 0.55 - ny * 0.68 + 0.48) * k;
      const bx = (B[i - 6] ?? 0) - (B[i + 6] ?? 0), by = (B[i - 6 * w] ?? 0) - (B[i + 6 * w] ?? 0), big = (-bx * 0.62 - by * 0.6 + 7) / Math.sqrt(bx * bx + by * by + 144);
      const deepIn = Math.exp(-sun[i] * (kind === 'cu' ? 0.05 : 0.034)); put(i * 4, clamp((kind === 'cb' ? 0.16 - 0.3 * smooth(0.25, 0.95, y / h) : -0.06) + 0.3 * clamp(l * 0.75 + 0.3) + 0.52 * clamp(big * 0.85 + 0.12) + 0.3 * deepIn + (fine - 0.5) * 0.12 + (n - 0.5) * 0.12 - 0.2 * smooth(foot * 0.55, foot, y)), a);
    }
  } else {
    const d = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = x / w, v = y / h, e = 1 - (Math.abs(u - 0.5) * 2) ** 2.4, n = kind === 'ci' ? fbm(x * scale * 0.55 + ox + y * 0.012, (y + x * 0.22) * scale * 5 + oy) : fbm(x * scale + ox, y * scale * (kind === 'ac' ? 1.7 : 2.4) + oy);
      const body = kind === 'fog' ? smooth(0.05, 0.65, v) * smooth(1, 0.9, v) : smooth(0.06, 0.55, v) * smooth(0.98, kind === 'ci' ? 0.45 : 0.7, v);
      let f = body * 1.15 * Math.sqrt(Math.max(0, e)) - 0.42 + (n - 0.5) * 2.1 * rough - (1 - e) * 0.55; if (kind === 'st' || kind === 'fog') f += body * 0.42 * e; d[y * w + x] = Math.max(0, f) * smooth(0, 0.1, e) * smooth(0, 0.08, v) * smooth(1, 0.92, v);
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, v = d[i]; if (v <= 0) continue; let s = 0; for (let k = 1; k <= 9; k++) { const a = x - k * 3, b = y - k * 4; if (a < 0 || b < 0) break; s += Math.min(1.1, d[b * w + a]); }
      put(i * 4, clamp(Math.exp(-s * deep * 5) * 1.05 - smooth(0.35, 0.95, y / h) * 0.18 + (fbm(x * 0.05 + oy, y * 0.09 + ox, 3) - 0.5) * 0.35 * (kind === 'fog' ? 0.3 : 1)), smooth(0, soft, v) * (kind === 'ci' ? 0.62 : kind === 'fog' ? 0.85 : 1));
    }
  }
  g.putImageData(img, 0, 0); kept.set(key, c); return c;
}
export const ratio = (/** @type {Kind} */ kind) => KINDS[kind].h / KINDS[kind].w;
/** Draws one with its base at `y`. @param {CanvasRenderingContext2D} g @param {Kind} kind @param {number} x centre @param {number} y base @param {number} w @param {{ h?: number, seed?: number, dark?: number, alpha?: number, flip?: boolean }} [o] */
export function drawCloud(g, kind, x, y, w, { h = w * ratio(kind), seed = 1, dark = 0, alpha = 1, flip = false } = {}) {
  if (alpha <= 0.01 || w < 2) return; const pic = cloud(kind, seed, dark), foot = kind === 'cb' || kind === 'tcu' ? 0.95 : 0.84;
  g.save(); g.globalAlpha *= alpha; g.translate(x, y - h * foot); if (flip) g.scale(-1, 1); g.drawImage(pic, -w / 2, 0, w, h); g.restore();
}
