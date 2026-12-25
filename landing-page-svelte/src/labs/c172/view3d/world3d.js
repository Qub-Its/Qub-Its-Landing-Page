// WebGL scene of the 3D outside view: with cockpit3d.js, the only modules of this lab that import three.js, loaded with a
// dynamic import() by World3d.svelte. A pure view of the state. The world is the one of the cockpits (shared/three/outdoor.js);
// the camera stays at the origin and everything moves around it, so nothing jitters.
import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, EqualStencilFunc, Fog, Group, HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points, Quaternion, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, Vector2, Vector3, Vector4, WebGLRenderer,
} from 'three';
import { buildC172, OUTLINE_172, setC172Controls } from '../../shared/three/c172.js';
import { buildSmoke } from '../../shared/three/fx.js';
import { angleDelta, damp } from '../../shared/three/motion.js';
import { buildOutdoor, SUN } from '../../shared/three/outdoor.js';
import { buildShadow } from '../../shared/three/shadow.js';
import { buildWindsock } from '../../shared/three/windsock.js';
import { runwayLayout } from '../../shared/world/runway.js';
import { WINDSOCK } from '../../shared/world/windsock.js';
import { GEAR_M, KT } from '../lib/aircraft.js';
import { RUNWAY } from '../lib/world.js';
import { cameraOffset, CAMERAS, groundDrop, poseFrom, swing, towerFov, towerPosition } from './pose.js';

const THREE = { BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, EqualStencilFunc, Fog, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points, Quaternion, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, Vector2, Vector3, Vector4 };
const FOV = 40, RAD = Math.PI / 180;

/**
 * @param {HTMLCanvasElement} canvas @param {() => import('../lib/schema.js').C172State} getState
 * @param {{ camera?: string, debugFail?: boolean }} [o]
 */
