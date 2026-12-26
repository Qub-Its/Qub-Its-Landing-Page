// The terrain pictures of the real airports: their scale and how to read them (pure). Written by
// scripts/build-airport-terrain.mjs; its header explains the three channels.
/** Half the side of the ground covered by the red channel, and by the green and blue ones, m. */
export const NEAR_M = 6400, FAR_M = 41000;
/** Pixels per side, and the height of a full blue, m. */
export const SIZE = 512, TOP_M = 1200;

/** Airports on high ground: metres shown below and above the runway. Their blue channel is a signed square root, with 0 at zeroOf(). @type {Record<string, { low: number, top: number }>} */
export const RELIEF = { MROC: { low: 1000, top: 2600 }, MRPV: { low: 1000, top: 2600 } };
/** Blue value of the level of the runway. @param {{ low: number, top: number }} r */
export const zeroOf = ({ low, top }) => Math.round((255 * Math.sqrt(low)) / (Math.sqrt(low) + Math.sqrt(top)));

const URLS = /** @type {Record<string, () => string>} */ ({
  KSFO: () => new URL('./terrain/ksfo.png', import.meta.url).href,
  KJFK: () => new URL('./terrain/kjfk.png', import.meta.url).href,
  KSAN: () => new URL('./terrain/ksan.png', import.meta.url).href,
  MROC: () => new URL('./terrain/mroc.png', import.meta.url).href,
  MRPV: () => new URL('./terrain/mrpv.png', import.meta.url).href,
});
/** @param {string} id @returns {string|null} */
export const terrainUrl = (id) => URLS[id]?.() ?? null;

const clamp = (/** @type {number} */ v) => Math.min(SIZE - 1.001, Math.max(0, v));
/** Value of a channel at x metres east and y north of the airport, 0…255. @param {ArrayLike<number>} px @param {number} step values per pixel @param {number} channel @param {number} half */
function read(px, step, channel, half, x, y) {
  const u = clamp(((x / half + 1) / 2) * SIZE - 0.5), v = clamp(((1 - y / half) / 2) * SIZE - 0.5), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j;
  const at = (/** @type {number} */ a, /** @type {number} */ b) => px[(b * SIZE + a) * step + channel];
  return (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g;
}
/** @param {ArrayLike<number>} px pixels of the picture @param {number} [step] 4 with alpha, 3 without @param {string|null} [id] of the airport, for those on high ground */
export function createTerrain(px, step = 4, id = null) {
  const r = id ? RELIEF[id] : undefined, zero = r ? zeroOf(r) : 0;
  return {
    /** There is ground lower than the runway. */
    below: !!r,
    /** Metres above the airport. */
    height: r ? (/** @type {number} */ x, /** @type {number} */ y) => { const v = read(px, step, 2, FAR_M, x, y) - zero; return v < 0 ? -r.low * (v / zero) ** 2 : r.top * (v / (255 - zero)) ** 2; }
      : (/** @type {number} */ x, /** @type {number} */ y) => TOP_M * (read(px, step, 2, FAR_M, x, y) / 255) ** 2,
    water: (/** @type {number} */ x, /** @type {number} */ y) => (Math.max(Math.abs(x), Math.abs(y)) < NEAR_M * 0.95 ? read(px, step, 0, NEAR_M, x, y) : read(px, step, 1, FAR_M, x, y)) > 127,
  };
}

/** Pixels and picture of an airport's terrain. The pixels are null where the browser does not hand them over unchanged. @param {string} url */
export async function loadPicture(url) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = c.height = SIZE;
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true })); g.drawImage(img, 0, 0);
  return { img, px: g.getImageData(0, 0, SIZE, SIZE).data };
}
