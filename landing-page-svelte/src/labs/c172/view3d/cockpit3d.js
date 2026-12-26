// WebGL cockpit of the C172: loaded with a dynamic import() by Cockpit3d.svelte the first time it is opened. A pure view of
// the state: it draws, it never flies.
import {
  AlwaysStencilFunc, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, EqualStencilFunc, Fog, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points,
  ReplaceStencilOp, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, Texture, Vector2, Vector3, Vector4, WebGLRenderer,
} from 'three';
import { eyePose } from '../../ldg/lib/camera.js';
import { createQuality } from '../../ldg/lib/quality.js';
import { createCockpitView } from '../../shared/three/cockpit-view.js';
import { buildDeckC172, buildPropC172 } from '../../shared/three/deck-c172.js';
import { OUTLINE_172 } from '../../shared/three/c172.js';
import { createFeel } from '../../shared/flight/feel.js';
import { SUN } from '../../shared/three/outdoor.js';
import { buildShadow } from '../../shared/three/shadow.js';
import { buildWindsock } from '../../shared/three/windsock.js';
import { damp } from '../../shared/three/motion.js';
import { runwayLayout } from '../../shared/world/runway.js';
import { WINDSOCK } from '../../shared/world/windsock.js';
import { createDeckPose, deckPose, EYE, fovFor, LOOK_LIMITS, sampleOf, VIEWS } from '../lib/deck-pose.js';
import { GEAR_M, RPM } from '../lib/aircraft.js';
import { clamp } from '../lib/layout.js';
import { AIRPORT, asSeen } from '../lib/world.js';
import { CELLS, COMPASS_UNIT, paintFaces, PITCH_UNIT, UNIT } from './faces.js';

const THREE = {
  AlwaysStencilFunc, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, EqualStencilFunc, Fog, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points,
  ReplaceStencilOp, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, Texture, Vector2, Vector3, Vector4, WebGLRenderer,
};
const RAD = Math.PI / 180;
/** The world of the cockpit has no lamps: what is built for a lit scene is painted flat. */
class Flat extends MeshBasicMaterial { constructor(/** @type {any} */ { color, side = 0 }) { super({ color, side }); } }

/**
 * @param {HTMLCanvasElement} canvas @param {() => import('../lib/schema.js').C172State} getState
 * @param {{ debugFail?: boolean, small?: boolean }} [o] small: a phone, with lighter pictures
 */
