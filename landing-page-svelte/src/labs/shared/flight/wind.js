// Wind for the flight labs (pure): a steady wind that weakens near the ground, plus seeded gusts.
const KT = 0.514444, RAD = Math.PI / 180;
const HOLD = 0.25; // s between two random gust targets
const TAU_ALONG = 2, TAU_ACROSS = 1.5; // s
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Seeded uniform generator, 0…1 (mulberry32). @param {number} seed */
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Half-width of the uniform targets that gives a first-order filter an output with that standard deviation. */
function targetSpan(deviation, tau) {
  const a = Math.exp(-HOLD / tau);
  return deviation * Math.sqrt((3 * (1 + a)) / (1 - a));
}

/**
 * @param {{ dir: number, kt: number, gust?: number, seed?: number }} o dir = where the wind comes from, deg; kt = mean at
 *   10 m; gust = largest departure from the mean, kt (its standard deviation is about half of that)
 */
export function createWind({ dir, kt, gust = 0, seed = 1 }) {
  const ux = -Math.sin(dir * RAD), uy = -Math.cos(dir * RAD); // where the air goes
  const random = mulberry32(seed), spanA = targetSpan(gust / 2, TAU_ALONG), spanC = targetSpan(gust / 2, TAU_ACROSS);
  let along = 0, across = 0, toA = 0, toC = 0, left = 0;
  return {
    /**
     * Air velocity at a height above the runway. Advances the gusts by dt, so call it once per step.
     * @param {{x: number, y: number, z: number}} out m/s: east, north, up
     * @param {number} hM @param {number} t run time, s (for scripted wind later) @param {number} dt s
     */
    at(out, hM, t, dt) {
      if (gust > 0 && dt > 0) {
        left -= dt;
        if (left <= 1e-9) { left += HOLD; if (left <= 0) left = HOLD; toA = (2 * random() - 1) * spanA; toC = (2 * random() - 1) * spanC; }
        along += (toA - along) * (1 - Math.exp(-dt / TAU_ALONG)); across += (toC - across) * (1 - Math.exp(-dt / TAU_ACROSS));
      }
      const a = clamp(along, -gust, gust) * KT, c = clamp(across, -gust, gust) * KT;
      const v = kt * KT * Math.pow(clamp(hM, 3, 300) / 10, 0.14) + a;
      out.x = ux * v + uy * c; out.y = uy * v - ux * c; out.z = 0.3 * a;
      return out;
    },
  };
}
