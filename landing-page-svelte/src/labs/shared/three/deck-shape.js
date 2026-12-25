// Tools to build a flight deck: a collector of flat-shaded triangles with the light baked into their colours, and the
// meshes made from it (fixed parts, levers, pictures of the displays, engraved text). Takes THREE as a parameter (needs
// BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial).
// Body frame of the 3D views (x right, y up, −z forward), origin at the pilot's eye, metres.

const DEG = Math.PI / 180;
/** @param {number} hex sRGB → linear */
export const lin = (hex) => [16, 8, 0].map((s) => { const v = ((hex >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
export const COL = { panel: lin(0x66757f), trim: lin(0x4d5a63), shield: lin(0x34373a), black: lin(0x16181a), key: lin(0x2b3034), metal: lin(0xa9b0b4), white: lin(0xd8dcda), grip: lin(0x26292c), red: lin(0xc7281e), amber: lin(0xe09a2c), green: lin(0x46d583), wall: lin(0x59646c), floor: lin(0x23272a), cloth: lin(0x2f3d4c) };

/** Flat-shaded triangle collector. */
export function buildDeckShape() {
  const pos = [], col = [], nor = [];
  let m = null;
  const put = (p) => (m ? m(p) : p);
  const light = (n, y, c) => {
    // Daylight from the windscreen, a soft return from the cabin, and less light the lower it is.
    const key = Math.max(0, 0.82 * n[1] - 0.5 * n[2] + 0.12 * n[0]), back = Math.max(0, 0.9 * n[2] + 0.3 * n[1]);
    const k = (0.38 + 0.9 * key + 0.5 * back) * Math.min(1.05, Math.max(0.42, 1.12 + 0.75 * y));
    return [c[0] * k, c[1] * k, c[2] * k * 1.03];
  };
  /** normals: one for each point, for a curved skin; they are not turned by within(). */
  const face = (/** @type {number[][]} */ pts, /** @type {number[]} */ c, /** @type {number[]|null} */ shades = null, /** @type {number[][]|null} */ normals = null) => {
    const P = pts.map(put), [a, b, d] = P;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    const N = n.map((x) => x / l), C = P.map((p, i) => light(normals?.[i] ?? N, p[1], c).map((x) => x * (shades ? shades[i] : 1)));
    for (let i = 1; i + 1 < P.length; i++) for (const k of [0, i, i + 1]) { pos.push(...P[k]); col.push(...C[k]); nor.push(...(normals?.[k] ?? N)); }
  };
  const api = {
    face,
    /** Applies a map to the points of everything added inside fn. */
    within(map, fn) { const old = m; m = old ? (p) => old(map(p)) : map; fn(); m = old; },
    /** Box centred at (x, y, z); `top` narrows the upper face. */
    box(x, y, z, w, h, d, c, top = 1) {
      const p = (i, j, k) => [x + (i * w * (j > 0 ? top : 1)) / 2, y + (j * h) / 2, z + (k * d * (j > 0 ? top : 1)) / 2];
      face([p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)], c); face([p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)], c);
      face([p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)], c); face([p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)], c);
      face([p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)], c); face([p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)], c);
    },
    /** Solid of revolution about y from [radius, height] pairs; sx, sz squash the section. */
    turn(x, y, z, profile, c, n = 12, sx = 1, sz = 1) {
      const p = (i, k) => { const a = (i / n) * 2 * Math.PI, [r, h] = profile[k]; return [x + Math.sin(a) * r * sx, y + h, z + Math.cos(a) * r * sz]; };
      for (let k = 0; k + 1 < profile.length; k++) for (let i = 0; i < n; i++) face([p(i, k), p(i + 1, k), p(i + 1, k + 1), p(i, k + 1)], c);
      const last = profile.length - 1; if (profile[last][0] > 0) face(Array.from({ length: n }, (_, i) => p(i, last)), c);
    },
    pos, col, nor,
  };
  return api;
}
/** Rotation about x through a point: positive leans the top towards the pilot. */
export const lean = (deg, [, y0, z0]) => { const s = Math.sin(deg * DEG), c = Math.cos(deg * DEG); return ([x, y, z]) => [x, y0 + (y - y0) * c - (z - z0) * s, z0 + (y - y0) * s + (z - z0) * c]; };

