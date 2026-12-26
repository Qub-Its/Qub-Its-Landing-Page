// WebGL scene of the 3D outside view: with cockpit3d.js, the only modules of this lab that import three.js, loaded with a
// dynamic import() by World3d.svelte. A pure view of the state. The world is the one of the cockpits (shared/three/outdoor.js);
// the camera stays at the origin and everything moves around it, so nothing jitters.
import {
  BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, EqualStencilFunc, Fog, Group, HemisphereLight, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points, Quaternion, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, Texture, Vector2, Vector3, Vector4, WebGLRenderer,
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
import { AIRPORT, asSeen, toTrue } from '../lib/world.js';
import { cameraOffset, CAMERAS, FOCUS, groundDrop, levelDrop, liftOut, poseFrom, rotate, swing, towerFov, towerPosition } from './pose.js';

const THREE = { BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, EqualStencilFunc, Fog, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Points, Quaternion, Scene, ShaderMaterial, Shape, ShapeGeometry, SphereGeometry, Texture, Vector2, Vector3, Vector4 };
/** Puffs of dust of a crash: metres east and north of it, strength and seconds after it. */
const DUST = [[-0.6, 0.4, 1, 0], [2.4, 1.7, 0.7, 0.05], [-3.4, -1.2, 0.5, 0.14], [1.3, -2.8, 0.85, 0.2], [-1.9, 3.3, 0.4, 0.3], [3.9, -0.7, 0.6, 0.4]];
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

  const outdoor = buildOutdoor(THREE, { runway: AIRPORT.view, layout: runwayLayout(AIRPORT.view), airport: AIRPORT.real, rich: true }), { scene } = outdoor;
  scene.add(new HemisphereLight(0xe6f1ff, 0x75805a, 1.75));
  const sun = new DirectionalLight(0xfff3dd, 2.6); sun.position.set(SUN[0], SUN[1], SUN[2]); scene.add(sun);
  let airport = AIRPORT.id;
  const field = new Group(), sock = buildWindsock(THREE); field.rotation.y = -AIRPORT.view.hdg * RAD; sock.group.position.set(WINDSOCK.cross, 0, -WINDSOCK.along); field.add(sock.group); outdoor.add(field);
  const shadow = buildShadow(THREE, OUTLINE_172, SUN, 1.4), smoke = buildSmoke(THREE, 32), dust = buildSmoke(THREE, 96, [0.5, 0.44, 0.33, 0.5]); outdoor.add(shadow.mesh); outdoor.add(smoke); outdoor.add(dust);
  const body = new Group(), model = buildC172(THREE, SUN); body.rotation.order = 'YXZ'; body.add(model); scene.add(body);

  const cam = new PerspectiveCamera(FOV, 1, 0.5, 60000), reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, last = 0, frames = 0, clock = 0, height = 1, trail = /** @type {number|null} */ (null), at = CAMERAS.chase.slice(), focus = FOCUS.chase, tower = false, wreck = 0, since = 0, seen = 0, ease = 0.08;
  const drag = { yaw: 0, pitch: 0 }, turned = { yaw: 0, pitch: 0 }, target = new Vector3(), up = new Vector3(0, 1, 0), tilt = new Quaternion(), off = [0, 0, 0];
  let hit = /** @type {any[]} */ ([]), landed = /** @type {any} */ (null), contacts = /** @type {any[]} */ ([]);

  /** Where the camera stands from the aeroplane, m: x east, y up, −z north. */
  function place(s, p, dt) {
    // Another start: the camera goes straight to its place.
    if (s.t < seen) { trail = null; drag.yaw = drag.pitch = turned.yaw = turned.pitch = 0; } seen = s.t;
    const drop = levelDrop(s), floor = s.crashed === 'hill' ? outdoor.surface(s.x, s.y) : null, above = floor === null ? groundDrop(s) : drop - floor; let look = 0;
    if (camera === 'tower') {
      const t = towerPosition(), [tx, ty] = toTrue(t.x, t.y); off[0] = tx - s.x; off[1] = t.z - drop; off[2] = -(ty - s.y); tower = true;
      // From kilometres away the near plane goes out too, or the depth buffer cannot tell the parts of the aeroplane apart.
      const dist = Math.hypot(off[0], off[1], off[2]); cam.fov = towerFov(dist); cam.near = Math.min(90, Math.max(0.5, dist * 0.1)); // the sky is a sphere of 100 m
    } else {
      const to = CAMERAS[camera];
      if (tower) { at = to.slice(); focus = FOCUS[camera]; trail = null; tower = false; cam.near = 0.5; turned.yaw = turned.pitch = 0; }
      const k = reduced ? 1 : damp(dt, 0.25), h = reduced ? 1 : damp(dt, ease); at = at.map((v, i) => v + (to[i] - v) * k); look = focus += (FOCUS[camera] - focus) * k;
      turned.yaw += (drag.yaw - turned.yaw) * h; turned.pitch += (drag.pitch - turned.pitch) * h;
      // The heading of the camera follows late, so a turn is seen before the picture comes round.
      trail = trail === null || reduced ? s.hdg : trail + angleDelta(trail, s.hdg) * damp(dt, 0.7);
      // A little further away in a steep bank, when the wing comes towards the camera.
      const back = 1 + 0.25 * Math.sin(p.roll) ** 2, eye = swing(/** @type {any} */ (at.map((v) => v * back)), turned.yaw, turned.pitch), o = cameraOffset([eye[0], eye[1], eye[2] + focus], trail); off[0] = o[0]; off[1] = Math.max(o[1], 0.6 - above); off[2] = o[2]; cam.fov = FOV; // never under the ground
    }
    // On a hillside it rests on the ground that is drawn, coarser than the one of the simulation.
    const lift = floor === null ? liftOut(p, above) : groundDrop(s) - above + liftOut(p, groundDrop(s)), mid = rotate([0, 0, -look], p);
    cam.updateProjectionMatrix(); body.position.set(-off[0], lift - off[1], -off[2]); cam.lookAt(target.set(mid[0] - off[0], 0.3 + lift + mid[1] - off[1], mid[2] - off[2]));
    outdoor.setEye(s.x + off[0], s.y - off[2], drop + off[1], cam.fov, height);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0; last = now;
    if (airport !== AIRPORT.id) { airport = AIRPORT.id; outdoor.place(AIRPORT.view, runwayLayout(AIRPORT.view), AIRPORT.real); field.rotation.y = -AIRPORT.view.hdg * RAD; trail = null; }
    const s = asSeen(getState()), p = poseFrom(s), going = !s.paused && !s.crashed, run = going ? dt : 0; clock += run;
    // After a crash the aeroplane comes to rest almost level, behind the dust.
    if (s.crashed) { wreck += (1 - wreck) * (reduced ? 1 : damp(dt, 0.3)); since += dt; const rest = (/** @type {number} */ v, /** @type {number} */ most) => v + (Math.max(-most, Math.min(most, v)) - v) * wreck; p.pitch = rest(p.pitch, 0.12); p.roll = rest(p.roll, 0.02); } else wreck = since = 0;
    body.rotation.set(p.pitch, p.yaw, p.roll);
    // Both main wheels smoke where they touch.
    if (s.touchdown !== landed) {
      landed = s.touchdown; const h = s.hdg * RAD, v = s.gs * KT;
      contacts = landed ? [-1.27, 1.27].map((r) => ({ t: s.t, x: s.x + r * Math.cos(h), y: s.y - r * Math.sin(h), vx: v * Math.sin(h), vy: v * Math.cos(h), strength: Math.min(0.6, landed.vs / 500) })) : [];
    }
    if (!s.crashed) { if (hit.length) outdoor.clearHouses(0, 0, 0); hit = []; } else if (!hit.length) {
      if (s.crashed === 'hill') outdoor.clearHouses(s.x, s.y, 45);
      dust.position.y = outdoor.surface(s.x, s.y) ?? 0;
      contacts = []; hit = DUST.map(([x, y, strength, late]) => ({ t: s.t + late, x: s.x + x, y: s.y + y, vx: 0, vy: 0, strength })); }
    place(s, p, dt);
    setC172Controls(model, { aileron: s.yoke.roll, elevator: s.yoke.pitch, rudder: s.rudder, flaps: s.flaps, rpm: s.crashed ? 0 : s.rpm, dt: run, roll: s.onGround ? s.gs * KT * run : 0, t: clock, landing: s.agl < 1000, pxPerRad: height / (2 * Math.tan((cam.fov * RAD) / 2)) });
    // The shadow lies on the level of the runway: over other ground there is none.
    shadow.mesh.rotation.set(-Math.PI / 2, 0, 0); shadow.mesh.visible = Math.abs(levelDrop(s) - groundDrop(s)) < 1; shadow.set(s.x, s.y, groundDrop(s) - GEAR_M, s.hdg, -p.roll / RAD, p.pitch / RAD);
    // Crashed on a hillside, it lies on the slope under the aeroplane: without it the aeroplane seems to float.
    const floor = s.crashed === 'hill' ? outdoor.surface(s.x, s.y) : null;
    if (floor !== null) {
      const e = 6, h = (/** @type {number} */ a, /** @type {number} */ b) => outdoor.surface(s.x + a, s.y + b) ?? floor;
      shadow.set(s.x, s.y, 0, s.hdg, -p.roll / RAD, p.pitch / RAD); shadow.mesh.position.y += floor + 0.05;
      shadow.mesh.quaternion.premultiply(tilt.setFromUnitVectors(up, target.set(h(-e, 0) - h(e, 0), 2 * e, h(0, e) - h(0, -e)).normalize()));
    }
    const wind = { x: -Math.sin(s.wind.dir * RAD) * s.wind.kt * KT, y: -Math.cos(s.wind.dir * RAD) * s.wind.kt * KT };
    smoke.userData.update(contacts, s.t, wind); dust.userData.update(hit, s.t + since, wind);
    sock.set(s.wind, AIRPORT.view.hdg);
    renderer.render(scene, cam);
    frames++;
  }

  return {
    setCamera(/** @type {string} */ id) { if (id in CAMERAS) { camera = id; drag.yaw = drag.pitch = 0; turned.yaw = angleDelta(0, turned.yaw); ease = 0.25; } },
    /** Carries the camera around the aeroplane by a movement of the pointer, px. The tower stays where it is. */
    look(/** @type {number} */ dx, /** @type {number} */ dy) { if (camera === 'tower') return; ease = 0.08; drag.yaw += dx * 0.4; drag.pitch = Math.min(70, Math.max(-20, drag.pitch + dy * 0.3)); },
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
