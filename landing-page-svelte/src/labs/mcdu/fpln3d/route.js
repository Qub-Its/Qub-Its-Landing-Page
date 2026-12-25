// Pure geometry for the MCDU trainer's 3D flight plan map (no three.js import: runs in Node checks).
// Local equirectangular projection in NM around the route centre: +x = east, −z = north (as the PFD 3D view).
// Vertical profile is a teaching approximation: climb 2.5 NM / 1000 ft, descent 3 NM / 1000 ft (3:1 rule).
const R_NM = 3440.065, rad = Math.PI / 180;
export const CLIMB_NM_PER_KFT = 2.5, DESCENT_NM_PER_KFT = 3;

/** Great-circle distance in NM (same haversine as the trainer's dist()). */
export function haversineNm(a, b) {
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R_NM * Math.asin(Math.sqrt(h));
}

/** @param {{lat: number, lon: number}[]} pts */
export function project(pts) {
  const n = pts.length || 1;
  const lat0 = pts.reduce((s, p) => s + p.lat, 0) / n, lon0 = pts.reduce((s, p) => s + p.lon, 0) / n;
  const k = 60 * Math.cos(lat0 * rad);
  return { center: { lat: lat0, lon: lon0 }, toXZ: (lat, lon) => [(lon - lon0) * k, -(lat - lat0) * 60] };
}

/** '08R' → 80, '27' → 270, '36' → 0. */
export function runwayHeading(id) {
  const n = parseInt(String(id), 10);
  return Number.isFinite(n) ? (n * 10) % 360 : 0;
}

/** Altitude (ft) at a distance along the route. */
export function profileAt(route, d) {
  const { crzFt, origEl, destEl, totalNm } = route;
  if (crzFt == null || route.points.length < 2) return origEl;
  let top = Math.max(crzFt, origEl, destEl);
  for (const s of route.steps || []) if (d > s.distNm) top = Math.max(top, Math.min(s.ft, top + ((d - s.distNm) / CLIMB_NM_PER_KFT) * 1000));
  const up = origEl + (d / CLIMB_NM_PER_KFT) * 1000, down = destEl + ((totalNm - d) / DESCENT_NM_PER_KFT) * 1000;
  return Math.min(top, up, down);
}

function posAt(route, d) {
  const pts = route.points;
  let i = 1;
  while (i < pts.length - 1 && pts[i].distNm < d) i++;
  const a = pts[i - 1], b = pts[i], span = b.distNm - a.distNm;
  const f = span > 0 ? Math.min(1, Math.max(0, (d - a.distNm) / span)) : 0;
  const headingDeg = (Math.atan2(b.x - a.x, -(b.z - a.z)) / rad + 360) % 360;
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, headingDeg };
}

const at = (route, d) => { const { x, z } = posAt(route, d); return { distNm: d, x, z, altFt: profileAt(route, d) }; };

/** Holding pattern on the ground plane, in NM: the inbound course ends at the fix and every turn starts there. */
export function holdPath({ x, z, crs, turn, nm }, scale = 1, steps = 12) {
  const c = crs * rad, dx = Math.sin(c), dz = -Math.cos(c), side = turn === 'L' ? -1 : 1, rx = Math.cos(c) * side, rz = Math.sin(c) * side;
  const r = 1.2 * scale, len = nm * scale, pts = [];
  for (const [back, sign] of [[0, 1], [len, -1]]) for (let i = 0; i <= steps; i++) {
    const a = (Math.PI * i) / steps, across = r * (1 - sign * Math.cos(a)), along = sign * r * Math.sin(a) - back;
    pts.push({ x: x + rx * across + dx * along, z: z + rz * across + dz * along });
  }
  return [...pts, pts[0]];
}

