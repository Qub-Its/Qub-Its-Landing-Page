// Surroundings of the airport for the labs' 3D views: hazy hills on the horizon, trees and airport buildings, as two
// meshes with baked colours. Everything repeats exactly for the same seed. Takes THREE as a parameter (needs
// BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshBasicMaterial).
// Local frame of the runway: x = right of the centre line, −z = along from the threshold, y up.

/** @param {any} THREE @param {{ length: number }} layout @param {{ haze: number, trees?: number, seed?: number }} o */
export function buildScenery(THREE, layout, { haze, trees = 700, seed = 11 }) {
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const linear = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
  const H = linear(haze), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const g = new THREE.Group(); g.name = 'scenery';
  const add = (pos, col, name, fog) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, fog })); m.name = name; m.frustumCulled = false; g.add(m); return m;
  };

  // Two ridges, the farther one paler; their feet fade into the haze of the plain.
  {
    const pos = [], col = [], N = 180;
    for (const [R, top, near, tone, k] of /** @type {const} */ ([[21000, 900, 0.80, 0x6d8798, 1.7], [15000, 480, 0.62, 0x5d7a6c, 0]])) {
      const h = Array.from({ length: N }, (_, i) => { const a = (i / N) * 2 * Math.PI; return top * Math.max(0.12, 0.45 + 0.28 * Math.sin(3 * a + k) + 0.2 * Math.sin(7 * a + 2 * k + 1) + 0.12 * Math.sin(17 * a + k) + 0.07 * Math.sin(41 * a)); });
      const base = H, crest = mix(linear(tone), H, near);
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N, p = (n, y) => { const a = (n / N) * 2 * Math.PI; return [Math.sin(a) * R, y, -1600 - Math.cos(a) * R]; };
        const A = p(i, 0), B = p(j, 0), C = p(j, h[j]), D = p(i, h[i]);
        pos.push(...A, ...B, ...C, ...A, ...C, ...D); col.push(...base, ...base, ...crest, ...base, ...crest, ...crest);
      }
    }
    const m = add(pos, col, 'hills', false); m.material.side = THREE.DoubleSide; m.material.depthWrite = false; m.renderOrder = -0.5;
  }

  const pos = [], col = [];
  const face = (P, c) => { for (let i = 1; i + 1 < P.length; i++) { pos.push(...P[0], ...P[i], ...P[i + 1]); col.push(...c, ...c, ...c); } };
  const shade = (c, k) => c.map((v) => v * k);
  // Trees: a squat double cone of five sides, sun from the left.
  const greens = [0x35502a, 0x2c4826, 0x43592f].map(linear);
  const tree = (x, a, size) => {
    const c = greens[Math.floor(rnd() * 3)], n = 5, turn = rnd() * 6, y0 = 0.12 * size, y1 = 0.45 * size, r = 0.36 * size;
    for (let i = 0; i < n; i++) {
      const p = (k) => { const t = turn + (k / n) * 2 * Math.PI; return [x + Math.cos(t) * r, y1, -a - Math.sin(t) * r]; };
      const t = turn + ((i + 0.5) / n) * 2 * Math.PI, sun = 0.75 - 0.35 * Math.cos(t);
      face([p(i), p(i + 1), [x, size, -a]], shade(c, sun)); face([p(i + 1), p(i), [x, y0, -a]], shade(c, sun * 0.45));
    }
  };
  // In rows and small groups, clear of the runway strip and of the approach path.
  for (let made = 0; made < trees;) {
    const a = -3600 + rnd() * (layout.length + 5200), side = rnd() < 0.5 ? -1 : 1, x = side * (230 + 1500 * rnd() ** 2), n = 3 + Math.floor(rnd() * 9), along = rnd() < 0.5;
    if (side < 0 && a > 700 && a < 2200 && x > -720) continue;
    for (let i = 0; i < n && made < trees; i++, made++) tree(x + (along ? rnd() * 8 : side * i * 13), a + (along ? i * 13 : rnd() * 8), 7 + rnd() * 8);
  }
  const box = (x, a, w, d, h, c, roof = c, y = 0) => {
    const p = (i, j, k) => [x + (i * w) / 2, y + (j ? h : 0), -a - (k * d) / 2];
    face([p(-1, 0, -1), p(1, 0, -1), p(1, 1, -1), p(-1, 1, -1)], shade(c, 0.8)); face([p(1, 0, 1), p(-1, 0, 1), p(-1, 1, 1), p(1, 1, 1)], shade(c, 0.6));
    face([p(1, 0, -1), p(1, 0, 1), p(1, 1, 1), p(1, 1, -1)], shade(c, 0.72)); face([p(-1, 0, 1), p(-1, 0, -1), p(-1, 1, -1), p(-1, 1, 1)], c); face([p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1)], shade(roof, 1.05));
  };
  // Apron, terminal with a band of windows, control tower and four hangars, left of the runway.
  const wall = linear(0xc9ccc8), glass = linear(0x4b6675), roof = linear(0x9aa1a3), steel = linear(0x8d989e);
  box(-385, 1400, 170, 900, 0.15, linear(0x85878a)); box(-440, 1420, 48, 300, 13, wall, roof); box(-415.5, 1420, 2, 290, 6, glass, glass, 4); box(-420, 1240, 11, 11, 31, wall); box(-420, 1240, 17, 17, 6, glass, roof, 31);
  for (let i = 0; i < 4; i++) { box(-450, 1660 + i * 72, 60, 60, 17, i % 2 ? steel : wall, roof); box(-419.6, 1660 + i * 72, 1, 46, 13, shade(steel, 0.55)); }
  add(pos, col, 'trees', true).material.side = THREE.DoubleSide;
  return g;
}
