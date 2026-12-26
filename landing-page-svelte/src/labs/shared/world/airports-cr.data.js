// Airports of Costa Rica, restated by hand from the electronic AIP published by COCESNA, AMDT 62/26, in effect from 24 December 2026:
// https://www.cocesna.org/aipca/history.html (AD 2 MROC and AD 2 MRPV, sections 2.2, 2.12, 2.13, 2.14 and 2.19).
// Facts only: no chart or text of the AIP is copied. No terms of reuse were found, so every page that uses them shows a notice. When
// renewing: compare each number with the AIP in force, change AIP_EFFECTIVE and run check-airports.mjs.
// Same form as airports.data.js. lat, lon: landing threshold (after any displacement). Lengths there are in feet; here they come from metres.
export const AIP_AMENDMENT = '62/26';
export const AIP_EFFECTIVE = '2026-12-24';
const ft = (/** @type {number} */ m) => m / 0.3048;
/** Degrees, minutes and seconds. @param {number} d @param {number} m @param {number} s */
const dms = (d, m, s) => Math.round((d + m / 60 + s / 3600) * 1e7) / 1e7;

/** @type {typeof import('./airports.data.js').AIRPORT_DATA} */
export const CR_DATA = {
  // The threshold height of the glide path is that of the PAPI (17.63 m); the angle is also the PAPI's, because AD 2.19 gives none for the ILS.
  MROC: {
    ref: { lat: dms(9, 59, 38.0512), lon: -dms(84, 12, 31.8819) }, elevFt: 3048, magVar: -2, landing: '07', gpDeg: 3, ils: { ident: 'IOCO', freq: '109.50' }, ends: {
      '07': { lat: dms(9, 59, 20.6813), lon: -dms(84, 13, 18.3225), magnetic: 71.41, lengthFt: ft(3011), elevFt: 2940, displacedFt: 0, tchFt: ft(17.63), widthFt: ft(45) },
      '25': { lat: dms(9, 59, 49.608), lon: -dms(84, 12, 0.98), magnetic: 251.41, lengthFt: ft(3011), elevFt: 3028, displacedFt: ft(494), tchFt: ft(19.54), widthFt: ft(45) },
    },
  },
  // No PAPI and no published path: 3° to a point 300 m past the threshold is ours.
  MRPV: {
    ref: { lat: dms(9, 57, 25.7044), lon: -dms(84, 8, 22.4174) }, elevFt: 3287, magVar: -2, landing: '10', gpDeg: 3, ils: null, ends: {
      '10': { lat: dms(9, 57, 27.7318), lon: -dms(84, 8, 48.0512), magnetic: 96.45, lengthFt: ft(1566), elevFt: 3238, displacedFt: 0, tchFt: ft(300 * Math.tan(Math.PI / 60)), widthFt: ft(23) },
      '28': { lat: dms(9, 57, 23.677), lon: -dms(84, 7, 56.7836), magnetic: 276.45, lengthFt: ft(1566), elevFt: 3261, displacedFt: 0, tchFt: ft(300 * Math.tan(Math.PI / 60)), widthFt: ft(23) },
    },
  },
};
