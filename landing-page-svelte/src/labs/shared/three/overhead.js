// An overhead panel for the 3D cockpit: two plates with their engraving as a picture, instanced levers, knobs,
// buttons and guards, and one sheet each for the lit lights and the gauges. Everything comes from the kit of the aircraft (shared/overhead/kit.js). Loaded the first time
// the view is opened. Takes THREE as a parameter (needs BufferAttribute, BufferGeometry, Color, DoubleSide,
// Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial).
import { isIn } from '../overhead/panel.js';
import { dialAngles, engraving, guardBox, isCage, isRound, lampShapes, paint, roundGauge } from '../overhead/engraving.js';
import { buildDeckShape, COL } from './deck-shape.js';
import { damp } from './motion.js';
import * as PART from './overhead-parts.js';

const DEG = Math.PI / 180, SHEET = 1024;
/** Lamp sheet: cells of a light, and the most px per mm. */
export const CELL = { w: 127, h: 48, cols: 8, k: 5.05 };
/** Px per mm of one lamp: the widest ones get a little less. @param {{ w: number }} l */
export const lampScale = (l) => Math.min(CELL.k, (CELL.w - 2) / (l.w + 0.6));
/** Corner of each lamp on its sheet, px. A tall one takes several cells of its column. @param {import('../overhead/panel.js').Lamp[]} LAMPS */
export function lampSheet(LAMPS) {
  const rows = (/** @type {{ w: number, h: number }} */ l) => Math.ceil(((l.h + 0.6) * lampScale(l) + 2) / CELL.h), taken = new Set(), at = /** @type {Record<string, { x: number, y: number }>} */ ({});
  for (const l of [...LAMPS].sort((a, b) => rows(b) - rows(a))) for (let c = 0; ; c++) {
    const cells = Array.from({ length: rows(l) }, (_, n) => c + n * CELL.cols); if (cells.some((q) => taken.has(q))) continue;
    for (const q of cells) taken.add(q); at[l.id] = { x: (c % CELL.cols) * CELL.w, y: Math.floor(c / CELL.cols) * CELL.h }; break;
  }
  return at;
}
const THROW = 24; // deg that a lever leans to each side
/** Heights above the plate, mm: later things cover earlier ones. */
const LIFT = { sharp: 0.25, gauge: 0.5, shadow: 0.55, lamp: 0.6, glow: 0.9, frame: 1.2 };
/** Seconds that each thing takes to cover two thirds of its way. A lever snaps; a guard falls slower; a lamp cools slower than it heats. */
const PACE = { lever: 0.035, knob: 0.06, dial: 0.04, button: 0.025, guard: 0.075, heat: 0.045, cool: 0.11 };
/** Px of the soft round spot of the shadows and the glow. */
const SPOT = 64;
/** THREE.AdditiveBlending: the views load only the parts of three that they use. */
const ADD = 2;
/** Glow of each colour, linear. */
const GLOW = { amber: [1, 0.42, 0.06], blue: [0.1, 0.42, 1], green: [0.1, 0.9, 0.35], white: [0.8, 0.85, 0.9], red: [1, 0.09, 0.05] };
/** Height of the face of a korry, mm: pushed in, out, and out when it pops. */
export const FACE = { in: 1.2, out: 3.6, popped: 9 };

/** Places for the gauges on their sheet: rows from the tallest to the shortest. Px per mm and the corner of each one. */
export function gaugeSheet(/** @type {import('../overhead/panel.js').Item[]} */ GAUGES) {
  for (let k = 7; ; k -= 0.25) {
    const at = /** @type {Record<string, { x: number, y: number }>} */ ({}); let x = 0, y = 0, row = 0;
    for (const g of [...GAUGES].sort((a, b) => b.h - a.h)) { const w = Math.ceil(g.w * k) + 4, h = Math.ceil(g.h * k) + 4; if (x + w > SHEET) { x = 0; y += row; row = 0; } at[g.id] = { x, y }; x += w; row = Math.max(row, h); }
    if (y + row <= SHEET) return { k, at };
  }
}
/** Lean of a lever, or turn of a knob, in deg, for a position; height of the face of a korry, mm. @param {import('../overhead/panel.js').Item} i @param {string|number} at */
export function angleOf(i, at) {
  const all = i.positions ?? [], n = all.indexOf(String(at));
  if (i.kind === 'rotary') return dialAngles(all.length)[n] ?? 0;
  if (i.kind === 'korry') return isIn(i, at) ? FACE.in : i.pops ? FACE.popped : FACE.out;
  if (i.kind === 'dial') return (Number(at) / Number(i.step)) * 15;
  return i.kind === 'toggle' ? (all.length === 2 ? (n ? THROW : -THROW) : (n - 1) * THROW) : 0;
}