/** Point seen from the eye at an azimuth and an elevation, deg, `dist` metres ahead. */
export const seen = (az, el, dist) => { const a = az * DEG; return [Math.sin(a) * dist, Math.tan(el * DEG) * dist, -Math.cos(a) * dist]; };
/**
 * Post of the windscreen, padded towards the cabin, between two directions [azimuth, elevation], deg.
 * @param {ReturnType<typeof buildDeckShape>} s @param {number[]} a @param {number[]} b @param {number} w0 half width at a, deg @param {number} w1 half width at b
 */
export function windowPost(s, a, b, w0, w1, dist, gasket = 1) {
  const N = 8, prof = [[-1, 0.02, 0.55], [-0.75, -0.015, 0.8], [0.1, -0.035, 1.25], [0.75, -0.02, 1.5], [1, 0.02, 0.9]];
  const at = (i, [k, dz]) => { const t = i / N, w = w0 + (w1 - w0) * t; return seen(a[0] + (b[0] - a[0]) * t + k * w, a[1] + (b[1] - a[1]) * t, dist + dz); };
  for (let i = 0; i < N; i++) for (let j = 0; j + 1 < prof.length; j++) s.face([at(i, prof[j]), at(i, prof[j + 1]), at(i + 1, prof[j + 1]), at(i + 1, prof[j])], COL.wall, [prof[j][2], prof[j + 1][2], prof[j + 1][2], prof[j][2]].map((x) => x * gasket));
}
/** Upper edge of the windows and the ceiling behind it. @param {ReturnType<typeof buildDeckShape>} s */
export function ceiling(s) {
  const az0 = -100, az1 = 100, M = 40;
  for (let i = 0; i < M; i++) {
    const e = [i, i + 1].map((k) => az0 + ((az1 - az0) * k) / M), up = e.map((a) => 18.6 - 0.0011 * (a - 10) ** 2);
    s.face([seen(e[0], up[0], 0.95), seen(e[1], up[1], 0.95), seen(e[1], up[1] + 1.4, 0.9), seen(e[0], up[0] + 1.4, 0.9)], COL.wall, [1.5, 1.5, 1.05, 1.05]);
    s.face([seen(e[0], up[0] + 1.4, 0.9), seen(e[1], up[1] + 1.4, 0.9), seen(e[1], 72, 0.35), seen(e[0], 72, 0.35)], COL.wall, [1, 1, 0.55, 0.55]);
  }
}
/** Glareshield from X0 to X1 with rounded ends. @param {ReturnType<typeof buildDeckShape>} s @param {number} CL centre line of the aircraft */
export function glareshield(s, CL, X0, X1) {
  const K = 50, gx = (i) => X0 + ((X1 - X0) * i) / K;
  const edge = (x) => Math.max(0, Math.abs(x - CL) - 0.98) / 0.27; // rounded ends
  const lip = (x) => -0.245 - 0.05 * edge(x) ** 2 - 0.006 * ((x - CL) / 1.2) ** 2, lz = (x) => -0.8 + 0.06 * edge(x) ** 2;
  for (let i = 0; i < K; i++) {
    const a = gx(i), b = gx(i + 1), row = (f) => [f(a), f(b)];
    const [ya, yb] = row(lip), [za, zb] = row(lz);
    const strip = (y0, z0, y1, z1, c, k0, k1) => s.face([[a, ya + y0, za + z0], [b, yb + y0, zb + z0], [b, yb + y1, zb + z1], [a, ya + y1, za + z1]], c, [k0, k0, k1, k1]);
    strip(0.006, -0.03, -0.2, -0.62, COL.shield, 0.85, 0.5); // top, falling away towards the windscreen along the line of sight
    strip(-0.002, -0.006, 0.006, -0.03, COL.shield, 1, 0.85); strip(-0.012, 0.006, -0.002, -0.006, COL.shield, 1.25, 1.1); // padded edge
    strip(-0.024, 0.008, -0.012, 0.006, COL.shield, 0.8, 1.25); strip(-0.086, 0.01, -0.024, 0.008, COL.trim, 0.85, 1.05); strip(-0.092, -0.1, -0.086, 0.01, COL.black, 0.3, 0.8);
  }
}
/** Plain panel behind the displays, and the dark space under it. @param {ReturnType<typeof buildDeckShape>} s */
export function mainPanel(s, X0, X1) {
  const rows = [-0.33, -0.36, -0.40, -0.46, -0.6, -0.7, -0.8], glow = [0.25, 0.4, 0.75, 1, 1.05, 1, 0.85];
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < 10; k++) { const a = X0 - 0.2 + k * 0.29, b = a + 0.29; s.face([[a, rows[i + 1], -0.905], [b, rows[i + 1], -0.905], [b, rows[i], -0.905], [a, rows[i], -0.905]], COL.panel, [glow[i + 1], glow[i + 1], glow[i], glow[i]]); }
  s.face([[X0 - 0.2, -0.8, -0.905], [X1 + 0.2, -0.8, -0.905], [X1 + 0.2, -0.86, -1.1], [X0 - 0.2, -0.86, -1.1]], COL.black);
  s.face([[X0 - 0.4, -1.35, -1.1], [X1 + 0.4, -1.35, -1.1], [X1 + 0.4, -0.86, -1.1], [X0 - 0.4, -0.86, -1.1]], COL.black);
}
/** Frame of a display: outer edge, sloped inner edge and dark glass behind the picture. */
export function bezel(s, { x, y, z, w, h, tilt = 0 }) {
  s.within(tilt ? lean(tilt, [x, y, z]) : (p) => p, () => {
    const o = 0.017, d = 0.012, q = (e, dz) => [[x - w / 2 - e, y - h / 2 - e, z + dz], [x + w / 2 + e, y - h / 2 - e, z + dz], [x + w / 2 + e, y + h / 2 + e, z + dz], [x - w / 2 - e, y + h / 2 + e, z + dz]];
    const back = q(o, -0.02), out = q(o, d), mid = q(0.008, d), inn = q(0.001, 0.001);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; s.face([back[i], back[j], out[j], out[i]], COL.trim); s.face([out[i], out[j], mid[j], mid[i]], COL.trim, [1.15, 1.15, 1.15, 1.15]); s.face([mid[i], mid[j], inn[j], inn[i]], COL.black); }
    s.face(inn, COL.black);
  });
}

