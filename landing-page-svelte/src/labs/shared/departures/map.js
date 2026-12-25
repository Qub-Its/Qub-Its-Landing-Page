// Geometry of the departure map (pure): fits a route in a drawing, north up and to scale.
/** @typedef {{ x: number, y: number }} Pt  metres east and north of the threshold */
/** Longest side of the drawing, and the room left around the route for the labels. */
const SIDE = 440, PAD = 46, PAD_X = 74;
const NM = 1852;

/** @param {import('../world/departures.js').Departure} dep @param {Pt[]} line @param {number} [SIZE] longest side */
export function mapView(dep, line, SIZE = SIDE) {
  const pts = [...line, ...dep.legs.filter((l) => l.fix).map((l) => /** @type {Pt} */ (l)), { x: 0, y: 0 }];
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const scale = Math.min((SIZE - 2 * PAD_X) / (x1 - x0), (SIZE - 2 * PAD) / (y1 - y0));
  const width = Math.max(SIZE * 0.55, (x1 - x0) * scale + 2 * PAD_X), height = Math.max(SIZE * 0.55, (y1 - y0) * scale + 2 * PAD), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const at = (/** @type {Pt} */ p) => /** @type {[number, number]} */ ([width / 2 + (p.x - cx) * scale, height / 2 - (p.y - cy) * scale]);
  return {
    width, height, scale, at,
    /** Points of an SVG polyline, one of every `every`, always with the last. */
    points: (/** @type {Pt[]} */ list, every = 1) => list.filter((_, i) => i % every === 0 || i === list.length - 1).map((p) => at(p).map((v) => v.toFixed(1)).join(',')).join(' '),
    /** Pixels of the scale bar. */
    bar: { nm: 2, px: 2 * NM * scale },
  };
}

/**
 * Where the label of a point goes: the side on which it covers least of the route, trying right, left, below and above.
 * @param {[number, number]} at the point @param {number} w @param {number} h size of the label @param {[number, number][]} line the route in the drawing
 * @param {{ width: number, height: number }} view @param {number} [gap]
 * @returns {{ x: number, y: number, anchor: 'start'|'end'|'middle' }} left, right or middle end of the label and its top, from the point
 */
export function placeLabel([px, py], w, h, line, view, gap = 13) {
  const spots = /** @type {const} */ ([{ x: gap, y: -h / 2, anchor: 'start' }, { x: -gap, y: -h / 2, anchor: 'end' }, { x: 0, y: gap, anchor: 'middle' }, { x: 0, y: -gap - h, anchor: 'middle' }]);
  let best = spots[0], least = Infinity;
  for (const o of spots) {
    const x0 = px + (o.anchor === 'start' ? o.x : o.anchor === 'end' ? o.x - w : -w / 2), y0 = py + o.y;
    let n = x0 < 0 || y0 < 0 || x0 + w > view.width || y0 + h > view.height ? 1000 : 0;
    for (const [x, y] of line) if (x > x0 - 3 && x < x0 + w + 3 && y > y0 - 2 && y < y0 + h + 2) n++;
    if (n < least) { least = n; best = o; }
  }
  return best;
}
