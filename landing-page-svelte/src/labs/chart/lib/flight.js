// A graded flight (pure): the aeroplane holds the magnetic heading and the altitude it is given, and the wind does the
// rest. Angles from true north, clockwise; `want.hdg` is magnetic, as the pilot reads it on the compass.
import { classAt } from './airspace.js';
import { FT, inside, milesBetween } from './geo.js';
import { ahead, bearing, beside, magnetic, norm, turnTo, VAR } from './plotter.js';
/** @typedef {import('./geo.js').Metres} Metres */
/** @typedef {import('../content/flights.js').Flight} Flight */
/** legs: places left to fly over, the first one is where the leg starts; track: where it has been; route, tall: the worst error from the route (NM) and from the altitude (ft).
 * @typedef {{ t: number, at: Metres, hdg: number, alt: number, want: { hdg: number, alt: number }, legs: Metres[], leg: number, legT: number, track: Metres[], route: number, tall: number, level: boolean, zoned: boolean, eta: number, end: ''|'there'|'ground'|'late'|'out', fired: number, faults: Record<string, number>, fixes: { at: Metres, real: Metres, nm: number }[] }} State */

/** Kept in a flight: NM from the route, ft from the altitude, minutes from the estimate, NM of a position fix. The FAA test allows 3 NM, 200 ft and 5 minutes on longer legs. */
export const LIMITS = { route: 1.5, alt: 200, eta: 2, fix: 2 };
/** Standard turn, degrees per minute; climb, ft per minute; the first minutes, in which the altitude does not count yet. */
export const TURN = 180, CLIMB = 700, GRACE = 5;
/** NM from a place at which it counts as reached. */
export const REACHED = 1;
const STEP = 0.02, MARK = 0.2;

/** @param {Flight} f @param {Metres} [from] @returns {State} */
export function takeOff(f, from = f.legs[0]) {
  const legs = [from, ...f.legs.slice(1)], hdg = f.hdg ?? bearing(legs[0], legs[1]);
  return { t: 0, at: from, hdg, alt: f.start, want: { hdg: Math.round(magnetic(hdg)), alt: Math.round(f.start / 100) * 100 }, legs, leg: 0, legT: 0, track: [from], route: 0, tall: 0, level: false, zoned: false, eta: f.eta, end: '', fired: 0, faults: {}, fixes: [] };
}
/** NM from the nearest point of a straight stretch. @param {Metres} p @param {Metres} a @param {Metres} b */
export function offRoute(p, a, b) { const { along, side } = beside(p, a, b), long = milesBetween(a, b); return along < 0 ? milesBetween(p, a) : along > long ? milesBetween(p, b) : Math.abs(side); }
const nearestLeg = (/** @type {State} */ s) => Math.min(...s.legs.slice(1).map((b, i) => offRoute(s.at, s.legs[i], b)));

