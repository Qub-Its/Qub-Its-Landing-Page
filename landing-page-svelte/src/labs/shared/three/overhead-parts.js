// Shapes of the levers, knobs, buttons, guards and frames of the overhead, in millimetres (pure): x right, y towards the back
// of the aircraft, z out of the plate. Every corner keeps its own normal and colour, so that round things look round and the
// light follows them when they move (overhead.js).

/** @typedef {{ pos: number[], nor: number[], col: number[] }} Shape */
/** @typedef {number[]} P */
export const INK = { metal: [0.56, 0.59, 0.61], dull: [0.3, 0.32, 0.34], white: [0.8, 0.82, 0.81], dark: [0.028, 0.031, 0.035], grey: [0.085, 0.095, 0.105], line: [0.9, 0.92, 0.9] };

const unit = (/** @type {P} */ v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
const across = (/** @type {P} */ a, /** @type {P} */ b, /** @type {P} */ c) => { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); return unit([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]); };

export function collector() {
  const out = /** @type {Shape} */ ({ pos: [], nor: [], col: [] });
  const api = {
    out,
    /** Flat or curved polygon, anticlockwise from outside. @param {P[]} p @param {P} c @param {P[]} [n] normal of each corner */
    face(p, c, n) { const flat = n ? null : across(p[0], p[1], p[2]); for (let i = 1; i + 1 < p.length; i++) for (const k of [0, i, i + 1]) { out.pos.push(...p[k]); out.nor.push(...(flat ?? /** @type {P[]} */ (n)[k])); out.col.push(...c); } },
    /**
     * Round thing about z from [radius, height, colour?] rings, from the plate outwards; equal rings make a sharp edge.
     * @param {any[][]} rings @param {number} n sides @param {P} c @param {{ x?: number, y?: number, wave?: (a: number) => number, open?: boolean }} [o] wave: how much the radius changes around it; open: without a lid
     */
    round(rings, n, c, { x = 0, y = 0, wave = () => 1, open = false } = {}) {
      const at = (/** @type {number} */ i, /** @type {number} */ k) => { const a = (i / n) * 2 * Math.PI, r = rings[k][0] * wave(a); return [x + Math.sin(a) * r, y - Math.cos(a) * r, rings[k][1]]; };
      for (let k = 0; k + 1 < rings.length; k++) {
        const dr = rings[k][0] - rings[k + 1][0], dz = rings[k + 1][1] - rings[k][1]; if (Math.hypot(dr, dz) < 1e-6) continue;
        const side = (/** @type {number} */ i) => { const e = 0.02, a = (i / n) * 2 * Math.PI, slope = (wave(a + e) - wave(a - e)) / (2 * e), s = Math.sin(a), q = -Math.cos(a), t = [Math.cos(a), Math.sin(a)]; return unit([(s - t[0] * slope) * dz, (q - t[1] * slope) * dz, dr]); };
        for (let i = 0; i < n; i++) api.face([at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], rings[k + 1][2] ?? c, [side(i), side(i + 1), side(i + 1), side(i)]);
      }
      const last = rings.length - 1; if (!open && rings[last][0] > 0) api.face(Array.from({ length: n }, (_, i) => at(i, last)), rings[last][2] ?? c);
    },
    /** A flat outline pushed out of the plate, with a sloping edge. @param {number[][]} outline anticlockwise @param {number} z0 @param {number} z1 @param {number} edge @param {P} c */
    slab(outline, z0, z1, edge, c) {
      const m = [0, 1].map((j) => outline.reduce((s, p) => s + p[j], 0) / outline.length), r = Math.max(...outline.map((p) => Math.hypot(p[0] - m[0], p[1] - m[1]))), k = 1 - edge / r, top = outline.map((p) => [m[0] + (p[0] - m[0]) * k, m[1] + (p[1] - m[1]) * k]);
      outline.forEach((p, i) => { const j = (i + 1) % outline.length, q = outline[j]; api.face([[...p, z0], [...q, z0], [...q, z1 - edge], [...p, z1 - edge]], c); api.face([[...p, z1 - edge], [...q, z1 - edge], [...top[j], z1], [...top[i], z1]], c); });
      api.face(top.map((p) => [...p, z1]), c);
    },
    /** @param {number} x centre @param {number} y centre @param {number} w @param {number} h @param {number} z0 @param {number} z1 @param {P} c */
    block(x, y, w, h, z0, z1, c, edge = 0.3) { api.slab([[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], z0, z1, edge, c); },
    /** Raised frame around a window. */
    frame(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ t, /** @type {number} */ z, /** @type {P} */ c) {
      const at = (/** @type {number} */ e, /** @type {number} */ q) => [[x - w / 2 - e, y - h / 2 - e, q], [x + w / 2 + e, y - h / 2 - e, q], [x + w / 2 + e, y + h / 2 + e, q], [x - w / 2 - e, y + h / 2 + e, q]], out3 = at(t, 0), up = at(t * 0.7, z), inn = at(t * 0.25, z), low = at(0, 0.5);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; api.face([out3[i], out3[j], up[j], up[i]], c); api.face([up[i], up[j], inn[j], inn[i]], c); api.face([inn[i], inn[j], low[j], low[i]], INK.dark); }
    },
  };
  return api;
}
/** @param {(c: ReturnType<typeof collector>) => void} f @returns {Shape} */
const made = (f) => { const c = collector(); f(c); return c.out; };

