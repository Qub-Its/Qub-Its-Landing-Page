// WebGL scene of the 3D outside view: the only module of this lab that imports three.js, loaded with a dynamic import() by
// World3d.svelte. A pure view of the state. The aeroplane stays at the origin and the world moves, so nothing jitters.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, Vector2, Vector3, Vector4, WebGLRenderer,
} from 'three';
import { buildC172, setC172Controls } from '../../shared/three/c172.js';
import { buildGroundGrid } from '../../shared/three/ground-grid.js';
import { angleDelta, damp } from '../../shared/three/motion.js';
import { buildRunway } from '../../shared/three/runway.js';
import { buildScenery } from '../../shared/three/scenery.js';
import { buildWindsock } from '../../shared/three/windsock.js';
import { runwayLayout } from '../../shared/world/runway.js';
import { WINDSOCK } from '../../shared/world/windsock.js';
import { papi, RUNWAY } from '../lib/world.js';
import { cameraOffset, CAMERAS, groundDrop, poseFrom, towerFov, towerPosition } from './pose.js';

const THREE = { BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector2, Vector3, Vector4 };
const HAZE = 0xbfd3df, FOV = 40;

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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new Scene();
  scene.background = new Color(0x8fbde0); scene.fog = new Fog(HAZE, 1500, 17000);
  scene.add(new HemisphereLight(0xf2f8ff, 0x6f7f55, 1.6));
  const sun = new DirectionalLight(0xfff6e4, 2.2); sun.position.set(-30, 60, 25); scene.add(sun);

  // The ground writes no depth and is drawn first, so the runway can lie in the same plane.
  const ground = buildGroundGrid(THREE, { size: 60000, cell: 100, base: 0x5f7d42, line: 0x86a063, fog: HAZE, fadeNear: 700, fadeFar: 3000, fogNear: 1500, fogFar: 17000 });
  ground.material.depthWrite = false; ground.renderOrder = -1; ground.frustumCulled = false; scene.add(ground);
  const layout = runwayLayout(RUNWAY), field = new Group(); field.rotation.y = (-RUNWAY.hdg * Math.PI) / 180; scene.add(field);
  field.add(buildRunway(THREE, layout, { fog: HAZE, fogNear: 1500, fogFar: 17000 }), buildScenery(THREE, layout, { haze: HAZE }));
  const lamps = layout.papi.map((p) => { const m = new Mesh(new SphereGeometry(1.1, 10, 8), new MeshBasicMaterial({ color: 0xffffff, fog: false })); m.position.set(p.cross, 1, -p.along); field.add(m); return m; });

  const sock = buildWindsock(THREE); sock.group.position.set(WINDSOCK.cross, 0, -WINDSOCK.along); field.add(sock.group);

  const shadow = new Mesh(new CircleGeometry(1, 32), new MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }));
  shadow.rotation.set(-Math.PI / 2, 0, 0); shadow.scale.set(4.6, 3.2, 1); scene.add(shadow);
  const body = new Group(), model = buildC172(THREE); body.rotation.order = 'YXZ'; body.add(model); scene.add(body);

  const cam = new PerspectiveCamera(FOV, 1, 0.5, 45000), reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, last = 0, frames = 0, spin = 0, whites = -1, trail = /** @type {number|null} */ (null), at = CAMERAS.chase.slice(), tower = false;

  function place(s, dt) {
    const drop = groundDrop(s);
    if (camera === 'tower') {
      const t = towerPosition(); cam.position.set(t.x - s.x, t.z - drop, -(t.y - s.y)); tower = true;
      cam.fov = towerFov(cam.position.length());
    } else {
      const to = CAMERAS[camera];
      if (tower) { at = to.slice(); trail = null; tower = false; }
      const k = reduced ? 1 : damp(dt, 0.25); at = at.map((v, i) => v + (to[i] - v) * k);
      // The heading of the camera follows late, so a turn is seen before the picture comes round.
      trail = trail === null || reduced ? s.hdg : trail + angleDelta(trail, s.hdg) * damp(dt, 0.7);
      cam.position.set(...cameraOffset(at, trail)); cam.fov = FOV;
      cam.position.y = Math.max(cam.position.y, 0.6 - drop); // never under the ground
    }
    cam.updateProjectionMatrix(); cam.lookAt(0, 0.3, 0);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0; last = now;
    const s = getState(), p = poseFrom(s), drop = groundDrop(s);
    body.rotation.set(p.pitch, p.yaw, p.roll);
    ground.position.y = -drop; ground.userData.offset.set(s.x, -s.y);
    const u = ground.material.uniforms; u.uFadeNear.value = 700 + 2 * drop; u.uFadeFar.value = 3000 + 6 * drop;
    field.position.set(-s.x, -drop, s.y);
    if (!s.paused && !s.crashed) spin = (spin + (s.rpm * 2 * Math.PI * dt) / 60) % (2 * Math.PI);
    setC172Controls(model, { aileron: s.yoke.roll, elevator: s.yoke.pitch, rudder: s.rudder, flaps: s.flaps, rpm: s.rpm, spin });
    shadow.visible = drop < 200; shadow.position.y = 0.08 - drop; shadow.rotation.z = p.yaw; shadow.material.opacity = 0.32 * Math.max(0, 1 - drop / 200);
    sock.set(s.wind, RUNWAY.hdg);
    const w = papi(s);
    if (w !== whites) { whites = w; lamps.forEach((m, i) => m.material.color.setHex(i >= 4 - w ? 0xffffff : 0xff2412)); }
    place(s, dt);
    renderer.render(scene, cam);
    frames++;
  }

  return {
    setCamera(/** @type {string} */ id) { if (id in CAMERAS) camera = id; },
    resize(/** @type {number} */ w, /** @type {number} */ h) { if (w < 1 || h < 1) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
    start() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } },
    stop() { cancelAnimationFrame(raf); raf = 0; },
    dispose() {
      this.stop();
      scene.traverse((/** @type {any} */ o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
      renderer.forceContextLoss(); renderer.dispose(); // release the context now, not at the next garbage collection
    },
    get frames() { return frames; },
    get cameraPosition() { return cam.position.toArray().map((n) => Math.round(n * 10) / 10); },
  };
}
