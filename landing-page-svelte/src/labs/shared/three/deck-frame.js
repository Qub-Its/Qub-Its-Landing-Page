// Light flight-deck window frame seen from the left seat: glareshield, window posts and the overhead edge, as one mesh
// with baked vertex colours (no lights, one draw call, a few hundred triangles). Takes THREE as a parameter (needs
// BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial). Body frame of the 3D views (x right, y up, −z
// forward) with the origin at the pilot's eye, metres.

const DEG = Math.PI / 180;

/** @param {any} THREE */
export function buildDeckFrame(THREE) {
  const pos = [], col = [];
  const tri = (a, b, c, ca, cb, cc) => { pos.push(...a, ...b, ...c); col.push(...ca, ...cb, ...cc); };
  const quad = (a, b, c, d, ca, cb = ca) => { tri(a, b, c, ca, ca, cb); tri(a, c, d, ca, cb, cb); }; // a, b carry ca; c, d carry cb
  const grey = (v, tint = 1) => [v * 0.93, v * 0.98, v * 1.04 * tint];
  /** Extrudes a strip through a list of [outer, inner] point pairs, shaded from outer to inner. */
  const strip = (pairs, dark, light) => {
    for (let i = 0; i + 1 < pairs.length; i++) quad(pairs[i][0], pairs[i + 1][0], pairs[i + 1][1], pairs[i][1], dark, light);
  };
  // Direction (degrees right of the nose, degrees above the body axis) at a distance ahead.
  const dir = (az, el, dist) => [Math.tan(az * DEG) * dist, (Math.tan(el * DEG) * dist) / Math.cos(az * DEG), -dist];

  // Glareshield: a padded hood, level across the left side and dipping towards the window corner.
  const hood = [];
  for (let i = 0; i <= 28; i++) {
    const az = -58 + (i / 28) * 126, u = Math.max(0, (Math.abs(az - 14) - 34) / 30);
    hood.push([az, -16.6 - 5 * u * u + 0.5 * Math.cos((az - 14) * 2.2 * DEG)]);
  }
  const edge = (de, dist) => hood.map(([az, el]) => dir(az, el + de, dist));
  const far = edge(0, 1.15), lip = edge(-1.1, 1.0), under = edge(-3.2, 0.93), base = edge(-64, 0.8);
  const zip = (a, b) => a.map((p, i) => [p, b[i]]);
  strip(zip(far, lip), grey(0.05), grey(0.036));
  strip(zip(lip, under), grey(0.036), grey(0.012));
  strip(zip(under, base), grey(0.012), grey(0.007));

  // Window posts: slanted bars with a lit edge towards the glass. [azimuth, elevation] of both ends and half width.
  const post = (a, b, w0, w1, dist) => {
    const L = [], M = [], R = [];
    for (let i = 0; i <= 6; i++) {
      const t = i / 6, az = a[0] + (b[0] - a[0]) * t, el = a[1] + (b[1] - a[1]) * t, w = w0 + (w1 - w0) * t;
      L.push(dir(az - w, el, dist)); M.push(dir(az + w * 0.55, el, dist - 0.02)); R.push(dir(az + w, el, dist));
    }
    strip(zip(L, M), grey(0.035), grey(0.065)); strip(zip(M, R), grey(0.13), grey(0.09));
  };
  // Farther than the glareshield, which hides their feet.
  post([27.5, -30], [21.5, 36], 2.1, 2.5, 1.35); // centre post, right of the left seat
  post([-42, -34], [-33, 36], 2.6, 3.1, 1.35); // side post
  // Overhead edge.
  const top = [], topIn = [], roof = [];
  for (let i = 0; i <= 20; i++) { const az = -58 + (i / 20) * 126, d = 21.5 - 0.0016 * (az - 4) * (az - 4); top.push(dir(az, d, 0.85)); topIn.push(dir(az, d + 2.4, 0.8)); roof.push(dir(az, 56, 0.45)); }
  strip(zip(topIn, top), grey(0.04), grey(0.13)); strip(zip(roof, topIn), grey(0.015), grey(0.04));

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = 'deckFrame'; mesh.frustumCulled = false;
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}
