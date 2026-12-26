// The picture of the chart: a light one of everything, and sharp pieces that load where the view is close.
import { COLS, NORTH, ROWS, TILE_H, TILE_W, WEST } from './geo.js';
const urls = /** @type {Record<string, string>} */ (import.meta.glob('../data/*.webp', { eager: true, query: '?url', import: 'default' }));
export const WHOLE = urls['../data/chart.webp'];
/** Metres per pixel of the light picture. */
export const WHOLE_M = (COLS * TILE_W) / 1280;
/** West and north are the corner. */
export const PIECES = Array.from({ length: ROWS * COLS }, (_, i) => { const row = Math.floor(i / COLS), col = i % COLS; return { id: `${row}${col}`, row, col, url: urls[`../data/${row}${col}.webp`], west: WEST + col * TILE_W, north: NORTH - row * TILE_H }; });
