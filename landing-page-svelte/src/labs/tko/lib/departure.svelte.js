// The published departure being flown in the takeoff simulator (Svelte 5 runes): what to fly, the route follower and what the
// page shows of it. session.svelte.js calls begin(), tick() and finish(), and the page publish(); the simulation knows nothing of routes.
import { airportById, AIRPORTS, offset } from '../../shared/world/airports.js';
import { departureOf } from '../../shared/world/departures.js';
import { createTerrain, loadPicture, terrainUrl } from '../../shared/world/terrain.js';
import { createDepartureRun } from '../../shared/flight/departure-run.js';
import { createBestStore } from '../../shared/maneuvers/run.js';
import { fly } from './pilot.js';

const store = createBestStore('qubits.tko.departures.v1', (id) => !!departureOf(id));

export const sid = $state({
  icao: /** @type {string|null} */ (null), best: store.load(),
  /** The run in progress follows a departure (never in a lesson). */
  on: false, mapOpen: typeof innerWidth === 'undefined' || (innerWidth > 900 && innerHeight > 560),
  /** Refreshed every frame. */
  guide: /** @type {import('../../shared/flight/route.js').Guide|null} */ (null), plane: { x: 0, y: 0, hdg: 0 }, now: { onGround: true, ias: 0, alt: 0, vs: 0, track: 0 },
  /** Replaced when they grow. */
  trace: /** @type {{ x: number, y: number }[]} */ ([]), line: /** @type {{ x: number, y: number }[]|null} */ (null),
  result: /** @type {(import('../../shared/flight/departure-run.js').DepartureResult & { hit: boolean })|null} */ (null),
});
/** @type {ReturnType<typeof createDepartureRun>|null} */
let run = null;
/** Height of the ground of each airport, once its picture has arrived. @type {Map<string, (x: number, y: number) => number>} */
const grounds = new Map();

export const chosen = () => departureOf(sid.icao);
/** The airport to draw. */
export const airport = () => (sid.on && airportById(sid.icao)) || AIRPORTS[0];
/** @param {string|null} icao null or unknown: the straight climb */
export function choose(icao) {
  const dep = departureOf(icao); sid.icao = dep?.icao ?? null;
  if (!dep || grounds.has(dep.icao)) return;
  const url = terrainUrl(dep.icao), site = /** @type {import('../../shared/world/airports.js').Site} */ (dep.airport.site);
  // Without the picture the hills are not solid, and the flight goes on.
  if (url) loadPicture(url).then(({ px }) => {
    const t = createTerrain(px), [ox, oy] = offset(site.ref, /** @type {any} */ (dep.runway));
    // Some private browsing modes change the pixels a page reads: then the level runway is not level.
    if ([0, 0.5, 1].some((k) => { const h = (dep.runway.hdg * Math.PI) / 180, m = k * dep.runway.lengthM; return t.height(ox + m * Math.sin(h), oy + m * Math.cos(h)) > 2; })) return;
    const height = (/** @type {number} */ x, /** @type {number} */ y) => t.height(x + ox, y + oy);
    grounds.set(dep.icao, height); if (run?.dep === dep) run.setGround(height);
  }).catch(() => {});
}
/** A new run. @param {boolean} on false in a lesson */
export function begin(on) {
  const dep = on ? chosen() : undefined; sid.on = !!dep;
  run = dep ? createDepartureRun(dep, { height: grounds.get(dep.icao) }) : null;
  sid.trace = []; sid.line = run?.route.line ?? null; sid.result = null; sid.guide = run ? { ...run.guide } : null;
}
/** The reference pilot along the route. @param {import('./schema.js').TkoState} s @param {number} dt */
export function pilot(s, dt) { if (run) fly(s, { ...(s.liftoff && { track: run.guide.targetTrack }), alt: run.guide.targetFt, ias: run.guide.targetKt }, dt); }
/** What the displays draw of the route, or null without a departure. @param {boolean} [live] false in the replay, where only the line is known */
export const nav = (live = true) => (run ? { dep: run.dep, line: run.route.line, guide: live ? run.guide : null } : null);
/** After every step: follows the route and ends the run with it. @param {import('./schema.js').TkoState} s @param {number} dt */
export function tick(s, dt) {
  if (!run || s.outcome) return;
  run.update(s, dt);
  if (run.hit) s.outcome = 'crash'; else if (run.guide.done || run.guide.lost) s.outcome = 'complete';
}
/** Once a frame. @param {import('./schema.js').TkoState} s */
export function publish(s) {
  if (!run) return;
  Object.assign(/** @type {object} */ (sid.guide), run.guide); Object.assign(sid.plane, { x: s.x, y: s.y, hdg: s.hdg }); Object.assign(sid.now, { onGround: s.onGround, ias: s.ias, alt: s.alt, vs: s.vs, track: s.track });
  if (run.trace.length !== sid.trace.length) sid.trace = run.trace.slice();
  if (sid.line !== run.route.line) sid.line = run.route.line;
  if (s.outcome && !sid.result) sid.result = { ...run.result(), hit: run.hit };
}
/** The run is over: keeps the grade, if it was flown by hand. @param {boolean} demo */
export function finish(demo) { if (!demo && sid.icao && sid.result?.complete) sid.best = store.save($state.snapshot(sid.best), sid.icao, sid.result.grade); }
