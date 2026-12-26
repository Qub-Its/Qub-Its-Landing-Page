// The chart as a relief model: the only module of the course that imports three.js, loaded with a dynamic import() by
// Board.svelte. Draws on demand. Scene units are kilometres: x east, y up (heights × RAISE), −z north.
import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, EdgesGeometry, ExtrudeGeometry, Group, HemisphereLight, InstancedMesh, LatheGeometry, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points, Quaternion, Raycaster, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, Vector2, Vector3, Vector4, WebGLRenderer,
} from 'three';
import { buildC172 } from '../../shared/three/c172.js';
import { clip, legOf, withMast, within, zonesOver } from '../lib/airspace.js';
import { eye, FOV, metresPerPx } from '../lib/camera.js';
import { COLS, EAST, FT, NORTH, ROWS, SOUTH, TILE_H, TILE_W, WEST } from '../lib/geo.js';
import { PIECES, WHOLE, WHOLE_M } from '../lib/pieces.js';
import { arrowsOf, FEW_PX, PLAIN, planeOf, ROSE, ROSE_PX } from '../lib/plotter.js';
import { paintFigures, paintRose } from '../lib/rose.js';
import { ZONES } from '../data/airspace.js';

const THREE = { BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points, Quaternion, ShaderMaterial, Shape, SphereGeometry, Vector2, Vector3, Vector4 };
/** Heights are drawn this many times larger. */
export const RAISE = 3;
const KM = 1 / 1000, SEG = 60, BASE = 0.7, SUN = /** @type {[number, number, number]} */ ([-0.45, 0.72, -0.53]);
/** The lines of the plotter. `Flat.svelte` and the legend of `Learn.svelte` use the same colours. */
const LINES = { route: 0xe0218a, aim: 0xe0218a, heading: 0x1f6fff, wind: 0xf07800, track: 0x0f9d55, sight: 0x10202c, beam: 0x10202c };
const INK = { good: 0x35d07f, bad: 0xff5a4a, ring: 0xe0218a };
/** @typedef {import('../lib/geo.js').Metres} Metres */
/** @typedef {import('../lib/camera.js').View} View */

/**
 * @param {HTMLCanvasElement} canvas @param {{ height: (e: number, n: number) => number }} terrain
 * @param {{ onframe: () => void, onlost: () => void, debugFail?: boolean }} o
 */
