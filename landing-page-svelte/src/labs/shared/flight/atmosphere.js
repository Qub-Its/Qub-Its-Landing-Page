// ISA density helpers (pure).
/** Density ratio at a pressure altitude in feet (troposphere). */
export function sigma(altFt) {
  return Math.pow(1 - 6.8756e-6 * Math.min(36000, Math.max(-2000, altFt)), 4.2559);
}
/** Low-speed true airspeed from indicated airspeed, kt. */
export function tasFromIas(iasKt, altFt) {
  return iasKt / Math.sqrt(sigma(altFt));
}