/**
 * @param {any} THREE
 * @param {import('../overhead/kit.js').Kit} kit
 * @param {{ sheet: (w: number, h: number) => { g: CanvasRenderingContext2D, map: any }, small?: boolean }} o sheet: makes a canvas and its texture; small: half the pixels for the plates
 */
export function buildOverhead(THREE, kit, { sheet, small = false }) {
  const { CONTROLS, ITEMS, LAMPS, PLATES } = kit.P, GAUGES = kit.P.SCREENS, { FRAMES, point } = kit.V;
  const group = new THREE.Group(); group.name = `overhead${kit.id}`;
  const add = (/** @type {any} */ o, /** @type {string} */ name) => { o.name = name; o.frustumCulled = false; group.add(o); return o; };
  const geometry = (/** @type {number[]} */ pos, /** @type {Record<string, [number[], number]>} */ more = {}) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); for (const [k, [v, n]] of Object.entries(more)) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), n)); return g; };
  const quad = (/** @type {'fwd'|'aft'} */ plate, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ z) => { const c = [[x, y + h], [x + w, y + h], [x + w, y], [x, y]].map(([a, b]) => point(plate, a, b, z)); return [0, 1, 2, 0, 2, 3].flatMap((i) => c[i]); };
  /** Texture places of a rectangle of a canvas, in the order of `quad`. */
  const uv = (/** @type {number} */ u0, /** @type {number} */ v0, /** @type {number} */ u1, /** @type {number} */ v1) => { const c = [[u0, 1 - v1], [u1, 1 - v1], [u1, 1 - v0], [u0, 1 - v0]]; return [0, 1, 2, 0, 2, 3].flatMap((i) => c[i]); };

  // ---- What is behind: a dark tray, wider than the plates, that covers the lining of the ceiling ----
  const s = buildDeckShape(), tray = (/** @type {'fwd'|'aft'} */ p, /** @type {number} */ y0, /** @type {number} */ y1, /** @type {number} */ side) => { const W = PLATES[p].w, a = [[-side, y1], [W + side, y1], [W + side, y0], [-side, y0]]; s.face(a.map(([x, y]) => point(p, x, y, -6)), COL.trim, [0.7, 0.7, 0.55, 0.55]); };
  tray('aft', -160, PLATES.aft.h + 8, 16); tray('fwd', -8, PLATES.fwd.h + 10, 16);
  // A long aft plate goes past the lining of the ceiling: more of it, behind, so that the sky does not show around the plate.
  if (PLATES.aft.h > 400) { const W = PLATES.aft.w, y0 = -900, y1 = PLATES.aft.h + 8; s.face([[-1500, y1], [W + 1500, y1], [W + 1500, y0], [-1500, y0]].map(([x, y]) => point('aft', x, y, -9)), COL.wall, [0.6, 0.6, 0.45, 0.45]); }
  const rim = PLATES.fwd.h + 10; s.face([point('fwd', -16, rim, -6), point('fwd', PLATES.fwd.w + 16, rim, -6), point('fwd', PLATES.fwd.w + 16, rim, -60), point('fwd', -16, rim, -60)], COL.trim);
  const flatPaint = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  add(new THREE.Mesh(geometry(s.pos, { color: [s.col, 3] }), flatPaint), 'tray');

  // ---- Plates: one canvas for both ----
  const size = small ? 1024 : 2048, tall = PLATES.fwd.h + 6 + PLATES.aft.h, plates = sheet(size, size);
  const shapes = { fwd: engraving(kit.P, 'fwd'), aft: engraving(kit.P, 'aft') }, low = { fwd: 0, aft: PLATES.fwd.h + 6 }, big = Math.min(size / (tall + 6), (size - 2) / tall, (size - 2) / PLATES.fwd.w);
  for (const p of /** @type {const} */ (['fwd', 'aft'])) paint(plates.g, shapes[p], big, 0, -low[p]);
  plates.map.needsUpdate = true;
  { const pos = [], at = []; for (const p of /** @type {const} */ (['fwd', 'aft'])) { pos.push(...quad(p, 0, 0, PLATES[p].w, PLATES[p].h, 0)); at.push(...uv(0, (low[p] * big) / size, (PLATES[p].w * big) / size, ((low[p] + PLATES[p].h) * big) / size)); } add(new THREE.Mesh(geometry(pos, { uv: [at, 2] }), new THREE.MeshBasicMaterial({ map: plates.map })), 'plates'); }

  // ---- The part being looked at, painted again with the pixels of the screen once the picture is still ----
  const SHARP = small ? { w: 1024, h: 1024 } : { w: 2048, h: 1024 };
  let sharp = /** @type {{ g: CanvasRenderingContext2D, map: any, mesh: any }|null} */ (null);
  /** @param {{ plate: 'fwd'|'aft', x: number, y: number, w: number, h: number }|null} area mm, or null to hide it */
  function showSharp(area) {
    if (!area) { if (sharp) sharp.mesh.visible = false; sharpen(null); return; }
    if (!sharp) { const c = sheet(SHARP.w, SHARP.h), material = new THREE.MeshBasicMaterial({ map: c.map }); copyStencil(material); sharp = { ...c, mesh: add(new THREE.Mesh(geometry(new Array(18).fill(0), { uv: [new Array(12).fill(0), 2] }), material), 'sharp') }; }
    const { plate, x, y, w, h } = area, k = Math.min(SHARP.w / w, SHARP.h / h, 12);
    sharp.g.clearRect(0, 0, SHARP.w, SHARP.h);
    paint(sharp.g, shapes[plate].filter((q) => near(q, x, y, w, h)), k, x, y); sharp.map.needsUpdate = true;
    const a = sharp.mesh.geometry.attributes; a.position.array.set(quad(plate, x, y, w, h, LIFT.sharp)); a.uv.array.set(uv(0, 0, (w * k) / SHARP.w, (h * k) / SHARP.h)); a.position.needsUpdate = a.uv.needsUpdate = true;
    sharp.mesh.visible = true; sharpen(area, k);
  }
  /** Px per mm of the painted plates. */ const density = big;
  // Materials made after the view has marked the cockpit need the same mark.
  const copyStencil = (/** @type {any} */ m) => { const from = flatPaint; for (const k of ['stencilWrite', 'stencilFunc', 'stencilRef', 'stencilZPass']) m[k] = from[k]; };

  // ---- Lit lights: their own sheet; the ones that are off are part of the plate ----
  const lamps = sheet(SHEET, SHEET), lampAt = /** @type {Record<string, number>} */ ({}), lampPos = [], lampUv = [], cells = lampSheet(LAMPS);
  LAMPS.forEach((l, i) => {
    lampAt[l.id] = i; const { x: cx, y: cy } = cells[l.id], w = l.w + 0.6, h = l.h + 0.6, k = lampScale(l);
    lamps.g.save(); lamps.g.translate(cx + 1, cy + 1); paint(lamps.g, lampShapes(l, true, w / 2, h / 2), k); lamps.g.restore();
    lampPos.push(...quad(l.plate, l.x - w / 2, l.y - h / 2, w, h, LIFT.lamp)); lampUv.push(...uv((cx + 1) / SHEET, (cy + 1) / SHEET, (cx + 1 + w * k) / SHEET, (cy + 1 + h * k) / SHEET));
  });
  const soft = sheet(SPOT, SPOT), r = SPOT / 2, fall = soft.g.createRadialGradient(r, r, 0, r, r, r - 1);
  for (const [at, a] of [[0, 1], [0.35, 0.72], [0.65, 0.24], [0.85, 0.05], [1, 0]]) fall.addColorStop(at, `rgba(255,255,255,${a})`);
  soft.g.fillStyle = fall; soft.g.fillRect(0, 0, SPOT, SPOT); soft.map.needsUpdate = true;
  lamps.map.needsUpdate = true;
  const spotUv = uv(0, 0, 1, 1);
  // The fourth number of the colour is how much it covers what is under it: that is how a lamp fades.
  const lampMesh = add(new THREE.Mesh(geometry(lampPos, { uv: [lampUv, 2], color: [new Array(LAMPS.length * 24).fill(0), 4] }), new THREE.MeshBasicMaterial({ map: lamps.map, vertexColors: true, transparent: true, depthWrite: false })), 'lamps');
  const glowMesh = add(new THREE.Mesh(geometry(LAMPS.flatMap((l) => quad(l.plate, l.x - l.w / 2 - 9, l.y - l.h / 2 - 8, l.w + 18, l.h + 16, LIFT.glow)), { uv: [LAMPS.flatMap(() => spotUv), 2], color: [new Array(LAMPS.length * 24).fill(0), 4] }), new THREE.MeshBasicMaterial({ map: soft.map, vertexColors: true, transparent: true, depthWrite: false, blending: ADD })), 'glow');
  for (const m of [lampMesh, glowMesh]) m.geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(LAMPS.length * 6), 1));

  // ---- Gauges ----
  const { k: kg, at: gaugeAt } = gaugeSheet(GAUGES), faces = sheet(SHEET, SHEET), painted = /** @type {Record<string, string>} */ ({});
  { const pos = [], at = []; for (const g of GAUGES) { const c = gaugeAt[g.id]; pos.push(...quad(g.plate, g.x - g.w / 2, g.y - g.h / 2, g.w, g.h, LIFT.gauge)); at.push(...uv((c.x + 1) / SHEET, (c.y + 1) / SHEET, (c.x + 1 + g.w * kg) / SHEET, (c.y + 1 + g.h * kg) / SHEET)); } add(new THREE.Mesh(geometry(pos, { uv: [at, 2] }), new THREE.MeshBasicMaterial({ map: faces.map, alphaTest: 0.5 })), 'gauges'); }

  // ---- Moving parts, in millimetres: x right, y towards the back of the aircraft, z out of the plate ----
  const M = new THREE.Matrix4(), T = new THREE.Matrix4(), R = new THREE.Matrix4();
  const base = Object.fromEntries(/** @type {const} */ (['fwd', 'aft']).map((p) => { const f = FRAMES[p], e = 0.001; return [p, new THREE.Matrix4().set(e, 0, 0, f.at[0], 0, f.up[1] * e, f.n[1] * e, f.at[1], 0, f.up[2] * e, f.n[2] * e, f.at[2], 0, 0, 0, 1)]; }));
  const place = (/** @type {import('../overhead/panel.js').Item} */ i, dy = 0, z = 0) => M.copy(base[i.plate]).multiply(T.makeTranslation(i.x, -(i.y + dy), z));
  // The light comes from the upper left of the picture, as the shadows say. It is worked out where the part is now, so it slides over it as it moves.
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true });
  lit.onBeforeCompile = (/** @type {any} */ shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      vec3 q = normal;
      #ifdef USE_INSTANCING
        q = mat3(instanceMatrix) * q;
      #endif
      q = normalize(q);
      float day = max(dot(q, vec3(-0.40, 0.06, 0.914)), 0.0), shine = pow(max(dot(q, vec3(-0.21, -0.36, 0.909)), 0.0), 22.0);
      vColor.rgb = vColor.rgb * (0.3 + 0.78 * day) + vec3(0.16, 0.165, 0.17) * shine * (0.25 + vColor.rgb);`);
  };
  const solid = (/** @type {PART.Shape} */ q) => geometry(q.pos, { color: [q.col, 3], normal: [q.nor, 3] });
  const many = (/** @type {any} */ geo, /** @type {number} */ n, /** @type {string} */ name, material = lit) => add(new THREE.InstancedMesh(geo, material, Math.max(1, n)), name);
  const of = (/** @type {string} */ kind) => CONTROLS.filter((c) => c.kind === kind), toggles = of('toggle'), knobs = of('rotary'), dials = of('dial'), buttons = of('button'), guards = CONTROLS.filter((c) => c.guard), lids = guards.filter((c) => !isCage(c)), cages = guards.filter(isCage), korrys = of('korry');
  const levers = many(solid(PART.lever()), toggles.length, 'levers'), knob = many(solid(PART.selector()), knobs.length, 'knobs'), dial = many(solid(PART.dial()), dials.length, 'dials'), button = many(solid(PART.button()), buttons.length, 'buttons'), cover = many(solid(PART.guard()), lids.length, 'guards'), cage = cages.length ? many(solid(PART.cage()), cages.length, 'cages') : null;
  for (const [list, mesh] of /** @type {[any[], any][]} */ ([[lids, cover], [cages, cage]])) list.forEach((c, i) => mesh.setColorAt(i, new THREE.Color(...(c.guardColor === 'red' ? [0.72, 0.045, 0.03] : [0.06, 0.066, 0.072]))));
  // What stays still: nuts, collars, hinges and the frames of the gauges.
  const still = (/** @type {PART.Shape} */ q, /** @type {any[]} */ list, /** @type {string} */ name, dy = 0) => { const m = many(solid(q), list.length, name); list.forEach((c, n) => m.setMatrixAt(n, place(c, dy))); };
  /** The guards are drawn for a switch; the ones of the korrys are stretched. */
  const lid = (/** @type {any} */ c) => { const [w, h] = guardBox(c); return { x: w / 10.8, y: h / 18.8, z: c.kind === 'korry' ? 0.62 : 1, at: 0.8 - h / 2 }; };
  still(PART.nut(), toggles, 'nuts'); still(PART.collar(), buttons, 'collars');
  { const m = many(solid(PART.hinge()), guards.length, 'hinges'); guards.forEach((c, n) => { const k = lid(c), at = place(c, k.at); m.setMatrixAt(n, k.x === 1 ? at : at.multiply(T.makeScale(k.x, 1, k.z))); }); }
  for (const p of /** @type {const} */ (['fwd', 'aft'])) {
    const c = PART.collector(); for (const g of GAUGES) if (g.plate === p) { if (roundGauge(g)) c.round([[g.w / 2 + 1.8, 0], [g.w / 2 + 1.6, 2.4], [g.w / 2 + 0.9, 3], [g.w / 2 + 0.2, 3], [g.w / 2 - 0.6, 0.8, PART.INK.dark]], 48, PART.INK.grey, { x: g.x, y: -g.y, open: true }); else c.frame(g.x, -g.y, g.w, g.h, 1.6, 2.2, PART.INK.grey); }
    for (const q of korrys) if (q.plate === p) c.frame(q.x, -q.y, q.w + 0.6, q.h + 0.6, 1.1, 1.7, PART.INK.grey);
    const m = many(solid(c.out), 1, `bezels-${p}`); m.setMatrixAt(0, base[p]);
  }

  // ---- Korrys: a cap for each, and its face, which is a piece of the picture of the plate ----
  const caps = korrys.length ? many(solid(PART.cap()), korrys.length, 'caps') : null, legendsOf = korrys.map((k) => LAMPS.flatMap((l, n) => (l.of === k.id ? [{ l, n }] : [])));
  const faceMesh = korrys.length ? add(new THREE.Mesh(geometry(new Array(korrys.length * 18).fill(0), { uv: [korrys.flatMap((k) => uv(((k.x - k.w / 2 + 0.5) * big) / size, ((low[k.plate] + k.y - k.h / 2 + 0.5) * big) / size, ((k.x + k.w / 2 - 0.5) * big) / size, ((low[k.plate] + k.y + k.h / 2 - 0.5) * big) / size)), 2] }), new THREE.MeshBasicMaterial({ map: plates.map })), 'faces') : null;
  /** Faces painted again with the sharp picture: which ones are in it. */
  let sharpFaces = /** @type {any} */ (null), sharpOn = korrys.map(() => false);
  const face = (/** @type {any} */ i, /** @type {number} */ z) => quad(i.plate, i.x - i.w / 2 + 0.5, i.y - i.h / 2 + 0.5, i.w - 1, i.h - 1, z);
  /** Puts the face of a korry and its legends at a height. @param {number} n @param {number} z */
  function lift(n, z) {
    const i = korrys[n], put = (/** @type {any} */ mesh, /** @type {number} */ at, /** @type {number[]} */ v) => { const a = mesh.geometry.attributes.position; a.array.set(v, at * 18); a.needsUpdate = true; };
    put(faceMesh, n, face(i, z + 0.05)); if (sharpOn[n]) put(sharpFaces, n, face(i, z + 0.1));
    for (const { l, n: q } of legendsOf[n]) { const w = l.w + 0.6, h = l.h + 0.6; put(lampMesh, q, quad(l.plate, l.x - w / 2, l.y - h / 2, w, h, z + 0.2)); put(glowMesh, q, quad(l.plate, l.x - l.w / 2 - 6, l.y - l.h / 2 - 6, l.w + 12, l.h + 12, z + 0.4)); }
  }
  /** @param {{ plate: 'fwd'|'aft', x: number, y: number, w: number, h: number }|null} area @param {number} [k] px per mm */
  function sharpen(area, k = 1) {
    if (!korrys.length || (!area && !sharpFaces)) return;
    if (!sharpFaces) { const m = new THREE.MeshBasicMaterial({ map: sharp?.map }); copyStencil(m); sharpFaces = add(new THREE.Mesh(geometry(new Array(korrys.length * 18).fill(0), { uv: [new Array(korrys.length * 12).fill(0), 2] }), m), 'sharpFaces'); }
    sharpFaces.visible = !!area; if (!area) { sharpOn = sharpOn.map(() => false); return; }
    const { position, uv: at } = sharpFaces.geometry.attributes; position.array.fill(0);
    korrys.forEach((i, n) => {
      const x = i.x - i.w / 2 + 0.5 - area.x, y = i.y - i.h / 2 + 0.5 - area.y, w = i.w - 1, h = i.h - 1; sharpOn[n] = i.plate === area.plate && x >= 0 && y >= 0 && x + w <= area.w && y + h <= area.h; if (!sharpOn[n]) return;
      at.array.set(uv((x * k) / SHARP.w, (y * k) / SHARP.h, ((x + w) * k) / SHARP.w, ((y + h) * k) / SHARP.h), n * 12); position.array.set(face(i, byKey[`s${i.id}`].at + 0.1), n * 18);
    });
    position.needsUpdate = at.needsUpdate = true;
  }

  // ---- Shadows on the plate: a soft spot under each control, that follows it ----
  const spot = geometry([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].flatMap(([x, y]) => [x, y, 0]), { uv: [spotUv, 2] });
  const shade = many(spot, CONTROLS.length, 'shadows', new THREE.MeshBasicMaterial({ map: soft.map, color: 0x000000, transparent: true, opacity: 0.7, depthWrite: false })), slot = Object.fromEntries(CONTROLS.map((c, n) => [c.id, n]));
  /** From (x0, y0) to (x1, y1), mm from the middle of the item, y towards the back. */
  const shadow = (/** @type {any} */ i, /** @type {number} */ x0, /** @type {number} */ y0, /** @type {number} */ x1, /** @type {number} */ y1, /** @type {number} */ wide, more = 0) => { const l = Math.hypot(x1 - x0, y1 - y0); shade.setMatrixAt(slot[i.id], place(i, 0, LIFT.shadow).multiply(T.makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, 0)).multiply(R.makeRotationZ(Math.atan2(y1 - y0, x1 - x0))).multiply(T.makeScale(l + wide + more, wide, 1))); shade.instanceMatrix.needsUpdate = true; };

  // ---- Frame around the chosen item ----
  const TURN = 40, ring = add(new THREE.Mesh(geometry(new Array(TURN * 18).fill(0)), new THREE.MeshBasicMaterial({ color: 0x4fd8ff, side: THREE.DoubleSide })), 'frame'); ring.visible = false;
  /** @param {string|null} id */
  function choose(id) {
    const i = ITEMS.find((q) => q.id === id); ring.visible = !!i; if (!i) return;
    const e = i.kind === 'toggle' ? -0.4 : i.kind === 'light' ? 1 : i.kind === 'korry' ? (i.guard ? 1.7 : 0.4) : i.kind === 'button' ? 0.4 : 1.8, t = 0.9, w = i.w + 2 * e, h = i.h + 2 * e, x = i.x - w / 2, y = i.y - h / 2, a = ring.geometry.attributes.position;
    a.array.fill(0); a.needsUpdate = true;
    if (isRound(i)) { const r = i.w / 2, at = (/** @type {number} */ k, /** @type {number} */ q) => { const s = (k / TURN) * 2 * Math.PI; return point(i.plate, i.x + Math.sin(s) * q, i.y - Math.cos(s) * q, LIFT.frame); }; a.array.set(Array.from({ length: TURN }, (_, k) => [at(k, r), at(k + 1, r), at(k + 1, r + t), at(k, r), at(k + 1, r + t), at(k, r + t)]).flat(2)); return; }
    a.array.set([[x - t, y - t, w + 2 * t, t], [x - t, y + h, w + 2 * t, t], [x - t, y, t, h], [x + w, y, t, h]].flatMap(([p, q, r, u]) => quad(i.plate, p, q, r, u, LIFT.frame))); a.needsUpdate = true;
  }

  // ---- Movement: every part goes from where it is to where the state wants it ----
  /** @typedef {{ i: any, n: number, mesh: any, at: number, to: number, speed: number, pace: number, put: (p: Mover) => void }} Mover */
  const movers = /** @type {Mover[]} */ ([]), byKey = /** @type {Record<string, Mover>} */ ({});
  const moves = (/** @type {any[]} */ list, /** @type {any} */ mesh, /** @type {string} */ key, /** @type {number} */ pace, /** @type {(i: any, at: number) => any} */ matrix, /** @type {(i: any, at: number) => void} */ cast) => list.forEach((i, n) => { const p = { i, n, mesh, at: NaN, to: 0, speed: 0, pace, put: (/** @type {Mover} */ q) => { mesh.setMatrixAt(n, matrix(i, q.at)); mesh.instanceMatrix.needsUpdate = true; cast(i, q.at); } }; movers.push(p); byKey[key + i.id] = p; });
  const guarded = (/** @type {any} */ i) => i.guard && !(byKey[`g${i.id}`]?.at > 0.3);
  // A lever that leans "down" on paper leans towards the windscreen. Its shadow falls to the lower right.
  moves(toggles, levers, 's', PACE.lever, (i, a) => place(i).multiply(i.across ? R.makeRotationY(a * DEG) : R.makeRotationX(a * DEG)), (i, a) => { if (guarded(i)) return; const l = Math.sin(a * DEG) * 11; shadow(i, 0.6, -0.8, (i.across ? l : 0) + 2.6, (i.across ? 0 : -l) - 3.6, 10); });
  moves(knobs, knob, 's', PACE.knob, (i, a) => { const k = i.w / 19; return place(i).multiply(R.makeRotationZ(-a * DEG)).multiply(T.makeScale(k, k, 1)); }, (i) => { const k = i.w / 19; shadow(i, 0.8 * k, -1 * k, 2 * k, -3 * k, 25 * k); });
  moves(dials, dial, 's', PACE.dial, (i, a) => place(i).multiply(R.makeRotationZ(-a * DEG)), (i) => shadow(i, 0.8, -1, 1.8, -2.6, 20));
  moves(buttons, button, 's', PACE.button, (i, a) => place(i, 0, a), (i) => shadow(i, 0.4, -0.5, 0.9, -1.4, 16));
  moves(korrys, caps, 's', PACE.button, (i, a) => { lift(korrys.indexOf(i), a); return place(i, 0, a).multiply(T.makeScale(i.w - 1, i.h - 1, 1)); }, (i, a) => { if (!guarded(i)) shadow(i, 0.3 * a, -0.4 * a, 0.35 * a, -0.5 * a, i.w + 3 + a); });
  for (const [list, mesh] of /** @type {[any[], any][]} */ ([[lids, cover], [cages, cage]])) moves(list, mesh, 'g', PACE.guard, (i, a) => { const k = lid(i), m = place(i, k.at).multiply(T.makeTranslation(0, 0, 3.4 * k.z)).multiply(R.makeRotationX(a * -112 * DEG)); return k.x === 1 ? m.multiply(T.makeTranslation(0, 0, -3.4)) : m.multiply(T.makeScale(k.x, k.y, k.z)).multiply(T.makeTranslation(0, 0, -3.4)); }, (i, a) => { if (a <= 0.3) { const y = 9 - 18 * (1 - a), k = lid(i); shadow(i, 1.6, 8 * k.y, 2, (y - 3) * k.y, 17 * k.x); } else byKey[`s${i.id}`].put(byKey[`s${i.id}`]); });
  /** Lights: how bright each one is, and what it goes to. */
  const lampNow = LAMPS.map(() => 0), lampTo = LAMPS.map(() => 0); let busy = true;

  function paintLamps() {
    const a = lampMesh.geometry, b = glowMesh.geometry, ca = a.attributes.color.array, cb = b.attributes.color.array; let n = 0;
    LAMPS.forEach((l, i) => {
      const v = lampNow[i]; if (v < 0.01) return;
      for (let j = 0; j < 6; j++) { a.index.array[n] = b.index.array[n] = i * 6 + j; n++; }
      // Dim is not a weaker lamp behind the glass but the same one with less light: it covers the plate as much.
      const cover = Math.min(1, v / 0.3), k = Math.max(0.3, v), g = GLOW[l.color ?? 'amber'];
      for (let j = 0; j < 6; j++) { const q = (i * 6 + j) * 4; ca[q] = ca[q + 1] = ca[q + 2] = k; ca[q + 3] = cover; cb[q] = g[0]; cb[q + 1] = g[1]; cb[q + 2] = g[2]; cb[q + 3] = 0.34 * v * v; }
    });
    for (const g of [a, b]) { g.index.needsUpdate = g.attributes.color.needsUpdate = true; g.setDrawRange(0, n); } lampMesh.visible = glowMesh.visible = n > 0;
  }
  /** Lets the parts and the lights move. Once per frame while the panel is in sight. @param {number} dt s @param {boolean} [calm] straight to the end, for those who ask for less movement @returns {boolean} whether something moved */
  function tick(dt, calm = false) {
    if (!busy) return false; busy = false;
    for (const p of movers) {
      if (p.at === p.to) continue;
      const far = p.to - p.at, end = Math.abs(far) < (p.mesh === cover || p.mesh === cage ? 0.004 : 0.15);
      if (calm || end || Number.isNaN(p.at)) p.at = p.to; else { p.at += far * damp(dt, p.pace); busy = true; }
      p.put(p);
    }
    let lamps = false;
    lampNow.forEach((v, i) => { const to = lampTo[i]; if (v === to) return; lamps = true; const next = v + (to - v) * damp(dt, to > v ? PACE.heat : PACE.cool); lampNow[i] = calm || Math.abs(to - next) < 0.02 ? to : next; if (lampNow[i] !== to) busy = true; });
    if (lamps) paintLamps();
    return true;
  }

  let first = true;
  /**
   * Takes a state: the parts go to it in `tick`; only the gauges change at once. @param {{ sw: Record<string, string|number>, guards: Record<string, boolean> }} state
   * @param {Record<string, 'off'|'dim'|'bright'>} lights @param {any} gauges
   */
  function setState(state, lights, gauges) {
    const aim = (/** @type {string} */ key, /** @type {number} */ to) => { const p = byKey[key]; if (p.to !== to || Number.isNaN(p.at)) { p.to = to; busy = true; } };
    for (const c of CONTROLS) { const v = state.sw[c.id]; aim(`s${c.id}`, c.kind === 'button' ? (v === 'out' || v === c.positions?.[0] ? 0 : -2.6) : angleOf(c, v)); if (c.guard) aim(`g${c.id}`, state.guards[c.id] ? 1 : 0); }
    LAMPS.forEach((l, i) => { const v = lights[l.id], to = v === 'off' ? 0 : v === 'dim' ? 0.3 : 1; if (lampTo[i] !== to) { lampTo[i] = to; busy = true; } });
    if (first) { first = false; tick(0, true); paintLamps(); }
    let drawn = false;
    for (const g of GAUGES) { const list = kit.face(g, gauges), id = JSON.stringify(list); if (painted[g.id] === id) continue; painted[g.id] = id; drawn = true; const c = gaugeAt[g.id]; paint(faces.g, list, kg, -g.w / 2 - (c.x + 1) / kg, -g.h / 2 - (c.y + 1) / kg); }
    if (drawn) faces.map.needsUpdate = true;
  }
  return { group, setState, tick, choose, showSharp, density };
}
/** Whether a shape may touch a rectangle. @param {import('../overhead/engraving.js').Shape} q */
function near(q, x, y, w, h) {
  if (q.t === 'text') return q.x > x - 60 && q.x < x + w + 60 && q.y > y - 6 && q.y < y + h + 6;
  if (q.t === 'rect') return q.x < x + w + 2 && q.x + q.w > x - 2 && q.y < y + h + 2 && q.y + q.h > y - 2;
  const r = q.t === 'circle' ? q.r + 1 : 6; return q.x > x - r && q.x < x + w + r && q.y > y - r && q.y < y + h + r;
}
