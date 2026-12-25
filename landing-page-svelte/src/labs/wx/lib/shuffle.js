// The same order every time for the same name, so that going back does not move the answers.
/** @param {number} n @param {string} name @returns {number[]} */
export function shuffle(n, name) { let h = 2166136261; for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const l = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 13), 16777619); const j = ((h ^ (h >>> 16)) >>> 0) % (i + 1); [l[i], l[j]] = [l[j], l[i]]; } return l; }