/** Flies some minutes, changing `s`. It stops at an event of the flight or at its end. @param {Flight} f @param {State} s @param {number} minutes @param {((e: number, n: number) => number)|null} height ground, m */
export function advance(f, s, minutes, height) {
  for (let left = minutes; left > 1e-6 && !s.end && !pending(f, s); left -= STEP) {
    const dt = Math.min(STEP, left), turn = turnTo(s.hdg, s.want.hdg + VAR), climb = s.want.alt - s.alt;
    s.hdg = norm(s.hdg + Math.sign(turn) * Math.min(Math.abs(turn), TURN * dt)); s.alt += Math.sign(climb) * Math.min(Math.abs(climb), CLIMB * dt);
    s.at = ahead(ahead(s.at, s.hdg, (f.tas * dt) / 60), f.real.dir + 180, (f.real.kt * dt) / 60); s.t += dt;
    if (milesBetween(s.at, s.track[s.track.length - 1]) > MARK) s.track.push(s.at);
    const a = s.legs[s.leg], b = s.legs[s.leg + 1], last = s.leg === s.legs.length - 2, near = milesBetween(s.at, b);
    if (!f.hidden) s.route = Math.max(s.route, nearestLeg(s));
    if (!s.level) { if (Math.abs(s.alt - f.alt) <= 100) s.level = true; else if (s.t > GRACE) s.tall = Math.max(s.tall, Math.abs(s.alt - f.alt)); } else s.tall = Math.max(s.tall, Math.abs(s.alt - f.alt));
    if (!f.clear && classAt(s.at, s.alt) === 'B') s.zoned = true;
    if (height && height(...s.at) >= s.alt * FT) s.end = 'ground'; else if (!inside(s.at)) s.end = 'out'; else if (s.t > f.max) s.end = 'late';
    else if (near < REACHED && last) s.end = 'there'; else if (!last && (near < REACHED || beside(s.at, a, b).along >= milesBetween(a, b))) { s.leg++; s.legT = s.t; }
  }
}
/** What the flight asks for now. @param {Flight} f @param {State} s */
export const pending = (f, s) => { const e = f.events[s.fired]; return e?.when(s) ? e : null; };
/** The rest of the way after a change of plan. @param {State} s @param {Metres} to */
export function divert(s, to) { s.legs = [...s.legs.slice(0, s.leg + 1), s.at, to]; s.leg = s.legs.length - 2; s.legT = s.t; }
/** Groundspeed held since the last turning point. @param {State} s */
export const speedOf = (s) => milesBetween(s.legs[s.leg], s.at) / Math.max(0.01, (s.t - s.legT) / 60);
/** What lies a minute ahead: ground, class B without a clearance, or nothing to say; `in`: already inside. @param {Flight} f @param {State} s @param {((e: number, n: number) => number)|null} height @returns {''|'ground'|'zone'|'in'} */
export function warning(f, s, height) {
  const q = { ...s, track: [s.at] }, inB = !f.clear && classAt(s.at, s.alt) === 'B'; for (let i = 0; i < 12; i++) {
    const turn = turnTo(q.hdg, q.want.hdg + VAR), climb = q.want.alt - q.alt; q.hdg = norm(q.hdg + Math.sign(turn) * Math.min(Math.abs(turn), TURN / 10)); q.alt += Math.sign(climb) * Math.min(Math.abs(climb), CLIMB / 10);
    q.at = ahead(ahead(q.at, q.hdg, f.tas / 600), f.real.dir + 180, f.real.kt / 600);
    if (height && height(...q.at) >= (q.alt - 300) * FT) return 'ground'; if (!inB && !f.clear && classAt(q.at, q.alt) === 'B') return 'zone';
  }
  return inB ? 'in' : '';
}

/** @typedef {{ key: string, ok: boolean, value: number, cost: number }} Row */
/** One line per thing that is graded; `cost` is how many letters a fault takes. @param {Flight} f @param {State} s @returns {Row[]} */
export function review(f, s) {
  const row = (/** @type {string} */ key, /** @type {boolean} */ ok, value = 0, cost = 1) => ({ key, ok, value, cost }), out = [];
  if (f.plan.length) out.push(row('plan', !s.faults.plan, s.faults.plan ?? 0));
  if (f.hidden) out.push(row('fix', s.fixes.length > 0 && s.fixes.every((x) => x.nm <= LIMITS.fix), Math.max(0, ...s.fixes.map((x) => x.nm))));
  if (f.events.some((e) => e.kind === 'divert')) out.push(row('divert', s.fired > 0 && !s.faults.divert));
  if (f.events.some((e) => e.kind === 'pick')) out.push(row('update', s.fired >= f.events.length && !s.faults.update));
  if (!f.hidden) out.push(row('route', s.route <= LIMITS.route, s.route));
  out.push(row('alt', s.level && s.tall <= LIMITS.alt, s.tall));
  if (s.end === 'there') out.push(row('eta', f.hidden ? s.t <= s.eta : Math.abs(s.t - s.eta) <= LIMITS.eta, f.hidden ? Math.max(0, s.t - s.eta) : s.t - s.eta));
  if (!f.clear) out.push(row('zone', !s.zoned, 0, 2));
  if (s.end !== 'there') out.unshift(row('arrive', false, 0, 3));
  return out;
}
/** @param {Flight} f @param {State} s @returns {'A'|'B'|'C'|'D'} */
export const gradeOf = (f, s) => (s.end === 'there' ? /** @type {'A'} */ ('ABCD'[Math.min(3, review(f, s).reduce((n, r) => n + (r.ok ? 0 : r.cost), 0))]) : 'D');

/** What is seen from the aeroplane: how far, and where, measured from the nose to the right. @template {{ at: Metres }} T @param {State} s @param {T[]} list @param {number} far NM */
export const around = (s, list, far) => list.map((p) => ({ ...p, nm: milesBetween(s.at, p.at), side: turnTo(s.hdg, bearing(s.at, p.at)) })).filter((p) => p.nm <= far);