/**
 * Window of a magnetic compass: a rectangle over a long strip of headings whose middle is south. The card is read from
 * behind, so the headings grow to the left. All about the strip is in shares of its sheet, from the top left.
 * @param {any} THREE @param {any} material @param {{ x: number, y: number, z: number, w: number, h: number, tilt?: number }} at window, m
 * @param {{ u: number, v: number, perDeg: number, band: number }} strip centre, width of a degree and height; the window keeps the proportions of `w` and `h` @param {number} span deg that show
 */
export function compassWindow(THREE, material, { x, y, z, w, h, tilt = 0 }, { u, v, perDeg, band }, span) {
  const Q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]], uv = new Float32Array(12), geo = new THREE.BufferGeometry(), map = tilt ? lean(tilt, [x, y, z]) : (/** @type {number[]} */ p) => p;
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(Q.flatMap(([i, j]) => map([x + (i * w) / 2, y + (j * h) / 2, z]))), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, material); mesh.name = 'compassCard'; mesh.frustumCulled = false; let shown = NaN;
  return {
    mesh,
    turn(/** @type {number} */ hdg) {
      const d = ((hdg % 360) + 360) % 360; if (Math.abs(d - shown) < 0.02) return; shown = d;
      Q.forEach(([i, j], k) => { uv[k * 2] = u - (d - 180) * perDeg + (i * span * perDeg) / 2; uv[k * 2 + 1] = 1 - v + (j * band) / 2; }); geo.attributes.uv.needsUpdate = true;
    },
  };
}

/** Texture sheet of the engraved text, px. */
const SHEET = 512;