/** Bat lever of a switch, hinged at the plate. */
export const lever = () => made((c) => c.round([[1.5, 0.5], [1.25, 5], [1.25, 5, INK.white], [2.2, 7, INK.white], [2.65, 9.6, INK.white], [2.5, 11.2, INK.white], [1.7, 12.3, INK.white], [0.6, 12.7, INK.white]], 12, INK.metal));
/** Nut and collar under a lever: they stay still. */
export const nut = () => made((c) => { c.round([[4.7, 0], [4.7, 0.7], [4.2, 1]], 18, INK.dull); c.round([[3.9, 1], [3.9, 2.1], [3.5, 2.5]], 6, INK.metal); c.round([[2.7, 2.5], [2.7, 3.3], [2.2, 3.6], [1.9, 3, INK.dark]], 14, INK.metal); });
/** Selector: round skirt and a bar to hold it, with its white line. */
export const selector = () => made((c) => {
  c.round([[8.7, 0], [8.7, 2.2], [8.1, 3], [7.4, 3.3]], 32, INK.grey);
  const r = 2.5, half = 8, ends = Array.from({ length: 14 }, (_, i) => { const a = (Math.floor(i / 7) + (i % 7) / 6) * Math.PI; return [Math.cos(a) * r, (i < 7 ? half - r : r - half) + Math.sin(a) * r]; });
  c.slab(ends, 3.3, 12, 0.8, INK.dark); c.block(0, 4.6, 0.9, 5, 12, 12.35, INK.line, 0.05); c.block(0, 7.75, 0.9, 0.7, 4, 11.4, INK.line, 0.05);
});
/** Fluted knob that turns without steps. */
export const dial = () => made((c) => { c.round([[7, 0], [7, 1.4], [6.5, 1.8]], 30, INK.dull); c.round([[6.3, 1.8], [6.1, 8.4], [5.5, 9.2]], 60, INK.grey, { wave: (a) => 1 + 0.035 * Math.cos(a * 15) }); c.round([[4.4, 9.2], [4.2, 9.6]], 24, INK.dull); c.block(0, 3.9, 0.9, 3, 9.2, 9.75, INK.line, 0.05); });
/** Push button with a hollow top, and the ring around it. */
export const button = () => made((c) => c.round([[3.9, 0], [3.9, 4.6], [3.5, 5.1], [3, 5.1], [2, 4.7], [0.8, 4.5]], 20, INK.grey));
export const collar = () => made((c) => c.round([[5.4, 0], [5.4, 1.7], [4.9, 2.2], [4.3, 2.2], [4.1, 0.4, INK.dark]], 24, INK.dull));
/** Body of a korry one millimetre wide, to be stretched: its face is at z = 0 and it goes down through the plate. */
export const cap = () => made((c) => c.slab([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], -8, 0, 0.02, INK.dark));
/** Guard hinged at its back edge (0, 0), closed over the switch; white, to take the colour of each one. */
export const guard = () => made((c) => {
  const w = 5.3, side = [[0, 2.6], [0, 9.5], [-2.2, 14], [-15.6, 14], [-18.4, 11.4], [-18.4, 4.4]]; // y, z of the edge
  for (const s of [-1, 1]) { const f = side.map(([y, z]) => [s * w, y, z]); c.face(s > 0 ? f : [...f].reverse(), INK.white); c.face(s > 0 ? [...f].reverse() : f, INK.white); }
  for (let i = 0; i + 1 < side.length; i++) { const [a, b] = [side[i], side[i + 1]], f = [[w, a[0], a[1]], [-w, a[0], a[1]], [-w, b[0], b[1]], [w, b[0], b[1]]]; c.face([...f].reverse(), INK.white); c.face(f, INK.white); }
  for (const y of [-5, -8.8, -12.6]) c.block(0, y, 8, 1.5, 14, 15.2, INK.white.map((v) => v * 0.62), 0.5);
});
/** The same guard as a frame, for the buttons whose lights are seen through it. */
export const cage = () => made((c) => {
  for (const s of [-1, 1]) { c.block(s * 4.85, -9.2, 0.9, 18.4, 3, 7.6, INK.white, 0.2); }
  for (const y of [-0.9, -17.5]) c.block(0, y, 10.6, 1.8, 3, 7.6, INK.white, 0.2);
  c.block(0, -19, 4, 1.6, 4.5, 7, INK.white, 0.3);
});
/** Hinge of a guard, fixed to the plate. */
export const hinge = () => made((c) => { for (const x of [-5.9, 5.9]) c.block(x, 0, 1.4, 4, 0, 4.6, INK.dull); c.block(0, 1.2, 10.4, 1.6, 0, 2.4, INK.dull); });
