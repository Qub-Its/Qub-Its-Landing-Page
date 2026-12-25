// Questions about an overhead (pure): where something is, or what the marked thing is.

/** @typedef {{ type: 'where'|'what', id: string, text: string, options: string[] }} Question  text, options = keys of the texts; several items share one */
export const ROUND = 10;
const random = (/** @type {number} */ seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mixed = (/** @type {any[]} */ list, /** @type {() => number} */ r) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** @param {import('../../shared/overhead/panel.js').Panel} P @param {string[]} [skip] texts of things that cannot be asked about: they have no name of their own on the panel */
export function createQuiz({ ITEMS }, skip = []) {
  const POOL = ITEMS.filter((i) => !skip.includes(i.text));
  /** @param {number} seed @param {{ plate?: 'fwd'|'aft'|'all', names?: Record<string, [string, string]> }} [o] names: texts, to leave out options that are called the same @returns {Question[]} */
  function makeRound(seed, { plate = 'all', names } = {}) {
    const r = random(seed), pool = POOL.filter((i) => plate === 'all' || i.plate === plate), first = /** @type {typeof pool} */ ([]);
    for (const i of mixed(pool, r)) { if (first.length === ROUND) break; if (!first.some((q) => q.text === i.text)) first.push(i); }
    return first.map((i, n) => {
      const same = (/** @type {string} */ a, /** @type {string} */ b) => a === b || (!!names && names[a][0] === names[b][0]);
      const others = /** @type {string[]} */ ([]); const light = i.kind === 'light', near = mixed(POOL, r).sort((a, b) => Number(b.module === i.module) - Number(a.module === i.module));
      for (const j of near) { if (others.length === 3) break; if ((j.kind === 'light') === light && !same(j.text, i.text) && !others.some((o) => same(o, j.text))) others.push(j.text); }
      return { type: n % 2 ? 'what' : 'where', id: i.id, text: i.text, options: mixed([i.text, ...others], r) };
    });
  }
  /** Whether an answer is right: an item of the panel, or one of the options. @param {Question} q @param {string} answer */
  const isRight = (q, answer) => (q.type === 'what' ? answer === q.text : ITEMS.find((i) => i.id === answer)?.text === q.text);
  return { makeRound, isRight };
}
