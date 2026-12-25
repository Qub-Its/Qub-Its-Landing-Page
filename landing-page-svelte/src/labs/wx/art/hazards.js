// What a pilot stays away from: storm, microburst, ice, fog, and low cloud over rising ground.
import { blend, clamp, fbm, mix, noise, rgb, smooth } from './noise.js';
import { drawCloud } from './clouds.js';
import { arrow, bolt, daylight, flash, flow, ground, paintSky, paintStars, paintSun, plane, rain, shaft, skyColours, TONE, trees } from './paint.js';
import { scale } from './section.js';
import { nf } from '../lib/text.js';
import { clock } from '../lib/metar.js';
import { humidity } from '../lib/air.js';
/** @typedef {CanvasRenderingContext2D} G */
/** @typedef {{ still: boolean, lang?: string }} Env */
const L = (/** @type {string} */ es, /** @type {string} */ en) => ({ es, en });

export const cell = {
  id: 'cell',
  controls: [{ key: 'min', min: 0, max: 60, step: 1, label: L('Minutos desde que nació', 'Minutes since it was born'), format: (/** @type {number} */ v) => `${v} min` }],
  stage: (/** @type {number} */ m) => (m < 19 ? 0 : m < 42 ? 1 : 2),
  /** Strength of the rising and of the falling air. */
  drafts: (/** @type {number} */ m) => ({ up: smooth(0, 10, m) * (1 - smooth(34, 46, m)), down: smooth(14, 24, m) * (1 - 0.65 * smooth(48, 60, m)) }),
  /** @param {G} g @param {number} W @param {number} H @param {any} s @param {number} t @param {Env} env */
  draw(g, W, H, s, t, env) {
    const m = s.min, Y = (/** @type {number} */ ft) => H * (0.9 - 0.86 * (ft / 50000)), { up, down } = cell.drafts(m), old = smooth(42, 60, m), top = (/** @type {number} */ x) => H * (0.9 - 0.03 * fbm(x * 0.007, 3, 4)), x = W * 0.5, cw = Math.min(W * 0.72, H * 0.86), grown = smooth(0, 24, m), high = Y(4000) - Y(mix(9000, 43000, grown)), lit = env.still ? 0 : flash(t) * smooth(16, 22, m) * (1 - smooth(44, 56, m));
    paintSky(g, W, H, skyColours(15, 0.12 + 0.3 * grown).map((c) => c.map((v) => v * (1 - 0.18 * down)))); paintSun(g, W * 0.1, H * 0.12, W * 0.011, 0, 1 - 0.5 * grown);
    g.strokeStyle = 'rgba(160,220,255,.65)'; g.setLineDash([7, 6]); g.beginPath(); g.moveTo(0, Y(16000)); g.lineTo(W, Y(16000)); g.stroke(); g.setLineDash([]);
    if (down > 0.05) { shaft(g, x, Y(4400), top(x) + 6, cw * 0.46 * (0.7 + 0.3 * down), 0.95 * down, 0, '58,72,94'); }
    // The tower turns into a storm with its anvil little by little.
    const ripe = smooth(12, 21, m), young = 1 - smooth(0.45, 1, ripe);
    if (young > 0.01) { drawCloud(g, 'tcu', x, Y(4000), Math.min(cw * mix(0.26, 0.62, grown), high * 1.3), { h: high, dark: 0.1 + 0.2 * grown, alpha: young }); drawCloud(g, 'cu', x - cw * 0.24, Y(4000), cw * 0.24, { seed: 2, dark: 0.08, alpha: young }); drawCloud(g, 'cu', x + cw * 0.25, Y(4000), cw * 0.2, { seed: 3, dark: 0.05, alpha: young }); }
    if (ripe > 0.01) { drawCloud(g, 'cb', x, Y(4000), cw * mix(0.7, 1.06, smooth(12, 40, m)), { h: high, dark: 0.32 - 0.22 * old, alpha: smooth(0, 0.6, ripe) * (1 - 0.36 * old) }); if (old < 0.7) drawCloud(g, 'sc', x - cw * 0.02, Y(3200), cw * 0.62, { dark: 0.6, alpha: 0.8 * (1 - old) * ripe, h: H * 0.07 }); }
    if (lit > 0.02) { g.save(); g.globalCompositeOperation = 'lighter'; const q = g.createRadialGradient(x - cw * 0.04, Y(17000), 0, x - cw * 0.04, Y(17000), cw * 0.42); q.addColorStop(0, `rgba(176,196,255,${0.6 * lit})`); q.addColorStop(1, 'rgba(176,196,255,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.restore(); bolt(g, x + cw * 0.09, Y(4200), top(x), lit, Math.floor(t / 7)); }
    if (down > 0.05) rain(g, { x: x - cw * 0.22, y: Y(4000), w: cw * 0.44, h: top(x) - Y(4000) + 4, t, n: 190 * down, alpha: 0.45, speed: 420, len: 13 });
    const wide = cw * mix(0.17, 0.1, ripe), warm = x + cw * 0.04 * ripe, at = env.still ? 4 : t, box = { x: x - cw * 0.3, w: cw * 0.6, y: Y(4000) - high * 0.94, h: high * 0.94 + (Y(0) - Y(4000)) - 8 };
    if (up > 0.03) flow(g, (px, py) => { const c = warm, k = Math.exp(-(((px - c) / wide) ** 2)), low = smooth(Y(9000), Y(0), py); const roof = Y(4000) - high * 0.9, near = 1 - smooth(roof, roof + H * 0.13, py); return [-(px - c) * 0.9 * low * (Math.abs(px - c) < cw * 0.6 ? 1 : 0) + Math.sign(px - c) * near * H * 0.07 * up, -H * 0.34 * up * k * (1 - near)]; }, { ...box, x: warm - cw * mix(0.13, 0.08, ripe), w: cw * mix(0.26, 0.16, ripe), t: at, n: Math.round(70 * up), color: '255,196,96', alpha: 0.95, width: 2.2, life: 2.6 });
    if (down > 0.03) flow(g, (px, py) => { const c = x - cw * 0.13, k = Math.exp(-(((px - c) / wide) ** 2)), low = smooth(Y(5000), Y(500), py); return [Math.sign(px - c) * H * 0.4 * low * down, H * 0.34 * down * k * (1 - low * 0.96)]; }, { x: x - cw * 0.26, w: cw * 0.24, y: Y(24000), h: Y(300) - Y(24000), t: at, n: Math.round(90 * down), color: '150,214,255', alpha: 0.95, width: 2.2, life: 2.6, seed: 12 });
    ground(g, top, W, H, 0.92 - 0.2 * down); trees(g, top, 0, W, 34, 5, 0.9); scale(g, [0, 10000, 20000, 30000, 40000], Y, env.lang);
  },
  labels(/** @type {any} */ s, /** @type {string} */ l) { const es = l === 'es', k = cell.stage(s.min), d = cell.drafts(s.min), out = [{ x: 0.5, y: 0.96, tone: 'amber', text: s.min < 3 ? (es ? 'Nace: el aire caliente empieza a subir' : 'Born: warm air begins to rise') : [es ? 'Crece: todo el aire sube' : 'Growing: all the air goes up', es ? 'Madura: sube y baja a la vez, con lluvia y rayos' : 'Mature: air going up and down at once, with rain and lightning', es ? 'Se apaga: el aire baja y llueve menos' : 'Dying: the air sinks and the rain eases'][k] }, { x: 0.98, y: 0.625 - 0.03, side: 'right', tone: 'cyan', text: '0 °C' }]; if (d.down > 0.4) out.push({ x: 0.13, y: 0.83, tone: 'blue', text: es ? 'Frente de ráfagas' : 'Gust front' }); return out; },
};

/** Wind along the approach through a microburst: head (+) and tail (−), and down, kt. `pos` 0..1. */
export const burst = (/** @type {number} */ pos) => { const d = (pos - 0.5) / 0.17; return { head: Math.round(-46 * d * Math.exp(0.5 - (d * d) / 2) * 0.62 * 1) + 0, down: Math.round(1500 * Math.exp(-((d / 1.05) ** 2)) / 100) * 100 }; };
export const microburst = {
  id: 'microburst',
  controls: [{ key: 'pos', min: 0.05, max: 0.74, step: 0.01, label: L('Avance del avión', 'Aeroplane along the approach'), format: (/** @type {number} */ v, /** @type {string} */ l) => { const k = burst(v); return v < 0.24 || v > 0.76 ? (l === 'es' ? 'fuera de la ráfaga' : 'outside the burst') : Math.abs(v - 0.5) < 0.07 ? (l === 'es' ? 'en el centro' : 'in the centre') : k.head > 0 ? (l === 'es' ? 'de frente' : 'headwind') : l === 'es' ? 'de cola' : 'tailwind'; } }],
  /** Where it would meet the ground if nobody did anything. */ end: 0.71,
  /** Where the aeroplane flies: it balloons, sinks and is left low. */
  path: (/** @type {number} */ far, /** @type {number} */ W, /** @type {number} */ H, plan = false) => { const u = plan ? far : Math.min(far, microburst.end), glide = 0.44 + 0.36 * u, off = -0.06 * Math.exp(-(((u - 0.34) / 0.1) ** 2)) + 0.16 * smooth(0.42, 0.72, u); return { x: W * (0.04 + 0.86 * u), y: H * Math.min(0.85, glide + off), plan: H * glide }; },
  /** @param {G} g @param {number} W @param {number} H @param {any} s @param {number} t @param {Env} env */
  draw(g, W, H, s, t, env) {
    const base = H * 0.87, top = (/** @type {number} */ x) => base - H * 0.012 * fbm(x * 0.01, 1, 4), cx = W * (0.04 + 0.86 * 0.5), k = W * 0.86 * 0.17; paintSky(g, W, H, skyColours(16, 0.8).map((c) => c.map((v) => v * 0.72)));
    shaft(g, cx, H * 0.15, base + 4, k * 1.9, 1, 0, '52,66,88'); for (let i = 0; i < 5; i++) drawCloud(g, i % 2 ? 'st' : 'sc', W * (0.02 + 0.25 * i), H * (0.15 + 0.02 * (i % 2)), W * 0.4, { dark: 0.72, h: H * 0.2, seed: 1 + (i % 3), flip: i % 2 > 0 }); drawCloud(g, 'st', cx, H * 0.21, k * 3, { dark: 0.92, h: H * 0.12 });
    rain(g, { x: cx - k * 0.85, y: H * 0.18, w: k * 1.7, h: base - H * 0.18, t, n: 240, alpha: 0.42, speed: 560, len: 17 });
    flow(g, (x, y) => { const d = (x - cx) / k, low = smooth(H * 0.3, H * 0.74, y), v = W * 0.24; return [d * Math.exp(0.5 - (d * d) / 2) * v * low + Math.sign(d) * v * 0.22 * low * smooth(1, 2.4, Math.abs(d)), Math.exp(-((d / 0.95) ** 2)) * v * 0.85 * (1 - low * 0.94) - smooth(1.7, 2.2, Math.abs(d)) * (1 - smooth(2.4, 3, Math.abs(d))) * v * 0.32 * low]; }, { x: cx - k * 1.25, y: H * 0.2, w: k * 2.5, h: base - H * 0.24, t: env.still ? 4 : t, n: Math.round(W / 3.6), color: '176,222,255', alpha: 0.95, width: 2, life: 2.4, tail: 12 });
    ground(g, top, W, H, 0.72); trees(g, top, 0, W * 0.72, 30, 7, 0.7); g.fillStyle = '#4b5257'; g.beginPath(); g.moveTo(W * 0.84, base - 2); g.lineTo(W, base - 2); g.lineTo(W, base + 9); g.lineTo(W * 0.82, base + 9); g.fill(); for (let x = W * 0.85; x < W; x += 24) { g.fillStyle = '#eef1ef'; g.fillRect(x, base + 3, 12, 2); }
    const P = (/** @type {number} */ u) => microburst.path(u, W, H); g.setLineDash([6, 6]); g.strokeStyle = 'rgba(88,221,141,.85)'; g.lineWidth = 2; const aim = microburst.path(1, W, H, true); g.beginPath(); g.moveTo(P(0).x, P(0).plan); g.lineTo(aim.x, aim.plan); g.stroke(); g.setLineDash([]); g.strokeStyle = TONE.amber; g.lineWidth = 2.6; g.beginPath(); for (let i = 0; i <= 60; i++) { const p = P((s.pos * i) / 60); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); } g.stroke();
    const p = P(s.pos), down = s.pos >= microburst.end - 0.005; if (down) { g.strokeStyle = TONE.red; g.lineWidth = 4; g.lineCap = 'round'; const y = base + 7; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(p.x - 9, y - 6 * d); g.lineTo(p.x + 9, y + 6 * d); g.stroke(); } g.lineCap = 'butt'; } const b = down ? { head: 0, down: 0 } : burst(s.pos), size = clamp(W * 0.085, 46, 74), shake = env.still ? 0 : (b.down / 1500) * Math.sin(t * 17) * 1.6; plane(g, p.x, p.y + shake, size, { t, pitch: 1 + b.head * 0.14 });
    if (Math.abs(b.head) > 4) { const len = clamp(Math.abs(b.head) * 1.7, 16, 60), y = p.y - size * 0.36, x = p.x + size * 0.1; arrow(g, x + (b.head > 0 ? len : -len), y, x, y, b.head > 0 ? TONE.green : TONE.red, 7); } if (b.down > 200) arrow(g, p.x - size * 0.1, p.y + size * 0.26, p.x - size * 0.1, p.y + size * 0.26 + b.down / 42, TONE.red, 7);
  },
  labels(/** @type {any} */ s, /** @type {string} */ l) { const es = l === 'es', b = burst(s.pos); if (s.pos >= microburst.end - 0.005) return [{ x: 0.5, y: 0.955, tone: 'red', text: es ? 'Sin reaccionar a tiempo, no llega a la pista' : 'With no action in time, it does not reach the runway' }]; return [{ x: 0.5, y: 0.955, tone: b.head > 4 ? 'green' : b.head < -4 ? 'red' : 'white', text: `${b.head > 0 ? (es ? 'De frente' : 'Headwind') : b.head < 0 ? (es ? 'De cola' : 'Tailwind') : es ? 'Viento a lo largo' : 'Wind along the path'}: ${Math.abs(b.head)} kt · ${es ? 'aire que baja' : 'sinking air'}: ${nf(b.down, l)} ft/min` }]; },
};