/** The meshes of one deck, all added to `group`. @param {any} THREE @param {any} group @param {(material: any) => any} [finish] changes the material of the painted parts, which then get normals (see sunlit() in gloss.js) @param {(material: any) => any} [glass] the same for the displays (glazed()) */
export function deckKit(THREE, group, finish, glass) {
  const paint = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); finish?.(paint);
  /** @param {ReturnType<typeof buildDeckShape>} s @param {string} name */
  const mesh = (s, name) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(s.pos), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(s.col), 3));
    if (finish) geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(s.nor), 3));
    const o = new THREE.Mesh(geo, paint); o.name = name; o.frustumCulled = false; group.add(o);
    return o;
  };
  /** A moving control, built around its own hinge. @param {string} name @param {number[]} at @param {(p: ReturnType<typeof buildDeckShape>) => void} build */
  const lever = (name, at, build) => { const p = buildDeckShape(); build(p); const m = mesh(relit(p, at), name); m.position.set(at[0], at[1], at[2]); return m; };
  /** The light depends on the height in the cockpit: darken by where the part really is. */
  function relit(p, at) { const k = Math.min(1.05, Math.max(0.42, 1.12 + 0.75 * (at[1] + 0.12))) / 1.05; for (let i = 0; i < p.col.length; i++) p.col[i] *= k; return p; }
  const quads = /** @type {Record<string, { pos: number[], uv: number[] }>} */ ({});
  /** Adds a rectangle that shows part of a texture (u0, v0, u1, v1 from its top left). */
  const picture = (id, { x, y, z, w, h, tilt = 0 }, [u0, v0, u1, v1] = [0, 0, 1, 1]) => {
    const map = tilt ? lean(tilt, [x, y, z]) : (p) => p, q = (quads[id] ??= { pos: [], uv: [] }), dz = 0.0025;
    const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => map([x + (i * w) / 2, y + (j * h) / 2, z + dz])), U = [[u0, 1 - v1], [u1, 1 - v1], [u1, 1 - v0], [u0, 1 - v0]];
    for (const k of [0, 1, 2, 0, 2, 3]) { q.pos.push(...P[k]); q.uv.push(...U[k]); }
  };
  const flat = ({ pos, uv }, material, name) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    const o = new THREE.Mesh(geo, material); o.name = name; o.frustumCulled = false; group.add(o); return o;
  };
  /** Call it once, after every picture(). @param {Record<string, any>} textures */
  function showPictures(textures) {
    for (const [id, q] of Object.entries(quads)) if (textures[id]) { const m = new THREE.MeshBasicMaterial({ map: textures[id] }); glass?.(m); flat(q, m, `screen-${id}`); }
  }
  /**
   * Engraved text: one sheet, one mesh. Each text: [string, x, y, z, height in metres, surface: 'v' facing the pilot, 'h' lying on top, colour].
   * @param {any[][]} texts @param {(paint: (g: CanvasRenderingContext2D) => void, size: number) => any} textTexture
   */
  function engrave(texts, textTexture) {
    const q = { pos: [], uv: [] }, H = 34, cols = 3;
    const map = textTexture((g) => {
      g.clearRect(0, 0, SHEET, SHEET); g.textAlign = 'center'; g.textBaseline = 'middle';
      texts.forEach(([str, , , , , , color], i) => { g.fillStyle = /** @type {string} */ (color); g.font = '600 24px "B612 Mono", ui-monospace, monospace'; g.fillText(/** @type {string} */ (str), ((i % cols) + 0.5) * (SHEET / cols), (Math.floor(i / cols) + 0.5) * H, SHEET / cols - 4); });
    }, SHEET);
    texts.forEach(([, x, y, z, size, on], i) => {
      const h = (Number(size) * H) / 24 / 0.75, w = (h * (SHEET / cols)) / H, u = (i % cols) / cols, v = (Math.floor(i / cols) * H) / SHEET;
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => (on === 'v' ? [Number(x) + (a * w) / 2, Number(y) + (b * h) / 2, Number(z)] : [Number(x) + (a * w) / 2, Number(y) + 0.001, Number(z) - (b * h) / 2]));
      const t = [[u, 1 - v - H / SHEET], [u + 1 / cols, 1 - v - H / SHEET], [u + 1 / cols, 1 - v], [u, 1 - v]];
      for (const k of [0, 1, 2, 0, 2, 3]) { q.pos.push(...c[k]); q.uv.push(...t[k]); }
    });
    flat(q, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0.85 }), 'engraving').renderOrder = 1;
  }
  return { mesh, lever, picture, showPictures, engrave };
}
