// Runway geometry shared by the flight labs (pure): local frame, PAPI, ILS deviations and the markings layout.
// World: x east, y north, metres from the landing threshold. Runway frame: along past the threshold, cross right of
// the centre line.
const DEG = 180 / Math.PI;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** @typedef {{ id: string, hdg: number, lengthM: number, widthM: number, aimM: number, elevFt: number, gpDeg: number,
 *   ils?: {ident: string, freq: string, course: number} }} Runway */

export const SQ07 = {
  airport: { id: 'SQ07', name: 'PUNTA CORAL' },
  runway: { id: '07', hdg: 70, lengthM: 2800, widthM: 45, aimM: 400, elevFt: 0, gpDeg: 3, ils: { ident: 'IMRC', freq: '109.30', course: 70 } },
};

/** @param {Runway} rw @param {{along: number, cross: number}} out */
export function runwayFrame(rw, x, y, out) {
  const s = Math.sin(rw.hdg / DEG), c = Math.cos(rw.hdg / DEG);
  out.along = x * s + y * c; out.cross = x * c - y * s;
  return out;
}

/** @param {Runway} rw @param {{x: number, y: number}} out */
export function fromRunway(rw, along, cross, out) {
  const s = Math.sin(rw.hdg / DEG), c = Math.cos(rw.hdg / DEG);
  out.x = along * s + cross * c; out.y = along * c - cross * s;
  return out;
}

/** @param {Runway} rw */
export function onRunway(rw, along, cross, marginM = 0) {
  return along >= -marginM && along <= rw.lengthM + marginM && Math.abs(cross) <= rw.widthM / 2 + marginM;
}

/** Angle of the eye above the aiming point minus the glide path, deg; null when past the aiming point. */
export function glidepathDev(rw, along, heightM) {
  const d = rw.aimM - along;
  return d > 0 ? Math.atan2(heightM, d) * DEG - rw.gpDeg : null;
}

/** ILS deviations in dots, clamped to ±2 (+ = beam is right / above): localizer 1.25°/dot from the far end of the runway,
 *  glideslope 0.35°/dot from the aiming point (0 once past it). @param {{loc: number, gs: number}} out */
export function ilsDeviation(rw, along, cross, heightM, out) {
  const d = Math.max(1, rw.lengthM - along), g = rw.aimM - along;
  out.loc = clamp((-Math.atan2(cross, d) * DEG) / 1.25, -2, 2);
  out.gs = g > 1 ? clamp((rw.gpDeg - Math.atan2(heightM, g) * DEG) / 0.35, -2, 2) : 0;
  return out;
}

const PAPI = [-0.5, -0.17, 0.17, 0.5];
/** @returns {number} white lights seen from that eye position, 0…4 (2 = on path) */
export function papiState(rw, along, heightM) {
  const d = rw.aimM - along;
  if (d <= 0) return 4;
  const a = Math.atan2(heightM, d) * DEG - rw.gpDeg;
  let n = 0;
  for (let i = 0; i < 4; i++) if (a > PAPI[i]) n++;
  return n;
}

const TDZ = [[150, 3], [300, 2], [450, 2], [600, 2], [750, 1], [900, 1]];
/** Markings and PAPI positions in runway metres, derived from the runway (used by the runway shader and the lights).
 *  The light lists (edge, centre line, approach…) are added in Phase 1. @param {Runway} rw */
export function runwayLayout(rw) {
  const k = rw.widthM / 45;
  return {
    length: rw.lengthM, width: rw.widthM,
    threshold: { from: 6, len: 30, stripes: rw.widthM >= 45 ? 12 : rw.widthM >= 30 ? 8 : 6 },
    designation: { text: rw.id, at: 48, height: 18 },
    centre: { from: 78, stripe: 30, gap: 20 },
    aim: { at: rw.aimM, len: 45, width: 10 * k, offset: 9 * k },
    // Pairs every 150 m, except the one the aiming-point marking replaces.
    tdz: TDZ.filter(([at]) => Math.abs(at - rw.aimM) >= 75 && at <= rw.lengthM / 2 - 270).map(([at, pairs]) => ({ at, pairs })),
    tdzLen: 22.5, tdzWidth: 3 * k,
    side: { width: 0.9 }, rubber: { from: 250, to: 800 },
    /** Unit 0 is the nearest to the runway and has the highest angle, so it is the first to turn red. */
    papi: [0, 1, 2, 3].map((i) => ({ along: rw.aimM, cross: -(rw.widthM / 2 + 15 + 9 * i) })),
  };
}
