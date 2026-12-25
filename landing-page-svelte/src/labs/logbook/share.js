// The picture of the rank that the visitor shares: 1200 × 630, drawn here, nothing is sent anywhere. Loaded on demand.
import { BADGES } from '../shared/pilot/badges.js';

/** @param {{ title: string, rank: string, total: string, badges: string, earned: string[], share: number }} o texts already translated; share: 0 to 1 @returns {Promise<Blob>} */
export async function picture({ title, rank, total, badges, earned, share }) {
  await document.fonts?.ready;
  const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')), font = (/** @type {number} */ px, w = 400) => { g.font = `${w} ${px}px B612, "Segoe UI", system-ui, sans-serif`; };
  const sky = g.createLinearGradient(0, 0, 0, 630); sky.addColorStop(0, '#223340'); sky.addColorStop(1, '#11171b'); g.fillStyle = sky; g.fillRect(0, 0, 1200, 630);
  const text = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, /** @type {string} */ color, /** @type {number} */ px, w = 400, max = 1040) => { font(px, w); while (g.measureText(s).width > max && px > 20) font((px -= 2), w); g.fillStyle = color; g.fillText(s, x, y); };
  text(title, 80, 110, '#97a5b1', 32); text(rank, 80, 215, '#e4eaef', 84, 700); text(total, 80, 300, '#3ccbe8', 48, 700);
  const bar = (/** @type {number} */ w, /** @type {string} */ color) => { g.fillStyle = color; g.beginPath(); g.roundRect(80, 335, w, 16, 8); g.fill(); };
  bar(1040, '#34414c'); if (share > 0) bar(Math.max(16, 1040 * share), '#3ccbe8');
  text(badges, 80, 425, '#97a5b1', 28);
  earned.slice(0, 12).forEach((id, i) => {
    const x = 112 + i * 84, y = 485, icon = BADGES.find((b) => b.id === id)?.icon ?? '';
    g.strokeStyle = '#f3a533'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 30, 0, 7); g.stroke();
    font(icon.length > 2 && !icon.includes('\uFE0E') ? 18 : 26, 700); g.fillStyle = '#f3a533'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(icon, x, y + 1); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  });
  text('qub-its.com', 80, 582, '#e4eaef', 28, 700);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
}
