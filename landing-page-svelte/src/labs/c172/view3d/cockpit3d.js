// WebGL cockpit of the C172: loaded with a dynamic import() by Cockpit3d.svelte the first time it is opened. A pure view of
// the state: it draws, it never flies.
import {
  AlwaysStencilFunc, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DoubleSide, EqualStencilFunc, Fog, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points,
  ReplaceStencilOp, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector2, Vector3, Vector4, WebGLRenderer,
} from 'three';
import { eyePose } from '../../ldg/lib/camera.js';
import { createCockpitView } from '../../shared/three/cockpit-view.js';
import { buildDeckC172, buildPropC172 } from '../../shared/three/deck-c172.js';
import { buildWindsock } from '../../shared/three/windsock.js';
import { damp } from '../../shared/three/motion.js';
import { runwayLayout } from '../../shared/world/runway.js';
import { WINDSOCK } from '../../shared/world/windsock.js';
import { createDeckPose, deckPose, EYE, fovFor, LOOK_LIMITS, sampleOf, VIEWS } from '../lib/deck-pose.js';
import { clamp } from '../lib/layout.js';
import { RUNWAY } from '../lib/world.js';
import { CELLS, paintFaces, PITCH_UNIT, UNIT } from './faces.js';

const THREE = {
  AlwaysStencilFunc, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DoubleSide, EqualStencilFunc, Fog, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Points,
  ReplaceStencilOp, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector2, Vector3, Vector4, WebGLRenderer,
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
  const view = await createCockpitView(THREE, canvas, { runway: RUNWAY, layout: runwayLayout(RUNWAY), debugFail, deck(sheet) {
    const paint = (/** @type {(g: CanvasRenderingContext2D, size: number) => void} */ draw, /** @type {number} */ size) => { const t = sheet(size, size); draw(t.g, size); return t.map; };
    const { group, setPose } = buildDeckC172(THREE, { faceTexture: paint(paintFaces, small ? 1024 : 2048), cells: CELLS, unit: UNIT, pitchUnit: PITCH_UNIT, textTexture: paint });
    return { group, update: () => setPose(pose) };
  } });
  prop.group.rotation.order = 'YXZ'; view.outdoor.add(prop.group);
  const field = new Group(), sock = buildWindsock({ ...THREE, CylinderGeometry, MeshStandardMaterial: Flat });
  sock.group.position.set(WINDSOCK.cross, 0, -WINDSOCK.along); field.rotation.y = -RUNWAY.hdg * RAD; field.add(sock.group); view.outdoor.add(field);

  let raf = 0, last = 0, frames = 0, aspect = 1, id = /** @type {keyof typeof VIEWS} */ ('cabin');
  const sample = sampleOf(getState()), eye = { pos: [0, 0, 0], yaw: 0, pitch: 0, roll: 0 }, drag = { yaw: 0, pitch: 0 }, now = { yaw: VIEWS.cabin.yaw, pitch: VIEWS.cabin.pitch, fov: VIEWS.cabin.fov };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function draw(dt) {
    const s = getState(), v = VIEWS[id], k = calm.matches ? 1 : damp(dt, 0.12);
    now.yaw += (clamp(v.yaw + drag.yaw, LOOK_LIMITS.yaw[0], LOOK_LIMITS.yaw[1]) - now.yaw) * k;
    now.pitch += (clamp(v.pitch + drag.pitch, LOOK_LIMITS.pitch[0], LOOK_LIMITS.pitch[1]) - now.pitch) * k; now.fov += (v.fov - now.fov) * k;
    sampleOf(s, sample); deckPose(s, pose); eyePose(sample, now, {}, eye, EYE);
    const [x, y, h] = eye.pos;
    prop.group.position.set(x, h, -y); prop.group.rotation.set(sample.pitch * RAD, -sample.hdg * RAD, -sample.bank * RAD); prop.turn(s.rpm, s.paused || s.crashed ? 0 : dt);
    sock.set(s.wind, RUNWAY.hdg);
    view.render(sample, { eye, fov: fovFor(aspect, now.fov) });
    frames++;
  }
  const frame = (/** @type {number} */ t) => { raf = requestAnimationFrame(frame); const dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t; draw(dt); };

  return {
    start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } },
    stop() { cancelAnimationFrame(raf); raf = 0; },
    resize(/** @type {number} */ w, /** @type {number} */ h) { if (w < 1 || h < 1) return; aspect = w / h; view.resize(w, h, Math.min(devicePixelRatio || 1, small ? 1.5 : 2)); if (!raf) draw(0); },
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