export async function createCockpit3d(canvas, getState, { debugFail = false, small = false } = {}) {
  const pose = createDeckPose(), prop = buildPropC172(THREE);
  // The numbers of the dials use the page's font: it must be there before they are painted.
  await Promise.race([Promise.all(['400 24px B612', '700 24px B612'].map((f) => document.fonts.load(f))).catch(() => {}), new Promise((done) => setTimeout(done, 1500))]);
  const view = await createCockpitView(THREE, canvas, { runway: AIRPORT.view, layout: runwayLayout(AIRPORT.view), airport: AIRPORT.real, rich: true, debugFail, deck(sheet) {
    const paint = (/** @type {(g: CanvasRenderingContext2D, size: number) => void} */ draw, /** @type {number} */ size) => { const t = sheet(size, size); draw(t.g, size); return t.map; };
    const { group, setPose } = buildDeckC172(THREE, { faceTexture: paint(paintFaces, small ? 1024 : 2048), cells: CELLS, unit: UNIT, pitchUnit: PITCH_UNIT, compassUnit: COMPASS_UNIT, sun: SUN, textTexture: paint });
    return { group, update: () => setPose(pose) };
  } });
  prop.group.rotation.order = 'YXZ'; view.outdoor.add(prop.group);
  const shadow = buildShadow(THREE, OUTLINE_172, SUN, 1.4), feel = createFeel({ engine: 0.0007, runway: 0.003 }); view.outdoor.add(shadow.mesh);
  const field = new Group(), sock = buildWindsock({ ...THREE, CylinderGeometry, MeshStandardMaterial: Flat });
  sock.group.position.set(WINDSOCK.cross, 0, -WINDSOCK.along); field.rotation.y = -AIRPORT.view.hdg * RAD; field.add(sock.group); view.outdoor.add(field);

  // On a slow device the picture gets less sharp, in steps, while that makes it faster.
  const sharpness = createQuality(), size = { w: 0, h: 0 };
  const fit = () => view.resize(size.w, size.h, Math.min(devicePixelRatio || 1, small ? 1.5 : 2) * sharpness.scale);
  let airport = AIRPORT.id, raf = 0, last = 0, frames = 0, aspect = 1, id = /** @type {keyof typeof VIEWS} */ ('cabin');
  const sample = sampleOf(asSeen(getState())), eye = { pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0 }, drag = { yaw: 0, pitch: 0 }, now = { yaw: VIEWS.cabin.yaw, pitch: VIEWS.cabin.pitch, fov: VIEWS.cabin.fov };
  const turned = { yaw: 0, pitch: 0, fov: 0 }, calm = matchMedia('(prefers-reduced-motion: reduce)');
  function draw(dt) {
    if (airport !== AIRPORT.id) { airport = AIRPORT.id; view.outdoor.place(AIRPORT.view, runwayLayout(AIRPORT.view), AIRPORT.real); field.rotation.y = -AIRPORT.view.hdg * RAD; }
    const s = asSeen(getState()), v = VIEWS[id], k = calm.matches ? 1 : damp(dt, 0.12);
    now.yaw += (clamp(v.yaw + drag.yaw, LOOK_LIMITS.yaw[0], LOOK_LIMITS.yaw[1]) - now.yaw) * k;
    now.pitch += (clamp(v.pitch + drag.pitch, LOOK_LIMITS.pitch[0], LOOK_LIMITS.pitch[1]) - now.pitch) * k; now.fov += (v.fov - now.fov) * k;
    sampleOf(s, sample); deckPose(getState(), pose); // the dials take the frame of the simulation
    // The head moves with the aeroplane: engine, runway, load factor and the shaking before the stall.
    const going = !s.paused && !s.crashed, f = calm.matches ? feel.rest() : feel.update({ gs: s.gs, nz: s.g, onGround: s.onGround, power: s.rpm / RPM.max, buffet: s.stalled ? 1 : s.stallWarn ? 0.35 : 0, sink: s.touchdown?.vs }, going ? dt : 0);
    turned.yaw = now.yaw + f.yaw; turned.pitch = now.pitch + f.pitch; eyePose(sample, turned, {}, eye, EYE);
    const [x, y, h] = eye.pos;
    prop.group.position.set(x, h, -y); prop.group.rotation.set(sample.pitch * RAD, -sample.hdg * RAD, -sample.bank * RAD); prop.turn(s.rpm, going ? dt : 0); shadow.mesh.visible = s.level === undefined || Math.abs(s.level - s.agl) < 3; shadow.set(s.x, s.y, sample.h - GEAR_M, s.hdg, s.bank);
    sock.set(s.wind, AIRPORT.view.hdg);
    view.render(sample, { eye, fov: fovFor(aspect, now.fov), head: f.head });
    frames++;
  }
  const frame = (/** @type {number} */ t) => { raf = requestAnimationFrame(frame); const dt = last ? Math.min(0.1, (t - last) / 1000) : 0; if (last && !getState().paused && sharpness.update(t - last)) fit(); last = t; draw(dt); };

  return {
    start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } },
    stop() { cancelAnimationFrame(raf); raf = 0; },
    resize(/** @type {number} */ w, /** @type {number} */ h) { if (w < 1 || h < 1) return; aspect = w / h; size.w = w; size.h = h; fit(); if (!raf) draw(0); },
    /** Changes the view and looks straight ahead in it. @param {keyof typeof VIEWS} next */
    setView(next) { if (VIEWS[next]) { id = next; drag.yaw = drag.pitch = 0; } },
    /** Turns the head by a movement of the pointer, px. */
    look(/** @type {number} */ dx, /** @type {number} */ dy) {
      const v = VIEWS[id], k = fovFor(aspect, v.fov) / Math.max(1, canvas.clientHeight);
      drag.yaw = clamp(v.yaw + drag.yaw - dx * k, LOOK_LIMITS.yaw[0], LOOK_LIMITS.yaw[1]) - v.yaw; drag.pitch = clamp(v.pitch + drag.pitch + dy * k, LOOK_LIMITS.pitch[0], LOOK_LIMITS.pitch[1]) - v.pitch;
    },
    get frames() { return frames; },
    info: view.info,
    dispose() { cancelAnimationFrame(raf); raf = 0; view.dispose(); },
  };
}
