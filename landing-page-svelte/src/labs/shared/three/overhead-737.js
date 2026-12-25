// Overhead panel of the 737-8 for the 3D cockpit: two plates with their engraving as a picture, instanced levers, knobs,
// buttons and guards, and one sheet each for the lit lights and the gauges. Everything comes from shared/overhead737/. Loaded the first time
// the view is opened. Takes THREE as a parameter (needs BufferAttribute, BufferGeometry, Color, DoubleSide, Group,
// InstancedMesh, Matrix4, Mesh, MeshBasicMaterial).
import { CONTROLS, GAUGES, ITEMS, LIGHTS, PLATES } from '../overhead737/panel.js';
import { dialAngles, engraving, gaugeShapes, lampShapes, paint } from '../overhead737/engraving.js';
import { FRAMES, point } from '../overhead737/view.js';
import { buildDeckShape, COL } from './deck-shape.js';

const DEG = Math.PI / 180, SHEET = 1024;
/** Lamp sheet: cells of a light, px per mm. */
const CELL = { w: 126, h: 48, cols: 8, k: 5.5 };
const THROW = 24; // deg that a lever leans to each side
/** Heights above the plate, mm: later things cover earlier ones. */
const LIFT = { sharp: 0.25, gauge: 0.5, lamp: 0.6, frame: 1.2 };

/** Places for the gauges on their sheet: rows from the tallest to the shortest. Px per mm and the corner of each one. */
export function gaugeSheet() {
  for (let k = 7; ; k -= 0.25) {
    const at = /** @type {Record<string, { x: number, y: number }>} */ ({}); let x = 0, y = 0, row = 0;
    for (const g of [...GAUGES].sort((a, b) => b.h - a.h)) { const w = Math.ceil(g.w * k) + 4, h = Math.ceil(g.h * k) + 4; if (x + w > SHEET) { x = 0; y += row; row = 0; } at[g.id] = { x, y }; x += w; row = Math.max(row, h); }
    if (y + row <= SHEET) return { k, at };
  }
}
/** Lean of a lever, or turn of a knob, in deg, for a position. @param {import('../overhead737/panel.js').Item} i @param {string|number} at */
export function angleOf(i, at) {
  const all = i.positions ?? [], n = all.indexOf(String(at));
  if (i.kind === 'rotary') return dialAngles(all.length)[n] ?? 0;
  if (i.kind === 'dial') return (Number(at) / Number(i.step)) * 15;
  return i.kind === 'toggle' ? (all.length === 2 ? (n ? THROW : -THROW) : (n - 1) * THROW) : 0;
}

/**
 * @param {any} THREE
 * @param {{ sheet: (w: number, h: number) => { g: CanvasRenderingContext2D, map: any }, small?: boolean }} o sheet: makes a canvas and its texture; small: half the pixels for the plates
 */
