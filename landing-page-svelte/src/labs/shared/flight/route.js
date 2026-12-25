// Lateral and vertical guidance along a published departure (pure; it knows nothing about any aircraft).
// The route is a line of points a few metres apart: straight out from the runway, then arcs and straight legs. When the first
// turn begins, the line is laid again from where the aircraft really is. x east, y north, metres from the threshold; true courses.

/** @typedef {import('../world/departures.js').Departure} Departure */
/** @typedef {{ x: number, y: number, d: number, leg: number }} Point  d: metres from the start of the line; leg: index in departure.legs */
/** @typedef {{ x: number, y: number, alt: number, ias: number, gs: number, track: number, radioAlt: number, onGround: boolean }} Fly  what route.update() reads of the aircraft */
/**
 * @typedef {{ leg: number, targetTrack: number, targetBank: number, targetFt: number, minFt: number|null, maxFt: number, maxKt: number, targetKt: number, crossM: number,
 *   toFixM: number, turning: boolean, done: boolean, lost: boolean }} Guide
 * targetFt: height to climb to; minFt: at least, at the next fix with a limit; maxFt: never above; maxKt: never faster; targetKt: a comfortable speed below it;
 * crossM: metres right (+) or left (−) of the route; toFixM: along the route to the end of this leg
 */

const DEG = 180 / Math.PI, G = 9.80665, KT = 0.514444, NM = 1852;
const STEP = 60;
/** Bank of the turns, deg, and speed they are drawn for, kt. */
export const TURN_BANK = 25, TURN_KT = 220;
/** Never faster below 10,000 ft (the general rule in the United States), kt. */
export const LOW_KT = 250;
/** Within this distance the route counts as flown; beyond LOST_NM the run ends. */
export const ROUTE_NM = 1, LOST_NM = 6;
/** Climb speed until the clean-up begins, ft above the runway. */
const CLEAN_FT = 1000;
/** Seconds of flight between the aircraft and the point of the route it aims at. */
const AHEAD_S = 14;

