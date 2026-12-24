// Recorder of a flight for the labs' replays (pure): rows of numbers at any rate plus events, sampled by time.
import { lerpAngle } from '../three/motion.js';

const FIRST_ROWS = 4096;

/** @typedef {{ t: number, id: string, data: any }} ReplayEvent */

/** The first field must be 't'. Rows have to arrive in time order.
 *  @param {{ fields: string[], angles?: string[], capacity?: number }} o angles = fields in degrees that wrap at 360; capacity = most rows */
export function createRecorder({ fields, angles = ['hdg'], capacity = 36000 }) {
  if (fields[0] !== 't') throw new Error("the first field of a recorder must be 't'");
  const stride = fields.length, wraps = fields.map((f) => angles.includes(f));
  let data = new Float32Array(Math.min(FIRST_ROWS, capacity) * stride), n = 0;
  /** @type {ReplayEvent[]} */
  const events = [];
  const rec = {
    fields, angles, stride, events,
    /** The rows, one after another. It is replaced when it grows. */
    get data() { return data; },
    get n() { return n; },
    /** No more rows fit: the end of the flight is missing. */
    get full() { return n >= capacity; },
    get t0() { return n ? data[0] : 0; },
    get t1() { return n ? data[(n - 1) * stride] : 0; },
    /** @param {((out: Float32Array, offset: number) => void) | ArrayLike<number>} row @returns {boolean} false when it is full */
    push(row) {
      if (n >= capacity) return false;
      if ((n + 1) * stride > data.length) { const next = new Float32Array(Math.min(capacity * stride, data.length * 2)); next.set(data); data = next; }
      if (typeof row === 'function') row(data, n * stride); else data.set(row, n * stride);
      n++;
      return true;
    },
    /** @param {string} id @param {number} t @param {any} [info] */
    mark(id, t, info = null) { events.push({ t, id, data: info }); },
    /** Last row at or before t (0 when t is earlier than all of them). */
    indexAt(t) {
      let lo = 0, hi = n - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (data[mid * stride] <= t) lo = mid; else hi = mid - 1; }
      return lo;
    },
    /** Values at a time, between the two nearest rows; the first or the last row outside the recording. @param {number} t @param {Record<string, number>} out */
    sample(t, out) {
      if (!n) return out;
      const i = rec.indexAt(t), a = i * stride, b = Math.min(n - 1, i + 1) * stride, span = data[b] - data[a], k = span > 0 ? Math.min(1, Math.max(0, (t - data[a]) / span)) : 0;
      for (let f = 0; f < stride; f++) out[fields[f]] = wraps[f] ? lerpAngle(data[a + f], data[b + f], k) : data[a + f] + (data[b + f] - data[a + f]) * k;
      return out;
    },
    clear() { n = 0; events.length = 0; },
    /** Plain object that JSON can store. @param {Record<string, any>} [meta] kind, aircraft, scenario, seed, meta… */
    toJSON(meta = {}) {
      return { v: 1, ...meta, fields: [...fields], angles: [...angles], n, frames: encode(data.subarray(0, n * stride)), events: events.map((e) => ({ ...e })) };
    },
  };
  return rec;
}

/** @param {any} o what toJSON() returned @returns {ReturnType<typeof createRecorder>} */
export function fromJSON(o) {
  if (o?.v !== 1 || !Array.isArray(o.fields)) throw new Error('unknown replay format');
  const rec = createRecorder({ fields: o.fields, angles: o.angles, capacity: Math.max(1, o.n) }), rows = decode(o.frames);
  if (rows.length !== o.n * o.fields.length) throw new Error('damaged replay');
  for (let i = 0; i < o.n; i++) rec.push(rows.subarray(i * rec.stride, (i + 1) * rec.stride));
  for (const e of o.events) rec.mark(e.id, e.t, e.data);
  return rec;
}

/** Base64 of the little-endian floats. @param {Float32Array} a */
function encode(a) {
  const bytes = new Uint8Array(a.length * 4), view = new DataView(bytes.buffer);
  for (let i = 0; i < a.length; i++) view.setFloat32(i * 4, a[i], true);
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
/** @param {string} text */
function decode(text) {
  const s = atob(text), view = new DataView(new ArrayBuffer(s.length)), out = new Float32Array(s.length >> 2);
  for (let i = 0; i < s.length; i++) view.setUint8(i, s.charCodeAt(i));
  for (let i = 0; i < out.length; i++) out[i] = view.getFloat32(i * 4, true);
  return out;
}