export const ice = {
  id: 'ice',
  controls: [{ key: 'alt', min: 6000, max: 24000, step: 500, label: L('Altura del avión', 'Aeroplane height'), format: (/** @type {number} */ v, /** @type {string} */ l) => `${nf(v, l)} ft` }, { key: 'zero', min: 8000, max: 17000, step: 500, label: L('Altura de los 0 °C', 'Height of 0 °C'), format: (/** @type {number} */ v, /** @type {string} */ l) => `${nf(v, l)} ft` }],
  base: 10000, top: 21500,
  lens: (/** @type {number} */ W, /** @type {number} */ H) => { const R = clamp(Math.min(W, H) * 0.17, W < 520 ? 42 : 52, 92); return { R, lx: W - R - 14, ly: H - R - 14 - Math.max(H * 0.07, 26) }; },
  temp: (/** @type {any} */ s) => ((s.zero - s.alt) / 1000) * 1.98,
  /** Kind of ice at the place of the aeroplane. @param {any} s @returns {'none'|'dry'|'clear'|'mixed'|'rime'} */
  kind(s) { const T = ice.temp(s), wet = s.alt >= ice.base && s.alt <= ice.top; return T > 0 ? 'none' : !wet ? 'dry' : T > -10 ? 'clear' : T > -15 ? 'mixed' : 'rime'; },
  /** @param {G} g @param {number} W @param {number} H @param {any} s @param {number} t @param {Env} env */
  draw(g, W, H, s, t, env) {
    const Y = (/** @type {number} */ ft) => H * (0.93 - 0.88 * ((ft - 3000) / 23000)), k = ice.kind(s), wet = k === 'clear' || k === 'mixed' || k === 'rime', inside = s.alt >= ice.base && s.alt <= ice.top; paintSky(g, W, H, skyColours(9, 0.12)); paintSun(g, W * 0.86, H * 0.06, W * 0.011);
    const far = (/** @type {number} */ x) => Y(5200 + 3600 * fbm(x * 0.006 + 3, 8, 5)); ground(g, far, W, H, 0.9, [92, 118, 96]);
    // A thick sheet of cloud with towers; the aeroplane flies inside.
    const go = env.still ? 0 : (t * 9) % (W * 0.4); { const q = g.createLinearGradient(0, Y(ice.top), 0, Y(ice.base)); q.addColorStop(0, '#eef3f7'); q.addColorStop(0.35, '#cfd9e2'); q.addColorStop(1, '#8f9fb0'); g.fillStyle = q; g.fillRect(0, Y(ice.top - 700), W, Y(ice.base + 300) - Y(ice.top - 700)); }
    for (const [ft, thick, dark, al] of [[ice.top - 1900, 3000, 0, 1], [15600, 4600, 0.05, 0.45], [12600, 4200, 0.2, 0.45], [ice.base, 2600, 0.3, 1]]) for (let i = -1; i < 5; i++) drawCloud(g, 'sc', W * (0.1 + 0.4 * i + (ft % 1000) / 2400) - go * (0.6 + dark), Y(ft), W * 0.62, { h: Y(0) - Y(thick), dark, alpha: al, seed: 1 + ((i + 1) % 3) });
    // Cold side of the picture.
    const q = g.createLinearGradient(0, 0, 0, Y(s.zero)); q.addColorStop(0, 'rgba(70,140,230,.36)'); q.addColorStop(1, 'rgba(90,170,240,.16)'); g.fillStyle = q; g.fillRect(0, 0, W, Y(s.zero)); g.strokeStyle = '#dff4ff'; g.lineWidth = 2; g.setLineDash([9, 6]); g.beginPath(); g.moveTo(0, Y(s.zero)); g.lineTo(W, Y(s.zero)); g.stroke(); g.setLineDash([]);
    const x = W * (W < 520 ? 0.36 : 0.46), y = Y(s.alt), size = clamp(W * 0.24, 112, 200); if (inside) { const cold = ice.temp(s) <= 0; for (let i = 0; i < 90; i++) { const px = W * 1.05 - ((i * 137.5 + (env.still ? 0 : t * (150 + (i % 5) * 26))) % (W * 1.1)), py = y + (((i * 53) % 100) / 100 - 0.5) * H * 0.5, r = 1 + (i % 3) * 0.7; if (py < Y(ice.top) || py > Y(ice.base)) continue; g.fillStyle = cold ? 'rgba(255,255,255,.95)' : 'rgba(74,134,176,.85)'; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); } }
    const amount = wet ? (env.still ? 0.8 : 0.45 + 0.55 * ((t % 9) / 9)) : 0; plane(g, x, y, size, { t, ice: amount, pitch: wet ? amount * 3 : 0 }); scale(g, [5000, 10000, 15000, 20000], Y, env.lang);
    // Section of the wing, enlarged.
    const { R, lx, ly } = ice.lens(W, H); g.save(); g.beginPath(); g.arc(lx, ly, R, 0, 7); g.fillStyle = '#0d1a22'; g.fill(); g.strokeStyle = '#dff4ff'; g.lineWidth = 2; g.stroke(); g.clip(); g.translate(lx + R * 0.16, ly); g.scale(-1, 1); const foil = () => { g.beginPath(); g.moveTo(-R * 0.62, 0); g.bezierCurveTo(-R * 0.62, -R * 0.36, 0, -R * 0.38, R * 1.4, -R * 0.02); g.lineTo(R * 1.4, R * 0.06); g.bezierCurveTo(R * 0.4, R * 0.16, -R * 0.56, R * 0.2, -R * 0.62, 0); };
    if (k === 'clear') { // One smooth, see-through skin that runs back along the wing.
      const at = (/** @type {number} */ a, /** @type {number} */ r) => [-R * 0.6 + R * 0.16 * (1 - Math.cos(a)) * 1.6 - Math.cos(a) * r, Math.sin(a) * (R * 0.2 + r) - R * 0.035], skin = [...Array(27)].map((_, i) => { const a = mix(-1.5, 1.4, i / 26); return at(a, R * amount * (0.2 - 0.075 * Math.abs(a) + 0.02 * Math.sin(a * 5 + 1))); });
      g.beginPath(); g.moveTo(R * 0.25, -R * 0.27); g.quadraticCurveTo(-R * 0.2, -R * (0.31 + 0.1 * amount), skin[0][0], skin[0][1]); skin.forEach(([a, b]) => g.lineTo(a, b)); g.quadraticCurveTo(-R * 0.1, R * (0.16 + 0.08 * amount), R * 0.2, R * 0.14); g.closePath(); const c = g.createLinearGradient(-R * 0.85, -R * 0.3, -R * 0.4, R * 0.3); c.addColorStop(0, 'rgba(214,244,255,.92)'); c.addColorStop(1, 'rgba(96,184,226,.72)'); g.fillStyle = c; g.fill(); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.2; g.stroke();
    } else if (wet) { const n = 26; for (let i = 0; i <= n; i++) { const a = mix(-1.25, 1.1, i / n), rough = k === 'mixed' ? noise(i * 0.9, 4) : 0.5 * noise(i * 1.8, 6) + 0.5 * (1 - Math.abs(a) / 1.3), r = R * (0.07 + 0.13 * rough) * amount, ex = -R * 0.6 + R * 0.16 * (1 - Math.cos(a)) * 1.6, ey = Math.sin(a) * R * 0.19 - R * 0.035; g.fillStyle = k === 'mixed' ? 'rgba(206,232,244,.9)' : 'rgba(248,252,255,.96)'; g.beginPath(); g.arc(ex - r * 0.5, ey, r, 0, 7); g.fill(); } }
    foil(); const f = g.createLinearGradient(0, -R * 0.3, 0, R * 0.2); f.addColorStop(0, '#f4f8fa'); f.addColorStop(1, '#8798a4'); g.fillStyle = f; g.fill(); g.restore();
  },
  labels(/** @type {any} */ s, /** @type {string} */ l, /** @type {number} */ W, /** @type {number} */ H) { const es = l === 'es', k = ice.kind(s), Y = (0.93 - 0.88 * ((s.zero - 3000) / 23000)); const { R, lx, ly } = ice.lens(W, H), hidden = Y * H > ly - R - 6 && Y * H < ly + R + 30; return [{ x: hidden ? (lx - R - 6) / W : 0.985, y: Y - Math.max(0.04, 15 / H), side: 'right', tone: 'cyan', text: '0 °C' }, { x: 0.03, y: 0.955, side: 'left', tone: k === 'none' || k === 'dry' ? 'green' : 'red', text: `${nf(ice.temp(s), l)} °C · ${{ none: es ? 'sin hielo: el agua no se congela' : 'no ice: the water does not freeze', dry: es ? 'sin hielo: no hay nube' : 'no ice: there is no cloud', clear: es ? 'hielo claro, liso y pesado' : 'clear ice, smooth and heavy', mixed: es ? 'hielo mixto' : 'mixed ice', rime: es ? 'escarcha blanca y áspera' : 'rime, white and rough' }[k]}` }]; },
};

