// Simple physics of the atmosphere for the lessons. Pure. Figures: FAA-H-8083-28B chapters 4, 5, 8 and 13, and the Pilot's
// Handbook of Aeronautical Knowledge, chapter 12.
export const DRY = 3, MOIST = 1.8, ISA_RATE = 1.98; // °C per 1,000 ft; the moist rate goes from 1.1 to 2.8, here one value.
export const FT_HPA = 30; // near sea level, 1 hPa is about 30 ft (1 inHg, about 1,000 ft)
export const isaTemp = (/** @type {number} */ ft) => 15 - (ISA_RATE * ft) / 1000;
/** Pressure in hPa. */
export const isaPressure = (/** @type {number} */ ft) => 1013.25 * (1 - 6.8756e-6 * ft) ** 5.2559;
export const inHg = (/** @type {number} */ hpa) => hpa / 33.8639;
/** Height that the altimeter indicates when it is set to `set` and the pressure is `qnh`. */
export const indicated = (/** @type {number} */ trueFt, /** @type {number} */ set, /** @type {number} */ qnh) => trueFt + (set - qnh) * FT_HPA;
/** Real height of an aeroplane that keeps `ind` on its altimeter. */
export const trueAltitude = (/** @type {number} */ ind, /** @type {number} */ set, /** @type {number} */ qnh) => ind + (qnh - set) * FT_HPA;
export const pressureAltitude = (/** @type {number} */ ft, /** @type {number} */ qnh) => ft + (1013.25 - qnh) * FT_HPA;
/** Rule of thumb: 120 ft for each degree away from standard. */
export const densityAltitude = (/** @type {number} */ pa, /** @type {number} */ t) => pa + 120 * (t - isaTemp(pa));
export const density = (/** @type {number} */ ft) => (1 - 6.8756e-6 * ft) ** 4.2559;
/** Ground roll of a takeoff, in feet: the 960 ft of a Cessna 172S on a standard day at sea level, longer as the air thins (simplified). */
export const groundRoll = (/** @type {number} */ da) => 960 / density(da) ** 2.4;
/** Relative humidity, %. */
export const humidity = (/** @type {number} */ t, /** @type {number} */ td) => { const e = (/** @type {number} */ x) => Math.exp((17.625 * x) / (243.04 + x)); return Math.min(100, (100 * e(td)) / e(t)); };
/** Height above the ground, ft, at which rising air reaches its dew point: the two close 2.44 °C every 1,000 ft. */
export const cloudBase = (/** @type {number} */ t, /** @type {number} */ td) => (Math.max(0, t - td) / 2.44) * 1000;
/** @param {number} rate how much the surrounding air cools, °C per 1,000 ft @returns {'stable'|'conditional'|'unstable'} */
export const stability = (rate) => (rate <= MOIST ? 'stable' : rate <= DRY ? 'conditional' : 'unstable');
/** Rising air at a height above the ground. @param {number} t @param {number} td @param {number} h ft */
export function parcelTemp(t, td, h) { const base = cloudBase(t, td); return h <= base ? t - (DRY * h) / 1000 : t - (DRY * base) / 1000 - (MOIST * (h - base)) / 1000; }
/** The cloud that rising air makes. `free`: height from which it rises by itself. @param {number} t @param {number} td @param {number} rate @returns {{ base: number, top: number, free: number, kind: 'st'|'cu'|'tcu'|'none' }} */
export function cloudOf(t, td, rate) {
  const base = cloudBase(t, td), free = rate > DRY ? 0 : rate <= MOIST ? Infinity : (base * (DRY - MOIST)) / (rate - MOIST);
  if (base > 9000) return { base, top: base, free, kind: 'none' };
  if (rate <= MOIST) return { base, top: base + 900, free, kind: 'st' };
  return free < 8000 ? { base, top: 13200, free, kind: 'tcu' } : { base, top: base + 2400, free, kind: 'cu' };
}