export async function createWorldView(canvas, getState, { camera = 'chase', debugFail = false } = {}) {
  let renderer;
  try {
    if (debugFail) throw new Error('forced');
    renderer = new WebGLRenderer({ canvas, antialias: true });
  } catch { throw new Error('webgl-unavailable'); }
  const ratio = Math.min(window.devicePixelRatio || 1, 2); renderer.setPixelRatio(ratio);

  const outdoor = buildOutdoor(THREE, { runway: RUNWAY, layout: runwayLayout(RUNWAY), rich: true }), { scene } = outdoor;
  scene.add(new HemisphereLight(0xe6f1ff, 0x75805a, 1.75));
  const sun = new DirectionalLight(0xfff3dd, 2.6); sun.position.set(SUN[0], SUN[1], SUN[2]); scene.add(sun);
  const field = new Group(), sock = buildWindsock(THREE); field.rotation.y = -RUNWAY.hdg * RAD; sock.group.position.set(WINDSOCK.cross, 0, -WINDSOCK.along); field.add(sock.group); outdoor.add(field);
  const shadow = buildShadow(THREE, OUTLINE_172, SUN), smoke = buildSmoke(THREE, 32); outdoor.add(shadow.mesh); outdoor.add(smoke);
  const body = new Group(), model = buildC172(THREE, SUN); body.rotation.order = 'YXZ'; body.add(model); scene.add(body);

  const cam = new PerspectiveCamera(FOV, 1, 0.5, 60000), reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, last = 0, frames = 0, clock = 0, height = 1, trail = /** @type {number|null} */ (null), at = CAMERAS.chase.slice(), tower = false;
  const drag = { yaw: 0, pitch: 0 }, turned = { yaw: 0, pitch: 0 }, target = new Vector3(), off = [0, 0, 0];
  let landed = /** @type {any} */ (null), contacts = /** @type {any[]} */ ([]);

  /** Where the camera stands from the aeroplane, m: x east, y up, −z north. */
  function place(s, dt) {
    const drop = groundDrop(s);
    if (camera === 'tower') {
      const t = towerPosition(); off[0] = t.x - s.x; off[1] = t.z - drop; off[2] = -(t.y - s.y); tower = true;
      cam.fov = towerFov(Math.hypot(off[0], off[1], off[2]));
    } else {
      const to = CAMERAS[camera];
      if (tower) { at = to.slice(); trail = null; tower = false; }
      const k = reduced ? 1 : damp(dt, 0.25), h = reduced ? 1 : damp(dt, 0.08); at = at.map((v, i) => v + (to[i] - v) * k);
      turned.yaw += (drag.yaw - turned.yaw) * h; turned.pitch += (drag.pitch - turned.pitch) * h;
      // The heading of the camera follows late, so a turn is seen before the picture comes round.
      trail = trail === null || reduced ? s.hdg : trail + angleDelta(trail, s.hdg) * damp(dt, 0.7);
      const p = cameraOffset(/** @type {any} */ (swing(at, turned.yaw, turned.pitch)), trail); off[0] = p[0]; off[1] = Math.max(p[1], 0.6 - drop); off[2] = p[2]; cam.fov = FOV; // never under the ground
    }
    cam.updateProjectionMatrix(); body.position.set(-off[0], -off[1], -off[2]); cam.lookAt(target.set(-off[0], 0.3 - off[1], -off[2]));
    outdoor.setEye(s.x + off[0], s.y - off[2], drop + off[1], cam.fov, height);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0; last = now;
    const s = getState(), p = poseFrom(s), going = !s.paused && !s.crashed, run = going ? dt : 0; clock += run;
    body.rotation.set(p.pitch, p.yaw, p.roll);
    // Both main wheels smoke where they touch.
    if (s.touchdown !== landed) {
      landed = s.touchdown; const h = s.hdg * RAD, v = s.gs * KT;
      contacts = landed ? [-1.27, 1.27].map((r) => ({ t: s.t, x: s.x + r * Math.cos(h), y: s.y - r * Math.sin(h), vx: v * Math.sin(h), vy: v * Math.cos(h), strength: Math.min(0.6, landed.vs / 500) })) : [];
    }
    place(s, dt);
    setC172Controls(model, { aileron: s.yoke.roll, elevator: s.yoke.pitch, rudder: s.rudder, flaps: s.flaps, rpm: s.crashed ? 0 : s.rpm, dt: run, roll: s.onGround ? s.gs * KT * run : 0, t: clock, landing: s.agl < 1000, pxPerRad: height / (2 * Math.tan((cam.fov * RAD) / 2)) });
    shadow.set(s.x, s.y, groundDrop(s) - GEAR_M, s.hdg, s.bank);
    smoke.userData.update(contacts, s.t, { x: -Math.sin(s.wind.dir * RAD) * s.wind.kt * KT, y: -Math.cos(s.wind.dir * RAD) * s.wind.kt * KT });
    sock.set(s.wind, RUNWAY.hdg);
    renderer.render(scene, cam);
    frames++;
  }

  return {
    setCamera(/** @type {string} */ id) { if (id in CAMERAS) { camera = id; drag.yaw = drag.pitch = 0; } },
    /** Carries the camera around the aeroplane by a movement of the pointer, px. The tower stays where it is. */
    look(/** @type {number} */ dx, /** @type {number} */ dy) { if (camera === 'tower') return; drag.yaw += dx * 0.4; drag.pitch = Math.min(70, Math.max(-20, drag.pitch + dy * 0.3)); },
    resize(/** @type {number} */ w, /** @type {number} */ h) { if (w < 1 || h < 1) return; renderer.setSize(w, h, false); height = h * ratio; outdoor.setLightSize(4 * Math.max(1, ratio)); cam.aspect = w / h; cam.updateProjectionMatrix(); },
    start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } },
    stop() { cancelAnimationFrame(raf); raf = 0; },
    dispose() {
      this.stop(); outdoor.dispose();
      renderer.forceContextLoss(); renderer.dispose(); // release the context now, not at the next garbage collection
    },
    get frames() { return frames; },
    info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    get cameraPosition() { return off.map((n) => Math.round(n * 10) / 10); },
  };
}