export const fogScene = {
  id: 'fog',
  controls: [{ key: 'hour', min: 18, max: 34, step: 0.5, label: L('Hora', 'Time'), format: (/** @type {number} */ v) => clock(v, (v % 1) * 60) }, { key: 'wind', type: 'seg', label: L('Noche', 'Night'), options: [{ value: 'calm', label: L('En calma', 'Calm') }, { value: 'breeze', label: L('Con viento', 'Windy') }] }, { key: 'sky', type: 'seg', label: L('Cielo', 'Sky'), options: [{ value: 'clear', label: L('Despejado', 'Clear') }, { value: 'cloudy', label: L('Con nubes', 'Cloudy') }] }],
  /** Air in the valley: temperature, dew point and how thick the fog is, 0..1. `hour` 18..34 (10:00 next day). @param {any} s */
  at(s) { const cool = s.sky === 'cloudy' ? 4 : s.wind === 'breeze' ? 5.5 : 10.4, h = s.hour, night = smooth(17.5, 30, h) ** 0.75, misty = s.wind !== 'breeze' && s.sky !== 'cloudy', /* fog keeps the sun off the ground */ day = smooth(misty ? 31.9 : 30.6, misty ? 35 : 34, h), T0 = 24 - cool * night, T = T0 + 9 * day, Td = 15.6, fog = !misty ? 0 : clamp((Td - T0) / 1.8 + 0.12) * smooth(26, 28.5, h) * (1 - smooth(31.4, 33.4, h)); return { T: Math.max(T, fog > 0.02 ? Td - 1.5 : -99), Td: Math.min(Td, T), fog }; },
  /** @param {G} g @param {number} W @param {number} H @param {any} s @param {number} t @param {Env} env */
  draw(g, W, H, s, t, env) {
    const h = s.hour % 24, { fog } = fogScene.at(s), day = daylight(h), light = 0.22 + 0.78 * day, u = (/** @type {number} */ x) => (x / W - 0.5) * 2, top = (/** @type {number} */ x) => H * (0.86 - 0.42 * smooth(0.3, 1.05, Math.abs(u(x))) - 0.06 * (fbm(x * 0.012, 5, 5) - 0.4)); paintSky(g, W, H * 0.9, skyColours(h, s.sky === 'cloudy' ? 0.7 : 0)); if (s.sky !== 'cloudy') { paintStars(g, W, H * 0.62, 1 - day, env.still ? 0 : t); if (day < 0.4) { const mx = W * 0.8, my = H * 0.15, r = clamp(W * 0.02, 10, 20); g.fillStyle = `rgba(240,240,224,${0.9 * (1 - day)})`; g.save(); g.translate(mx, my); g.rotate(0.35); g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); g.ellipse(0, 0, r * 0.45, r, 0, Math.PI / 2, -Math.PI / 2, true); g.fill(); g.restore(); } }
    if (h > 5.6 && h < 12) paintSun(g, W * (0.92 - (h - 5.6) * 0.045), H * (0.48 - (h - 5.6) * 0.085), W * 0.012, 1 - smooth(6, 8.5, h));
    // Two far ranges, the nearer one darker, both the colour of the air in between.
    { const air = skyColours(h, 0)[1]; for (const [y0, seed, deep] of [[0.45, 9, 0.52], [0.54, 21, 0.78]]) { const f2 = (/** @type {number} */ x) => H * (y0 - 0.17 * fbm(x * 0.006 + seed, 2, 5) - 0.09 * Math.abs(u(x))), tone = blend(air, [58, 84, 100].map((v) => v * light), deep), q = g.createLinearGradient(0, H * (y0 - 0.2), 0, H * 0.75); q.addColorStop(0, rgb(tone)); q.addColorStop(1, rgb(blend(tone, air, 0.45))); g.fillStyle = q; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 5; x += 5) g.lineTo(x, f2(x)); g.lineTo(W, H); g.fill(); } }
    if (s.sky === 'cloudy') for (let i = 0; i < 4; i++) drawCloud(g, 'st', W * (0.1 + 0.27 * i), H * 0.24, W * 0.42, { h: H * 0.13, dark: 0.35, alpha: 0.35 + 0.6 * light, seed: 1 + (i % 3) });
    ground(g, top, W, H, light, [84, 116, 72]); trees(g, top, 0, W * 0.3, 26, 9, light); trees(g, top, W * 0.7, W, 26, 9, light, 5);
    // The airfield on the valley floor.
    const gy = top(W * 0.5); g.fillStyle = rgb([84, 90, 94].map((v) => v * light)); g.fillRect(W * 0.36, gy - 1, W * 0.28, 5); const lamp = Math.max(1 - day, fog); for (let i = 0; i < 12; i++) { const x = W * (0.365 + 0.0245 * i); if (lamp > 0.1) { const q = g.createRadialGradient(x, gy - 2, 0, x, gy - 2, 7); q.addColorStop(0, `rgba(255,236,190,${lamp})`); q.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = q; g.fillRect(x - 7, gy - 9, 14, 14); } } g.fillStyle = rgb([226, 230, 232].map((v) => v * light)); g.fillRect(W * 0.6, gy - 34, 9, 34); g.fillStyle = rgb([70, 110, 130].map((v) => v * light + 30 * (1 - day))); g.fillRect(W * 0.6 - 5, gy - 44, 19, 10); plane(g, W * 0.42, gy - 9.5, 52, { stopped: true, light });
    // Heat that leaves the ground, or air stirred by the wind.
    if (h >= 18 || h < 5.6) { const on = s.sky === 'cloudy' ? 0.45 : 1; for (let i = 0; i < 9; i++) { const x = W * (0.16 + 0.085 * i), p = env.still ? 0.4 : (t * 0.35 + i * 0.37) % 1, y = top(x) - 16 - p * H * (s.sky === 'cloudy' ? 0.2 : 0.3); arrow(g, x, y + 24, x, y, '#ff9d6b', 5, on * Math.sin(p * Math.PI) * 0.9); } }
    if (s.wind === 'breeze') flow(g, (x, y) => [W * 0.14, Math.sin(x * 0.02 + y * 0.03) * 14 - u(x) * 9], { x: -20, y: H * 0.34, w: W, h: H * 0.46, t: env.still ? 4 : t, n: 90, color: '214,236,250', alpha: 0.7 });
    if (fog > 0.02) { const lift = smooth(31.6, 33.4, s.hour), y = gy + 14 - lift * H * 0.16, high = H * (0.1 + 0.17 * fog); g.save(); g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W + 5; x += 5) g.lineTo(x, top(x) + 3); g.lineTo(W, 0); g.closePath(); g.clip(); const q = g.createLinearGradient(0, y - high, 0, y); q.addColorStop(0, `rgba(222,230,234,0)`); q.addColorStop(0.45, rgb([222, 229, 233].map((v) => v * (0.3 + 0.7 * light)), 0.72 * fog)); q.addColorStop(1, rgb([206, 216, 222].map((v) => v * (0.3 + 0.7 * light)), 0.9 * fog * (1 - lift * 0.8))); g.fillStyle = q; g.fillRect(0, y - high, W, high); for (let i = 0; i < 6; i++) drawCloud(g, 'fog', W * (0.06 + 0.18 * i) + (env.still ? 0 : Math.sin(t * 0.12 + i) * 14), y - high * 0.16 * (i % 3), W * 0.42, { h: high * 0.95, alpha: 0.9 * fog * (0.4 + 0.6 * light), seed: 1 + (i % 3) }); g.restore(); }
  },
  labels(/** @type {any} */ s, /** @type {string} */ l) { const es = l === 'es', a = fogScene.at(s); return [{ x: 0.5, y: 0.955, tone: a.fog > 0.3 ? 'red' : 'white', text: `${es ? 'Aire' : 'Air'}: ${nf(a.T, l)} °C · ${es ? 'rocío' : 'dew point'}: ${nf(a.Td, l)} °C · ${es ? 'humedad' : 'humidity'}: ${nf(humidity(a.T, a.Td), l)} %` }]; },
};