export function buildOverhead737(THREE, { sheet, small = false }) {
  const group = new THREE.Group(); group.name = 'overhead737';
  const add = (/** @type {any} */ o, /** @type {string} */ name) => { o.name = name; o.frustumCulled = false; group.add(o); return o; };
  const geometry = (/** @type {number[]} */ pos, /** @type {Record<string, [number[], number]>} */ more = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); for (const [k, [v, n]] of Object.entries(more)) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), n)); return g; };
  const quad = (/** @type {'fwd'|'aft'} */ plate, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ z) => { const c = [[x, y + h], [x + w, y + h], [x + w, y], [x, y]].map(([a, b]) => point(plate, a, b, z)); return [0, 1, 2, 0, 2, 3].flatMap((i) => c[i]); };
  /** Texture places of a rectangle of a canvas, in the order of `quad`. */
  const uv = (/** @type {number} */ u0, /** @type {number} */ v0, /** @type {number} */ u1, /** @type {number} */ v1) => { const c = [[u0, 1 - v1], [u1, 1 - v1], [u1, 1 - v0], [u0, 1 - v0]]; return [0, 1, 2, 0, 2, 3].flatMap((i) => c[i]); };

  // ---- What is behind: a dark tray, wider than the plates, that covers the lining of the ceiling ----
  const s = buildDeckShape(), tray = (/** @type {'fwd'|'aft'} */ p, /** @type {number} */ y0, /** @type {number} */ y1, /** @type {number} */ side) => { const W = PLATES[p].w, a = [[-side, y1], [W + side, y1], [W + side, y0], [-side, y0]]; s.face(a.map(([x, y]) => point(p, x, y, -6)), COL.trim, [0.7, 0.7, 0.55, 0.55]); };
  tray('aft', -160, PLATES.aft.h + 8, 16); tray('fwd', -8, PLATES.fwd.h + 10, 16);
  const rim = PLATES.fwd.h + 10; s.face([point('fwd', -16, rim, -6), point('fwd', PLATES.fwd.w + 16, rim, -6), point('fwd', PLATES.fwd.w + 16, rim, -60), point('fwd', -16, rim, -60)], COL.trim);
  const flatPaint = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  add(new THREE.Mesh(geometry(s.pos, { color: [s.col, 3] }), flatPaint), 'tray');

  // ---- Plates: one canvas for both ----
  const size = small ? 1024 : 2048, kp = size / 946, plates = sheet(size, size);
  const shapes = { fwd: engraving('fwd'), aft: engraving('aft') }, low = { fwd: 0, aft: PLATES.fwd.h + 6 }, big = Math.min(kp, (size - 2) / 940);
  for (const p of /** @type {const} */ (['fwd', 'aft'])) paint(plates.g, shapes[p], big, 0, -low[p]);
  plates.map.needsUpdate = true;
  { const pos = [], at = []; for (const p of /** @type {const} */ (['fwd', 'aft'])) { pos.push(...quad(p, 0, 0, PLATES[p].w, PLATES[p].h, 0)); at.push(...uv(0, (low[p] * big) / size, (PLATES[p].w * big) / size, ((low[p] + PLATES[p].h) * big) / size)); } add(new THREE.Mesh(geometry(pos, { uv: [at, 2] }), new THREE.MeshBasicMaterial({ map: plates.map })), 'plates'); }

  // ---- The part being looked at, painted again with the pixels of the screen once the picture is still ----
  const SHARP = small ? { w: 1024, h: 1024 } : { w: 2048, h: 1024 };
  let sharp = /** @type {{ g: CanvasRenderingContext2D, map: any, mesh: any }|null} */ (null);
  /** @param {{ plate: 'fwd'|'aft', x: number, y: number, w: number, h: number }|null} area mm, or null to hide it */
  function showSharp(area) {
    if (!area) { if (sharp) sharp.mesh.visible = false; return; }
    if (!sharp) { const c = sheet(SHARP.w, SHARP.h), material = new THREE.MeshBasicMaterial({ map: c.map }); copyStencil(material); sharp = { ...c, mesh: add(new THREE.Mesh(geometry(new Array(18).fill(0), { uv: [new Array(12).fill(0), 2] }), material), 'sharp') }; }
    const { plate, x, y, w, h } = area, k = Math.min(SHARP.w / w, SHARP.h / h, 12);
    sharp.g.clearRect(0, 0, SHARP.w, SHARP.h);
    paint(sharp.g, shapes[plate].filter((q) => near(q, x, y, w, h)), k, x, y); sharp.map.needsUpdate = true;
    const a = sharp.mesh.geometry.attributes; a.position.array.set(quad(plate, x, y, w, h, LIFT.sharp)); a.uv.array.set(uv(0, 0, (w * k) / SHARP.w, (h * k) / SHARP.h)); a.position.needsUpdate = a.uv.needsUpdate = true;
    sharp.mesh.visible = true;
  }
  /** Px per mm of the painted plates. */ const density = big;
  // Materials made after the view has marked the cockpit need the same mark.
  const copyStencil = (/** @type {any} */ m) => { const from = flatPaint; for (const k of ['stencilWrite', 'stencilFunc', 'stencilRef', 'stencilZPass']) m[k] = from[k]; };

  // ---- Lit lights: their own sheet; the ones that are off are part of the plate ----
  const lamps = sheet(SHEET, SHEET), lampAt = /** @type {Record<string, number>} */ ({}), lampPos = [], lampUv = [];
  LIGHTS.forEach((l, i) => {
    lampAt[l.id] = i; const cx = (i % CELL.cols) * CELL.w, cy = Math.floor(i / CELL.cols) * CELL.h, w = l.w + 0.6, h = l.h + 0.6;
    lamps.g.save(); lamps.g.translate(cx + 1, cy + 1); paint(lamps.g, lampShapes(l, true, w / 2, h / 2), CELL.k); lamps.g.restore();
    lampPos.push(...quad(l.plate, l.x - w / 2, l.y - h / 2, w, h, LIFT.lamp)); lampUv.push(...uv((cx + 1) / SHEET, (cy + 1) / SHEET, (cx + 1 + w * CELL.k) / SHEET, (cy + 1 + h * CELL.k) / SHEET));
  });
  lamps.map.needsUpdate = true;
  const lampShade = new Array(LIGHTS.length * 18).fill(1), lampMesh = add(new THREE.Mesh(geometry(lampPos, { uv: [lampUv, 2], color: [lampShade, 3] }), new THREE.MeshBasicMaterial({ map: lamps.map, vertexColors: true })), 'lamps');
  lampMesh.geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(LIGHTS.length * 6), 1));

  // ---- Gauges ----
  const { k: kg, at: gaugeAt } = gaugeSheet(), faces = sheet(SHEET, SHEET), painted = /** @type {Record<string, string>} */ ({});
  { const pos = [], at = []; for (const g of GAUGES) { const c = gaugeAt[g.id]; pos.push(...quad(g.plate, g.x - g.w / 2, g.y - g.h / 2, g.w, g.h, LIFT.gauge)); at.push(...uv((c.x + 1) / SHEET, (c.y + 1) / SHEET, (c.x + 1 + g.w * kg) / SHEET, (c.y + 1 + g.h * kg) / SHEET)); } add(new THREE.Mesh(geometry(pos, { uv: [at, 2] }), new THREE.MeshBasicMaterial({ map: faces.map })), 'gauges'); }

  // ---- Moving parts, in millimetres: x right, y towards the back of the aircraft, z out of the plate ----
  const M = new THREE.Matrix4(), T = new THREE.Matrix4(), R = new THREE.Matrix4();
  const base = Object.fromEntries(/** @type {const} */ (['fwd', 'aft']).map((p) => { const f = FRAMES[p], e = 0.001; return [p, new THREE.Matrix4().set(e, 0, 0, f.at[0], 0, f.up[1] * e, f.n[1] * e, f.at[1], 0, f.up[2] * e, f.n[2] * e, f.at[2], 0, 0, 0, 1)]; }));
  const place = (/** @type {import('../overhead737/panel.js').Item} */ i, dy = 0, z = 0) => M.copy(base[i.plate]).multiply(T.makeTranslation(i.x, -(i.y + dy), z));
  /** Light on the parts, as if from in front and above. @param {(p: any) => void} build */
  const part = (build) => {
    const p = buildDeckShape(); build(p);
    for (let i = 0; i < p.pos.length; i += 9) { // shade again: the shape's own light is for things that stand upright
      const [a, b, c] = [0, 3, 6].map((j) => p.pos.slice(i + j, i + j + 3)), u = b.map((v, j) => v - a[j]), v = c.map((q, j) => q - a[j]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
      const k = 0.5 + 0.5 * Math.max(0, (0.35 * n[1] - 0.25 * n[0] + 0.9 * n[2]) / l); for (let j = 0; j < 9; j++) p.col[i + j] = raw[Math.floor(i / 3) + Math.floor(j / 3)][j % 3] * k;
    }
    return geometry(p.pos, { color: [p.col, 3] });
  };
  /** Colour of each vertex before any light. */
  const raw = /** @type {number[][]} */ ([]);
  const shape = (/** @type {(turn: (r: number[][], n: number, c: number[]) => void, box: (x: number, y: number, z: number, w: number, h: number, d: number, c: number[]) => void) => void} */ f) => {
    raw.length = 0;
    return part((p) => {
      const mark = (/** @type {number[]} */ c, /** @type {number} */ from) => { for (let i = from; i < p.pos.length; i += 3) raw.push(c); };
      f((r, n, c) => { const from = p.pos.length; p.within(([x, y, z]) => [x, -z, y], () => p.turn(0, 0, 0, r, c, n)); mark(c, from); }, (x, y, z, w, h, d, c) => { const from = p.pos.length; p.box(x, y, z, w, h, d, c); mark(c, from); });
    });
  };
  const many = (/** @type {any} */ geo, /** @type {number} */ n, /** @type {string} */ name) => add(new THREE.InstancedMesh(geo, flatPaint, Math.max(1, n)), name);
  const of = (/** @type {string} */ kind) => CONTROLS.filter((c) => c.kind === kind), toggles = of('toggle'), knobs = of('rotary'), dials = of('dial'), buttons = of('button'), guards = CONTROLS.filter((c) => c.guard);
  const METAL = [0.62, 0.65, 0.67], WHITE = [0.82, 0.84, 0.84], DARK = [0.035, 0.04, 0.045], GREY = [0.09, 0.1, 0.11];
  const levers = many(shape((turn) => { turn([[1.6, 0], [1.3, 5]], 6, METAL); turn([[1.3, 5], [2.4, 7], [2.6, 10], [1.8, 11.6]], 7, WHITE); }), toggles.length, 'levers');
  const knob = many(shape((turn, box) => { turn([[8.4, 0], [8.4, 4], [7.4, 5]], 16, GREY); box(0, 0, 8, 4.6, 15.5, 7, DARK); box(0, 5.4, 11.7, 1.1, 5, 0.5, WHITE); }), knobs.length, 'knobs');
  const dial = many(shape((turn, box) => { turn([[6.6, 0], [6.6, 8], [5.8, 9]], 14, GREY); box(0, 4, 9.1, 0.9, 3, 0.3, WHITE); }), dials.length, 'dials');
  const button = many(shape((turn) => { turn([[4, 0], [4, 4.2], [3.4, 5]], 12, GREY); }), buttons.length, 'buttons');
  // Hinged at its back edge; open, it stands up behind the switch.
  const cover = many(shape((_, box) => { box(0, -9, 12.6, 10.4, 18, 1.4, WHITE); for (const d of [-1, 1]) box(d * 4.7, -8.4, 6.4, 1, 16.8, 12, WHITE); box(0, -17.4, 7, 10.4, 1.2, 11.5, WHITE); }), guards.length, 'guards');
  guards.forEach((c, i) => cover.setColorAt(i, new THREE.Color(...(c.guardColor === 'red' ? [0.62, 0.035, 0.025] : [0.045, 0.05, 0.055]))));

  // ---- Frame around the chosen item ----
  const ring = add(new THREE.Mesh(geometry(new Array(72).fill(0)), new THREE.MeshBasicMaterial({ color: 0x4fd8ff })), 'frame'); ring.visible = false;
  /** @param {string|null} id */
  function choose(id) {
    const i = ITEMS.find((q) => q.id === id); ring.visible = !!i; if (!i) return;
    const e = i.kind === 'toggle' ? 0.2 : i.kind === 'light' ? 1 : 1.8, t = 0.9, w = i.w + 2 * e, h = i.h + 2 * e, x = i.x - w / 2, y = i.y - h / 2, a = ring.geometry.attributes.position;
    a.array.set([[x - t, y - t, w + 2 * t, t], [x - t, y + h, w + 2 * t, t], [x - t, y, t, h], [x + w, y, t, h]].flatMap(([p, q, r, u]) => quad(i.plate, p, q, r, u, LIFT.frame))); a.needsUpdate = true;
  }

  const last = /** @type {Record<string, string>} */ ({}); let lit = '';
  /**
   * Shows a state; only what changed since the last time is touched. @param {import('../overhead737/systems.js').Overhead} state
   * @param {Record<string, 'off'|'dim'|'bright'>} lights @param {ReturnType<typeof import('../overhead737/systems.js').gauges>} gauges
   */
  function setState(state, lights, gauges) {
    const each = (/** @type {any[]} */ list, /** @type {any} */ mesh, /** @type {string} */ key, /** @type {(i: any) => string|number|boolean} */ value, /** @type {(i: any, v: any) => any} */ matrix) => {
      let any = false; list.forEach((i, n) => { const v = value(i), id = key + i.id; if (last[id] === String(v)) return; last[id] = String(v); mesh.setMatrixAt(n, matrix(i, v)); any = true; }); if (any) mesh.instanceMatrix.needsUpdate = true;
    };
    const at = (/** @type {any} */ i) => state.sw[i.id];
    // A lever that leans "down" on paper leans towards the windscreen.
    each(toggles, levers, 's', at, (i, v) => { const a = angleOf(i, v) * DEG; return place(i).multiply(i.across ? R.makeRotationY(a) : R.makeRotationX(a)); });
    each(knobs, knob, 's', at, (i, v) => { const m = place(i).multiply(R.makeRotationZ(-angleOf(i, v) * DEG)), k = i.w / 19; return m.multiply(T.makeScale(k, k, 1)); });
    each(dials, dial, 's', at, (i, v) => place(i).multiply(R.makeRotationZ(-angleOf(i, v) * DEG)));
    each(buttons, button, 's', at, (i, v) => place(i, 0, v === 'out' || v === i.positions?.[0] ? 0 : -2.4));
    each(guards, cover, 'g', (i) => state.guards[i.id], (i, open) => place(i, -8.6).multiply(R.makeRotationX(open ? -105 * DEG : 0)));
    const now = LIGHTS.map((l) => lights[l.id][0]).join('');
    if (now !== lit) {
      lit = now; const g = lampMesh.geometry; let n = 0;
      LIGHTS.forEach((l, i) => { const v = lights[l.id]; if (v === 'off') return; for (let j = 0; j < 6; j++) { g.index.array[n++] = i * 6 + j; } g.attributes.color.array.fill(v === 'dim' ? 0.3 : 1, i * 18, i * 18 + 18); });
      g.index.needsUpdate = g.attributes.color.needsUpdate = true; g.setDrawRange(0, n); lampMesh.visible = n > 0;
    }
    let drawn = false;
    for (const g of GAUGES) { const list = gaugeShapes(g, gauges), id = JSON.stringify(list); if (painted[g.id] === id) continue; painted[g.id] = id; drawn = true; const c = gaugeAt[g.id]; paint(faces.g, list, kg, -g.w / 2 - (c.x + 1) / kg, -g.h / 2 - (c.y + 1) / kg); }
    if (drawn) faces.map.needsUpdate = true;
  }
  return { group, setState, choose, showSharp, density };
}
/** Whether a shape may touch a rectangle. @param {import('../overhead737/engraving.js').Shape} q */
function near(q, x, y, w, h) {
  if (q.t === 'text') return q.x > x - 60 && q.x < x + w + 60 && q.y > y - 6 && q.y < y + h + 6;
  if (q.t === 'rect') return q.x < x + w + 2 && q.x + q.w > x - 2 && q.y < y + h + 2 && q.y + q.h > y - 2;
  const r = q.t === 'circle' ? q.r + 1 : 6; return q.x > x - r && q.x < x + w + r && q.y > y - r && q.y < y + h + r;
}