export async function createBoard(canvas, terrain, { onframe, onlost, debugFail = false }) {
  let renderer;
  try { if (debugFail) throw new Error('forced'); renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { throw new Error('webgl-unavailable'); }
  const ratio = Math.min(window.devicePixelRatio || 1, 2); renderer.setPixelRatio(ratio);
  const small = Math.min(screen.width, screen.height) < 700, most = small ? 6 : 16;
  const scene = new Scene(), cam = new PerspectiveCamera(FOV, 1, 0.3, 400), loader = new TextureLoader();
  scene.add(new HemisphereLight(0xffffff, 0xb9b4a2, 2.35)); const sun = new DirectionalLight(0xfff4e0, 1.5); sun.position.set(...SUN); scene.add(sun);

  // ---- The model ----
  const cut = { value: -1 }, model = new Group(); scene.add(model);
  const high = (/** @type {number} */ e, /** @type {number} */ n) => terrain.height(e, n) * KM * RAISE;
  const load = (/** @type {string} */ url) => loader.loadAsync(url).then((t) => { t.colorSpace = SRGBColorSpace; t.anisotropy = Math.min(small ? 4 : 8, renderer.capabilities.getMaxAnisotropy()); return t; });
  const whole = await load(WHOLE);
  const patches = PIECES.map((p) => {
    const count = (SEG + 1) ** 2, pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), uv = new Float32Array(count * 2), index = [];
    for (let j = 0, i = 0; j <= SEG; j++) for (let k = 0; k <= SEG; k++, i++) {
      const e = p.west + (k / SEG) * TILE_W, n = p.north - (j / SEG) * TILE_H, d = 120, v = new Vector3(high(e - d, n) - high(e + d, n), 2 * d * KM, high(e, n + d) - high(e, n - d)).normalize();
      pos.set([e * KM, high(e, n), -n * KM], i * 3); nor.set([v.x, v.y, v.z], i * 3); uv.set([k / SEG, 1 - j / SEG], i * 2);
      if (j < SEG && k < SEG) index.push(i, i + SEG + 1, i + 1, i + 1, i + SEG + 1, i + SEG + 2);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(index);
    // The light picture is one upload: every patch shows its part of it until its sharp piece arrives.
    const light = whole.clone(); light.repeat.set(1 / COLS, 1 / ROWS); light.offset.set(p.col / COLS, 1 - (p.row + 1) / ROWS); light.needsUpdate = true;
    const m = new MeshLambertMaterial({ map: light });
    m.onBeforeCompile = (s) => {
      s.uniforms.uCut = cut;
      s.vertexShader = `varying float vHigh;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHigh = position.y;')}`;
      s.fragmentShader = `uniform float uCut;\nvarying float vHigh;\n${s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (uCut >= 0.0) { float a = smoothstep(uCut, uCut + max(fwidth(vHigh), 1e-4), vHigh); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.06, 0.03), 0.78 * a); }')}`;
    };
    const mesh = new Mesh(g, m); model.add(mesh);
    return { ...p, mesh, light, sharp: /** @type {any} */ (null), busy: false, mid: new Vector3((p.west + TILE_W / 2) * KM, 0, -(p.north - TILE_H / 2) * KM) };
  });
  // Sides of the model, like a block cut out of the ground.
  {
    const edge = /** @type {Metres[]} */ ([]), N = 120, at = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ k) => a + ((b - a) * k) / N;
    for (let k = 0; k < N; k++) edge.push([at(WEST, EAST, k), NORTH]); for (let k = 0; k < N; k++) edge.push([EAST, at(NORTH, SOUTH, k)]);
    for (let k = 0; k < N; k++) edge.push([at(EAST, WEST, k), SOUTH]); for (let k = 0; k <= N; k++) edge.push([WEST, at(SOUTH, NORTH, k)]);
    const pos = edge.flatMap(([e, n]) => [e * KM, high(e, n), -n * KM, e * KM, -BASE, -n * KM]), index = [];
    for (let i = 0; i < edge.length - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(index);
    // Lighter at the top, and the two sides away from the sun darker.
    const N4 = [0.62, 0.8, 1, 0.8]; g.setAttribute('color', new BufferAttribute(new Float32Array(edge.flatMap((_, i) => { const k = N4[Math.min(3, Math.floor(i / N))]; return [0.42 * k, 0.33 * k, 0.24 * k, 0.12 * k, 0.09 * k, 0.07 * k]; })), 3));
    model.add(new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })));
  }

  // ---- What lies on it ----
  const extra = new Group(), sheet = new Mesh(new PlaneGeometry((EAST - WEST) * KM, (NORTH - SOUTH) * KM), new MeshBasicMaterial({ color: 0x4fb4ff, transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide }));
  sheet.rotation.x = -Math.PI / 2; sheet.position.set(((WEST + EAST) / 2) * KM, 0, (-(NORTH + SOUTH) / 2) * KM); sheet.renderOrder = 4; scene.add(extra, sheet);
  const plane = new Group(), body = buildC172(THREE, SUN); plane.add(body); body.userData.lamps.points.visible = false; body.userData.propeller.turn(2300, 0.01);
  // A dark edge, as on the flat chart: a white aeroplane over pale ground would be lost.
  {
    const dark = new MeshBasicMaterial({ color: 0x10202c, side: BackSide }); dark.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * 0.16;'); };
    const edge = new Group(); plane.updateMatrixWorld(true); body.traverse((/** @type {any} */ o) => { if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.normal || [o.material].flat()[0].transparent) return; const m = new Mesh(o.geometry, dark); m.applyMatrix4(o.matrixWorld); edge.add(m); }); plane.add(edge);
  } scene.add(plane);
  const drop = new Mesh(new CylinderGeometry(1, 1, 1, 6), new MeshBasicMaterial({ color: 0xffffff })); scene.add(drop);
  const post = new Mesh(drop.geometry, new MeshBasicMaterial({ color: 0x0a3f80 })), mast = new Mesh(new CylinderGeometry(0.35, 1, 1, 8), new MeshBasicMaterial({ color: 0x1b1010 })); scene.add(post, mast);
  const rings = new Group(); rings.renderOrder = 20; scene.add(rings);
  const steps = 48, leg = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: 0xffffff }), steps), M = new Matrix4(), Q = new Quaternion(), tint = new Color(); leg.frustumCulled = false; scene.add(leg);
  // Lines of the plotter: they follow the ground, with a white edge so that they stand out from the chart.
  const LINES_MAX = 7, flat = (/** @type {any} */ more = {}) => new MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, ...more }), halo = new InstancedMesh(leg.geometry, flat(), steps * LINES_MAX), ink = new InstancedMesh(leg.geometry, flat(), steps * LINES_MAX), tip = new ConeGeometry(1, 2.4, 3), tips = Array.from({ length: LINES_MAX }, () => [new Mesh(tip, flat()), new Mesh(tip, flat())]);
  halo.frustumCulled = ink.frustumCulled = false; halo.renderOrder = 15; ink.renderOrder = 16; scene.add(halo, ink); for (const [a, b] of tips) { a.renderOrder = 15; b.renderOrder = 16; scene.add(a, b); }
  const rose = new Mesh(new PlaneGeometry(ROSE * 2 * KM, ROSE * 2 * KM), flat()), roses = /** @type {Record<string, any>} */ ({}); rose.rotation.x = -Math.PI / 2; rose.renderOrder = 14; rose.visible = false; const figures = new Mesh(rose.geometry, flat()); figures.rotation.x = rose.rotation.x; figures.renderOrder = 17; figures.visible = false; scene.add(rose, figures);
  // Where a graded flight has been: pieces on the ground, from one mark to the next.
  const TRACK_MAX = 420, trail = [16.2, 16.4].map((order, i) => { const m = new InstancedMesh(leg.geometry, flat({ color: i ? LINES.track : 0xffffff }), TRACK_MAX); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; });
  const SIDE = new Vector3(1, 0, 0), LEAN = new Quaternion();
  /** The tip of a cone, laid down and looking forward. */
  const FORWARD = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  // The lines of the plotter go in a pass over the chart, and the aeroplane and its route in the last one, over everything: neither the tinted glass nor a mountain hides the answer.
  for (const o of [plane, drop, post, mast, leg]) o.traverse((q) => q.layers.set(1)); for (const o of [halo, ink, ...trail, rose, figures, ...tips.flat()]) o.layers.set(2); scene.traverse((/** @type {any} */ o) => { if (o.isLight) o.layers.enable(1); });

  const count = { calls: 0, triangles: 0 };
  let zones = '', view = /** @type {View} */ ({ e: 0, n: 0, dist: 90000, yaw: 0, pitch: 60 }), rise = 1, want = 1, grow = 1, alt = 0, w = 1, h = 1, dirty = true, raf = 0, last = 0, dead = false, showing = true, frames = 0;
  let now = /** @type {{ show: import('../content/lessons.js').Show, alt: number, dial: number, clock: number, marks: { at: Metres, good: boolean|null }[], to: Metres|null, me?: { at: Metres, hdg: number, bank?: number }|null, track?: Metres[], near?: boolean }} */ ({ show: {}, alt: 0, dial: 0, clock: 0, marks: [], to: null });
  const up = (/** @type {number} */ ft) => ft * FT * KM * RAISE, free = (/** @type {any} */ root) => root.traverse((/** @type {any} */ o) => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) m.dispose(); });
  const ground = (/** @type {Metres} */ [e, n]) => high(e, n) * rise;

  /** Each class is drawn as one piece of tinted glass: its depth first, then only the faces nearest to the eye, so that twenty volumes side by side do not pile up. */
  function buildZones(/** @type {typeof ZONES} */ list, /** @type {Metres[]} */ under) {
    free(extra); extra.clear();
    const few = list.length <= 6;
    for (const cls of /** @type {const} */ (['D', 'B'])) {
      const o = cls === 'D' ? 10 : 13, blind = new MeshBasicMaterial({ colorWrite: false, side: DoubleSide, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      const glass = (/** @type {number} */ color, /** @type {number} */ opacity) => new MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      const ink = new LineBasicMaterial({ color: cls === 'D' ? 0x086a96 : 0x0a3f80, transparent: true }), faint = new LineBasicMaterial({ color: ink.color, transparent: true, opacity: 0.28, depthTest: false });
      for (const z of list) {
        if (z.cls !== cls) continue; const pts = clip(z.line, [WEST, SOUTH, EAST, NORTH]); if (pts.length < 3) continue;
        const g = new ExtrudeGeometry(new Shape(pts.map(([e, n]) => new Vector2(e * KM, n * KM))), { depth: up(z.top) - up(z.floor), bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, up(z.floor), 0);
        // Seen from above, the steps of the class B read by their tint: the lower the floor, the deeper the blue.
        const deep = few ? 0 : Math.max(0, 1 - z.floor / 6800), lid = cls === 'D' ? glass(0x7be0ff, 0.36) : glass(new Color(0x7cc4ff).lerp(new Color(0x0b4fae), deep).getHex(), few ? 0.14 : 0.16 + 0.44 * deep), wall = cls === 'D' ? glass(0x1fb2e6, 0.44) : glass(0x1f7fd6, few ? 0.2 : 0.42);
        const edges = new EdgesGeometry(g, 30), parts = [new Mesh(g, blind), new Mesh(g, [lid, wall]), new LineSegments(edges, ink)]; if (few) parts.push(new LineSegments(edges, faint));
        // The floor over the aeroplane is the one it must stay below: it is seen through everything.
        if (few && cls === 'B' && under.some((p) => within(z.line, ...p))) { const f = new ShapeGeometry(new Shape(pts.map(([e, n]) => new Vector2(e * KM, n * KM)))); f.rotateX(-Math.PI / 2); f.translate(0, up(z.floor), 0); parts.push(new Mesh(f, new MeshBasicMaterial({ color: 0x1668d8, transparent: true, opacity: 0.26, depthWrite: false, depthTest: false, side: DoubleSide })), new LineSegments(new EdgesGeometry(f), new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthTest: false }))); }
        parts.forEach((m, i) => { m.renderOrder = o + Math.min(i, 2); extra.add(m); });
      }
    }
  }
  /** Rings are flat and always seen, also behind a mountain. */
  function buildRings() {
    free(rings); rings.clear();
    const add = (/** @type {Metres} */ at, /** @type {number} */ color, thick = 0.17) => { const m = new Mesh(new TorusGeometry(1, thick, 8, 40), new MeshBasicMaterial({ color, depthTest: false, transparent: true })); m.rotation.x = Math.PI / 2; m.userData.at = at; m.renderOrder = 20; m.layers.set(2); rings.add(m); };
    for (const at of now.show.rings ?? []) add(at, INK.ring); if (now.show.from) add(now.show.from, INK.ring);
    for (const m of now.marks) {
      add(m.at, m.good === null ? 0xffffff : m.good ? INK.good : INK.bad, 0.2);
      // A miss is also a cross: not only the colour tells it from a ring.
      if (m.good === false) for (const turn of [1, -1]) { const bar = new Mesh(new BoxGeometry(2.2, 0.1, 0.34), new MeshBasicMaterial({ color: INK.bad, depthTest: false, transparent: true })); bar.rotation.y = (turn * Math.PI) / 4; bar.userData.at = m.at; bar.renderOrder = 21; bar.layers.set(2); rings.add(bar); }
    }
  }
  function placeLeg(/** @type {number} */ size) {
    const { show, to } = now, a = show.leg?.[0] ?? (to ? show.from : undefined), b = show.leg?.[1] ?? to;
    leg.visible = !!(a && b); if (!a || !b) return;
    const pieces = show.leg ? legOf(a, b, now.alt, show.mast ? withMast(terrain.height, show.mast) : terrain.height, steps) : legOf(a, b, 0, null, steps).map((p) => ({ ...p, meets: /** @type {const} */ ('none') })), long = (Math.hypot(b[0] - a[0], b[1] - a[1]) * KM) / steps;
    Q.setFromAxisAngle(new Vector3(0, 1, 0), -Math.atan2(b[0] - a[0], b[1] - a[1]));
    pieces.forEach((p, i) => { leg.setMatrixAt(i, M.compose(new Vector3(p.at[0] * KM, show.leg ? up(alt) * rise : ground(p.at) + size * 0.4, -p.at[1] * KM), Q, new Vector3(size * (p.meets === 'none' ? 0.45 : 0.95), size * (p.meets === 'none' ? 0.3 : 0.6), long * (show.leg ? (p.meets === 'none' ? 0.92 : 0.6) : 0.6)))); leg.setColorAt(i, tint.set(show.leg ? (p.meets === 'none' ? INK.good : INK.bad) : INK.ring)); });
    leg.instanceMatrix.needsUpdate = true; if (leg.instanceColor) leg.instanceColor.needsUpdate = true;
  }
  function placeLines(/** @type {number} */ size) {
    const list = arrowsOf(now.show, now.dial, now.clock).slice(0, LINES_MAX), px = metresPerPx(view, h) * KM, thin = Math.max(size * 0.42, px * 4.5), edge = px * 1.7; let i = 0; Q.identity();
    list.forEach(({ a, b, kind }, j) => {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) * KM, turn = -Math.atan2(b[0] - a[0], b[1] - a[1]), arrow = !PLAIN.includes(kind), head = Math.min(Math.max(size * 0.62, px * 8), long * 0.2), k = thin * (kind === 'route' && now.show.wind ? 2.4 : arrow ? 1 : 0.6), body = Math.max(0.01, long - (arrow ? head * 1.8 : 0)); Q.setFromAxisAngle(new Vector3(0, 1, 0), turn);
      const at = (/** @type {number} */ q) => { const f = (q / steps) * (body / long), e = a[0] + (b[0] - a[0]) * f, n = a[1] + (b[1] - a[1]) * f; return new Vector3(e * KM, (kind === 'sight' ? ground(a) + (ground(b) - ground(a)) * f : ground([e, n])) + size * 0.1, -n * KM); };
      for (let q = 0, p = at(0); q < steps; q++, i++) {
        // Each piece leans with the ground, so that the line has no gaps on a slope.
        const next = at(q + 1), run = body / steps, up1 = next.y - p.y, mid = p.clone().add(next).multiplyScalar(0.5), piece = Math.hypot(run, up1) * 1.06, lean = Q.clone().multiply(LEAN.setFromAxisAngle(SIDE, Math.atan2(up1, run))); p = next;
        halo.setMatrixAt(i, M.compose(mid, lean, new Vector3(k + edge * 2, k * 0.1, piece))); ink.setMatrixAt(i, M.compose(mid, lean, new Vector3(k, k * 0.1, piece))); ink.setColorAt(i, tint.set(LINES[kind]));
      }
      tips[j].forEach((m, q) => { m.visible = arrow; const s = q ? head : head + edge * 2; m.material.color.set(q ? LINES[kind] : 0xffffff); m.position.set((b[0] * KM) + Math.sin(turn) * head * 1.2, ground(b) + size * 0.1, -b[1] * KM + Math.cos(turn) * head * 1.2); m.quaternion.copy(Q).multiply(FORWARD); m.scale.set(s, s, s * 0.15); });
    });
    for (let j = list.length; j < LINES_MAX; j++) for (const m of tips[j]) m.visible = false;
    halo.count = ink.count = i; halo.visible = ink.visible = i > 0; halo.instanceMatrix.needsUpdate = ink.instanceMatrix.needsUpdate = true; if (ink.instanceColor) ink.instanceColor.needsUpdate = true;
    const at = now.show.rose; rose.visible = !!at; figures.visible = false; if (!at) return;
    const r = Math.max(ROSE * KM, px * ROSE_PX), few = r / px < FEW_PX, key = `${!!now.show.mag}${few}`; rose.scale.setScalar(r / (ROSE * KM)); if (!roses[key]) { const t = new CanvasTexture(paintRose(!!now.show.mag, few)); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; roses[key] = t; } if (rose.material.map !== roses[key]) { rose.material.map = roses[key]; rose.material.needsUpdate = true; }
    rose.position.set(at[0] * KM, ground(at) + size * 0.05, -at[1] * KM);
    figures.visible = few; if (!few) return; if (!roses.figures) { const t = new CanvasTexture(paintFigures()); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; roses.figures = figures.material.map = t; figures.material.needsUpdate = true; } figures.position.copy(rose.position); figures.scale.copy(rose.scale);
  }
  function placeTrack(/** @type {number} */ size) {
    const all = [...(now.track ?? []), ...(now.me ? [now.me.at] : [])].slice(-TRACK_MAX - 1), px = metresPerPx(view, h) * KM, thin = Math.max(size * 0.36, px * 4), up3 = (/** @type {Metres} */ p) => new Vector3(p[0] * KM, ground(p) + size * 0.12, -p[1] * KM), n = Math.max(0, all.length - 1);
    for (let i = 0; i < n; i++) {
      const a = up3(all[i]), b = up3(all[i + 1]), run = Math.hypot(b.x - a.x, b.z - a.z); Q.setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(a.x - b.x, a.z - b.z)); const lean = Q.clone().multiply(LEAN.setFromAxisAngle(SIDE, Math.atan2(b.y - a.y, run))), mid = a.clone().add(b).multiplyScalar(0.5), long = a.distanceTo(b) + thin * 0.5;
      trail.forEach((m, j) => m.setMatrixAt(i, M.compose(mid, lean, new Vector3(j ? thin : thin + px * 3.4, thin * 0.1, long))));
    }
    for (const m of trail) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
  }
  function sharpen() {
    const px = h * ratio, close = patches.map((p) => {
      // Nearest point of the piece to the eye.
      const dx = Math.max(0, Math.abs(cam.position.x - p.mid.x) - (TILE_W / 2) * KM), dz = Math.max(0, Math.abs(cam.position.z - p.mid.z) - (TILE_H / 2) * KM), d = Math.hypot(dx, dz, cam.position.y), look = Math.hypot(p.mid.x - view.e * KM, p.mid.z + view.n * KM);
      return { p, d: d + look * 0.5, need: metresPerPx({ ...view, dist: d / KM }, px) < WHOLE_M * 1.15 };
    }).filter((c) => c.need).sort((a, b) => a.d - b.d).slice(0, most), keep = new Set(close.map((c) => c.p));
    if (patches.filter((p) => p.sharp).length > most - 2) for (const p of patches) if (p.sharp && !keep.has(p)) { p.mesh.material.map = p.light; p.sharp.dispose(); p.sharp = null; }
    if (patches.filter((p) => p.busy).length >= 3) return;
    const next = close.find((c) => !c.p.sharp && !c.p.busy)?.p; if (!next) return;
    next.busy = true;
    load(next.url).then((t) => { if (dead) { t.dispose(); return; } next.sharp = t; next.mesh.material.map = t; next.busy = false; ask(); }).catch(() => { setTimeout(() => { next.busy = false; ask(); }, 8000); });
    sharpen();
  }

  function draw(/** @type {number} */ t) {
    raf = 0; if (dead || !showing) return;
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016; last = t;
    if (rise !== want) { rise += Math.sign(want - rise) * Math.min(Math.abs(want - rise), dt * 0.7); dirty = true; }
    if (grow < 1) { grow = Math.min(1, grow + dt * 1.5); dirty = true; }
    if (alt !== now.alt) { const gap = now.alt - alt; alt = Math.abs(gap) < 4 ? now.alt : alt + gap * Math.min(1, dt * 14); dirty = true; }
    if (!dirty) { last = 0; return; }
    dirty = false; frames++;
    const at = /** @type {Metres} */ ([view.e, view.n]), y = ground(at), [x, u, z] = eye(view), size = view.dist * KM * 0.011;
    model.scale.y = Math.max(0.004, rise); extra.scale.y = Math.max(0.004, rise * (1 - (1 - grow) ** 3));
    // Half way up to an aeroplane near the middle, so that it stays in the picture when it climbs.
    const me = /** @type {ReturnType<typeof planeOf>} */ (now.me ?? planeOf(now.show, now.dial, now.clock)), over = me?.low ? undefined : me?.at, pull = over && view.pitch < 80 ? Math.max(0, 1 - Math.hypot(over[0] - view.e, over[1] - view.n) / (view.dist * 0.4)) * 0.5 : 0, aim = y + Math.max(0, up(alt) * rise - y) * pull;
    cam.position.set(view.e * KM + x * KM, aim + u * KM, -view.n * KM - z * KM);
    // Never inside a mountain.
    cam.position.y = Math.max(cam.position.y, ground([cam.position.x / KM, -cam.position.z / KM]) + 0.6);
    cam.up.set(Math.sin((view.yaw * Math.PI) / 180), 0, -Math.cos((view.yaw * Math.PI) / 180)); if (view.pitch < 89) cam.up.set(0, 1, 0);
    cam.lookAt(view.e * KM, aim, -view.n * KM);
    const level = up(alt) * rise;
    sheet.visible = !!now.show.slice && alt >= 100; sheet.position.y = level; cut.value = now.show.slice ? up(alt) : -1;
    const on = me?.at; plane.visible = !!on; drop.visible = !!over;
    if (me && on) {
      const s = view.dist * KM * (now.show.trip?.chase || (now.me && now.near) ? 0.0125 : me.low || (now.show.lines && !now.me) ? 0.006 : 0.0085), low = ground(on), tall = Math.max(0.01, Math.abs(level - low));
      plane.position.set(on[0] * KM, me.low ? low + size : level, -on[1] * KM); plane.scale.setScalar(s); plane.rotation.set(0, (-me.hdg * Math.PI) / 180, (-(now.me?.bank ?? 0) * Math.PI) / 180, 'YXZ');
      drop.position.set(on[0] * KM, (level + low) / 2, -on[1] * KM); drop.scale.set(size * 0.07, tall, size * 0.07);
    }
    const floor = on && Array.isArray(now.show.zones) ? Math.max(0, ...zonesOver(on).filter((q) => q.cls === 'B').map((q) => q.floor)) : 0; post.visible = floor > 0; mast.visible = !!now.show.mast;
    if (on && floor) { const low = ground(on), t = up(floor) * rise - low; post.position.set(on[0] * KM, low + t / 2, -on[1] * KM); post.scale.set(size * 0.05, Math.max(0.01, t), size * 0.05); }
    if (now.show.mast) { const { at: p, ft = 0 } = now.show.mast, low = ground(p), t = Math.max(0.01, up(ft) * rise - low); mast.position.set(p[0] * KM, low + t / 2, -p[1] * KM); mast.scale.set(size * 0.22, t, size * 0.22); }
    placeLeg(size); placeLines(size); placeTrack(size);
    for (const r of rings.children) { const p = /** @type {Metres} */ (r.userData.at); r.position.set(p[0] * KM, ground(p) + size * 0.15, -p[1] * KM); r.scale.setScalar(Math.max(size * 1.35, metresPerPx(view, h) * KM * 9)); }
    cam.layers.set(0); renderer.autoClear = true; renderer.render(scene, cam); const { calls, triangles } = renderer.info.render; count.calls = calls; count.triangles = triangles;
    renderer.autoClear = false; for (const [layer, on] of /** @type {const} */ ([[2, halo.visible || trail[0].visible || rose.visible || rings.children.length > 0], [1, plane.visible || leg.visible]])) if (on) { cam.layers.set(layer); renderer.clearDepth(); renderer.render(scene, cam); count.calls += renderer.info.render.calls; count.triangles += renderer.info.render.triangles; }
    sharpen(); onframe();
    if (rise !== want || grow < 1 || alt !== now.alt) ask();
  }
  function ask() { dirty = true; if (!raf && !dead && showing) raf = requestAnimationFrame(draw); }
  const lost = (/** @type {Event} */ e) => { e.preventDefault(); if (!dead) onlost(); }; canvas.addEventListener('webglcontextlost', lost);
  const ray = new Raycaster(), spot = new Vector2(), V = new Vector3();

  return {
    /** @param {View} v */
    look(v) { view = v; ask(); },
    /** @param {typeof now} next @param {boolean} low @param {boolean} calm without movement */
    set(next, low, calm) {
      const z = next.show.zones, list = !z ? [] : z === 'all' ? ZONES : typeof z === 'string' ? ZONES.filter((q) => q.cls === z) : ZONES.filter((q) => z.includes(q.id)), under = next.show.leg ?? (next.show.plane ? [next.show.plane] : []), key = list.map((q) => q.id).join() + (list.length && list.length <= 6 ? `;${under.join(';')}` : '');
      const marked = next.marks !== now.marks || next.show !== now.show; now = next;
      if (key !== zones) { zones = key; buildZones(list, under); grow = calm || !frames ? 1 : 0; } if (marked) buildRings();
      want = low ? 0 : 1; if (calm || !frames) { rise = want; alt = next.alt; } ask();
    },
    resize(/** @type {number} */ width, /** @type {number} */ height) { w = Math.max(1, width); h = Math.max(1, height); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); ask(); },
    /** Place under a pixel, or null in the sky. @returns {Metres|null} */
    pick(/** @type {number} */ x, /** @type {number} */ y) {
      ray.setFromCamera(spot.set((x / w) * 2 - 1, 1 - (y / h) * 2), cam); const { origin: o, direction: d } = ray.ray; if (d.y >= -0.001) return null;
      const under = (/** @type {number} */ k) => o.y + d.y * k <= ground([(o.x + d.x * k) / KM, -(o.z + d.z * k) / KM]);
      const end = -o.y / d.y; let a = 0, b = end;
      for (let i = 1; i <= 500; i++) { const k = (end * i) / 500; if (under(k)) { a = (end * (i - 1)) / 500; b = k; break; } }
      for (let i = 0; i < 18; i++) { const k = (a + b) / 2; if (under(k)) b = k; else a = k; }
      return [(o.x + d.x * b) / KM, -(o.z + d.z * b) / KM];
    },
    /** Pixel of a place: on the ground, or at an altitude in feet. @param {Metres} at @param {number} [ft] */
    where(at, ft) { V.set(at[0] * KM, ft === undefined ? ground(at) : up(ft) * rise, -at[1] * KM).project(cam); return { x: ((V.x + 1) / 2) * w, y: ((1 - V.y) / 2) * h, seen: V.z < 1 && Math.abs(V.x) < 1 && Math.abs(V.y) < 1 }; },
    /** Only while it is on screen and the tab is visible. */
    run(/** @type {boolean} */ on) { showing = on; if (on) ask(); },
    state: () => ({ frames, sharp: patches.filter((p) => p.sharp).map((p) => p.id), zones: zones ? zones.split(';')[0].split(',').length : 0, ...count, over: zonesOver([view.e, view.n]).length }),
    dispose() { dead = true; cancelAnimationFrame(raf); canvas.removeEventListener('webglcontextlost', lost); free(scene); for (const p of patches) { p.light.dispose(); p.sharp?.dispose(); } for (const t of Object.values(roses)) t.dispose(); whole.dispose(); renderer.dispose(); },
  };
}
