// What the trainers keep in localStorage about the visitor's progress, read with strict rules: the same ones protect the
// score from damaged data and from a made-up backup code. Pure: the storage is a parameter.
const GRADES = ['A', 'B', 'C', 'D'];
const ID = /^[A-Za-z0-9][\w:.-]{0,47}$/;
const num = (/** @type {any} */ v, max = 1e6) => Number.isFinite(v) && v >= 0 && v <= max;
const letter = (/** @type {any} */ v) => GRADES.includes(v);
const isMap = (/** @type {any} */ o) => !!o && typeof o === 'object' && !Array.isArray(o);

/** The valid entries of a stored object. @param {any} o @param {(v: any) => any} f the clean value, or undefined to drop it @returns {Record<string, any>} */
function entries(o, f) {
  /** @type {Record<string, any>} */
  const out = {};
  if (isMap(o)) for (const [id, v] of Object.entries(o)) { const x = ID.test(id) ? f(v) : undefined; if (x !== undefined) out[id] = x; }
  return out;
}
const flags = (/** @type {any} */ o) => entries(o, (v) => (v === true ? true : undefined));
const letters = (/** @type {any} */ o) => entries(o, (v) => (letter(v) ? v : undefined));
const best = (/** @type {string} */ a, /** @type {string} */ b) => (a <= b ? a : b);
const union = (/** @type {any} */ a, /** @type {any} */ b) => ({ ...a, ...b });
/** Joins two maps, entry by entry. @param {any} a @param {any} b @param {(x: any, y: any) => any} f @returns {Record<string, any>} */
const join = (a, b, f) => Object.fromEntries(Object.keys({ ...a, ...b }).map((k) => [k, k in a && k in b ? f(a[k], b[k]) : a[k] ?? b[k]]));

/** clean(raw) keeps what is valid; merge(a, b) joins two clean values keeping the better one. */
const FLAGS = { clean: flags, merge: union };
const DONE = { clean: (/** @type {any} */ o) => ({ done: flags(o?.done) }), merge: (/** @type {any} */ a, /** @type {any} */ b) => ({ done: union(a.done, b.done) }) };
const LETTERS = { clean: letters, merge: (/** @type {any} */ a, /** @type {any} */ b) => join(a, b, best) };
const SCORED = {
  clean: (/** @type {any} */ o) => entries(o, (v) => (letter(v?.grade) && num(v.score, 100) && num(v.n) && (v.sink == null || num(v.sink))
    ? { grade: v.grade, score: v.score, ...('sink' in v ? { sink: v.sink } : {}), n: v.n } : undefined)),
  merge: (/** @type {any} */ a, /** @type {any} */ b) => join(a, b, (x, y) => ({ ...(y.score > x.score ? y : x), n: Math.max(x.n, y.n) })),
};
const MCDU = {
  // `aid` only exists since the points do: true while the run was helped with "Show me" or "Skip"; `own` = finished without them.
  clean: (/** @type {any} */ o) => entries(o, (v) => (isMap(v) ? { done: num(v.done, 99) ? v.done : 0, ...(v.solo === true ? { solo: true } : {}), ...(v.own === true ? { own: true } : {}), ...(typeof v.aid === 'boolean' ? { aid: v.aid } : {}), ...(num(v.grade, 100) ? { grade: v.grade } : {}) } : undefined)),
  merge: (/** @type {any} */ a, /** @type {any} */ b) => join(a, b, (x, y) => ({ ...x, ...y, done: Math.max(x.done, y.done), ...(x.grade != null || y.grade != null ? { grade: Math.max(x.grade ?? 0, y.grade ?? 0) } : {}) })),
};
const PRACTICE = {
  clean: (/** @type {any} */ o) => ({ streak: num(o?.streak) ? o.streak : 0, best: num(o?.best) ? o.best : 0 }),
  merge: (/** @type {any} */ a, /** @type {any} */ b) => ({ streak: Math.max(a.streak, b.streak), best: Math.max(a.best, b.best) }),
};

const OVERHEAD = {
  clean: (/** @type {any} */ o) => ({ tours: flags(o?.tours), own: flags(o?.own), best: entries(o?.best, (n) => (Number.isInteger(n) && n > 0 && n <= 10 ? n : undefined)) }),
  merge: (/** @type {any} */ a, /** @type {any} */ b) => ({ tours: union(a.tours, b.tours), own: union(a.own, b.own), best: join(a.best, b.best, Math.max) }),
};

const WEATHER = {
  clean: (/** @type {any} */ o) => ({ done: flags(o?.done), own: flags(o?.own), best: letters(o?.best), streak: num(o?.streak) ? o.streak : 0 }),
  merge: (/** @type {any} */ a, /** @type {any} */ b) => ({ done: union(a.done, b.done), own: union(a.own, b.own), best: join(a.best, b.best, best), streak: Math.max(a.streak, b.streak) }),
};
const LESSONS = { clean: (/** @type {any} */ o) => ({ done: flags(o?.done), own: flags(o?.own), flights: letters(o?.flights) }), merge: (/** @type {any} */ a, /** @type {any} */ b) => ({ done: union(a.done, b.done), own: union(a.own, b.own), flights: join(a.flights, b.flights, best) }) };

/** Name of each source → its key and its shape. */
export const SOURCES = {
  c172: { key: 'qubits.c172.progress.v1', ...FLAGS },
  c172man: { key: 'qubits.c172.maneuvers.v1', ...LETTERS },
  mcdu: { key: 'qubits.mcdu.progress.v1', ...MCDU },
  ldg: { key: 'qubits.ldg.progress.v1', ...SCORED },
  ldgLessons: { key: 'qubits.ldg.lessons.v1', ...FLAGS },
  pfd: { key: 'qubits.pfd.progress.v1', ...DONE },
  pfdman: { key: 'qubits.pfd.maneuvers.v1', ...LETTERS },
  g1000: { key: 'qubits.g1000.progress.v1', ...FLAGS },
  tko: { key: 'qubits.tko.progress.v1', ...SCORED },
  tkoLessons: { key: 'qubits.tko.lessons.v1', ...FLAGS },
  sid: { key: 'qubits.tko.departures.v1', ...LETTERS },
  ovh: { key: 'qubits.ovh.progress.v1', ...OVERHEAD },
  ovh320: { key: 'qubits.ovh320.progress.v1', ...OVERHEAD },
  wx: { key: 'qubits.wx.progress.v1', ...WEATHER },
  chart: { key: 'qubits.chart.progress.v1', ...LESSONS },
  e6b: { key: 'qubits.e6b.progress.v1', ...DONE },
  practice: { key: 'qubits.e6b.practice.v1', ...PRACTICE },
};
/** @typedef {Record<keyof typeof SOURCES, any>} Progress */
export const local = () => { try { return globalThis.localStorage; } catch { return undefined; } };
/** @param {Pick<Storage, 'getItem'>|undefined} storage @param {string} key @returns {any} */
export function readJson(storage, key) { try { return JSON.parse(storage?.getItem(key) ?? 'null'); } catch { return null; } }
/** @param {Pick<Storage, 'setItem'>|undefined} storage @param {string} key @param {any} v @returns {boolean} */
export function writeJson(storage, key, v) { try { if (!storage) return false; storage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } }

/** Everything the trainers have stored, clean. @param {Pick<Storage, 'getItem'>|undefined} [storage] @returns {Progress} */
export const readProgress = (storage = local()) => /** @type {any} */ (Object.fromEntries(Object.entries(SOURCES).map(([id, s]) => [id, s.clean(readJson(storage, s.key))])));
export { entries };
