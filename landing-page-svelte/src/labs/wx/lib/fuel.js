// Fuel for a flight. Pure.
import { STATIONS } from './metar.js';
import { leg } from './map.js';
/** Fuel plan of a Cessna 172S: 110 kt, 9 US gal an hour, 53 usable. */
export const PLAN = { tas: 110, gph: 9, usable: 53 };
/** @param {{ from: string, to: string, alt?: string|null, headwind?: number, night?: boolean }} p */
export function fuel(p) { const a = leg(STATIONS[p.from], STATIONS[p.to]).nm, b = p.alt ? leg(STATIONS[p.to], STATIONS[p.alt]).nm : 0, gs = PLAN.tas - (p.headwind ?? 0), trip = (a / gs) * PLAN.gph + 1.4, alt = b ? (b / gs) * PLAN.gph + 1 : 0, reserve = (p.night ? 0.75 : 0.5) * PLAN.gph; return { nm: a, altNm: b, min: (a / gs) * 60, trip, alt, reserve, total: trip + alt + reserve }; }
/** Plan of what a scene shows. @param {any} s */
export const planOf = (s) => fuel({ from: s.from, to: s.to, alt: s.alt && s.alt !== 'none' ? s.alt : null, headwind: s.headwind, night: s.night });
