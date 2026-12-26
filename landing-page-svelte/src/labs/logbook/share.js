// The pictures that the visitor downloads or shares: the rank with all the badges (1200 × 630) and one badge (1080 × 1080).
// Drawn here, nothing is sent anywhere. Loaded on demand.
import { medal } from '../shared/pilot/medals.js';

const FG = '#e4eaef', MUTED = '#a9b6c1', CYAN = '#3ccbe8', AMBER = '#f7b955';

/** @param {string} id @param {number} px @returns {Promise<HTMLImageElement>} */
async function load(id, px) { const i = new Image(); i.src = `data:image/svg+xml,${encodeURIComponent(medal(id, 'p', Math.round(px)))}`; await i.decode(); return i; }

/** A canvas with the background of the family and its tools. @param {number} w @param {number} h @param {[number, number, number]} glow centre and radius of the light */
async function sheet(w, h, [gx, gy, gr]) {
  await document.fonts?.ready;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#223340'); sky.addColorStop(1, '#0f1519'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const light = g.createRadialGradient(gx, gy, 0, gx, gy, gr); light.addColorStop(0, '#f3a53338'); light.addColorStop(1, '#f3a53300'); g.fillStyle = light; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#f3a53366'; g.lineWidth = 3; g.beginPath(); g.roundRect(22, 22, w - 44, h - 44, 22); g.stroke();
  const font = (/** @type {number} */ px, weight = 400) => { g.font = `${weight} ${px}px B612, "Segoe UI", system-ui, sans-serif`; };
  return {
    g, font,
    /** One line that shrinks until it fits. */
    text(/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ color, /** @type {number} */ px, weight = 400, max = w - 160) { font(px, weight); while (g.measureText(s).width > max && px > 20) font((px -= 2), weight); g.fillStyle = color; g.fillText(s, x, y); },
    async medal(/** @type {string} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ px) { const i = await load(id, px); g.save(); g.shadowColor = '#000a'; g.shadowBlur = px / 14; g.shadowOffsetY = px / 28; g.drawImage(i, x - px / 2, y - px / 2, px, px); g.restore(); },
    blob: () => /** @type {Promise<Blob>} */ (new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'))),
  };
}
/** The columns that leave the largest medals for n of them in a box. @param {number} n @param {number} w @param {number} h */
export function grid(n, w, h) {
  let best = { cols: 1, size: 0 };
  for (let cols = 1; cols <= n; cols++) { const size = Math.min(w / cols, h / Math.ceil(n / cols), n === 1 ? 400 : n === 2 ? 265 : 230); if (size > best.size) best = { cols, size }; }
  return best;
}

/** @param {{ title: string, rank: string, total: string, badges: string, earned: string[], next: string, share: number }} o texts already translated; next: the badge shown faintly when there is none yet; share: 0 to 1 @returns {Promise<Blob>} */
export async function picture({ title, rank, total, badges, earned, next, share }) {
  const n = earned.length, W = 470, s = await sheet(1200, 630, [870, 315, 420]), { g, text } = s;
  text(title, 80, 122, MUTED, 30, 400, W);
  // The rank in two lines when it does not fit beside the medals.
  g.save(); s.font(64, 700); const words = rank.split(' '), rows = ['']; for (const w of words) { const i = rows.length - 1, next = rows[i] ? `${rows[i]} ${w}` : w; if (rows[i] && g.measureText(next).width > W) rows.push(w); else rows[i] = next; } g.restore();
  rows.forEach((r, i) => text(r, 80, 212 + i * 72, FG, 64, 700, W));
  const y = 212 + rows.length * 72;
  text(total, 80, y, CYAN, 38, 700, W);
  const bar = (/** @type {number} */ w, /** @type {string} */ color) => { g.fillStyle = color; g.beginPath(); g.roundRect(80, y + 28, w, 14, 7); g.fill(); };
  bar(W, '#34414c'); if (share > 0) bar(Math.max(14, W * share), CYAN);
  text(badges, 80, y + 92, AMBER, 28, 700, W); text('qub-its.com', 80, 556, FG, 28, 700);
  if (!n) { g.globalAlpha = 0.3; await s.medal(next, 870, 315, 380); g.globalAlpha = 1; }
  else {
    const { cols, size } = grid(n, 540, 510), rowsOf = Math.ceil(n / cols);
    await Promise.all(earned.map((id, i) => { const r = Math.floor(i / cols), inRow = r === rowsOf - 1 ? n - r * cols : cols; return s.medal(id, 870 + ((i % cols) - (inRow - 1) / 2) * size, 315 + (r - (rowsOf - 1) / 2) * size, size * 0.9); }));
  }
  return s.blob();
}

/** @param {{ id: string, title: string, name: string, text: string, date: string }} o texts already translated @returns {Promise<Blob>} */
export async function badgePicture({ id, title, name, text: what, date }) {
  const s = await sheet(1080, 1080, [540, 380, 520]), { g, text } = s; g.textAlign = 'center';
  text(title, 540, 100, MUTED, 32);
  await s.medal(id, 540, 390, 500);
  text(name, 540, 740, FG, 72, 700, 920);
  s.font(34); const rows = ['']; for (const w of what.split(' ')) { const next = `${rows[rows.length - 1]} ${w}`.trim(); if (g.measureText(next).width > 860) rows.push(w); else rows[rows.length - 1] = next; }
  rows.forEach((r, i) => text(r, 540, 800 + i * 46, MUTED, 34));
  text(date, 540, 816 + rows.length * 46, AMBER, 32, 700); text('qub-its.com', 540, 1020, FG, 32, 700);
  return s.blob();
}