const clamp = (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.min(b, Math.max(a, v));
/** a − b, −180…180. */
export const turnBy = (/** @type {number} */ a, /** @type {number} */ b) => ((((a - b) % 360) + 540) % 360) - 180;
const course = (/** @type {number} */ dx, /** @type {number} */ dy) => (Math.atan2(dx, dy) * DEG + 360) % 360;
const radiusOf = (/** @type {number} */ kt) => (kt * KT) ** 2 / (G * Math.tan(TURN_BANK / DEG));

/** Adds points up to (x, y) in a straight line. @param {Point[]} line */
function straight(line, x, y, leg) {
  const a = line[line.length - 1], len = Math.hypot(x - a.x, y - a.y), n = Math.max(1, Math.ceil(len / STEP));
  for (let i = 1; i <= n; i++) line.push({ x: a.x + ((x - a.x) * i) / n, y: a.y + ((y - a.y) * i) / n, d: a.d + (len * i) / n, leg });
}
/** Adds an arc that starts on course `from` and turns `by` degrees (+ = right). @param {Point[]} line */
function arc(line, from, by, r, leg) {
  const a = line[line.length - 1], side = Math.sign(by), n = Math.max(1, Math.ceil((Math.abs(by) / DEG) * r / STEP)), h = from / DEG;
  const cx = a.x + side * r * Math.cos(h), cy = a.y - side * r * Math.sin(h);
  for (let i = 1; i <= n; i++) {
    const c = h + (by / DEG) * (i / n);
    line.push({ x: cx - side * r * Math.cos(c), y: cy + side * r * Math.sin(c), d: a.d + (Math.abs(by) / DEG) * r * (i / n), leg });
  }
}
/** Degrees to turn, to the given side, so that the arc comes out pointing at a fix; null when the fix lies inside the turn. */
function turnTo(p, from, side, r, fix) {
  const h = from / DEG, cx = p.x + side * r * Math.cos(h), cy = p.y - side * r * Math.sin(h), dx = fix.x - cx, dy = fix.y - cy, dist = Math.hypot(dx, dy);
  if (dist <= r) return null;
  // On the way out the course to the fix is that of the centre to the fix, less the angle that the radius takes.
  const out = Math.atan2(dx, dy) + side * Math.asin(r / dist);
  const by = (side * (out - h) * DEG + 720) % 360;
  return side * (by > 359 ? 0 : by);
}

/** The line from a position on course `track`, from leg `first` to the end. @param {Departure} dep @param {{ x: number, y: number }} from */
function lay(dep, from, track, first) {
  /** @type {Point[]} */
  const line = [{ x: from.x, y: from.y, d: 0, leg: first }];
  let now = track;
  for (let i = first; i < dep.legs.length; i++) {
    const leg = dep.legs[i], fix = /** @type {{ x: number, y: number }} */ (leg), p = line[line.length - 1], next = dep.legs[i + 1];
    let r = radiusOf(Math.min(leg.maxKt ?? LOW_KT, TURN_KT) + 10);
    if (leg.type === 'DF') {
      const near = turnBy(course(fix.x - p.x, fix.y - p.y), now), side = leg.turn ? (leg.turn === 'R' ? 1 : -1) : Math.sign(near) || 1;
      const by = turnTo(p, now, side, r, fix);
      if (by === null) throw new Error(`${dep.id}: ${leg.fix} is too close to the turn`);
      if (Math.abs(by) > 0.5) arc(line, now, by, r, i);
    }
    const start = line[line.length - 1], c = course(fix.x - start.x, fix.y - start.y), left = Math.hypot(fix.x - start.x, fix.y - start.y);
    // Fly-by: the turn to the next leg starts before the fix.
    if (next?.type === 'TF' && !leg.flyOver) {
      const by = turnBy(course(/** @type {number} */ (next.x) - fix.x, /** @type {number} */ (next.y) - fix.y), c);
      r = radiusOf(Math.min(next.maxKt ?? LOW_KT, TURN_KT) + 10);
      const early = Math.min(r * Math.tan(Math.abs(by) / 2 / DEG), left * 0.5), radius = early / Math.tan(Math.abs(by) / 2 / DEG);
      straight(line, start.x + Math.sin(c / DEG) * (left - early), start.y + Math.cos(c / DEG) * (left - early), i);
      if (Math.abs(by) > 0.5) { arc(line, c, by / 2, radius, i); arc(line, c + by / 2, by / 2, radius, i + 1); }
      now = (c + by + 360) % 360;
    } else { straight(line, fix.x, fix.y, i); now = c; }
  }
  return line;
}

/** @param {Departure} dep */
export function createRoute(dep) {
  const rw = dep.runway, s = Math.sin(rw.hdg / DEG), k = Math.cos(rw.hdg / DEG), first = dep.legs[0];
  const begin = -(rw.displacedM ?? 0);
  /** Where the first turn is expected, before the flight: about 2.6 km after the brakes are released. */
  const turnAt = begin + 2600;
  const out = (/** @type {number} */ along) => ({ x: along * s, y: along * k });
  /** @type {Point[]} */
  let line = [{ ...out(begin), d: 0, leg: 0 }];
  straight(line, out(turnAt).x, out(turnAt).y, 0);
  line.push(...lay(dep, out(turnAt), rw.hdg, 1).slice(1).map((p) => ({ ...p, d: p.d + turnAt - begin })));
  let at = 0, onWay = false;
  /** @type {Guide} */
  const guide = { leg: 0, targetTrack: rw.hdg, targetBank: 0, targetFt: dep.topFt, minFt: null, maxFt: dep.topFt, maxKt: first.maxKt ?? LOW_KT, targetKt: 165, crossM: 0, toFixM: 0, turning: false, done: false, lost: false };

  /** Metres left before the point where each leg ends. */
  const endOf = (/** @type {number} */ leg) => { let d = 0; for (const p of line) if (p.leg <= leg) d = p.d; return d; };
  let ends = dep.legs.map((_, i) => endOf(i));

  function limits(/** @type {Fly} */ f) {
    // The lowest speed limit of the legs that are left before it stops applying: a limit at a fix applies on the way to it.
    const next = dep.legs.slice(guide.leg), here = next.find((l) => l.maxKt), min = next.find((l) => l.type !== 'VA' && l.minFt);
    guide.maxKt = Math.min(LOW_KT, here?.maxKt ?? LOW_KT);
    guide.minFt = min?.minFt ?? null;
    guide.targetKt = f.radioAlt < CLEAN_FT ? 165 : guide.maxKt - 8;
  }

  return {
    get line() { return line; },
    guide,
    /** Call it after every simulation step. @param {Fly} f @returns {Guide} */
    update(f) {
      if (guide.done || guide.lost) return guide;
      if (!onWay) {
        // Straight ahead until the height of the first turn.
        const along = f.x * s + f.y * k;
        guide.crossM = f.x * k - f.y * s; guide.targetTrack = (rw.hdg - clamp(guide.crossM / 40, -20, 20) + 360) % 360;
        guide.toFixM = Math.max(0, turnAt - along);
        if (!f.onGround && f.alt >= /** @type {number} */ (first.untilFt)) {
          onWay = true;
          // What was flown so far, and from here the published route.
          const flown = line.filter((p) => p.leg === 0 && (p.x * s + p.y * k) < along), last = flown[flown.length - 1] ?? line[0], base = last.d + Math.hypot(f.x - last.x, f.y - last.y);
          line = [...flown, ...lay(dep, f, f.track, 1).map((p) => ({ ...p, d: p.d + base }))];
          at = flown.length; ends = dep.legs.map((_, i) => endOf(i));
        } else {
          guide.targetBank = f.onGround || f.radioAlt < 50 ? 0 : clamp(turnBy(guide.targetTrack, f.track), -15, 15);
          limits(f); return guide;
        }
      }
      // The nearest point ahead, not further than a few kilometres so that the end of a long turn is not taken for its start.
      let best = Infinity, i = at;
      for (let j = at; j < line.length && line[j].d < line[at].d + 5000; j++) { const q = Math.hypot(line[j].x - f.x, line[j].y - f.y); if (q < best) { best = q; i = j; } }
      at = i;
      const a = line[Math.min(i, line.length - 2)], b = line[Math.min(i, line.length - 2) + 1], c = Math.atan2(b.x - a.x, b.y - a.y);
      guide.leg = line[i].leg;
      guide.crossM = (f.x - a.x) * Math.cos(c) - (f.y - a.y) * Math.sin(c);
      guide.toFixM = Math.max(0, ends[guide.leg] - line[i].d);
      const reach = line[i].d + clamp(f.gs * KT * AHEAD_S, 900, 2600);
      let j = i; while (j < line.length - 1 && line[j].d < reach) j++;
      // Past the last fix it goes on in the same direction.
      const more = Math.max(0, reach - line[j].d), end = line[line.length - 1], before = line[line.length - 2], cEnd = Math.atan2(end.x - before.x, end.y - before.y);
      guide.targetTrack = course(line[j].x + more * Math.sin(cEnd) - f.x, line[j].y + more * Math.cos(cEnd) - f.y);
      let off = turnBy(guide.targetTrack, f.track);
      // More than half a turn to go: to the side of the chart.
      const side = dep.legs[guide.leg].turn; if (side && Math.abs(off) > 150) off = side === 'R' ? Math.abs(off) : -Math.abs(off);
      guide.targetBank = clamp(off * 1.2, -TURN_BANK, TURN_BANK); guide.turning = Math.abs(off) > 12;
      limits(f);
      guide.lost = Math.abs(guide.crossM) > LOST_NM * NM || best > LOST_NM * NM;
      guide.done = !guide.lost && i >= line.length - 1;
      return guide;
    },
  };
}
