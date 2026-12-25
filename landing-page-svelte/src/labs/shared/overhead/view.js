// Where the two plates of an overhead are in the cockpit, and a camera that moves in front of them (pure).
// Body frame of the 3D views: x right, y up, −z forward, metres, origin at the pilot's eye.
const RAD = Math.PI / 180, GAP = 10;
/** @typedef {import('./panel.js').PlateId} PlateId */
/** @typedef {{ at: number[], up: number[], n: number[], slope: number }} Frame  at = point (0, 0) of the plate; up = towards its upper edge on paper (the back of the aircraft); n = towards the pilot */
/** @typedef {{ x: number, v: number, d: number }} Camera  the point it looks at, mm, and its distance, m */
/** @typedef {{ aspect: number, left: number, bottom: number }} Window  shape of the picture, and the parts covered by the card, 0…1 */

/**
 * @param {Record<PlateId, { w: number, h: number }>} PLATES
 * @param {{ cl: number, front: number[], slope: number, aftSlope: number }} o cl = middle of the panel, to the right of the pilot's eye, m; front = y and z of its front edge; slopes of the two plates, deg
 */
export function createView(PLATES, { cl: CL, front, slope, aftSlope }) {
  const frame = (/** @type {PlateId} */ id, /** @type {number[]} */ front, /** @type {number} */ slope) => {
    const s = Math.sin(slope * RAD), c = Math.cos(slope * RAD), h = PLATES[id].h / 1000;
    return /** @type {Frame} */ ({ at: [CL - PLATES[id].w / 2000, front[0] + s * h, front[1] + c * h], up: [0, s, c], n: [0, -c, s], slope });
  };
  const fwd = frame('fwd', front, slope), edge = GAP / 1000;
  /** @type {Record<PlateId, Frame>} */
  const FRAMES = { fwd, aft: frame('aft', [fwd.at[1] + edge * Math.sin(slope * RAD), fwd.at[2] + edge * Math.cos(slope * RAD)], aftSlope) };
  /** Point of a plate, `z` mm out of it. @param {PlateId} id @param {number} x @param {number} y */
  const point = (id, x, y, z = 0) => { const f = FRAMES[id]; return [f.at[0] + x / 1000, f.at[1] - (f.up[1] * y) / 1000 + (f.n[1] * z) / 1000, f.at[2] - (f.up[2] * y) / 1000 + (f.n[2] * z) / 1000]; };

  /** Both plates seen as one strip: v = mm from the back edge of the aft one. */
  const STRIP = { w: PLATES.fwd.w, fold: PLATES.aft.h + GAP / 2, fwd: PLATES.aft.h + GAP, h: PLATES.aft.h + GAP + PLATES.fwd.h };
  /** @param {PlateId} plate @param {number} y */
  const stripOf = (plate, y) => (plate === 'aft' ? y : STRIP.fwd + y);

  const fovOf = (/** @type {number} */ aspect) => (aspect < 1 ? 56 : 40);
  const tan = (/** @type {number} */ aspect) => Math.tan((fovOf(aspect) / 2) * RAD);
  /** Height of the picture on the plate, mm. @param {number} d @param {number} aspect */
  const seenHeight = (d, aspect) => 2000 * d * tan(aspect);
  const NEAR = 0.2;
  /** Distance that shows w × h mm in the part of the picture that is free. @param {number} w @param {number} h @param {Window} o */
  const fit = (w, h, o) => Math.max(h / (1 - o.bottom), w / (o.aspect * (1 - o.left))) / (2000 * tan(o.aspect));
  const farthest = (/** @type {Window} */ o) => Math.min(1.45, fit(STRIP.w + 30, STRIP.h + 40, o));
  /** Keeps the camera over the panel. @param {Camera} c @param {Window} o @returns {Camera} */
  function clampCamera(c, o) {
    c.d = Math.min(farthest(o), Math.max(NEAR, c.d));
    // The middle of the free part never leaves the panel, and stays centred when all of it fits.
    const h = seenHeight(c.d, o.aspect), hw = (h * o.aspect * (1 - o.left)) / 2, hh = (h * (1 - o.bottom)) / 2;
    const keep = (/** @type {number} */ v, /** @type {number} */ size, /** @type {number} */ half) => (half * 2 >= size + 30 ? size / 2 : Math.min(size + 15 - half, Math.max(half - 15, v)));
    c.x = keep(c.x, STRIP.w, hw); c.v = keep(c.v, STRIP.h, hh);
    return c;
  }
  /** Position and elevation of the camera. @param {Camera} c @param {Window} o */
  function cameraPose(c, o) {
    const h = seenHeight(c.d, o.aspect), x = c.x - (h * o.aspect * o.left) / 2, v = c.v + (h * o.bottom) / 2;
    const k = Math.min(1, Math.max(0, (v - STRIP.fold) / 160 + 0.5)), s = k * k * (3 - 2 * k), pitch = 90 - (FRAMES.aft.slope + (FRAMES.fwd.slope - FRAMES.aft.slope) * s);
    const p = v < STRIP.fold ? point('aft', x, v) : point('fwd', x, v - STRIP.fwd);
    return { pos: [p[0], p[1] - Math.sin(pitch * RAD) * c.d, p[2] + Math.cos(pitch * RAD) * c.d], pitch };
  }
  /** Point of the panel under a point of the picture (−1…1, y up), or null. @param {Camera} c @param {Window} o @param {number} nx @param {number} ny @returns {{ plate: PlateId, x: number, y: number }|null} */
  function hit(c, o, nx, ny) {
    const { pos, pitch } = cameraPose(c, o), t = tan(o.aspect), s = Math.sin(pitch * RAD), k = Math.cos(pitch * RAD), a = nx * t * o.aspect, b = ny * t;
    const dir = [a, s + b * k, -k + b * s];
    for (const plate of /** @type {PlateId[]} */ (['fwd', 'aft'])) {
      const f = FRAMES[plate], along = dir[1] * f.n[1] + dir[2] * f.n[2];
      if (along > -1e-6) continue;
      const r = ((f.at[1] - pos[1]) * f.n[1] + (f.at[2] - pos[2]) * f.n[2]) / along, q = [pos[0] + dir[0] * r, pos[1] + dir[1] * r, pos[2] + dir[2] * r];
      const x = (q[0] - f.at[0]) * 1000, y = -((q[1] - f.at[1]) * f.up[1] + (q[2] - f.at[2]) * f.up[2]) * 1000;
      if (r > 0 && x >= -5 && x <= PLATES[plate].w + 5 && y >= -5 && y <= PLATES[plate].h + 5) return { plate, x, y };
    }
    return null;
  }
  return { FRAMES, point, STRIP, stripOf, fovOf, seenHeight, NEAR, fit, farthest, clampCamera, cameraPose, hit };
}
