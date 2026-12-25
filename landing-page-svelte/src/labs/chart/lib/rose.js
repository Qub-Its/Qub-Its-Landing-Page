// The figures stand upright: turned with the circle, 060 reads as 090.
// The compass rose, painted once and laid on the chart by both views. North is up; `mag` adds magnetic north.
import { VAR } from './plotter.js';
const made = /** @type {Record<string, HTMLCanvasElement>} */ ({});
export function paintRose(mag = false, few = false) {
  const key = `${mag}${few}`, IN = few ? 230 : 330; if (made[key]) return made[key];
  const S = 1024, C = S / 2, c = document.createElement('canvas'); c.width = c.height = S; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
  g.translate(C, C); g.beginPath(); g.arc(0, 0, 500, 0, 7); g.arc(0, 0, IN, 0, 7, true); g.fillStyle = 'rgba(255,255,255,.86)'; g.fill();
  g.beginPath(); g.arc(0, 0, IN, 0, 7); g.fillStyle = 'rgba(255,255,255,.2)'; g.fill(); g.strokeStyle = '#10202c'; g.lineWidth = 5; for (const r of [500, IN]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  g.fillStyle = '#10202c'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let d = 0; d < 360; d += few ? 10 : 5) {
    g.save(); g.rotate((d * Math.PI) / 180); g.lineWidth = (d % 30 ? 4 : 8) * (few ? 2 : 1); g.beginPath(); g.moveTo(0, -498); g.lineTo(0, d % 30 ? (d % 10 ? -474 : -460) : -448); g.stroke();
    if (d % (few ? 90 : 30) === 0) { g.font = `700 ${few ? 138 : d % 90 ? 60 : 76}px "IBM Plex Sans", system-ui, sans-serif`; g.translate(0, few ? (d % 180 ? -345 : -385) : -392); g.rotate((-d * Math.PI) / 180); g.fillText(d === 0 ? 'N' : String(d).padStart(3, '0'), 0, 0); } g.restore();
  }
  const north = (/** @type {number} */ deg, /** @type {string} */ ink, /** @type {string} */ name) => { g.save(); g.rotate((deg * Math.PI) / 180); g.strokeStyle = g.fillStyle = ink; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -270); g.stroke(); g.beginPath(); g.moveTo(0, -322); g.lineTo(24, -262); g.lineTo(-24, -262); g.fill(); g.font = '700 46px "IBM Plex Sans", system-ui, sans-serif'; g.textAlign = name === 'N' ? 'right' : 'left'; g.fillText(name, name === 'N' ? -22 : 26, -205); g.restore(); };
  if (mag) { north(0, '#10202c', 'N'); north(VAR, '#c2126f', 'M'); }
  return (made[key] = c);
}