/** @param {any} snap mcdu:plan snapshot */
export function buildRoute(snap) {
  const airports = snap?.airports || {};
  const wpts = [], holds = [];
  let gap = false;
  for (const it of snap?.items || []) {
    if (it?.t === 'disco') { gap = wpts.length > 0; continue; }
    if (it?.t === 'hold') { if (wpts.length) holds.push({ ...it, i: wpts.length - 1 }); continue; }
    if (it?.t !== 'wpt' || !Number.isFinite(it.lat) || !Number.isFinite(it.lon)) continue;
    wpts.push({ id: it.id, kind: it.kind || 'wpt', lat: it.lat, lon: it.lon, discoBefore: gap });
    gap = false;
  }
  const elOf = (p) => (p && (p.kind === 'orig' || p.kind === 'dest') && Number.isFinite(airports[p.id]?.el) ? airports[p.id].el : 0);
  const origEl = Number.isFinite(snap?.startAlt) ? snap.startAlt : elOf(wpts[0]), destEl = elOf(wpts[wpts.length - 1]);
  const crzFt = Number.isFinite(snap?.crz) && snap.crz > 0 ? snap.crz * 100 : null;
  const proj = project(wpts);
  let cum = 0;
  const points = wpts.map((w, i) => {
    if (i) cum += haversineNm(wpts[i - 1], w);
    const [x, z] = proj.toXZ(w.lat, w.lon);
    return { id: w.id, kind: w.kind, x, z, distNm: cum, altFt: 0, discoBefore: w.discoBefore };
  });
  const route = { points, legs: [], segments: [], toc: null, tod: null, peak: null, totalNm: cum,
    flat: crzFt == null || points.length < 2, crzFt, origEl, destEl, center: proj.center,
    steps: crzFt == null ? [] : (snap?.steps || []).map((s) => ({ ft: s.alt, distNm: points.find((p) => p.id === s.at)?.distNm })).filter((s) => s.distNm != null) };
  for (const p of points) p.altFt = profileAt(route, p.distNm);
  route.holds = holds.map((h) => ({ ...h, x: points[h.i].x, z: points[h.i].z, altFt: points[h.i].altFt }));
  if (points.length < 2) return route;

  const breaks = [];
  if (crzFt != null) {
    const climbEnd = Math.max(0, ((crzFt - origEl) / 1000) * CLIMB_NM_PER_KFT);
    const topFt = Math.max(crzFt, ...route.steps.map((s) => s.ft));
    const descStart = cum - Math.max(0, ((topFt - destEl) / 1000) * DESCENT_NM_PER_KFT);
    if (climbEnd < descStart) { route.toc = at(route, climbEnd); route.tod = at(route, descStart); breaks.push(route.toc, route.tod);
      let ft = crzFt; for (const s of route.steps) { breaks.push(at(route, s.distNm), at(route, Math.min(descStart, s.distNm + ((s.ft - ft) / 1000) * CLIMB_NM_PER_KFT))); ft = s.ft; } }
    else {
      const k1 = 1000 / CLIMB_NM_PER_KFT, k2 = 1000 / DESCENT_NM_PER_KFT;
      const d = Math.min(cum, Math.max(0, (destEl - origEl + cum * k2) / (k1 + k2)));
      route.peak = at(route, d); breaks.push(route.peak);
    }
  }
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    route.legs.push({ from: i - 1, to: i, disco: b.discoBefore });
    const inner = breaks.filter((p) => p.distNm > a.distNm && p.distNm < b.distNm).sort((p, q) => p.distNm - q.distNm);
    route.segments.push({ disco: b.discoBefore, pts: [a, ...inner, b].map(({ x, z, altFt }) => ({ x, z, altFt })) });
  }
  return route;
}

/** Position, altitude and heading at fraction t ∈ [0, 1] of the route (for "Fly route"). */
export function pointAt(route, t) {
  if (route.points.length < 2) {
    const p = route.points[0] || { x: 0, z: 0, altFt: 0 };
    return { x: p.x, z: p.z, altFt: p.altFt, headingDeg: 0, distNm: 0 };
  }
  const d = Math.min(1, Math.max(0, t)) * route.totalNm;
  const { x, z, headingDeg } = posAt(route, d);
  return { x, z, altFt: profileAt(route, d), headingDeg, distNm: d };
}

// Heading smoothing: each leg's (unwrapped) heading is averaged with a triangular kernel of half width `half` NM, so
// the turn at a waypoint is spread over 2·half and the turn rate is continuous. A pure function of the distance, so
// scrubbing and flying give the same attitude.
export const SMOOTH_FRAC = 0.04, BANK_MAX = 25;
const BANK_PER_DEG_S = 0.7;
const cdf = (u) => (u <= -1 ? 0 : u >= 1 ? 1 : u < 0 ? (1 + u) ** 2 / 2 : 1 - (1 - u) ** 2 / 2);

function headingSteps(route) {
  const steps = [];
  let prev = null;
  for (let i = 1; i < route.points.length; i++) {
    const a = route.points[i - 1], b = route.points[i];
    if (b.distNm - a.distNm <= 0) continue;
    const raw = (Math.atan2(b.x - a.x, -(b.z - a.z)) / rad + 360) % 360;
    const h = prev == null ? raw : prev + ((((raw - prev) % 360) + 540) % 360) - 180;
    steps.push({ d: a.distNm, h, turn: prev == null ? 0 : h - prev });
    prev = h;
  }
  return steps;
}

/** Smoothed heading (deg, 0–360) and its rate of change (deg per NM) at distance d. */
export function headingAt(route, d, half = route.totalNm * SMOOTH_FRAC) {
  const steps = headingSteps(route);
  if (!steps.length) return { headingDeg: 0, degPerNm: 0 };
  const w = Math.max(1e-6, half);
  let h = steps[0].h, degPerNm = 0;
  for (const s of steps.slice(1)) {
    const u = (d - s.d) / w;
    h += s.turn * cdf(u);
    degPerNm += (s.turn * Math.max(0, 1 - Math.abs(u))) / w;
  }
  return { headingDeg: ((h % 360) + 360) % 360, degPerNm };
}

/** Bank (deg, positive = right wing down) for a turn rate in deg/s, capped at ±BANK_MAX. */
export const bankFor = (degPerS) => Math.min(BANK_MAX, Math.max(-BANK_MAX, degPerS * BANK_PER_DEG_S));

/** Fraction of the leg from d0 to d1 already drawn when `progress` ∈ [0, 1] of the whole route is revealed. */
export function revealed(progress, totalNm, d0, d1) {
  if (progress >= 1) return 1;
  const d = progress * totalNm;
  return d1 > d0 ? Math.min(1, Math.max(0, (d - d0) / (d1 - d0))) : d >= d1 && progress > 0 ? 1 : 0;
}
