// Wind on a runway. Pure.
const RAD = Math.PI / 180;
/** Head (+) or tail (−) wind and crosswind from the right (+), kt. Directions in degrees, both true or both magnetic. @param {number} runway @param {number} dir where it comes from @param {number} kt */
export function components(runway, dir, kt) { const a = (dir - runway) * RAD; return { head: kt * Math.cos(a), cross: kt * Math.sin(a) }; }
/** Crosswind to plan with: the gust if there is one. @param {number} runway @param {{ dir: number|null, kt: number, gust?: number|null }} w */
export const worstCross = (runway, w) => (w.dir === null ? w.gust ?? w.kt : Math.abs(components(runway, w.dir, w.gust ?? w.kt).cross));
