// The score and the progress as a text that the visitor keeps and restores in another browser. Loaded only by the logbook.
import { clean, KEY, merge } from './store.js';
import { local, readJson, readProgress, SOURCES, writeJson } from './sources.js';

const PREFIX = 'QUBITS1';
/** Longest text accepted, and longest content once opened. */
const MAX_TEXT = 2e5, MAX_BYTES = 5e5;
const toText = (/** @type {Uint8Array} */ b) => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const toBytes = (/** @type {string} */ t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
/** @param {Uint8Array} bytes @param {any} stream */
async function pipe(bytes, stream) {
  const reader = new Blob([/** @type {any} */ (bytes)]).stream().pipeThrough(stream).getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; n += value.length; if (n > MAX_BYTES) { reader.cancel().catch(() => {}); throw new Error('too long'); } parts.push(value); }
  const out = new Uint8Array(n); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out;
}

/** @returns {Promise<string>} */
export async function exportCode(storage = local()) {
  const bytes = new TextEncoder().encode(JSON.stringify({ pilot: clean(readJson(storage, KEY)), progress: readProgress(storage) }));
  // Older browsers have no compression: the text is longer and says so.
  return typeof CompressionStream === 'undefined' ? `${PREFIX}.r.${toText(bytes)}` : `${PREFIX}.z.${toText(await pipe(bytes, new CompressionStream('deflate')))}`;
}
/** Content of a code, clean, or null when it is not a valid one. @param {string} text @returns {Promise<{ pilot: import('./store.js').Pilot, progress: import('./sources.js').Progress }|null>} */
export async function readCode(text) {
  try {
    const [prefix, how, body, ...rest] = text.replace(/\s+/g, '').split('.');
    if (prefix !== PREFIX || rest.length || !body || text.length > MAX_TEXT || !['r', 'z'].includes(how)) return null;
    const bytes = how === 'r' ? toBytes(body) : await pipe(toBytes(body), new DecompressionStream('deflate')), o = JSON.parse(new TextDecoder().decode(bytes));
    if (!o || typeof o !== 'object' || !o.pilot || !o.progress) return null;
    return { pilot: clean(o.pilot), progress: /** @type {any} */ (Object.fromEntries(Object.entries(SOURCES).map(([id, s]) => [id, s.clean(o.progress[id])]))) };
  } catch { return null; }
}
/** Joins a code with what this browser has, keeping the better of each. @param {NonNullable<Awaited<ReturnType<typeof readCode>>>} code @returns {boolean} false when the browser does not store it */
export function restore(code, storage = local()) {
  const now = readProgress(storage); let ok = writeJson(storage, KEY, merge(clean(readJson(storage, KEY)), code.pilot));
  for (const [id, s] of Object.entries(SOURCES)) {
    const mine = /** @type {any} */ (now)[id], next = s.merge(mine, /** @type {any} */ (code.progress)[id]);
    if (JSON.stringify(next) !== JSON.stringify(mine)) ok = writeJson(storage, s.key, next) && ok;
  }
  return ok;
}
