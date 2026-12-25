// Tools to build an aircraft seen from outside: a smooth body through a few sections, wings through airfoils, wedges for the
// moving surfaces, rods and wheels. Take THREE as a parameter (needs BufferAttribute, BufferGeometry, CylinderGeometry,
// LatheGeometry, Quaternion, Vector2, Vector3). Metres, nose toward −z, right wing +x, up +y.

/** Values between the rows of a table [station, …], by a cubic that never overshoots. @param {number[][]} rows */
export function smoothTable(rows) {
  const n = rows.length, d = rows.slice(1).map((r, i) => r.map((v, k) => (v - rows[i][k]) / (r[0] - rows[i][0])));
  const slope = rows.map((r, i) => r.map((_, k) => { const a = d[i - 1]?.[k] ?? d[0][k], b = d[i]?.[k] ?? d[n - 2][k]; return a * b <= 0 ? 0 : (2 * a * b) / (a + b); }));
  return (/** @type {number} */ z) => {
    let i = 0; while (i < n - 2 && z > rows[i + 1][0]) i++;
    const h = rows[i + 1][0] - rows[i][0], t = Math.min(1, Math.max(0, (z - rows[i][0]) / h)), u = 1 - t;
    return rows[i].map((v, k) => v * (1 + 2 * t) * u * u + slope[i][k] * h * t * u * u + rows[i + 1][k] * t * t * (3 - 2 * t) - slope[i + 1][k] * h * t * t * u);
  };
}

/** Skin over rings with the same number of points, each going round from the right side over the top. @param {any} THREE @param {number[][][]} rings @param {{ caps?: boolean }} [o] */
export function skin(THREE, rings, { caps = false } = {}) {
  const n = rings[0].length, idx = [];
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + ((k + 1) % n), c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
  const pos = rings.flat(2);
  // The caps have their own points, so that the edge stays sharp.
  if (caps) for (const [ring, flip] of /** @type {[number[][], boolean][]} */ ([[rings[0], true], [rings[rings.length - 1], false]])) { const o = pos.length / 3; pos.push(...ring.flat()); for (let k = 1; k + 1 < n; k++) idx.push(o, o + (flip ? k + 1 : k), o + (flip ? k : k + 1)); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

/** Body through sections [station, half width, bottom, top, squareness 2 = ellipse]. @param {any} THREE @param {number[][]} sections @param {number[]} stations @param {number} [n] points around @param {boolean} [caps] close both ends */
export function body(THREE, sections, stations, n = 40, caps = true) {
  const at = smoothTable(sections);
  return skin(THREE, stations.map((z) => { const [, w, lo, hi, q] = at(z), y0 = (lo + hi) / 2, h = (hi - lo) / 2, e = 2 / q;
    return Array.from({ length: n }, (_, k) => { const a = (k / n) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); return [w * Math.sign(c) * Math.abs(c) ** e, y0 + h * Math.sign(s) * Math.abs(s) ** e, z]; }); }), { caps });
}

/** Airfoil from the leading edge over the top and back below: [share of the chord, height in thicknesses]. The trailing edge is blunt, for the hinge, and its corners are double to stay sharp. */
export const FOIL = [[0, 0], [0.012, 0.28], [0.05, 0.6], [0.13, 0.87], [0.28, 1], [0.48, 0.93], [0.72, 0.66], [1, 0.3], [1, 0.3], [1, -0.14], [1, -0.14], [0.72, -0.3], [0.45, -0.42], [0.2, -0.44], [0.06, -0.34], [0.012, -0.18]];

/**
 * Wing from the root to the tip through stations [across, up, leading edge, trailing edge, thickness]. `axes` places each
 * point (across, up, aft): a level wing by default, a fin when it stands up.
 * @param {any} THREE @param {number[][]} stations @param {1|-1} side @param {(a: number, u: number, z: number, v: number) => number[]} [axes]
 */
export function wing(THREE, stations, side, axes = (a, u, z, v) => [side * a, u + v, z]) {
  return skin(THREE, (side > 0 ? stations : [...stations].reverse()).map(([a, u, le, te, t]) => FOIL.map(([c, v]) => axes(a, u, le + (te - le) * c, v * t))), { caps: true });
}

/** Moving surface behind the hinge line from a to b, each [x, y, z, chord], around the middle of the hinge. Rotation about x: + = trailing edge down. @param {any} THREE @returns {{ geometry: any, at: number[] }} */
export function wedge(THREE, a, b, thick) {
  const mid = [0, 1, 2].map((k) => (a[k] + b[k]) / 2), [p, q] = a[0] < b[0] ? [a, b] : [b, a];
  const ring = ([x, y, z, c]) => [[0, 1, -0.02], [0.3, 0.72, 0.3], [1, 0.06, 1], [1, -0.06, 1], [0.3, -0.62, 0.3], [0, -0.8, -0.02]].map(([, v, u]) => [x - mid[0], y - mid[1] + v * thick, z - mid[2] + u * c]);
  return { geometry: skin(THREE, [ring(p), ring(q)], { caps: true }).toNonIndexed(), at: mid };
}

/** Rod between two points; flat > 1 stretches its section along z. @param {any} THREE @param {number[]} from @param {number[]} to @param {number} r @param {number} [flat] @param {number} [r2] radius at the end */
export function rod(THREE, from, to, r, flat = 1, r2 = r) {
  const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a), l = d.length(), geo = new THREE.CylinderGeometry(r2, r, l, 10);
  geo.scale(1, 1, flat); geo.translate(0, l / 2, 0);
  const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion().setFromUnitVectors(up, d.normalize()); geo.applyQuaternion(q); geo.translate(...from);
  return geo;
}

/** Solid turned about the long axis: [radius, station] pairs. @param {any} THREE @param {number[][]} profile @param {number} [n] */
export function turned(THREE, profile, n = 28) { const geo = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), n); geo.rotateX(Math.PI / 2); return geo; }

/** Tyre and hub turned about the axle, x. @param {any} THREE @returns {{ tyre: any, hub: any }} */
export function wheel(THREE, radius, width, n = 22) {
  const w = width / 2, spin = (/** @type {number[][]} */ p, /** @type {number} */ k) => { const geo = new THREE.LatheGeometry(p.map(([r, x]) => new THREE.Vector2(r, x)), k); geo.rotateZ(-Math.PI / 2); return geo; };
  return {
    tyre: spin([[radius * 0.55, -w * 0.8], [radius * 0.8, -w], [radius * 0.95, -w * 0.82], [radius, -w * 0.4], [radius, w * 0.4], [radius * 0.95, w * 0.82], [radius * 0.8, w], [radius * 0.55, w * 0.8]], n),
    // Five sides: a round hub would not show that it turns.
    hub: spin([[0.001, -w * 0.95], [radius * 0.25, -w * 0.95], [radius * 0.3, -w * 0.55], [radius * 0.56, -w * 0.72], [radius * 0.56, w * 0.72], [radius * 0.3, w * 0.55], [radius * 0.25, w * 0.95], [0.001, w * 0.95]], 5),
  };
}
