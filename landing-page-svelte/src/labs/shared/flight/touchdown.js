// Touchdown record shared by the flight labs (pure).
/**
 * @typedef {{ t: number, vs: number, ias: number, gs: number, pitch: number, bank: number, crab: number, cross: number,
 *   along: number, g: number, drift: number, kind: 'smooth'|'firm'|'hard'|'crash' }} Touchdown
 *   vs = sink rate at the first main-gear contact as a POSITIVE number of ft/min; crab = heading − ground track, deg;
 *   cross = m right of the centre line; along = m past the threshold; g = peak load factor in the following second
 *   (the simulation keeps raising it); drift = sideways ground speed, kt
 */

/** @param {number} vs positive ft/min @param {{smooth: number, firm: number, hard: number}} bands */
export function classifySink(vs, bands) {
  return vs <= bands.smooth ? 'smooth' : vs <= bands.firm ? 'firm' : vs < bands.hard ? 'hard' : 'crash';
}

/**
 * @param {{t: number, vs: number, ias: number, gs: number, pitch: number, bank: number, hdg: number, track: number, nz: number}} sample
 *   state just before the contact (vs with its sign, + up)
 * @param {{along: number, cross: number}} at main wheels in the runway frame
 * @param {{smooth: number, firm: number, hard: number}} bands
 * @returns {Touchdown}
 */
export function makeTouchdown(sample, at, bands) {
  const vs = Math.max(0, -sample.vs), crab = ((sample.hdg - sample.track + 540) % 360) - 180;
  return {
    t: sample.t, vs, ias: sample.ias, gs: sample.gs, pitch: sample.pitch, bank: sample.bank, crab, cross: at.cross, along: at.along,
    g: sample.nz, drift: sample.gs * Math.sin((-crab * Math.PI) / 180), kind: classifySink(vs, bands),
  };
}