export const planb = {
  id: 'planb',
  controls: [{ key: 'pos', min: 0.07, max: 0.74, step: 0.01, label: L('Avance por la ruta', 'Progress along the route'), format: (/** @type {number} */ v, /** @type {string} */ l) => `${nf(v * 40, l)} NM` }],
  ground: (/** @type {number} */ u) => 900 + 5200 * smooth(0.18, 0.78, u) - 2600 * smooth(0.8, 1, u) + 420 * (fbm(u * 11, 2, 4) - 0.5),
  base: (/** @type {number} */ u) => 7600 - 1300 * smooth(0.2, 0.75, u) + 180 * Math.sin(u * 15),
  /** Room between ground and cloud, ft. */
  gap: (/** @type {number} */ u) => Math.max(0, planb.base(u) - planb.ground(u)),
  /** @param {G} g @param {number} W @param {number} H @param {any} s @param {number} t @param {Env} env */
  draw(g, W, H, s, t, env) {
    const Y = (/** @type {number} */ ft) => H * (0.95 - 0.86 * (ft / 10500)), top = (/** @type {number} */ x) => Y(planb.ground(x / W)); paintSky(g, W, H, skyColours(14, 0.55)); const far = (/** @type {number} */ x) => Y(planb.ground(x / W) + 500 + 1100 * fbm(x * 0.008 + 6, 4, 5)); g.fillStyle = 'rgba(96,122,136,.5)'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 5; x += 5) g.lineTo(x, far(x)); g.lineTo(W, H); g.fill();
    // Room to fly, coloured by how much is left.
    for (let x = 0; x < W; x += 4) { const gap = planb.gap(x / W), low = smooth(3500, 2500, gap), none = smooth(1900, 1100, gap); g.fillStyle = rgb(blend(blend([88, 221, 141], [243, 176, 74], low), [240, 52, 40], none), 0.12 + 0.14 * low + 0.24 * none); g.fillRect(x, Y(planb.base(x / W)), 4, Y(planb.ground(x / W)) - Y(planb.base(x / W))); }
    shaft(g, W * 0.76, Y(6300), top(W * 0.76) + 5, W * 0.26, 0.8, 0.1); for (let i = 0; i < 9; i++) { const u = 0.03 + i * 0.125; drawCloud(g, i % 2 ? 'sc' : 'st', W * u, Y(planb.base(u)) + H * 0.012, W * 0.28, { h: H * 0.2, dark: 0.12 + 0.5 * smooth(0.3, 0.8, u), seed: 1 + (i % 3) }); } { const q = g.createLinearGradient(0, 0, 0, Y(8300)); q.addColorStop(0, 'rgba(146,158,168,.95)'); q.addColorStop(1, 'rgba(146,158,168,0)'); g.fillStyle = q; g.fillRect(0, 0, W, Y(8300)); } rain(g, { x: W * 0.64, y: Y(6300), w: W * 0.24, h: Y(3500) - Y(6300), t, n: 80, slant: 0.1, alpha: 0.34, speed: 330 });
    ground(g, top, W, H, 0.86); trees(g, top, 0, W, 60, 8, 0.9); scale(g, [0, 2000, 4000, 6000, 8000], Y, env.lang);
    const u = s.pos, land = planb.ground(u), roof = planb.base(u), y = Y(Math.max(land + 420, Math.min(roof - 500, Math.max(land + 1000, Math.min(4500, roof - 900))))), x = W * u, size = clamp(W * 0.075, 42, 66), gap = planb.gap(u); g.strokeStyle = gap > 3000 ? TONE.green : gap > 1500 ? TONE.amber : TONE.red; g.lineWidth = 2; g.beginPath(); g.moveTo(x, Y(planb.base(u))); g.lineTo(x, Y(planb.ground(u))); g.moveTo(x - 7, Y(planb.base(u))); g.lineTo(x + 7, Y(planb.base(u))); g.moveTo(x - 7, Y(planb.ground(u))); g.lineTo(x + 7, Y(planb.ground(u))); g.stroke(); g.save(); if (gap < 900) g.globalAlpha = 0.45; plane(g, x, y, size, { t, flip: s.back }); g.restore();
    if (s.back) arrow(g, x - size * 0.7, y - 4, x - size * 1.5, y - 4, TONE.green, 7);
  },
  labels(/** @type {any} */ s, /** @type {string} */ l) { const es = l === 'es', gap = Math.round(planb.gap(s.pos) / 100) * 100; return [{ x: 0.5, y: 0.945, tone: gap > 3000 ? 'green' : gap > 1500 ? 'amber' : 'red', text: gap < 900 ? (es ? 'Sin espacio: solo queda nube o terreno' : 'No room left: only cloud or ground') : `${es ? 'Espacio entre nube y tierra' : 'Room between cloud and ground'}: ${nf(gap, l)} ft` }]; },
};
